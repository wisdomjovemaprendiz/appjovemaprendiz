const small = ["zero","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","quatorze","quinze","dez"+"esseis","dez"+"essete","dezoito","dezenove"];
const tens=['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
const hundreds=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
function triple(n:number):string {
  if(n===100)return 'cem';
  if(n<20)return small[n];
  if(n<100)return tens[Math.floor(n/10)]+(n%10?' e '+small[n%10]:'');
  return hundreds[Math.floor(n/100)]+(n%100?' e '+triple(n%100):'');
}
export function numeroPorExtenso(n:number):string {
  if(!Number.isSafeInteger(n)||n<0||n>9999999999)return '';
  if(n<1000)return triple(n);
  const groups=[{v:1000000000,s:'bilhão',p:'bilhões'},{v:1000000,s:'milhão',p:'milhões'},{v:1000,s:'mil',p:'mil'}];
  for(const g of groups){if(n>=g.v){const q=Math.floor(n/g.v),r=n%g.v;const a=g.v===1000&&q===1?'mil':numeroPorExtenso(q)+' '+(q===1?g.s:g.p);return a+(r?((r<100||r%100===0&&r<1000)?' e ':' ')+numeroPorExtenso(r):'');}}
  return '';
}
export function bolsaPorExtenso(value:string):string {
  const m=value.trim().match(/^(\d{1,10})(?:[.,](\d{1,2}))?$/);
  if(!m)return '';
  const reais=Number(m[1]),centavos=Number((m[2]||'').padEnd(2,'0'));
  const r=numeroPorExtenso(reais)+(reais===1?' real':reais>=1000000&&reais%1000000===0?' de reais':' reais');
  const c=numeroPorExtenso(centavos)+(centavos===1?' centavo':' centavos');
  return reais&&centavos?r+' e '+c:centavos?c:r;
}
export function dataValida(s:string|null|undefined):boolean {
  if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
  const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
function iso(d:Date){return d.toISOString().slice(0,10);}
function plusDays(s:string,n:number){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d);}
function plusMonths(s:string,n:number){const d=new Date(s+'T00:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(d);last.setUTCMonth(last.getUTCMonth()+1,0);d.setUTCDate(Math.min(day,last.getUTCDate()));return iso(d);}
export function diaSeguinte(s:string|null|undefined):string {return dataValida(s)?plusDays(s!,1):'';}
export function hojeBahia():string {const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>parts.find(p=>p.type===t)?.value).join('-');}
export function prazoPorExtenso(start:string,end:string):string {
  if(!dataValida(start)||!dataValida(end)||end<start)return '';
  const exclusive=plusDays(end,1),a=new Date(start+'T00:00:00Z'),b=new Date(exclusive+'T00:00:00Z');
  let months=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();
  while(months>0&&plusMonths(start,months)>exclusive)months--;
  const days=Math.round((b.getTime()-new Date(plusMonths(start,months)+'T00:00:00Z').getTime())/86400000);
  const parts=[];if(months)parts.push(numeroPorExtenso(months)+(months===1?' mês':' meses'));if(days)parts.push(numeroPorExtenso(days)+(days===1?' dia':' dias'));return parts.join(' e ');
}
export function sugerirFim(start:string,originalStart:string|null,months=6):string {
  if(!dataValida(start)||!dataValida(originalStart))return '';
  const max=plusDays(plusMonths(originalStart!,24),-1),target=plusDays(plusMonths(start,months),-1);return max<start?'':target>max?max:target;
}
export type AditivoVigencia={contract_id:string;numero:number;data_inicio:string;data_fim:string;status:string};
export function vigenciaEfetiva(id:string,original:string|null,status:string,aditivos:readonly AditivoVigencia[]){
  let fim=original,numero=0;
  if(!dataValida(fim)||!['assinado','vencido'].includes(status))return {fim,numero};
  const signed=aditivos.filter(a=>a.contract_id===id&&a.status==='assinado').sort((a,b)=>a.numero-b.numero);
  for(const a of signed){if(dataValida(a.data_inicio)&&dataValida(a.data_fim)&&a.data_inicio===diaSeguinte(fim)&&a.data_fim>=a.data_inicio){fim=a.data_fim;numero=a.numero;}}
  return {fim,numero};
}
export function contratoVencido(status:string,fim:string|null,renovado:boolean):boolean {
  if(['cancelado','encerrado'].includes(status))return false;
  return (status==='vencido'&&!renovado)||Boolean(dataValida(fim)&&fim!<hojeBahia());
}
