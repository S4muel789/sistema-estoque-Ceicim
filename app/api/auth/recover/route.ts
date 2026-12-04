import { and, desc, eq, gt, isNull, lte } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { getDb } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { isTrustedMutationRequest, normalizeEmail, tokenHash, untrustedRequest, validEmail } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";

const RESET_TTL = 30 * 60 * 1000;
const REQUEST_INTERVAL = 5 * 60 * 1000;
const GENERIC_MESSAGE = "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.";

export async function POST(request: Request) {
  if (!isTrustedMutationRequest(request)) return untrustedRequest();
  const payload = await request.json() as Record<string, unknown>;
  const email = normalizeEmail(String(payload.email ?? ""));
  if (!validEmail(email)) return Response.json({ error: "Informe um e-mail válido." }, { status: 400 });

  const db = getDb();
  const now = Date.now();
  await db.delete(passwordResetTokens).where(lte(passwordResetTokens.expiresAt, now));
  const [user] = await db.select({ id: users.id, name: users.name, email: users.email, active: users.active })
    .from(users).where(eq(users.email, email)).limit(1);
  if (!user?.active || !user.email) return Response.json({ message: GENERIC_MESSAGE });

  const [recent] = await db.select({ id: passwordResetTokens.id }).from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.createdAt, now - REQUEST_INTERVAL)))
    .orderBy(desc(passwordResetTokens.createdAt)).limit(1);
  if (recent) return Response.json({ message: GENERIC_MESSAGE });

  const token = randomBytes(32).toString("base64url");
  const [created] = await db.insert(passwordResetTokens).values({ userId: user.id, tokenHash: tokenHash(token), createdAt: now, expiresAt: now + RESET_TTL }).returning({ id: passwordResetTokens.id });
  const baseUrl = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
  try {
    await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl: `${baseUrl}/redefinir-senha?token=${encodeURIComponent(token)}` });
  } catch (error) {
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, created.id));
    console.error("Falha no envio da recuperação de senha:", error);
    return Response.json({ error: "O envio de e-mail ainda não está configurado. Procure um administrador." }, { status: 503 });
  }
  return Response.json({ message: GENERIC_MESSAGE });
}
