"use client";

import { bolsaPorExtenso, prazoPorExtenso, sugerirFim, diaSeguinte } from "@/lib/rh/aditivos-calculos";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FilePlus2, FileDown, PenLine } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { AnexosAditivo } from "@/features/contratos/AnexosAditivo";
import { criarAditivoAction, alterarStatusAditivoAction } from "@/actions/rh/aditivo.actions";
import type { ContratoListItem } from "@/data/rh/contratos.data";
import type { AditivoResumo, AditivoInput, AditivoStatus } from "@/types/aditivo";

const fieldClass = "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
function br(value: string | null) { return value ? value.slice(0,10).split("-").reverse().join("/") : "Não informado"; }
function today() { return new Intl.DateTimeFormat("en-CA", {timeZone:"America/Bahia",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()); }
const money = (n:number) => new Intl.NumberFormat("pt-BR", {style:"currency",currency:"BRL"}).format(n);

export function NovoAditivo({contratos, aditivos, error,onCreated}: {contratos:ContratoListItem[];aditivos:AditivoResumo[];error?:string;onCreated?:()=>void}) {
  const router = useRouter();
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [created,setCreated] = useState("");
  const [form,setForm] = useState<AditivoInput|null>(null);
  const eligible = contratos.filter(c=>["assinado","vencido"].includes(c.status));
  const choices = eligible.filter(c=>`${c.student_name} ${c.company_name}`.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")) || c.id===selected);
  const contract = contratos.find(c=>c.id===selected);
  function choose(id:string) {
    setSelected(id);setMessage("");setCreated("");
    const c=contratos.find(row=>row.id===id);
    if(!c){setForm(null);return;}
    const last=aditivos.find(a=>a.contract_id===id && a.status==="assinado" && a.numero===c.numero_aditivo_efetivo);
    const start=diaSeguinte(c.data_fim_efetiva || c.data_fim);
    const end=sugerirFim(start,c.data_inicio);
    const amount=String(last?.bolsa_auxilio ?? (c.numero_aditivo_efetivo ? "" : c.bolsa_auxilio ?? ""));
    if(!end)setMessage("Não há prazo sugerido dentro do limite cadastrado. Revise a vigência original.");
    setForm({contract_id:id,data_inicio:start,data_fim:end,data_assinatura_original:last?.data_assinatura_original||"",data_emissao:today(),bolsa_auxilio:amount,bolsa_auxilio_extenso:bolsaPorExtenso(amount),data_inicio_bolsa:start,seguradora:last?.seguradora||(c.numero_aditivo_efetivo?"":c.seguradora||""),apolice_numero:last?.apolice_numero||(c.numero_aditivo_efetivo?"":c.apolice_numero||""),data_vencimento_seguro:last?.data_vencimento_seguro||(c.numero_aditivo_efetivo?"":c.data_vencimento_seguro||""),prazo_extenso:prazoPorExtenso(start,end),observacoes:""});
  }
  function update(key:keyof AditivoInput,value:string){
    setForm(old=>{if(!old)return null;const next={...old,[key]:value};
      if(key==="data_inicio" && old.data_inicio_bolsa===old.data_inicio)next.data_inicio_bolsa=value;
      next.bolsa_auxilio_extenso=bolsaPorExtenso(next.bolsa_auxilio);
      next.prazo_extenso=prazoPorExtenso(next.data_inicio,next.data_fim);return next;});
  }
  async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!form||busy||created)return;if(form.data_vencimento_seguro<form.data_fim){setMessage("O vencimento do seguro deve cobrir todo o período renovado. Informe uma apólice válida antes de salvar.");return;}setBusy(true);setMessage("");try{const result=await criarAditivoAction(form);setMessage(result.message);if(result.ok && "id" in result && result.id){setCreated(result.id);onCreated?.();router.refresh();}}catch{setMessage("Não foi possível salvar. Consulte a listagem antes de tentar novamente.");}finally{setBusy(false);}}
  const fields: {key:keyof AditivoInput;label:string;type?:string}[] = [
    {key:"data_assinatura_original",label:"Data real da assinatura do TCE original",type:"date"},
    {key:"data_inicio",label:"Início da renovação",type:"date"},
    {key:"data_fim",label:"Término da renovação",type:"date"},
    {key:"prazo_extenso",label:"Prazo por extenso (automático)"},
    {key:"bolsa_auxilio",label:"Bolsa-auxílio (R$)",type:"number"},
    {key:"bolsa_auxilio_extenso",label:"Valor por extenso (automático)"},
    {key:"data_inicio_bolsa",label:"Início do valor da bolsa",type:"date"},
    {key:"seguradora",label:"Seguradora"},{key:"apolice_numero",label:"Número da apólice"},
    {key:"data_vencimento_seguro",label:"Vencimento do seguro",type:"date"},
    {key:"data_emissao",label:"Data de assinatura do aditivo",type:"date"},
  ];
  return <><button type="button" disabled={Boolean(error)} title={error||"Novo termo aditivo"} onClick={()=>{setOpen(true);setQuery("");choose("");}} className={buttonClass}><FilePlus2 size={18} color="#fff"/>Novo aditivo</button>
    <Modal open={open} onClose={()=>{if(!busy)setOpen(false);}} title="Novo termo aditivo" description="Renovação vinculada ao contrato original." size="xl">
      <form onSubmit={submit} className="space-y-4">
        <label className="grid gap-1 text-sm font-bold">Pesquisar contrato<input className={fieldClass} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Estagiário ou empresa"/></label>
        <label className="grid gap-1 text-sm font-bold">Contrato original<select required className={fieldClass} value={selected} onChange={e=>choose(e.target.value)} disabled={busy||!!created}><option value="">Selecione</option>{choices.map(c=><option key={c.id} value={c.id}>{c.student_name} — {c.company_name} — {br(c.data_fim)}</option>)}</select></label>
        {eligible.length===0 && <p className="text-sm text-amber-700">Nenhum contrato assinado ou vencido disponível.</p>}
        {message && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-900">{message}</p>}
        {contract && form && <><div className="rounded-xl bg-slate-50 p-4 text-sm"><strong>{contract.student_name}</strong><p>{contract.company_name}</p><p>Vigência original: {br(contract.data_inicio)} a {br(contract.data_fim)}</p>{Boolean(contract.numero_aditivo_efetivo)&&<p className="font-bold text-green-700">Vigência renovada até {br(contract.data_fim_efetiva||null)} ({contract.numero_aditivo_efetivo}º aditivo)</p>}<p className="mt-2 text-amber-800">Confirme a data real de assinatura, os dados do seguro e da bolsa. O período e o valor por extenso são calculados automaticamente.</p></div>
        <fieldset disabled={busy||!!created} className="grid gap-3 sm:grid-cols-2">{fields.map(f=><label key={f.key} className="grid min-w-0 gap-1 text-sm font-bold">{f.label}<input required className={fieldClass} type={f.type||"text"} step={f.type==="number"?"0.01":undefined} min={f.type==="number"?"0":undefined} value={form[f.key]} readOnly={f.key==="prazo_extenso"||f.key==="bolsa_auxilio_extenso"} onChange={e=>update(f.key,e.target.value)}/></label>)}<label className="grid gap-1 text-sm font-bold sm:col-span-2">Observações internas<textarea className={fieldClass} value={form.observacoes} onChange={e=>update("observacoes",e.target.value)}/></label></fieldset>
        {form.data_vencimento_seguro && form.data_fim && form.data_vencimento_seguro<form.data_fim && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">O seguro informado termina antes do fim da renovação. Atualize a apólice e seu vencimento para salvar.</p>}{!created && <button type="submit" disabled={busy} className={buttonClass}>{busy?"Salvando...":"Salvar aditivo"}</button>}</>}
        {message && <p role="status" className="rounded-lg bg-slate-100 p-3 text-sm">{message}</p>}
        {created && <Link className={buttonClass} href={`/rh/contratos/aditivos/${created}/pdf`}><FileDown size={18} color="#fff"/>Visualizar / imprimir aditivo</Link>}
      </form>
    </Modal></>;
}

const transitions:Record<AditivoStatus,AditivoStatus[]>={rascunho:["gerado","cancelado"],gerado:["enviado","assinado","cancelado"],enviado:["assinado","cancelado"],assinado:[],cancelado:[]};
export function AditivosTable({aditivos,search,error}:{aditivos:AditivoResumo[];search:string;error?:string}){
 const router=useRouter(); const [selected,setSelected]=useState<AditivoResumo|null>(null); const [status,setStatus]=useState<AditivoStatus>("gerado"); const [reason,setReason]=useState(""); const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
 const rows=aditivos.filter(a=>`${a.estudante} ${a.empresa} ${a.status} ${a.numero}`.toLowerCase().includes(search.trim().toLowerCase()));
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!selected||busy)return;setBusy(true);try{const result=await alterarStatusAditivoAction(selected.id,status,reason);setMessage(result.message);if(result.ok){setSelected(null);router.refresh();}}catch{setMessage("Falha ao alterar status.");}finally{setBusy(false);}}
 return <div className="space-y-3">{error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">Não foi possível carregar os aditivos: {error}</p>}{!error&&rows.length===0&&<p className="p-4 text-sm text-slate-500">Nenhum aditivo encontrado.</p>}{rows.map(a=><article key={a.id} className="grid min-w-0 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-center"><div className="min-w-0 break-words"><p className="text-sm font-bold text-blue-950">{a.estudante}</p><p className="text-xs text-slate-600">{a.empresa}</p></div><div className="text-xs"><strong>{a.numero}º aditivo</strong><p>{br(a.data_inicio)} a {br(a.data_fim)}</p></div><div className="text-xs"><strong>{money(a.bolsa_auxilio)}</strong><p className="capitalize">{a.status}</p></div><div className="flex flex-nowrap gap-1 justify-end"><Link title="Visualizar PDF" aria-label="Visualizar PDF" href={`/rh/contratos/aditivos/${a.id}/pdf`} className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700"><FileDown size={17} color="#fff"/></Link><AnexosAditivo id={a.id} cancelado={a.status==="cancelado"}/>{transitions[a.status]?.length>0&&<button type="button" title="Alterar status" aria-label="Alterar status" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700" onClick={()=>{setSelected(a);setStatus(transitions[a.status][0]);setReason("");setMessage("");}}><PenLine size={17}/></button>}</div></article>)}
 <Modal open={!!selected} onClose={()=>{if(!busy)setSelected(null);}} title="Alterar status do aditivo" size="md">{selected&&<form onSubmit={save} className="space-y-3"><p className="text-sm font-bold">{selected.estudante} — {selected.numero}º aditivo</p><label className="grid gap-1 text-sm">Novo status<select className={fieldClass} value={status} onChange={e=>setStatus(e.target.value as AditivoStatus)}>{transitions[selected.status].map(s=><option key={s} value={s}>{s}</option>)}</select></label><label className="grid gap-1 text-sm">Motivo<textarea required className={fieldClass} value={reason} onChange={e=>setReason(e.target.value)}/></label>{status==="assinado"&&<p className="text-sm text-amber-800">Confirme somente após receber o documento assinado pelas partes.</p>}<button disabled={busy} className={buttonClass}>Salvar status</button>{message&&<p role="status" className="text-sm">{message}</p>}</form>}</Modal></div>;
}
