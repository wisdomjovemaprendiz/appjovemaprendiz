"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Edit, FileText, Loader2, Plus, Printer, RefreshCw } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

type RecordItem = { id: string; occurrence_date: string; content: string; created_by_name: string; created_at: string; updated_by_name: string; updated_at: string; revision: number };
type Draft = { id?: string; revision?: number; occurrence_date: string; content: string; reason: string };
type Student = { id: string; nome: string | null };
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-blue-950 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50";
const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50";
function today() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  return ["year","month","day"].map((type) => parts.find((p) => p.type === type)?.value).join("-");
}
function dateLabel(value: string) { return value.split("-").reverse().join("/"); }
function dateTime(value: string) { return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value)); }

async function api(studentId: string, body?: Record<string, unknown>) {
  const response = await fetch("/api/rh/estagiarios/historico" + (body ? "" : "?student_id=" + encodeURIComponent(studentId)), {
    cache: "no-store", ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, student_id: studentId }) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.message || "Não foi possível concluir.");
  return data;
}
async function renderPrint(popup: Window, studentName: string, records: RecordItem[]) {
  const doc = popup.document;
  doc.open();
  doc.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>@page{size:A4;margin:17mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#172438;margin:0;font-size:11pt;line-height:1.5}header{border-bottom:2px solid #1c3c70;padding-bottom:12px;margin-bottom:15px;display:flex;gap:15px;align-items:center}header img{max-width:130px;max-height:65px;object-fit:contain}h1{font-size:17pt;margin:0;color:#143765}h2{font-size:12pt;margin:0 0 4px;break-after:avoid}p{margin:0 0 8px}article{border-top:1px solid #cbd5e1;padding:12px 0}article p.content{white-space:pre-wrap;overflow-wrap:anywhere;orphans:3;widows:3}small{display:block;color:#475569;font-size:9pt}footer{margin-top:16px;border-top:1px solid #cbd5e1;padding-top:8px;font-size:9pt;color:#475569}@media screen{body{max-width:175mm;margin:15px auto;padding:10px}}</style></head><body></body></html>');
  doc.close(); doc.title = studentName + " - Histórico de ocorrências";
  function add<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, parent: HTMLElement, className?: string) {
    const element = doc.createElement(tag); element.textContent = text; if (className) element.className = className; parent.appendChild(element); return element;
  }
  const header = add("header", "", doc.body);
  const logo = doc.createElement("img"); logo.alt = ""; logo.src = new URL("/api/public/organization-logo", window.location.origin).href;
  logo.onerror = () => logo.remove(); header.appendChild(logo);
  const title = add("div", "", header);
  add("h1", "Histórico de registros e observações", title); add("p", "RH Wisdom", title);
  add("p", "Estagiário: " + studentName, doc.body); add("p", "Registros emitidos: " + records.length, doc.body);
  for (const record of records) {
    const item = add("article", "", doc.body);
    add("h2", "Ocorrência de " + dateLabel(record.occurrence_date), item);
    add("small", "Registrado por " + record.created_by_name + " em " + dateTime(record.created_at), item);
    if (record.revision > 1) add("small", "Atualizado por " + record.updated_by_name + " em " + dateTime(record.updated_at), item);
    add("p", record.content, item, "content");
  }
  add("footer", "Documento interno do RH Wisdom • Emitido em " + dateTime(new Date().toISOString()), doc.body);
  await Promise.race([logo.decode().catch(() => undefined), new Promise<void>((resolve) => setTimeout(resolve, 1500))]);
  if (!popup.closed) { popup.focus(); popup.print(); }
}
export function HistoricoEstagiarioModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);
  async function load() {
    setLoading(true); setError(""); setLoaded(false);
    try { const data = await api(student.id); setRecords(data.records); setSelected([]); setLoaded(true); }
    catch (err) { setError(err instanceof Error ? err.message : "Erro ao consultar o histórico."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [student.id]);
  function close() {
    if (busy) return;
    if (draft && (draft.content.trim() || draft.reason.trim()) && !window.confirm("Descartar a ocorrência que está sendo editada?")) return;
    onClose();
  }
  function newDraft() { setNotice(""); setError(""); setDraft({ occurrence_date: today(), content: "", reason: "" }); }
  function edit(record: RecordItem) { setNotice(""); setError(""); setDraft({ id: record.id, revision: record.revision, occurrence_date: record.occurrence_date, content: record.content, reason: "" }); }
  async function save(event: FormEvent) {
    event.preventDefault(); if (!draft || busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await api(student.id, { ...draft, action: draft.id ? "edit" : "create" }); setDraft(null); await load(); setNotice("Ocorrência salva com sucesso."); }
    catch (err) { setError(err instanceof Error ? err.message : "Erro ao salvar."); }
    finally { setBusy(false); }
  }
  async function print(all: boolean) {
    if (busy || !loaded || (!all && !selected.length)) return;
    const popup = window.open("", "_blank", "popup,width=900,height=800");
    if (!popup) { setError("Permita a abertura de pop-ups para imprimir o histórico."); return; }
    popup.opener = null; popup.document.title = "Preparando histórico"; popup.document.body.textContent = "Preparando o relatório...";
    setBusy(true); setError("");
    try { const data = await api(student.id, { action: "print", ids: all ? null : selected }); if (!popup.closed) await renderPrint(popup, data.studentName || student.nome || "Estagiário", data.records); }
    catch (err) { if (!popup.closed) popup.close(); setError(err instanceof Error ? err.message : "Erro ao imprimir."); }
    finally { setBusy(false); }
  }
  return (
    <Modal open title="Registros e observações" description={student.nome || "Estagiário"} size="xl" onClose={close}>
      <div className="space-y-5">
        {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-green-100 bg-green-50 p-3 text-sm font-bold text-green-800">{notice}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-base font-black text-blue-950">Histórico individual</p><p className="text-xs text-slate-500">{loaded ? records.length + " registro(s) • " + selected.length + " selecionado(s)" : "Acompanhamento do estagiário"}</p></div>
          <div className="flex flex-wrap gap-2">
            <button className={button} type="button" disabled={loading || busy || !!draft} onClick={() => void load()}><RefreshCw className="h-4 w-4"/> Atualizar</button>
            <button className={primary} type="button" disabled={loading || busy || !!draft || !loaded} onClick={newDraft}><Plus className="h-4 w-4 text-white"/> Novo registro</button>
          </div>
        </div>
        {draft && <form onSubmit={save} className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50/30 p-4 sm:p-5">
          <h3 className="font-black text-blue-950">{draft.id ? "Editar ocorrência" : "Nova ocorrência"}</h3>
          <label className="grid max-w-[240px] gap-1 text-sm font-bold text-blue-950">Data da ocorrência
            <input required type="date" className={input} value={draft.occurrence_date} disabled={busy} onChange={(event) => setDraft({...draft, occurrence_date: event.target.value})}/>
          </label>
          <label className="grid gap-1 text-sm font-bold text-blue-950">Registro / observações
            <textarea autoFocus required rows={7} maxLength={30000} className={input + " resize-y font-normal leading-relaxed"} value={draft.content} disabled={busy} onChange={(event) => setDraft({...draft, content: event.target.value})} placeholder="Descreva livremente a ocorrência, atendimento ou observação."/>
          </label>
          {draft.id && <label className="grid gap-1 text-sm font-bold text-blue-950">Motivo da alteração
            <input required maxLength={1000} className={input} disabled={busy} value={draft.reason} onChange={(event) => setDraft({...draft, reason: event.target.value})} placeholder="Informe o motivo da edição para a auditoria."/>
          </label>}
          <div className="flex flex-wrap justify-end gap-2">
            <button className={button} type="button" disabled={busy} onClick={() => setDraft(null)}>Cancelar</button>
            <button className={primary} type="submit" disabled={busy || !draft.content.trim() || (!!draft.id && !draft.reason.trim())}>{busy ? <Loader2 className="h-4 w-4 animate-spin"/> : null} Salvar registro</button>
          </div>
        </form>}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <label className="flex items-center gap-2 text-sm font-bold text-blue-950"><input type="checkbox" className="h-4 w-4 accent-blue-700" checked={records.length > 0 && selected.length === records.length} disabled={!loaded || !records.length || busy || !!draft} onChange={(event) => setSelected(event.target.checked ? records.map((row) => row.id) : [])}/> Selecionar todos</label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={!loaded || !records.length || busy || !!draft} onClick={() => void print(true)}><Printer className="h-4 w-4"/> Imprimir todos</button>
            <button type="button" className={button} disabled={!selected.length || busy || !!draft || !loaded} onClick={() => void print(false)}><Printer className="h-4 w-4"/> Imprimir selecionados ({selected.length})</button>
          </div>
        </div>
        {loading ? <p className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin"/> Carregando histórico...</p> : loaded && !records.length ? <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center"><FileText className="mx-auto mb-2 h-9 w-9 text-slate-300"/><p className="font-bold text-slate-600">Nenhuma ocorrência registrada.</p><p className="mt-1 text-sm text-slate-500">Use Novo registro para iniciar o histórico.</p></div> : null}
        {loaded && records.map((record) => <article key={record.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <label className="flex items-start gap-3">
              <input type="checkbox" aria-label={"Selecionar ocorrência de " + dateLabel(record.occurrence_date)} className="mt-1 h-4 w-4 accent-blue-700" disabled={busy || !!draft} checked={selected.includes(record.id)} onChange={(event) => setSelected((values) => event.target.checked ? [...values, record.id] : values.filter((id) => id !== record.id))}/>
              <span><span className="block text-sm font-black text-blue-950">{dateLabel(record.occurrence_date)}</span><span className="block text-xs text-slate-500">Registrado por {record.created_by_name} • {dateTime(record.created_at)}</span>{record.revision > 1 && <span className="block text-xs text-slate-500">Editado por {record.updated_by_name} • {dateTime(record.updated_at)}</span>}</span>
            </label>
            <button type="button" className={button} disabled={busy || !!draft} onClick={() => edit(record)}><Edit className="h-4 w-4"/> Editar</button>
          </div>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">{record.content}</p>
        </article>)}
      </div>
    </Modal>
  );
}
