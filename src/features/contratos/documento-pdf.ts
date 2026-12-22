"use client";

import { useEffect, useState } from "react";

function normalizarImagem(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return "";
  if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(raw)) return raw;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.pathname === "/api/rh/files/image") {
      const id = url.searchParams.get("file_id");
      return id ? `/api/rh/files/image?file_id=${encodeURIComponent(id)}` : "";
    }
    if (url.hostname === "drive.google.com" || url.hostname === "docs.google.com") {
      const id = url.pathname.match(/\/d\/([^/]+)/)?.[1] || url.searchParams.get("id");
      if (id) return `/api/rh/files/image?file_id=${encodeURIComponent(id)}`;
    }
    if (url.origin === window.location.origin) return url.pathname + url.search;
    return url.protocol === "https:" ? url.href : "";
  } catch { return ""; }
}

async function imagemDataUrl(candidates: Array<string | null | undefined>, signal: AbortSignal) {
  const urls = [...new Set(candidates.map(normalizarImagem).filter(Boolean))];
  for (const url of urls) {
    if (signal.aborted) return "";
    try {
      const response = await fetch(url, { signal, cache: "no-store", credentials: "same-origin" });
      if (!response.ok) continue;
      const blob = await response.blob();
      if (!/^image\/(png|jpeg|webp|gif)$/i.test(blob.type) || !blob.size) continue;
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const img = new Image();
      img.src = data;
      await img.decode();
      if (img.naturalWidth > 0) return data;
    } catch { /* try next institutional source */ }
  }
  return "";
}

export function useDocumentoAssets(logo?: string | null, assinatura?: string | null, logoAtual?: string | null, assinaturaAtual?: string | null, cancelado = false) {
  const [state, setState] = useState({logo: "", assinatura: "", loading: true, error: ""});
  useEffect(() => {
    const controller = new AbortController();
    setState({logo: "", assinatura: "", loading: true, error: ""});
    const assinaturaConfigurada = !cancelado && Boolean(assinatura || assinaturaAtual);
    Promise.all([
      imagemDataUrl([logo, logoAtual, "/api/public/organization-logo", "/logo-wisdom.png"], controller.signal),
      assinaturaConfigurada ? imagemDataUrl([assinatura, assinaturaAtual], controller.signal) : Promise.resolve("")
    ]).then(([l, a]) => {
      if (controller.signal.aborted) return;
      const errors = [];
      if (!l) errors.push("Não foi possível carregar a logomarca institucional.");
      if (assinaturaConfigurada && !a) errors.push("Não foi possível carregar a assinatura institucional cadastrada.");
      setState({logo: l, assinatura: a, loading: false, error: errors.join(" ")});
    }).catch(() => {
      if (!controller.signal.aborted) setState({logo: "", assinatura: "", loading: false, error: "Falha ao carregar as imagens institucionais."});
    });
    return () => controller.abort();
  }, [logo, assinatura, logoAtual, assinaturaAtual, cancelado]);
  return state;
}

export function nomeDocumento(nome: string, tipo: "CONTRATO" | "ADITIVO", numero?: number) {
  const aluno = (nome || "ESTAGIARIO").normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 125).toLocaleUpperCase("pt-BR") || "ESTAGIARIO";
  return `${aluno} - ${tipo}${tipo === "ADITIVO" ? " " + String(numero || 1).padStart(2,"0") : ""}.pdf`;
}

// Render only the two paper elements in an isolated document. No shell,
// toolbar, Tailwind or global app CSS is copied into the exported PDF.
export async function gerarDocumentoPdf(root: HTMLElement, filename: string, mode: "download" | "print") {
  const pages = Array.from(root.querySelectorAll<HTMLElement>(".contract-paper, .aditivo-paper"));
  if (!pages.length) throw new Error("Nenhuma página do documento encontrada.");
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const frame = document.createElement("iframe");
  frame.title = "Preparação do documento";
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", left: "-10000px", top: "0", width: "820px", height: "1200px", border: "0", pointerEvents: "none" });
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    if (!doc) throw new Error("Não foi possível preparar o documento.");
    doc.open();
    doc.write("<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'></head><body></body></html>");
    doc.close();
    for (const style of root.querySelectorAll("style")) doc.head.appendChild(doc.importNode(style, true));
    const reset = doc.createElement("style");
    reset.textContent = "html,body{margin:0;padding:0;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#000} *{box-sizing:border-box} .contract-paper,.aditivo-paper{margin:0!important;box-shadow:none!important;width:210mm!important;min-height:297mm!important;height:auto!important;max-height:none!important;overflow:visible!important;background:#fff!important;color:#000!important} img{display:block;max-width:100%} p{margin-top:0} table{border-collapse:collapse}";
    doc.head.appendChild(reset);
    const pdf = new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
    pdf.setProperties({title:filename.replace(/\.pdf$/i,""),author:"RH Wisdom"});
    for (const [i, page] of pages.entries()) {
      const clone = doc.importNode(page, true);
      doc.body.replaceChildren(clone);
      await Promise.all(Array.from(clone.querySelectorAll("img")).map(async (image) => {
        if (!image.getAttribute("src")) throw new Error("Imagem institucional ausente.");
        await image.decode();
        if (!image.naturalWidth) throw new Error("Imagem institucional não carregada.");
      }));
      await doc.fonts.ready;
      const width = Math.ceil(clone.getBoundingClientRect().width);
      const height = Math.ceil(Math.max(clone.getBoundingClientRect().height, clone.scrollHeight));
      const canvas = await html2canvas(clone, {scale: 2.5, backgroundColor:"#ffffff", logging:false, useCORS:true, allowTaint:false, width, height, windowWidth:width, windowHeight:height, scrollX:0, scrollY:0});
      // Preserve the aspect ratio even if unusually long cadastral fields
      // cause the paper to grow. Never crop or stretch the page.
      const factor = Math.min(210 / canvas.width, 297 / canvas.height);
      const w = canvas.width * factor, h = canvas.height * factor;
      if (i) pdf.addPage("a4", "portrait");
      pdf.addImage(canvas.toDataURL("image/jpeg",0.98),"JPEG",(210-w)/2,0,w,h);
    }
    if (mode === "download") { pdf.save(filename); return; }
    const url = URL.createObjectURL(pdf.output("blob"));
    const printFrame = document.createElement("iframe");
    printFrame.title = filename;
    Object.assign(printFrame.style,{position:"fixed",right:"0",bottom:"0",width:"1px",height:"1px",border:"0"});
    printFrame.onload = () => { try { printFrame.contentWindow?.focus(); printFrame.contentWindow?.print(); } catch { window.open(url,"_blank"); } };
    printFrame.src = url;
    document.body.appendChild(printFrame);
    window.setTimeout(() => {printFrame.remove(); URL.revokeObjectURL(url);},120000);
  } finally { frame.remove(); }
}
