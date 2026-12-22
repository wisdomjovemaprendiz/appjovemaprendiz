"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { gerarDocumentoPdf } from "./documento-pdf";

export function DocumentoToolbar({rootId,filename,loading,error}:{rootId:string;filename:string;loading:boolean;error:string}) {
  const [busy,setBusy]=useState<"download"|"print"|null>(null);
  const [message,setMessage]=useState("");
  async function run(mode:"download"|"print") {
    if (busy || loading || error) return;
    setMessage("");setBusy(mode);
    try {
      const root=document.getElementById(rootId);
      if(!root)throw new Error("Documento não encontrado.");
      await gerarDocumentoPdf(root,filename,mode);
    } catch(e) {setMessage(e instanceof Error ? e.message : "Não foi possível gerar o PDF.");}
    finally {setBusy(null);}
  }
  const disabled=Boolean(busy||loading||error);
  return <div className="documento-toolbar no-print" style={{maxWidth:"210mm",margin:"0 auto 18px",display:"grid",gap:10}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
      <Link href="/rh/contratos" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-blue-950"><ArrowLeft size={18}/>Voltar</Link>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={()=>run("download")} disabled={disabled} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50" style={{color:"white"}}><Download size={18} color="#ffffff"/>{busy==="download"?"Gerando PDF...":"Baixar PDF"}</button>
        <button type="button" onClick={()=>run("print")} disabled={disabled} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-blue-950 disabled:opacity-50"><Printer size={18}/>{busy==="print"?"Preparando...":"Imprimir"}</button>
      </div>
    </div>
    {loading&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Carregando imagens institucionais...</p>}
    {(error||message)&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{error||message} {error&&"Confira a logomarca e a assinatura em Configurações e recarregue esta página."}</p>}
  </div>;
}
