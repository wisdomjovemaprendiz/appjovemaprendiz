import { NextResponse } from 'next/server';
import { getCurrentProfile,isRhRole } from '@/lib/supabase/server-auth';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { uploadDocumentToAppsScriptDrive } from '@/lib/apps-script/apps-script-drive.service';
import { registrarAuditoria } from '@/lib/audit/server';
import { randomUUID } from 'node:crypto';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const category='aditivo_assinado';
const fail=(message:string,status=400)=>NextResponse.json({ok:false,message},{status,headers:{'Cache-Control':'no-store'}});
async function context(id:string){
 const {user,profile}=await getCurrentProfile();
 if(!user||!profile||profile.status!=='ativo'||profile.must_change_password||!isRhRole(profile.role))return null;
 const db=getSupabaseAdminClient();if(!db)return null;
 const {data,error}=await db.from('internship_contract_addenda').select('id,contract_id,numero,status').eq('id',id).maybeSingle();
 if(error||!data)return null;return {db,a:data,user};
}
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 try{const {id}=await params;const c=await context(id);if(!c)return fail('Acesso não autorizado ou aditivo indisponível.',403);
 const doc=new URL(req.url).searchParams.get('documento');
 let q=c.db.from('documents').select('id,original_name,file_size,drive_file_id').eq('entity_type','contrato').eq('entity_id',c.a.contract_id).eq('category',category).eq('status','ativo').contains('metadata',{aditivo_id:id});
 if(!doc){const {data,error}=await q.order('id');if(error)return fail('Falha ao consultar anexos.',500);return NextResponse.json({ok:true,files:(data||[]).map(x=>({id:x.id,nome:x.original_name,tamanho:x.file_size}))},{headers:{'Cache-Control':'no-store'}});}
 const {data,error}=await q.eq('id',doc).maybeSingle();if(error||!data?.drive_file_id)return fail('Anexo indisponível.',404);
 const url=process.env.GOOGLE_APPS_SCRIPT_UPLOAD_URL,secret=process.env.GOOGLE_APPS_SCRIPT_SECRET;if(!url||!secret)return fail('Drive não configurado.',503);
 const response=await fetch(url,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,action:'getFileBase64',fileId:data.drive_file_id})});
 const result=await response.json();if(!response.ok||!result.ok||!result.file?.base64||result.file.mimeType!=='application/pdf')return fail('Não foi possível recuperar o PDF.',502);
 const buffer=Buffer.from(result.file.base64,'base64');if(buffer.subarray(0,5).toString()!=='%PDF-')return fail('PDF inválido.',415);
 return new NextResponse(new Uint8Array(buffer),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="aditivo-assinado.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return fail('Não foi possível consultar o documento.',500);}
}
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
 try{const {id}=await params;const c=await context(id);if(!c)return fail('Acesso não autorizado.',403);
 if(c.a.status==='cancelado')return fail('Aditivo cancelado.');
 const form=await req.formData();const file=form.get('arquivo');if(!(file instanceof File)||file.type!=='application/pdf'||file.size<5||file.size>4*1024*1024)return fail('Selecione um PDF de até 4 MB.');
 const buffer=Buffer.from(await file.arrayBuffer());if(buffer.subarray(0,5).toString()!=='%PDF-')return fail('Arquivo PDF inválido.');
 const name=`ADITIVO-${c.a.numero}-${randomUUID()}.pdf`;
 const uploaded=await uploadDocumentToAppsScriptDrive({buffer,fileName:name,mimeType:'application/pdf',entityType:'contrato',entityId:c.a.contract_id,category,entityTypeFolderName:'CONTRATOS',entityFolderName:`CONTRATO-${c.a.contract_id}`,categoryFolderName:`ADITIVO-${c.a.numero}`});
 const f=uploaded.file;if(!f?.id)return fail('Drive não retornou o identificador.',502);
 const {data,error}=await c.db.from('documents').insert({entity_type:'contrato',entity_id:c.a.contract_id,category,file_name:f.name||name,original_name:file.name.slice(0,200),mime_type:'application/pdf',file_size:file.size,storage_provider:'google_drive_apps_script',drive_file_id:f.id,drive_folder_id:f.folderId||null,drive_web_view_link:f.url||null,drive_web_content_link:f.url||null,status:'ativo',version:1,metadata:{aditivo_id:id,aditivo_numero:c.a.numero,uploaded_by:c.user.id,uploaded_at:new Date().toISOString(),category_label:'Aditivo assinado'}}).select('id').single();
 if(error)return fail('PDF enviado ao Drive, mas o registro falhou. Consulte o administrador antes de repetir. Referência: '+f.id,500);
 await registrarAuditoria(c.db,{acao:'anexou_aditivo_assinado',tabela:'documents',entity_type:'aditivo',entity_id:id,valor_novo:{document_id:data.id},motivo:'Recebimento do PDF assinado.'});
 return NextResponse.json({ok:true,message:'Anexo registrado. Confira as assinaturas antes de alterar o status.'});
 }catch{return fail('Falha ao enviar o anexo. Confira o histórico antes de repetir.',500);}
}
