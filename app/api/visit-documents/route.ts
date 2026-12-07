import { list, put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";

import { getDb } from "@/db";
import { visits } from "@/db/schema";
import { getRequestUser, isTrustedMutationRequest, unauthorized, untrustedRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function visitIdValue(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function safeFileName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "ficha-visita.pdf";
}

function displayName(pathname: string) {
  return pathname.split("/").pop()?.replace(/^\d+-/, "") || "ficha-visita.pdf";
}

async function findVisit(id: number) {
  const [visit] = await getDb().select({ id: visits.id, visitDate: visits.visitDate, institution: visits.institution }).from(visits).where(eq(visits.id, id)).limit(1);
  return visit;
}

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return unauthorized();
  const visitId = visitIdValue(request.nextUrl.searchParams.get("visitId"));
  if (!visitId) return Response.json({ error: "Visita inválida." }, { status: 400 });
  const visit = await findVisit(visitId);
  if (!visit) return Response.json({ error: "Visita não encontrada." }, { status: 404 });
  const result = await list({ prefix: `fichas-visitas/${visitId}/`, limit: 100 });
  const documents = result.blobs
    .map((blob) => ({ pathname: blob.pathname, name: displayName(blob.pathname), size: blob.size, uploadedAt: blob.uploadedAt }))
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  return Response.json({ documents }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutationRequest(request)) return untrustedRequest();
  const user = await getRequestUser(request);
  if (!user) return unauthorized();
  const form = await request.formData();
  const visitId = visitIdValue(form.get("visitId"));
  const file = form.get("file");
  if (!visitId) return Response.json({ error: "Visita inválida." }, { status: 400 });
  const visit = await findVisit(visitId);
  if (!visit) return Response.json({ error: "Visita não encontrada." }, { status: 404 });
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Selecione a ficha em PDF." }, { status: 400 });
  if (file.type !== "application/pdf" && !file.name.toLocaleLowerCase("pt-BR").endsWith(".pdf")) return Response.json({ error: "Envie a lista de visitantes em formato PDF." }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return Response.json({ error: "O PDF deve ter no máximo 10 MB." }, { status: 400 });
  const pathname = `fichas-visitas/${visitId}/${Date.now()}-${safeFileName(file.name)}`;
  const blob = await put(pathname, file, { access: "private", addRandomSuffix: false, contentType: "application/pdf" });
  return Response.json({ document: { pathname: blob.pathname, name: displayName(blob.pathname), size: file.size, uploadedAt: new Date().toISOString() } }, { status: 201 });
}
