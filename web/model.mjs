import {counts} from './shared.mjs';

export const geography=['Canada only','Canada and abroad','Outside Canada only','Unknown or incomplete'];
export const phases=['Origin ASN changed','Country estimate changed','Address changed','Rank changed','No measured change','New to sample'];
export const distinct=values=>[...new Set(values)].sort();
export const percent=(n,total)=>total ? (100*n/total).toFixed(1)+'%' : '—';
export function normalize(r) {
  const addresses=r.addresses || [];
  const ips=distinct(addresses.map(a=>a.ip));
  const asns=distinct(addresses.flatMap(a=>a.asns || []).map(String));
  const prefixes=distinct(addresses.map(a=>a.prefix).filter(Boolean));
  const dnsFailed=['A','AAAA'].some(key=>r.dns?.[key]?.status!==0);
  const ipv6=addresses.some(a=>a.family===6)?'Yes':r.dns?.AAAA?.status===0?'No answer':'Lookup unsuccessful';
  const country_group=dnsFailed ? 'Unknown or incomplete' : r.country_group;
  return {...r,ips,asns,prefixes,ipv6,country_group,groups:r.groups || ['Tranco sample'],
    dns_status:dnsFailed?'Incomplete DNS':r.dns_status,
    origins:asns.length>1?'Multiple origins':asns.length?'One known origin':'No known origin',
    countries:distinct([...r.countries,...(country_group==='Unknown or incomplete'?['Unknown']:[])])};
}
export function differences(now,then) {
  if(!then)return ['New to sample'];
  const changes=[];
  const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
  if(different(now.asns,then.asns))changes.push(phases[0]);
  if(different(now.countries,then.countries)||now.country_group!==then.country_group)changes.push(phases[1]);
  if(different(now.ips,then.ips))changes.push(phases[2]);
  if(now.rank!==then.rank)changes.push(phases[3]);
  return changes.length?changes:[phases[4]];
}
export function compare(current,earlier) {
  const old=new Map(earlier.map(r=>[r.domain,r]));
  const names=new Set(current.map(r=>r.domain));
  return {rows:current.map(r=>({...r,changes: differences(r,old.get(r.domain)),before:old.get(r.domain)})),
    absent:earlier.filter(r=>!names.has(r.domain))};
}
export function cohorts(rows){
  return counts(rows,'groups').map(({label,value})=>{
    const group=rows.filter(r=>r.groups.includes(label));
    return {label,value,parts:geography.map(key=>group.filter(r=>r.country_group===key).length),
      ipv6:group.filter(r=>r.ipv6==='Yes').length};
  });
}
export function analyse(rows){
  const total=rows.length;
  return {metrics:[
    {label:'Matching names',value:total,note:'Counted once across groups'},
    {label:'Canada only',value:percent(rows.filter(r=>r.country_group==='Canada only').length,total),note:'All observed address estimates in Canada'},
    {label:'IPv6 answers',value:percent(rows.filter(r=>r.ipv6==='Yes').length,total),note:'AAAA present in this capture'},
    {label:'Distinct origin ASNs',value:new Set(rows.flatMap(r=>r.asns || [])).size,note:'Known network numbers'}
  ],panels:[{title:'Address geography',items:counts(rows,'country_group')},
    {title:'Origin networks',items:counts(rows,'networks')} ]};
}

// A shared address is a stronger match than a common routed block or network.
// Match each independently because a lookup can be incomplete.
export const levels=['ips','prefixes','asns'];
export function overlap(a,b){
  return Object.fromEntries(levels.map(k=>[k,a[k].filter(v=>v!=='Unknown'&&b[k].includes(v))]));
}
export function neighbours(rows,a){
  return rows.filter(r=>r.domain!==a.domain).map(r=>({r,match:overlap(a,r)}))
    .filter(x=>levels.some(k=>x.match[k].length))
    .sort((x,y)=>y.match.ips.length-x.match.ips.length||y.match.prefixes.length-x.match.prefixes.length||
      y.match.asns.length-x.match.asns.length||x.r.domain.localeCompare(y.r.domain));
}
export const aliases={
 'tol.ca':'Township of Langley','langleycity.ca':'City of Langley','utoronto.ca':'University of Toronto',
 'iqaluit.ca':'City of Iqaluit','cra-arc.gc.ca':'Canada Revenue Agency CRA',
 'ubc.ca':'University of British Columbia','sfu.ca':'Simon Fraser University',
 'dal.ca':'Dalhousie University','smu.ca':'Saint Mary’s University',
 'revenuquebec.ca':'Revenu Québec','gov.bc.ca':'British Columbia','vcn.bc.ca':'Vancouver Community Network',
 'chebucto.ns.ca':'Chebucto Community Net','bankofcanada.ca':'Bank of Canada',
 'gc.ca':'Government of Canada','cbc.ca':'Canadian Broadcasting Corporation','cira.ca':'Canadian Internet Registration Authority',
 'gov.mb.ca':'Manitoba','gov.nt.ca':'Northwest Territories','gov.nu.ca':'Nunavut',
 'gov.nl.ca':'Newfoundland and Labrador','gnb.ca':'New Brunswick','novascotia.ca':'Nova Scotia',
 'princeedwardisland.ca':'Prince Edward Island PEI','senecapolytechnic.ca':'Seneca Polytechnic',
 'uvic.ca':'University of Victoria','ualberta.ca':'University of Alberta','usask.ca':'University of Saskatchewan',
 'umanitoba.ca':'University of Manitoba','mcgill.ca':'McGill University','unb.ca':'University of New Brunswick',
 'upei.ca':'University of Prince Edward Island','mun.ca':'Memorial University of Newfoundland',
 'vanix.ca':'Vancouver Internet Exchange','torix.ca':'Toronto Internet Exchange','ctvnews.ca':'CTV News'
};
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export function hostname(input){
  const raw=input.trim();
  if(!raw||raw.includes('\\')||/^[^/]*@/.test(raw))return '';
  try{
    const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
    const name=u.hostname.replace(/\.$/,'');
    return !u.username&&!u.password&&name.length<=253&&name.includes('.')&&
      name.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))?name:'';
  }catch{return '';}
}
export function suggest(rows,input){
  const host=hostname(input),q=host||fold(input);
  if(!q)return [];
  const words=q.split(/\s+/);
  return rows.map(r=>{
    const name=r.domain,desc=fold(aliases[name]||'');
    const score=name===q?0:name===q.replace(/^www\./,'')?1:name.startsWith(q)?2:
      words.every(w=>(name+' '+desc).includes(w))?3:4;
    return {name,score};
  }).filter(x=>x.score<4).sort((x,y)=>x.score-y.score||x.name.localeCompare(y.name)).map(x=>x.name);
}
