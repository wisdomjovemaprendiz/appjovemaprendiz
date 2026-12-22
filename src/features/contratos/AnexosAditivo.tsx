"use client";
import {useState} from 'react';
import {Paperclip} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
type Anexo={id:string;nome:string;tamanho:number};
export function AnexosAditivo({id,cancelado}:{id:string;cancelado:boolean}){
 const [open,setOpen]=useState(false),[files,setFiles]=useState<Anexo[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const url=`/api/rh/aditivos/${id}/anexos`;
 async function load(){const r=await fetch(url,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message);setFiles(d.files||[]);}
 async function show(){setOpen(true);setBusy(true);setMessage('');try{await load();}catch(e){setMessage(e instanceof Error?e.message:'Falha na consulta.');}finally{setBusy(false);}}
 async function upload(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;setBusy(true);setMessage('');try{const r=await fetch(url,{method:'POST',body:new FormData(form)});const d=await r.json();if(!r.ok)throw Error(d.message);form.reset();setMessage(d.message);await load();}catch(e){setMessage(e instanceof Error?e.message:'Falha no envio.');}finally{setBusy(false);}}
 return <><button type="button" onClick={show} title="Anexos assinados" aria-label="Anexos assinados" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700"><Paperclip size={17}/></button><Modal open={open} onClose={()=>{if(!busy)setOpen(false)}} title="Aditivo assinado — anexos" size="md"><div className="space-y-4">{files.map(f=><div key={f.id} className="flex items-center justify-between gap-3 rounded-xl border p-3"><span className="min-w-0 break-all text-sm">{f.nome}</span><a href={`${url}?documento=${encodeURIComponent(f.id)}`} className="shrink-0 text-sm font-bold text-blue-700">Baixar PDF</a></div>)}{!files.length&&!busy&&<p className="text-sm text-slate-500">Nenhum PDF registrado.</p>}{!cancelado&&<form onSubmit={upload} className="space-y-3"><label className="block text-sm font-bold">PDF assinado (até 4 MB)<input type="file" name="arquivo" accept="application/pdf,.pdf" required disabled={busy} className="mt-2 block w-full text-sm"/></label><button disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">{busy?'Processando...':'Anexar PDF'}</button></form>}<p className="text-xs text-slate-500">O envio não confirma automaticamente as assinaturas nem altera a vigência.</p>{message&&<p role="status" className="text-sm">{message}</p>}</div></Modal></>;
}
