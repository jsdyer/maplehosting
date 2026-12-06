import {drawPairs} from './pairs.mjs';
import config from './config.mjs';
import {counts,csv,filterRows,textValue} from './shared.mjs';
import {analyse,cohorts,compare,distinct,geography,normalize,percent,phases} from './model.mjs';

const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text??'',className:cls||''});
const link=(label,href)=>Object.assign(el('a',label),{href,referrerPolicy:'no-referrer'});
const button=(label,onclick)=>Object.assign(el('button',label),{type:'button',onclick});
const date=x=>x?.slice(0,16).replace('T',' ')+' UTC';
const cache=new Map();
const size=40;
let archive=[],capture,baseline,rows=[],absent=[],visible=[],page=0,version=0,selected='';
const facet=k=>$('f-'+k);
const params=()=>new URLSearchParams(location.hash.slice(1));
const snapshot=()=>$('snapshot').value;
const prior=()=>$('baseline').value;
const option=(s,key)=>Array.from(s.options).some(o=>o.value===key);
async function read(path){
  const r=await fetch('./'+path);
  if(!r.ok)throw Error('Capture unavailable');
  if(path.endsWith('.gz'))return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
  return r.json();
}
async function load(path){
  if(!cache.has(path))cache.set(path,read(path).then(d=>({...d,records:d.records.map(normalize)})).catch(e=>{cache.delete(path);throw e;}));
  return cache.get(path);
}
function view(domain=selected){
  const q=new URLSearchParams({snapshot:snapshot()});
  if(prior())q.set('baseline',prior());
  for(const id of ['query','sort',...config.facets.map(f=>'f-'+f.key)])if($(id).value)q.set(id,$(id).value);
  if(domain)q.set('name',domain);
  if(domain&&$('peer')?.value)q.set('peer',$('peer').value);
  return '#'+q;
}
function setFilter(key,value){
  facet(key).value=value;
  refresh();
  $('table-caption').scrollIntoView({block:'start'});
}
function heading(parent,title,note){
  parent.replaceChildren(el('h3',title));
  if(note)parent.append(el('p',note));
}
function groupChart(){
  const box=$('cohorts');
  heading(box,'How do the groups compare?','All filters except sample group apply here. Each name counts once per group. A university may also appear in the ranked sample.');
  const legend=el('div',null,'legend');
  geography.forEach((g,i)=>legend.append(el('span',g,'g'+i)));
  box.append(legend);
  const groupRows=filtered('groups');
  for(const g of cohorts(groupRows)){
    const line=el('div',null,'cohort');
    const pick=button(g.label,()=>setFilter('groups',g.label));
    pick.setAttribute('aria-pressed',String(facet('groups').value===g.label));
    const track=el('div',null,'stack');
    g.parts.forEach((n,i)=>{
      if(!n)return;
      const segment=el('span','','g'+i);
      segment.style.width=percent(n,g.value);
      segment.title=geography[i]+' · '+n+' of '+g.value;
      track.append(segment);
    });
    const labels=el('div');
    labels.append(track,el('small',g.parts.map((n,i)=>geography[i]+' '+n).join(' · ')));
    line.append(pick,labels,el('span',g.value+' names · '+percent(g.ipv6,g.value)+' IPv6'));
    box.append(line);
  }
  if(!groupRows.length)box.append(el('p','No groups match the other filters.'));
}
function bars(parent,title,note,items,key,total){
  heading(parent,title,note);
  for(const {label,value} of items){
    const row=el('div',null,'measure');
    const pick=button(label,()=>setFilter(key,label));
    const track=el('div',null,'bar-track'),fill=el('div',null,'bar-fill');
    fill.style.width=percent(value,total);track.append(fill);
    row.append(pick,track,el('span',value+' · '+percent(value,total)));
    parent.append(row);
  }
  if(!items.length)parent.append(el('p','No matches.'));
}
function filtered(skip){
  const facets=Object.fromEntries(config.facets.filter(f=>f.key!==skip).map(f=>[f.key,facet(f.key).value]));
  return filterRows(rows,{q:$('query').value,facets});
}
function showComparison(){
  const box=$('delta');
  if(!baseline){heading(box,'First capture','There is no earlier sample to compare.');return;}
  const matching=filtered('changes');
  const paired=matching.filter(r=>r.before);
  const tallies=counts(matching,'changes');
  const buttons=el('div',null,'actions');
  heading(box,'What changed since '+date(baseline.captured_at)+'?',
    paired.length+' of '+matching.length+' matching names appear in both captures. Counts below ignore the change filter. One name can have several changes. A changed estimate can reflect new database coverage or missing answers.');
  for(const key of phases){
    const n=tallies.find(t=>t.label===key)?.value||0;
    const b=button(key+' · '+n,()=>setFilter('changes',key));
    b.disabled=!n;b.setAttribute('aria-pressed',String(facet('changes').value===key));buttons.append(b);
  }
  box.append(buttons);
  const missing=el('details');
  missing.append(el('summary',absent.length+' names left the full sample. This does not imply they went offline.'));
  for(const r of absent)missing.append(link(r.domain,'#'+new URLSearchParams({snapshot:prior(),name:r.domain})),document.createTextNode(' '));
  box.append(missing);
}
function table(parent,headers,records){
  const wrap=el('div',null,'table-wrap'),t=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
  headers.forEach(s=>tr.append(el('th',s)));head.append(tr);
  for(const record of records){
    const line=el('tr');
    for(const v of record){const td=el('td');td.append(v instanceof Node?v:textValue(v));line.append(td);}
    body.append(line);
  }
  t.append(head,body);wrap.append(t);parent.append(wrap);
}
function inspect(r,scroll=true,peer=''){
  const box=$('detail');selected=r.domain;box.hidden=false;
  const close=button('Close evidence',()=>{selected='';box.hidden=true;box.replaceChildren();$('share').href=view();$('table-caption').scrollIntoView();});
  const back=r.before;
  box.replaceChildren();
  box.append(close,el('h2',r.domain),link('Link to this evidence',view()),link('Find names sharing these addresses ↑','#'+new URLSearchParams({snapshot:snapshot(),left:r.domain})),
    el('p','Observed '+date(r.observed_at)+' · '+r.groups.join(', ')+' · '+r.country_group+'.'),
    el('p',r.rank?'Global rank '+r.rank+' in Tranco '+r.list_id+'.':'Outside the downloaded ranking prefix.'),
    link('Dated Tranco list',r.source_url));
  const lookup=el('p','Compare current answers in DNS Lens. Choose a record, then run the lookup there. ');
  for(const type of ['A','AAAA'])lookup.append(link(type+' records','https://coolcode.ca/dnslens/compare-resolvers/#'+new URLSearchParams({host:r.domain,mode:'record',type})),document.createTextNode(' '));
  box.append(lookup);
  if(baseline){
    box.append(el('h3','Earlier and selected observations'),el('p',r.changes.join(' · ')));
    if(back)table(box,['Capture','Rank','Addresses','Origin ASNs','Country codes'],[[baseline,back],[capture,r]].map(([d,x])=>[date(d.captured_at),x.rank??'—',x.ips.join(', ')||'None',x.asns.join(', ')||'Unknown',x.countries.join(', ')]));
  }
  box.append(el('h3','DNS answers and origin evidence'),el('p','Source queries below run again when opened and may return newer results. The table preserves the selected observation.'));
  for(const [type,q] of Object.entries(r.dns)){
    box.append(link(type+' query',q.source_url),document.createTextNode(' · DNS status '+(q.status??'unavailable')+(q.error?' · '+q.error:'')+' '));
  }
  if(r.addresses.length)table(box,['Address','TTL (seconds)','Prefix','Origin ASNs','DB-IP estimate','Routing lookup'],r.addresses.map(a=>[
    a.ip,a.ttl??'—',a.prefix||'Unknown',a.asns?.map(n=>'AS'+n).join(', ')||'Unknown',
    (a.country||'Unknown')+' · '+(a.geo_date||'undated'),link(a.error||'RIPEstat',a.network_source)
  ]));
  else box.append(el('p','No public address recorded. Check the DNS statuses above.'));
  box.append(el('h3','Who else uses these networks?'));
  for(const n of r.networks.filter(n=>n!=='Unknown')){
    const asn=n.split(' ')[0].slice(2);
    const peers=rows.filter(x=>x.domain!==r.domain&&x.asns.includes(asn));
    const p=el('p',n+' · '+peers.length+' other names in this capture. ');
    if(peers.length)p.append(button('Show all names on AS'+asn,()=>{clear();setFilter('networks',n);}));
    box.append(p);
  }
  const selector=el('select'),comparison=el('div'),label=el('label','Compare another name from the full capture');
  selector.id='peer';label.append(selector);
  selector.add(new Option('Choose a second name',''));
  for(const domain of rows.map(x=>x.domain).sort())if(domain!==r.domain)selector.add(new Option(domain,domain));
  const permalink=link('Link to this comparison','#');permalink.hidden=true;
  selector.onchange=()=>{
    comparison.replaceChildren();
    const other=rows.find(x=>x.domain===selector.value);
    permalink.hidden=!other;$('share').href=view();
    if(!other)return;
    permalink.href=view();
    const fields=[['Public addresses','ips'],['Routed prefixes','prefixes'],['Origin ASNs','asns'],['Country estimates','countries']];
    table(comparison,['Observation',r.domain,other.domain,'Shared'],fields.map(([title,key])=>{
      const a=r[key].filter(v=>v!=='Unknown'),b=other[key].filter(v=>v!=='Unknown');
      return [title,a.join(', ')||'Unknown',b.join(', ')||'Unknown',a.filter(v=>b.includes(v)).join(', ')||'None observed'];
    }));
    comparison.append(el('p','Shared infrastructure can serve unrelated organizations. Missing or partial answers can hide overlap.'));
  };
  box.append(label,comparison,permalink);
  if(option(selector,peer)){selector.value=peer;selector.onchange();}
  const historyBox=el('div'),more=button('Trace this name across all captures',async()=>{
    more.disabled=true;historyBox.textContent='Reading archived observations…';
    const events=[];
    for(const h of archive){
      try{
        const d=await load(h.file),x=d.records.find(x=>x.domain===r.domain);
        events.push([date(h.captured_at),x?link('Open evidence','#'+new URLSearchParams({snapshot:h.file,name:r.domain})):'Outside sample',
          x?.rank??'—',x?.country_group||'—',x?.networks.join(', ')||'—',x?.ipv6||'—']);
      }catch{events.push([date(h.captured_at),'Archive unavailable','—','—','—','—']);}
    }
    historyBox.replaceChildren();table(historyBox,['Capture','Record','Rank','Geography','Networks','IPv6'],events);more.disabled=false;
  });
  box.append(more,historyBox);$('share').href=view();
  if(scroll){box.focus({preventScroll:true});box.scrollIntoView({block:'start'});}
}
function renderPage(){
  const body=$('rows');body.replaceChildren();
  const pages=Math.max(1,Math.ceil(visible.length/size));page=Math.min(page,pages-1);
  for(const r of visible.slice(page*size,(page+1)*size)){
    const tr=el('tr');
    for(const {key} of config.columns){
      const td=el('td');
      if(key==='domain')td.append(button(r.domain,()=>inspect(r)),el('small',r.groups.join(', ')));
      else td.textContent=textValue(r[key]??'—');
      tr.append(td);
    }
    body.append(tr);
  }
  $('page').textContent=(page+1)+' / '+pages;$('previous').disabled=page===0;$('next').disabled=page+1>=pages;
}
function refresh(){
  if(!capture)return;
  page=0;selected='';$('detail').hidden=true;$('detail').replaceChildren();
  const sort=$('sort').value;
  visible=filtered().sort((a,b)=>(sort==='domain'?0:sort==='rank'?(a.rank??Infinity)-(b.rank??Infinity):b[sort].length-a[sort].length)||a.domain.localeCompare(b.domain));
  $('results').textContent=visible.length+' of '+rows.length+' names · '+date(capture.captured_at)+' · ';
  $('results').append(link('Jump to matching names','#table-caption'));
  $('empty').hidden=!!visible.length;$('export').disabled=!visible.length;
  const output=analyse(visible);$('metrics').replaceChildren();
  for(const m of output.metrics){
    const card=el('article',null,'metric');card.append(el('span',m.label),el('strong',m.value),el('small',m.note));$('metrics').append(card);
  }
  groupChart();
  const geo=el('section',null,'panel'),net=el('section',null,'panel');
  $('analysis').replaceChildren(geo,net);
  bars(geo,'Which countries does DB-IP estimate?','Each matching name appears once. The country estimate cannot establish data residency.',output.panels[0].items,'country_group',visible.length);
  bars(net,'Most common origin networks','Up to ten networks by matching names. Shares overlap when a name uses multiple networks.',output.panels[1].items.slice(0,10),'networks',visible.length);
  showComparison();renderPage();$('share').href=view();
}
function clear(){
  $('query').value='';$('sort').value='rank';
  for(const f of config.facets)facet(f.key).value='';
}
async function choose(q=null,changeBase=false){
  const token=++version;
  const pair=q||new URLSearchParams({left:$('pick-0')?.defaultValue||'',right:$('pick-1')?.defaultValue||''});
  $('pairs').hidden=true;
  const old=Object.fromEntries(config.facets.map(f=>[f.key,facet(f.key).value]));
  if(!changeBase){
    const earlier=archive.slice(0,archive.findIndex(h=>h.file===snapshot())).reverse();
    $('baseline').replaceChildren(...earlier.map(h=>new Option(date(h.captured_at),h.file)));
    if(!earlier.length)$('baseline').add(new Option('First capture',''));
    $('baseline').disabled=!earlier.length;
    if(q&&option($('baseline'),q.get('baseline')))$('baseline').value=q.get('baseline');
  }
  $('status').textContent='Opening selected observations…';$('export').disabled=true;
  for(const id of ['analysis','delta','cohorts','detail','metrics','rows','results','sources','notices'])$(id).replaceChildren();
  $('coverage').textContent='';$('detail').hidden=true;$('share').removeAttribute('href');capture=null;visible=[];rows=[];$('empty').hidden=true;
  try{
    const [d,b]=await Promise.all([load(snapshot()),prior()?load(prior()):null]);
    if(token!==version)return;
    capture=d;baseline=b;
    if(b)({rows,absent}=compare(d.records,b.records));
    else rows=d.records.map(r=>({...r,changes:['First capture']}));
    for(const f of config.facets){
      const select=facet(f.key);
      select.replaceChildren(new Option('All',''),...distinct(rows.flatMap(r=>r[f.key])).map(v=>new Option(v,v)));
      const value=q?q.get('f-'+f.key):old[f.key];if(option(select,value))select.value=value;
    }
    if(q){$('query').value=q.get('query')||'';$('sort').value=option($('sort'),q.get('sort'))?q.get('sort'):'rank';}
    $('status').textContent='Capture '+date(d.captured_at)+' · sources checked '+date(d.checked_at);
    $('coverage').textContent=d.coverage;
    for(const note of d.warnings||[])$('notices').append(el('p',note));
    for(const source of d.sources){const li=el('li');li.append(link(source.label,source.url),source.updated?' · '+source.updated:'');$('sources').append(li);}
    refresh();
    drawPairs(rows,date(capture.captured_at),snapshot(),pair,!!q?.has('left'));
    const target=rows.find(r=>r.domain===q?.get('name'));if(target)inspect(target,true,q.get('peer'));else if(q?.get('name'))$('status').textContent+=' · This name is outside the selected sample.';else if(q?.get('f-groups'))$('results').scrollIntoView();
  }catch(error){if(token===version)$('status').textContent='Could not open this capture. Select another date or reload.';console.error(error);}
}
$('export').onclick=()=>{
  const columns=[...config.columns,...['groups','observed_at','ips','prefixes','countries','dns_status','list_id','comparison_date','previous_ips','previous_asns','previous_countries','source_url'].map(key=>({key,label:key}))];
  const data=visible.map(r=>({...r,comparison_date:baseline?.captured_at,previous_ips:r.before?.ips,previous_asns:r.before?.asns,previous_countries:r.before?.countries}));
  const url=URL.createObjectURL(new Blob([csv(data,columns)],{type:'text/csv;charset=utf-8'}));
  const a=link('CSV',url);a.download='maple-hosting-'+capture.captured_at.slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('reset').onclick=()=>{clear();refresh();};
$('query').oninput=refresh;$('sort').onchange=refresh;
$('previous').onclick=()=>{page--;renderPage();};$('next').onclick=()=>{page++;renderPage();};
$('snapshot').onchange=()=>choose();$('baseline').onchange=()=>choose(null,true);
for(const f of config.facets){
  const label=el('label',f.label),s=el('select');s.id='f-'+f.key;s.onchange=refresh;label.append(s);$('facets').append(label);
}
for(const id of ['eyebrow','intro','explorer-title','cadence'])$(id).textContent=config[id];
for(const p of config.method)$('explanation').append(el('p',p));
for(const r of config.related)$('related').append(link(r.label,r.url));
const head=el('tr');config.columns.forEach(c=>head.append(el('th',c.label)));$('head').append(head);
function restore(){
  const q=params();
  $('snapshot').value=option($('snapshot'),q.get('snapshot'))?q.get('snapshot'):archive.at(-1).file;
  choose(q);
}
try{
  archive=await read('data/history.json');
  if(!archive.length)throw Error('Empty archive');
  const latest=await load('data/current.json').catch(()=>null);
  if(latest?.captured_at===archive.at(-1).captured_at)cache.set(archive.at(-1).file,Promise.resolve(latest));
  $('snapshot').replaceChildren();
  $('archive-count').textContent=archive.length+' captures';
  $('archive-date').textContent='Since '+archive[0].captured_at.slice(0,10);
  for(const h of [...archive].reverse()){
    $('snapshot').add(new Option(date(h.captured_at)+' · '+h.count+' names',h.file));
    const li=el('li');li.append(el('strong',date(h.captured_at)),el('span',h.count+' names'),el('small',h.initial?'First capture':h.added+' added · '+h.removed+' absent · '+h.changed+' changed'),link('Open capture','#'+new URLSearchParams({snapshot:h.file})),el('br'),link('Download archive',h.file));$('history').append(li);
  }
  window.addEventListener('hashchange',()=>{if(location.hash.includes('=')||!location.hash)restore();});
  restore();
}catch{$('status').textContent='The archive could not load. Reload to try again.';}
