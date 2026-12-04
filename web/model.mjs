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
