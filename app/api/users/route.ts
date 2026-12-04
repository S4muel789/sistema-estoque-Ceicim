import { asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { forbidden, getRequestUser, hashPassword, isTrustedMutationRequest, normalizeEmail, normalizeUsername, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, unauthorized, untrustedRequest, validEmail, validPassword, validUsername } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return unauthorized();
  if (current.role !== "administrador") return forbidden();
  const rows = await getDb().select({ id: users.id, name: users.name, username: users.username, email: users.email, role: users.role, active: users.active, createdAt: users.createdAt }).from(users).orderBy(asc(users.name));
  return Response.json({ users: rows });
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutationRequest(request)) return untrustedRequest();
  const current = await getRequestUser(request);
  if (!current) return unauthorized();
  if (current.role !== "administrador") return forbidden();
  const payload = await request.json() as Record<string, unknown> & { action?: string };
  const db = getDb();
  const now = Date.now();

  if (payload.action === "create") {
    const name = String(payload.name ?? "").trim().slice(0, 100);
    const username = normalizeUsername(String(payload.username ?? ""));
    const email = normalizeEmail(String(payload.email ?? ""));
    const password = String(payload.password ?? "");
    const role = payload.role === "administrador" ? "administrador" : "operador";
    if (!name) return Response.json({ error: "Informe o nome." }, { status: 400 });
    if (!validUsername(username)) return Response.json({ error: "Usuário inválido. Informe pelo menos 3 letras ou números." }, { status: 400 });
    if (!validEmail(email)) return Response.json({ error: "Informe um e-mail válido." }, { status: 400 });
    if (!validPassword(password)) return Response.json({ error: `A senha deve ter entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.` }, { status: 400 });
    const [existingUser] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
    if (existingUser) return Response.json({ error: `O usuário “${username}” já existe. Escolha outro nome de usuário.` }, { status: 409 });
    try {
      await db.insert(users).values({ name, username, email, passwordHash: await hashPassword(password), role, createdAt: now, updatedAt: now });
      return Response.json({ message: `Usuário criado com sucesso. Login: ${username}` }, { status: 201 });
    } catch (error) {
      const databaseError = error as Error & { cause?: { code?: string } };
      if (databaseError.cause?.code === "23505" || databaseError.message.includes("unique")) {
        return Response.json({ error: "Este nome de usuário já está em uso." }, { status: 409 });
      }
      throw error;
    }
  }

  if (payload.action === "update_email") {
    const id = Number(payload.id);
    const email = normalizeEmail(String(payload.email ?? ""));
    if (!Number.isInteger(id)) return Response.json({ error: "Usuário inválido." }, { status: 400 });
    if (!validEmail(email)) return Response.json({ error: "Informe um e-mail válido." }, { status: 400 });
    try {
      await db.update(users).set({ email, updatedAt: now }).where(eq(users.id, id));
      return Response.json({ message: "E-mail atualizado. A recuperação de senha já pode ser utilizada." });
    } catch (error) {
      const databaseError = error as Error & { cause?: { code?: string } };
      if (databaseError.cause?.code === "23505" || databaseError.message.includes("unique")) return Response.json({ error: "Este e-mail já pertence a outro usuário." }, { status: 409 });
      throw error;
    }
  }

  if (payload.action === "update") {
    const id = Number(payload.id);
    if (!Number.isInteger(id)) return Response.json({ error: "Usuário inválido." }, { status: 400 });
    if (id === current.id && (payload.active === false || payload.role !== "administrador")) return Response.json({ error: "Você não pode remover seu próprio acesso administrativo." }, { status: 400 });
    const role = payload.role === "administrador" ? "administrador" : "operador";
    const active = payload.active !== false;
    await db.update(users).set({ role, active, updatedAt: now }).where(eq(users.id, id));
    if (!active) await db.delete(sessions).where(eq(sessions.userId, id));
    return Response.json({ message: "Permissões atualizadas." });
  }

  if (payload.action === "reset_password") {
    const id = Number(payload.id);
    const password = String(payload.password ?? "");
    if (!Number.isInteger(id) || !validPassword(password)) return Response.json({ error: `Informe uma senha entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.` }, { status: 400 });
    await db.update(users).set({ passwordHash: await hashPassword(password), failedLoginAttempts: 0, lockedUntil: null, updatedAt: now }).where(eq(users.id, id));
    await db.delete(sessions).where(eq(sessions.userId, id));
    return Response.json({ message: "Senha redefinida. O usuário deverá entrar novamente." });
  }

  if (payload.action === "delete") {
    const id = Number(payload.id);
    if (!Number.isInteger(id)) return Response.json({ error: "Usuário inválido." }, { status: 400 });
    if (id === current.id) return Response.json({ error: "Você não pode excluir a própria conta." }, { status: 400 });
    const [target] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, id)).limit(1);
    if (!target) return Response.json({ error: "Usuário não encontrado." }, { status: 404 });
    await db.delete(users).where(eq(users.id, id));
    return Response.json({ message: `Usuário “${target.name}” excluído com sucesso.` });
  }

  return Response.json({ error: "Ação não reconhecida." }, { status: 400 });
}
