"use client";
import type { AditivoItem } from "@/types/aditivo";
import { DocumentoToolbar } from "./DocumentoToolbar";
import { nomeDocumento, useDocumentoAssets } from "./documento-pdf";

function br(s:string){return s ? s.slice(0,10).split("-").reverse().join("/") : "";}
function ext(s:string){return new Intl.DateTimeFormat("pt-BR",{dateStyle:"long",timeZone:"UTC"}).format(new Date(s+"T12:00:00Z"));}
function Field({label,value}:{label:string;value?:string|null}){return <span><strong>{label}: </strong>{value||"________________"}</span>}
function Header({title,logo}:{title:string;logo:string}) {
 return <div className="aditivo-header"><h1>{title}</h1>{logo?<img src={logo} alt="Logomarca Wisdom"/>:<div/>}</div>;
}
const styles = `
 .aditivo-print-root{min-height:100vh;background:#e5e7eb;padding:24px;overflow-x:auto;color:#000}
 .aditivo-paper{box-sizing:border-box;width:210mm;min-height:297mm;margin:0 auto 18px;background:#fff;padding:14mm 15mm;color:#000;font:10.5pt/1.25 Arial,Helvetica,sans-serif;box-shadow:0 8px 30px rgba(15,23,42,.18);overflow-wrap:break-word}
 .aditivo-header{display:grid;grid-template-columns:minmax(0,1fr) 52mm;gap:7mm;align-items:center;margin-bottom:6mm;min-height:22mm}
 .aditivo-header h1{font-size:14pt;font-weight:700;line-height:1.13;margin:0;text-align:left}
 .aditivo-header img{display:block;width:52mm;max-height:25mm;object-fit:contain;justify-self:end}
 .aditivo-paper p{margin:0 0 1.4mm;line-height:inherit;text-align:left}
 .aditivo-block{margin:3.4mm 0 4mm}
 .aditivo-block p{margin:0 0 1.15mm}
 .aditivo-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1.15mm 5mm;align-items:start;margin-bottom:1.15mm}
 .aditivo-grid span{min-width:0}
 .aditivo-grid .aditivo-full{grid-column:1/-1}
 .aditivo-paper h2{font-size:10.7pt;font-weight:700;line-height:1.15;margin:3mm 0 1mm;break-after:avoid}
 .aditivo-clauses p{text-align:justify;margin:0 0 1.8mm}
 .aditivo-warning{font-weight:700;color:#b91c1c;text-align:center!important}
 .aditivo-signatures .aditivo-header{margin-bottom:7mm}
 .aditivo-paper table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:7mm;font-size:10pt}
 .aditivo-paper td{box-sizing:border-box;width:50%;border:1px solid #333;padding:3mm;vertical-align:top;min-height:28mm}
 .aditivo-paper td strong{font-weight:700}
 .aditivo-sign-space{height:17mm;display:flex;align-items:flex-end;justify-content:center}
 .aditivo-sign-space img{display:block;max-width:42mm;max-height:16mm;object-fit:contain}
 .aditivo-sign-line{border-top:1px solid #444;padding-top:1.5mm;margin-bottom:1.5mm}
 .aditivo-paper .aditivo-date{margin-top:5mm}
 @media print{@page{size:A4;margin:0}html,body{margin:0!important;padding:0!important;background:#fff!important}.aditivo-print-root{padding:0!important;background:#fff!important;overflow:visible!important}.documento-toolbar{display:none!important}.aditivo-paper{margin:0!important;box-shadow:none!important;break-after:page;page-break-after:always}.aditivo-paper:last-child{break-after:auto;page-break-after:auto}}
`;
export function AditivoPrintClient({item,logoAtual,assinaturaAtual}:{item:AditivoItem;logoAtual?:string|null;assinaturaAtual?:string|null}){
 const d=item.dados_documento;
 const assets=useDocumentoAssets(d.agente.logo_url,d.agente.assinatura_url,logoAtual,assinaturaAtual,item.status==="cancelado");
 const bolsa=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(item.bolsa_auxilio);
 const title=`${item.numero}º TERMO ADITIVO AO TERMO DE COMPROMISSO DE ESTÁGIO (TCE)`;
 const filename=nomeDocumento(d.estagiario.nome,"ADITIVO",item.numero);
 return <div id="aditivo-documento" className="aditivo-print-root">
  <style>{styles}</style>
  <DocumentoToolbar rootId="aditivo-documento" filename={filename} loading={assets.loading} error={assets.error}/>
  <section className="aditivo-paper">
   <Header title={title} logo={assets.logo}/>
   {item.status==="cancelado"&&<p className="aditivo-warning">DOCUMENTO CANCELADO</p>}
   <p>Pelo presente instrumento, as partes abaixo qualificadas:</p>
   <div className="aditivo-block">
    <p><Field label="Instituição de Ensino" value={d.instituicao.nome}/></p>
    <div className="aditivo-grid"><Field label="Endereço" value={d.instituicao.endereco}/><Field label="Bairro" value={d.instituicao.bairro}/><Field label="CNPJ/MF" value={d.instituicao.cnpj}/><Field label="Inscrição Estadual" value={d.instituicao.inscricao_estadual}/></div>
   </div>
   <div className="aditivo-block">
    <p><Field label="Concedente" value={d.empresa.razao_social}/></p>
    <p><Field label="Endereço" value={d.empresa.endereco}/></p>
    <div className="aditivo-grid"><Field label="Cidade" value={d.empresa.cidade}/><Field label="Estado" value={d.empresa.estado}/></div>
    <p><Field label="Ramo de atuação" value={d.empresa.ramo_atuacao}/></p>
    <div className="aditivo-grid"><Field label="CNPJ/MF" value={d.empresa.cnpj}/><Field label="Cargo" value={d.empresa.cargo}/><Field label="Representante legal" value={d.empresa.representante}/><Field label="Tel." value={d.empresa.telefone}/></div>
    <p><Field label="E-mail" value={d.empresa.email}/></p>
   </div>
   <div className="aditivo-block">
    <p><Field label="Estagiário" value={d.estagiario.nome}/></p>
    <div className="aditivo-grid"><Field label="Data de nascimento" value={d.estagiario.data_nascimento}/><Field label="Telefone" value={d.estagiario.telefone}/><Field label="CPF" value={d.estagiario.cpf}/><Field label="CEP" value={d.estagiario.cep}/></div>
    <p><Field label="Endereço" value={d.estagiario.endereco}/></p>
    <div className="aditivo-grid"><Field label="Bairro" value={d.estagiario.bairro}/><Field label="Curso" value={d.estagiario.curso}/><Field label="Período de aula" value={d.estagiario.periodo_aula}/><Field label="Nível" value={d.estagiario.nivel}/></div>
   </div>
   <div className="aditivo-clauses">
    <p>Decidem, de comum acordo, firmar o presente <strong>Termo Aditivo de Renovação</strong>, mediante as seguintes cláusulas:</p>
    <h2>CLÁUSULA PRIMEIRA – DO OBJETO</h2><p>Este termo tem por objeto renovar/prorrogar a vigência do Termo de Compromisso de Estágio original, firmado em {br(item.data_assinatura_original)}, que se encerraria em {d.estagio.data_fim}.</p>
    <h2>CLÁUSULA SEGUNDA – DO NOVO PRAZO</h2><p>O período de estágio fica prorrogado por mais <strong>{item.prazo_extenso}</strong>, com início em <strong>{br(item.data_inicio)}</strong> e término previsto para <strong>{br(item.data_fim)}</strong>, não excedendo o limite de 2 anos (exceto se pessoa com deficiência).</p>
    <h2>CLÁUSULA TERCEIRA – DA BOLSA-AUXÍLIO</h2><p>A partir de {br(item.data_inicio_bolsa)}, a bolsa-auxílio passa a ser de <strong>{bolsa} ({item.bolsa_auxilio_extenso})</strong>.</p>
    <h2>CLÁUSULA QUARTA – DO SEGURO</h2><p>O estagiário permanecerá coberto pela Apólice de Seguro Contra Acidentes Pessoais nº <strong>{item.apolice_numero}</strong>, da Seguradora <strong>{item.seguradora}</strong>, durante a vigência deste termo.</p>
    <h2>CLÁUSULA QUINTA – DAS DISPOSIÇÕES GERAIS</h2><p>Permanecem inalteradas as demais cláusulas e condições do Termo de Compromisso de Estágio original, incluindo as atividades a serem desenvolvidas e o horário, que não tenham sido alteradas por este instrumento.</p>
   </div>
  </section>
  <section className="aditivo-paper aditivo-signatures">
   <Header title={`${item.numero}º TERMO ADITIVO – ASSINATURAS`} logo={assets.logo}/>
   {item.status==="cancelado"&&<p className="aditivo-warning">DOCUMENTO CANCELADO</p>}
   <p>Por estarem de inteiro e comum acordo, as partes assinam o presente termo em 03 (três) vias de igual teor e forma.</p>
   <p className="aditivo-date">{d.estagio.cidade_assinatura}, {ext(item.data_emissao)}.</p>
   <table><tbody>
    <tr><td><strong>CONCEDENTE</strong><div className="aditivo-sign-space"/><div className="aditivo-sign-line">Assinatura</div>{d.empresa.representante}<br/><strong>CNPJ:</strong> {d.empresa.cnpj}</td><td><strong>INSTITUIÇÃO DE ENSINO</strong><div className="aditivo-sign-space"/><div className="aditivo-sign-line">Assinatura</div>{d.instituicao.nome}</td></tr>
    <tr><td><strong>ESTAGIÁRIO</strong><div className="aditivo-sign-space"/><div className="aditivo-sign-line">Assinatura</div>{d.estagiario.nome}<br/><strong>CPF:</strong> {d.estagiario.cpf}</td><td><strong>RESPONSÁVEL DO ALUNO (MENOR DE 18 ANOS)</strong><div className="aditivo-sign-space"/><div className="aditivo-sign-line">Assinatura, quando aplicável</div></td></tr>
    <tr><td><strong>AGENTE DE INTEGRAÇÃO</strong><div className="aditivo-sign-space">{assets.assinatura&&<img src={assets.assinatura} alt="Assinatura institucional"/>}</div><div className="aditivo-sign-line">Assinatura</div>{d.agente.razao_social}<br/><strong>CNPJ:</strong> {d.agente.cnpj}</td><td/></tr>
   </tbody></table>
  </section>
 </div>;
}
