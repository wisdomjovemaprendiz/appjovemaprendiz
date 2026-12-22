import { NextResponse } from "next/server";
import { getRhRequestContext, uuidPattern } from "@/lib/rh/acesso-rh";
import type { SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
const fields = "id,student_id,occurrence_date,content,created_by_name,created_at,updated_by_name,updated_at,revision";
async function listRecords(supabase: SupabaseClient, studentId: string) {
  const items = [];
  for (let start = 0; ; start += 200) {
    const { data, error } = await supabase.from("student_occurrences").select(fields)
      .eq("student_id", studentId).order("occurrence_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(start, start + 199);
    if (error) throw error;
    items.push(...(data ?? []));
    if (!data || data.length < 200) return items;
  }
}
async function findStudent(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from("students").select("id,nome").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01" || value > "9999-12-31") return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export async function GET(request: Request) {
  try {
    const ctx = await getRhRequestContext();
    if (!ctx) return reply({ ok: false, message: "Acesso restrito ao RH." }, 403);
    const id = new URL(request.url).searchParams.get("student_id") || "";
    if (!uuidPattern.test(id)) return reply({ ok: false, message: "Estagiário inválido." }, 400);
    if (!await findStudent(ctx.supabase, id)) return reply({ ok: false, message: "Estagiário não localizado." }, 404);
    return reply({ ok: true, records: await listRecords(ctx.supabase, id) });
  } catch (error) {
    console.error("[historico GET]", error);
    return reply({ ok: false, message: "Não foi possível consultar o histórico." }, 500);
  }
}
export async function POST(request: Request) {
  try {
    const ctx = await getRhRequestContext();
    if (!ctx) return reply({ ok: false, message: "Acesso restrito ao RH." }, 403);
    const body = await request.json();
    const studentId = typeof body.student_id === "string" ? body.student_id : "";
    if (!uuidPattern.test(studentId)) return reply({ ok: false, message: "Estagiário inválido." }, 400);
    const student = await findStudent(ctx.supabase, studentId);
    if (!student) return reply({ ok: false, message: "Estagiário não localizado." }, 404);
    const actorName = ctx.profile.nome || ctx.user.email || "RH";
    const actorEmail = ctx.user.email ?? null;
    if (body.action === "print") {
      const all = await listRecords(ctx.supabase, studentId);
      const ids: unknown = body.ids;
      if (ids !== null && (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !uuidPattern.test(id)))) {
        return reply({ ok: false, message: "Selecione ocorrências válidas." }, 400);
      }
      const selected = ids === null ? all : all.filter((row) => (ids as string[]).includes(row.id));
      if (!selected.length || (Array.isArray(ids) && selected.length !== new Set(ids).size)) return reply({ ok: false, message: "Selecione registros válidos. Atualize a lista." }, 400);
      const { error } = await ctx.supabase.from("audit_logs").insert({
        acao: "imprimiu_historico_estagiario", tabela: "student_occurrences", entity_type: "estagiario",
        entity_id: studentId, user_id: ctx.user.id, usuario_nome: actorName, user_email: actorEmail,
        valor_novo: { total: selected.length, registros: selected.map((row) => row.id) }, motivo: "Emissão do histórico de ocorrências.",
      });
      if (error) throw error;
      return reply({ ok: true, records: selected, studentName: student.nome });
    }
    if (body.action !== "create" && body.action !== "edit") return reply({ ok: false, message: "Ação inválida." }, 400);
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const occurrenceDate = typeof body.occurrence_date === "string" ? body.occurrence_date : "";
    if (!content || content.length > 30000 || !validDate(occurrenceDate)) return reply({ ok: false, message: "Preencha a data e a ocorrência (até 30 mil caracteres)." }, 400);
    const actor = { updated_by: ctx.user.id, updated_by_name: actorName, updated_by_email: actorEmail };
    if (body.action === "create") {
      const { data, error } = await ctx.supabase.from("student_occurrences").insert({
        student_id: studentId, occurrence_date: occurrenceDate, content, created_by: ctx.user.id, created_by_name: actorName, ...actor,
      }).select(fields).single();
      if (error) throw error;
      return reply({ ok: true, record: data });
    }
    const recordId = typeof body.id === "string" ? body.id : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!uuidPattern.test(recordId) || !Number.isInteger(body.revision) || body.revision < 1 || !reason || reason.length > 1000) {
      return reply({ ok: false, message: "Informe o motivo da alteração e selecione um registro válido." }, 400);
    }
    const { data, error } = await ctx.supabase.from("student_occurrences")
      .update({ occurrence_date: occurrenceDate, content, edit_reason: reason, ...actor })
      .eq("student_id", studentId).eq("id", recordId).eq("revision", body.revision).select(fields).maybeSingle();
    if (error) throw error;
    if (!data) return reply({ ok: false, message: "Registro alterado por outro usuário. Atualize a lista antes de editar." }, 409);
    return reply({ ok: true, record: data });
  } catch (error) {
    console.error("[historico POST]", error);
    return reply({ ok: false, message: "Não foi possível concluir a operação. Tente novamente." }, 500);
  }
}
