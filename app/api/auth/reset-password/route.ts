import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { passwordResetTokens, sessions, users } from "@/db/schema";
import { hashPassword, isTrustedMutationRequest, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, tokenHash, untrustedRequest, validPassword } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isTrustedMutationRequest(request)) return untrustedRequest();
  const payload = await request.json() as Record<string, unknown>;
  const token = String(payload.token ?? "");
  const newPassword = String(payload.newPassword ?? "");
  if (!token || token.length > 200) return Response.json({ error: "Link de recuperação inválido ou expirado." }, { status: 400 });
  if (!validPassword(newPassword)) return Response.json({ error: `A senha deve ter entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.` }, { status: 400 });

  const db = getDb();
  const [reset] = await db.select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId })
    .from(passwordResetTokens).innerJoin(users, eq(passwordResetTokens.userId, users.id))
    .where(and(eq(passwordResetTokens.tokenHash, tokenHash(token)), gt(passwordResetTokens.expiresAt, Date.now()), isNull(passwordResetTokens.usedAt), eq(users.active, true))).limit(1);
  if (!reset) return Response.json({ error: "Link de recuperação inválido ou expirado." }, { status: 400 });

  const now = Date.now();
  await db.transaction(async (transaction) => {
    await transaction.update(users).set({ passwordHash: await hashPassword(newPassword), failedLoginAttempts: 0, lockedUntil: null, updatedAt: now }).where(eq(users.id, reset.userId));
    await transaction.update(passwordResetTokens).set({ usedAt: now }).where(eq(passwordResetTokens.id, reset.id));
    await transaction.delete(sessions).where(eq(sessions.userId, reset.userId));
  });
  return Response.json({ message: "Senha alterada com sucesso. Você já pode entrar no sistema." });
}
