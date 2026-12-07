// The only outbound requests are HTTPS queries to the two named providers.
// A pasted address never becomes a fetch target. No query is scheduled on input.
import {distinct,hostname,normalize} from './model.mjs';

export function publicHost(input){
  const name=hostname(input);
  return !name||/(^|\.)(?:local|localhost|internal|lan|home|arpa|onion|test|invalid|example|\d+)$/.test(name)?'':name;
}

export function publicAddress(raw,type){
  if(typeof raw!=='string')return '';
  if(type===1){
    const parts=raw.split('.');
    if(parts.length!==4||parts.some(v=>!/^\d{1,3}$/.test(v)||String(+v)!==v||+v>255))return '';
    const [a,b,c]=parts.map(Number);
    if([0,10,127].includes(a)||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||
      (a===172&&b>=16&&b<=31)||(a===192&&(b===168||(b===0&&[0,2].includes(c))||(b===88&&c===99)))||
      (a===198&&([18,19].includes(b)||(b===51&&c===100)))||(a===203&&b===0&&c===113))return '';
    return raw;
  }
  if(type!==28||!/^([23][\da-f]{3}):[\da-f:]+$/i.test(raw))return '';
  try{
    const ip=new URL('https://['+raw+']/').hostname.slice(1,-1);
    return /^(?:2001:(?:db8|[0-9a-f]{1,2}|1[0-9a-f]{2}):|3ff[0-f]:)/.test(ip)?'':ip;
  }catch{return '';}
}

export const dnsUrl=(name,type)=>'https://dns.google/resolve?'+new URLSearchParams({name,type,edns_client_subnet:'0.0.0.0/0'});
const ripe=(kind,resource)=>'https://stat.ripe.net/data/'+kind+'/data.json?'+new URLSearchParams({resource});
async function read(url,signal){
  const controller=new AbortController(),abort=()=>controller.abort();
  if(signal?.aborted)return null;
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,8500);
  try{
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:controller.signal});
    return r.ok?await r.json():null;
  }catch{return null;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}

export async function lookup(input,signal,progress=()=>{}){
  const domain=publicHost(input);
  if(!domain)throw Error('Enter a public web name such as example.ca.');
  const queries=await Promise.all([['A',1],['AAAA',28]].map(async ([type,code])=>{
    const source=dnsUrl(domain,type),d=await read(source,signal);
    const answers=d?.Status===0&&!d.TC&&Array.isArray(d.Answer)?d.Answer:[];
    const ips=distinct(answers.filter(r=>r?.type===code).map(r=>publicAddress(r.data,code)).filter(Boolean));
    const aliases=answers.filter(r=>r?.type===5&&typeof r.data==='string').map(r=>r.data.replace(/\.$/,''));
    const status=d?.TC?null:d?.Status??null;
    const label=ips.length?ips.length+' public':status===3?'Name not found':status===0?'No public address':'Lookup unavailable';
    return [type,{source,status,label,ips,aliases}];
  }));
  const dns=Object.fromEntries(queries);
  const ips=distinct(queries.flatMap(([,r])=>r.ips));
  if(!ips.length){
    if(queries.every(([,r])=>r.status===3))throw Error('Google DNS could not find this name. Check the spelling or try the www version.');
    if(queries.some(([,r])=>r.status!==0))throw Error('The DNS check was incomplete and returned no public addresses. Retry or compare resolvers in DNS Lens.');
    throw Error('No public web address was returned. Try the exact host used by the website, including www if applicable.');
  }
  progress('Found '+ips.length+' public '+(ips.length===1?'address':'addresses')+'. Checking their networks…');
  const addresses=ips.map(ip=>({ip,prefix:null,asns:[],source:ripe('network-info',ip)}));
  // Keep direct RIPEstat load bounded, even for large round-robin responses.
  const queue=addresses.slice(0,12);
  async function worker(){
    while(queue.length){
      const a=queue.shift(),d=(await read(a.source,signal))?.data;
      if(typeof d?.prefix==='string'&&/^[\da-f:.]+\/\d{1,3}$/i.test(d.prefix))a.prefix=d.prefix;
      if(Array.isArray(d?.asns))a.asns=distinct(d.asns.map(String).filter(v=>/^\d{1,10}$/.test(v)));
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  const ids=distinct(addresses.flatMap(a=>a.asns));
  const networks=await Promise.all(ids.map(async (id,i)=>{
    const name=i<6?(await read(ripe('as-overview','AS'+id),signal))?.data?.holder:null;
    return 'AS'+id+(typeof name==='string'&&name?' · '+name:'');
  }));
  return normalize({live:new Date().toISOString(),domain,dns,addresses,networks,countries:[],country_group:'Unknown or incomplete',
    aliases:distinct(queries.flatMap(([,r])=>r.aliases)),limited:addresses.length>12});
}
