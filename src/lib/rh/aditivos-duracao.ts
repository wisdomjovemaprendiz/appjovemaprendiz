import type {SupabaseClient} from '@supabase/supabase-js';
import {dataValida} from '@/lib/rh/aditivos-calculos';
type Periodo={data_inicio:string;data_fim:string};
export function diasAcumulados(periodos:Periodo[]){
 const day=86400000;const rows=periodos.map(p=>{if(!dataValida(p.data_inicio)||!dataValida(p.data_fim)||p.data_fim<p.data_inicio)throw Error('Vigência histórica inválida.');return [Date.parse(p.data_inicio)/day,Date.parse(p.data_fim)/day];}).sort((a,b)=>a[0]-b[0]);
 let total=0,start=0,end=Number.NEGATIVE_INFINITY;for(const [a,b] of rows){if(a>end+1){if(end>=start)total+=end-start+1;start=a;end=b;}else end=Math.max(end,b);}return total+(end>=start?end-start+1:0);
}
export async function verificarDuracao(db:SupabaseClient,student:string,company:string,proposta:Periodo){
 const periods:Periodo[]=[proposta];let offset=0;const ids:string[]=[];
 for(;;){const {data,error}=await db.from('internship_contracts').select('id,data_inicio,data_fim,status').eq('student_id',student).eq('company_id',company).in('status',['assinado','vencido','encerrado','gerado','enviado']).order('id').range(offset,offset+199);if(error)throw Error('Não foi possível conferir os contratos anteriores.');if(!data?.length)break;for(const c of data){ids.push(c.id);periods.push(c);}offset+=data.length;}
 for(let i=0;i<ids.length;i+=100){let offset=0;for(;;){const {data,error}=await db.from('internship_contract_addenda').select('data_inicio,data_fim').in('contract_id',ids.slice(i,i+100)).eq('status','assinado').order('id').range(offset,offset+199);if(error)throw Error('Não foi possível conferir os aditivos anteriores.');if(!data?.length)break;periods.push(...data);offset+=data.length;}}
 const start=periods.map(p=>p.data_inicio).sort()[0];if(!dataValida(start))throw Error('Histórico incompleto.');const anniversary=new Date(start+'T00:00:00Z');anniversary.setUTCFullYear(anniversary.getUTCFullYear()+2);const limit=Math.round((anniversary.getTime()-Date.parse(start))/86400000);
 return diasAcumulados(periods)<=limit;
}
