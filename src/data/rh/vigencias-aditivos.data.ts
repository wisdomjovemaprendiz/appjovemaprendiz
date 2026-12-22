import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AditivoVigencia } from "@/lib/rh/aditivos-calculos";

export async function carregarAditivosAssinados(supabase:SupabaseClient):Promise<{data:AditivoVigencia[];error?:string}> {
  const rows:AditivoVigencia[]=[];
  const size=200;
  for(let offset=0;;){
    const {data,error}=await supabase.from("internship_contract_addenda")
      .select("contract_id,numero,data_inicio,data_fim,status")
      .eq("status","assinado").order("id",{ascending:true}).range(offset,offset+size-1);
    if(error)return {data:[],error:"Vigências dos aditivos: "+error.message};
    if(!data?.length)break;
    rows.push(...data as AditivoVigencia[]);
    offset+=data.length;
  }
  return {data:rows};
}
