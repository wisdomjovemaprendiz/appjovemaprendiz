import Link from "next/link";
import { getAditivo } from "@/data/rh/aditivos.data";
import { getConfiguracoesData } from "@/data/rh/configuracoes.data";
import { AditivoPrintClient } from "@/features/contratos/AditivoPrintClient";
export const dynamic = "force-dynamic";
export default async function AditivoPdfPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const result=await getAditivo(id);
 if(!result.data)return <section className="p-6"><h1 className="text-xl font-bold">Aditivo indisponível</h1><p>{result.errorMessage||"Documento não localizado."}</p><Link href="/rh/contratos">Voltar para contratos</Link></section>;
 const {data:{organization}}=await getConfiguracoesData();
 return <AditivoPrintClient item={result.data} logoAtual={organization.logo_url} assinaturaAtual={organization.assinatura_url}/>;
}
