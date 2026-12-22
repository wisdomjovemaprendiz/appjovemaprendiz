"use server";
import {requireRhMaster} from '@/lib/supabase/server-auth';
import {getAditivo} from '@/data/rh/aditivos.data';
import {getSupabaseAdminClient} from '@/lib/supabase/server';
import {registrarAuditoria} from '@/lib/audit/server';
export async function autorizarAssinaturaAditivo(id:string){
 const auth=await requireRhMaster();if(!auth.ok||auth.profile?.must_change_password)return {ok:false,message:'Somente RH master pode autorizar a assinatura institucional.'};
 const {data}=await getAditivo(id);const db=getSupabaseAdminClient();if(!db||!data||data.status==='cancelado')return {ok:false,message:'Aditivo indisponível.'};
 const url=data.dados_documento.agente.assinatura_url;if(!url)return {ok:false,message:'O documento não possui assinatura institucional cadastrada na sua cópia histórica.'};
 const audit=await registrarAuditoria(db,{acao:'autorizou_assinatura_aditivo',tabela:'internship_contract_addenda',entity_type:'aditivo',entity_id:id,motivo:'Autorização expressa do RH master para inclusão da assinatura institucional na impressão.'});
 if(audit.error)return {ok:false,message:'Não foi possível registrar a autorização.'};return {ok:true,url,message:'Assinatura institucional autorizada para esta visualização.'};
}
