import { asc, desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

import { getDb } from "@/db";
import { hangmanQuestions, hangmanScores } from "@/db/schema";
import { forbidden, getRequestUser, isTrustedMutationRequest, unauthorized, untrustedRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

function clean(value: unknown, max: number) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

function cleanAnswer(value: unknown) {
  return clean(value, 60).toLocaleUpperCase("pt-BR").replace(/[^A-ZÀ-ÖØ-ÝÇ0-9 -]/g, "");
}

function numberValue(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : NaN;
}

function invalid(error: string) {
  return Response.json({ error }, { status: 400 });
}

function topScores(rows: (typeof hangmanScores.$inferSelect)[]) {
  const names = new Set<string>();
  return rows.filter((row) => {
    const key = row.playerName.toLocaleLowerCase("pt-BR");
    if (names.has(key)) return false;
    names.add(key);
    return true;
  }).slice(0, 3);
}

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return unauthorized();

  try {
    const db = getDb();
    const [questions, scores] = await Promise.all([
      db.select().from(hangmanQuestions).orderBy(asc(hangmanQuestions.id)),
      db.select().from(hangmanScores)
        .orderBy(desc(hangmanScores.correctAnswers), asc(hangmanScores.durationMs), asc(hangmanScores.createdAt))
        .limit(100),
    ]);
    return Response.json({
      questions,
      ranking: topScores(scores),
      canManage: user.role === "administrador",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[api/hangman:GET]", error);
    return Response.json({ error: "Não foi possível carregar o jogo." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutationRequest(request)) return untrustedRequest();
  const user = await getRequestUser(request);
  if (!user) return unauthorized();

  try {
    const payload = await request.json() as Record<string, unknown>;
    const action = clean(payload.action, 30);
    const db = getDb();
    const now = Date.now();

    if (action === "save_score") {
      const playerName = clean(payload.playerName, 24);
      const correctAnswers = numberValue(payload.correctAnswers);
      const totalQuestions = numberValue(payload.totalQuestions);
      const durationMs = numberValue(payload.durationMs);
      if (playerName.length < 2) return invalid("Informe um nome ou apelido com pelo menos 2 caracteres.");
      if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 50) return invalid("Quantidade de perguntas inválida.");
      if (!Number.isInteger(correctAnswers) || correctAnswers < 0 || correctAnswers > totalQuestions) return invalid("Pontuação inválida.");
      if (!Number.isInteger(durationMs) || durationMs < 1000 || durationMs > 60 * 60 * 1000) return invalid("Tempo da partida inválido.");

      const [savedScore] = await db.insert(hangmanScores).values({ playerName, correctAnswers, totalQuestions, durationMs, createdAt: now }).returning({ id: hangmanScores.id });
      const scores = await db.select().from(hangmanScores)
        .orderBy(desc(hangmanScores.correctAnswers), asc(hangmanScores.durationMs), asc(hangmanScores.createdAt))
        .limit(100);
      return Response.json({ ranking: topScores(scores), scoreId: savedScore.id, message: "Resultado registrado no ranking." }, { status: 201 });
    }

    if (user.role !== "administrador") return forbidden();

    if (action === "create_question") {
      const clue = clean(payload.clue, 180);
      const answer = cleanAnswer(payload.answer);
      if (clue.length < 5) return invalid("A pergunta deve ter pelo menos 5 caracteres.");
      if (answer.replace(/[- ]/g, "").length < 2) return invalid("A resposta deve ter pelo menos 2 letras ou números.");
      const [question] = await db.insert(hangmanQuestions).values({ clue, answer, active: true, createdAt: now, updatedAt: now }).returning();
      return Response.json({ question, message: "Pergunta criada com sucesso." }, { status: 201 });
    }

    if (action === "update_question") {
      const id = numberValue(payload.id);
      const clue = clean(payload.clue, 180);
      const answer = cleanAnswer(payload.answer);
      const active = payload.active !== false;
      if (!Number.isInteger(id) || id < 1) return invalid("Pergunta não encontrada.");
      if (clue.length < 5 || answer.replace(/[- ]/g, "").length < 2) return invalid("Revise a pergunta e a resposta.");
      const [question] = await db.update(hangmanQuestions).set({ clue, answer, active, updatedAt: now }).where(eq(hangmanQuestions.id, id)).returning();
      if (!question) return invalid("Pergunta não encontrada.");
      return Response.json({ question, message: "Pergunta atualizada." });
    }

    if (action === "delete_question") {
      const id = numberValue(payload.id);
      if (!Number.isInteger(id) || id < 1) return invalid("Pergunta não encontrada.");
      const [question] = await db.delete(hangmanQuestions).where(eq(hangmanQuestions.id, id)).returning({ id: hangmanQuestions.id });
      if (!question) return invalid("Pergunta não encontrada.");
      return Response.json({ message: "Pergunta excluída." });
    }

    return invalid("Ação não reconhecida.");
  } catch (error) {
    console.error("[api/hangman:POST]", error);
    return Response.json({ error: "Não foi possível concluir a operação." }, { status: 500 });
  }
}
