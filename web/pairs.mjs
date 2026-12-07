import {lookup,publicHost} from './live.mjs';
import {aliases,distinct,hostname,levels,neighbours,overlap,suggest} from './model.mjs';

const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const a=(label,href)=>Object.assign(el('a',label),{href,referrerPolicy:'no-referrer'});
const btn=(label,onclick)=>Object.assign(el('button',label),{type:'button',onclick});
const region=new Intl.DisplayNames(['en-CA'],{type:'region'});
const country=c=>/^[A-Z]{2}$/.test(c)?region.of(c):'Unknown';
const dns=name=>'https://coolcode.ca/dnslens/compare-resolvers/#'+new URLSearchParams({host:name,mode:'web'});
const examples=[
 ['Iqaluit and U of T','iqaluit.ca','utoronto.ca'],
 ['Vancouver and Revenu Québec','vancouver.ca','revenuquebec.ca'],
 ['Bank of Canada and Seneca','bankofcanada.ca','senecapolytechnic.ca'],
 ['Langley Township and City','tol.ca','langleycity.ca'],
 ['Halifax and Payworks','halifax.ca','payworks.ca'],
 ['Canada.ca and CRA','canada.ca','cra-arc.gc.ca'],
 ['CoolCode and U of T','coolcode.ca','utoronto.ca']
];
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const incomplete=r=>!r.ips.length||r.dns_status==='Incomplete DNS'||r.addresses.some(x=>!x.asns?.length||!x.prefix);
function verdict(left,right,match){
  const n=match.ips.length;
  if(n&&n===left.ips.length&&n===right.ips.length)return 'Both names returned the same '+plural(n,'address','addresses')+'.';
  if(n)return 'The two names shared '+plural(n,'address','addresses')+'.';
  if(!left.ips.length||!right.ips.length)return 'At least one name had no public address in these answers.';
  if(match.prefixes.length)return 'Different addresses in at least one shared address block.';
  if(match.asns.length)return 'Different addresses, same network for at least one answer.';
  return 'No shared address or network appeared in these answers.';
}
function searchBox(side,record,other,rows,choose){
  const wrap=el('div','','picker'),label=el('label',side===0?'First name':'Second name');
  const field=el('input'),list=el('div','','suggestions'),note=el('div','','hint');
  field.type='search';field.autocomplete='off';field.spellcheck=false;field.placeholder='Type a name or paste a URL';
  field.id='pick-'+side;label.htmlFor=field.id;field.defaultValue=record.domain;
  list.id=field.id+'-list';list.setAttribute('role','listbox');list.hidden=true;
  field.setAttribute('role','combobox');field.setAttribute('aria-autocomplete','list');
  field.setAttribute('aria-controls',list.id);field.setAttribute('aria-expanded','false');
  note.setAttribute('role','status');note.textContent=aliases[record.domain]||'';
  let index=-1,items=[],pending;
  const action=el('div','','lookup'),status=el('small');
  status.setAttribute('role','status');
  function cancel(){pending?.abort();pending=null;status.textContent='';}
  function offer(){
    cancel();action.replaceChildren();
    const host=publicHost(field.value);
    if(!host)return;
    const check=btn('Check '+host+' now',async()=>{
      hide();field.value=host;check.disabled=true;
      const current=pending=new AbortController();
      status.textContent='Checking IPv4 and IPv6…';
      try{
        const r=await lookup(host,current.signal,text=>{if(current===pending)status.textContent=text;});
        if(current===pending&&wrap.isConnected&&!$('pairs').hidden)choose(r,true);
      }catch(error){
        if(current===pending){status.textContent=error.message;check.disabled=false;}
      }
    });
    action.append(check,status);
  }
  const hide=()=>{list.hidden=true;index=-1;field.removeAttribute('aria-activedescendant');field.setAttribute('aria-expanded','false');};
  const pick=name=>{hide();choose(name);$('pick-'+side).focus({preventScroll:true});};
  function show(){
    hide();list.replaceChildren();note.replaceChildren();offer();
    const host=hostname(field.value);
    items=suggest(rows,field.value).filter(name=>name!==other.domain).slice(0,7);
    if(host===other.domain)note.textContent='Already on the other side. Check it again to compare answers.';
    else if(publicHost(host)&&!rows.some(r=>r.domain===host)){
      note.append(host+' is outside this sample. Check it here or ',a('open DNS Lens',dns(host)),'.');
    }else if(!items.length&&field.value.trim())note.textContent='No match here. Try a shorter name or a full host name.';
    else if(field.value!==record.domain)note.textContent='Choose a suggestion to replace '+record.domain+'.';
    else note.textContent=aliases[record.domain]||'';
    for(const [i,name] of items.entries()){
      const item=el('div',name+(aliases[name]?' · '+aliases[name]:''));
      item.id=list.id+'-'+i;item.setAttribute('role','option');item.setAttribute('aria-selected','false');
      item.onmousedown=e=>e.preventDefault();item.onclick=()=>pick(name);list.append(item);
    }
    list.hidden=!items.length;field.setAttribute('aria-expanded',String(!list.hidden));
  }
  field.onfocus=()=>{field.select();if(!action.children.length)offer();};field.oninput=show;
  field.onblur=hide;
  field.onkeydown=e=>{
    if(e.key==='Escape'){field.value=record.domain;note.textContent=aliases[record.domain]||'';hide();offer();e.preventDefault();return;}
    if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
    e.preventDefault();if(list.hidden)show();
    if(e.key==='Enter'&&index<0&&publicHost(field.value)&&!rows.some(r=>r.domain===hostname(field.value))){
      hide();action.querySelector('button')?.focus();return;
    }
    if(!items.length)return;
    if(e.key==='Enter'){
      if(index>=0)pick(items[index]);
      else if(!hostname(field.value)||items[0]===hostname(field.value))pick(items[0]);
      return;
    }
    index=index<0?(e.key==='ArrowDown'?0:items.length-1):(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
    [...list.children].forEach((x,i)=>x.setAttribute('aria-selected',String(i===index)));
    field.setAttribute('aria-activedescendant',list.children[index].id);list.children[index].scrollIntoView({block:'nearest'});
  };
  wrap.append(label,field,note,action,list);offer();return wrap;
}

export function drawPairs(rows,stamp,file,q,scroll=false,temporary=null){
  const find=name=>rows.find(r=>r.domain===name);
  const available=examples.filter(([,l,r])=>find(l)&&find(r));
  if(rows.length<2){$('pairs').hidden=true;return;}
  const left=temporary?.[0]||find(q.get('left'))||find(available[0]?.[1])||rows[0];
  let right=temporary?.[1]||find(q.get('right'))||find(available[0]?.[2])||rows[1];
  if(!temporary&&q.has('left')&&!q.has('right'))right=neighbours(rows,left)[0]?.r||right;
  if(right===left)right=rows.find(r=>r!==left);
  const requestedMissing=!temporary&&((q.has('left')&&q.get('left')!==left.domain)||(q.has('right')&&q.get('right')!==right.domain));
  $('pairs').hidden=false;
  const url=(l,r)=>'#'+new URLSearchParams({snapshot:file,left:l,right:r});
  const record=r=>'#'+new URLSearchParams({snapshot:file,name:r.domain});
  const select=(l,r,focus=true)=>{
    const pair=[l,r].map(x=>typeof x==='string'?find(x):x);
    if(pair.some(x=>x.live)){
      // Keep private hostnames out of URLs, persistent storage, exports and archive totals.
      drawPairs(rows,stamp,file,new URLSearchParams(),false,pair);
    }else{
      history.pushState(null,'',url(pair[0].domain,pair[1].domain));
      drawPairs(rows,stamp,file,new URLSearchParams(location.hash.slice(1)));
    }
    if(focus){$('match').focus({preventScroll:true});$('pickers').scrollIntoView({block:'start'});}
  };
  $('presets').replaceChildren();
  const moreExamples=el('details');
  moreExamples.append(el('summary','More pairs'));
  const extra=el('div','','actions');moreExamples.append(extra);
  for(const [i,[title,l,r]] of available.entries()){
    const b=btn(title,()=>select(l,r));b.setAttribute('aria-pressed',String(l===left.domain&&r===right.domain));(i<2?$('presets'):extra).append(b);
  }
  $('presets').append(btn('Surprise me',()=>{
    const counts=new Map();
    for(const r of rows)for(const ip of r.ips)counts.set(ip,(counts.get(ip)||0)+1);
    const pairs=rows.filter(r=>r.ips.some(ip=>counts.get(ip)>1));
    const choices=pairs.filter(r=>r!==left);
    const l=choices[Math.floor(Math.random()*choices.length)]||left;
    const matches=neighbours(rows,l).filter(x=>x.match.ips.length);
    const r=matches[Math.floor(Math.random()*matches.length)]?.r||rows.find(x=>x!==l);
    select(l.domain,r.domain);
  }));
  if(extra.children.length)$('presets').append(moreExamples);
  $('pair-date').textContent=(requestedMissing?'The requested pair is unavailable here. Showing an example. ':'')+
    'Search '+rows.length+' saved names or paste any public web address. Typing stays here. Only Check now sends the host to Google DNS and public addresses and network numbers to RIPEstat.';
  $('pickers').replaceChildren(searchBox(0,left,right,rows,(n,focus=false)=>select(n,right,focus)),searchBox(1,right,left,rows,(n,focus=false)=>select(left,n,focus)));
  const match=overlap(left,right),box=$('match');
  box.replaceChildren();
  const anchor=left.live?left:right.live?right:left,others=neighbours(rows,anchor);
  if(temporary){
    const best=others[0],summary=el('div','','live-result');
    summary.append(el('small','Checked here · separate from the saved sample'),el('h3',anchor.domain));
    const counts=levels.map(k=>others.filter(x=>x.match[k].length).length);
    summary.append(el('p','Among '+rows.length+' names saved '+stamp+', '+counts[0]+' shared an address with this lookup, '+counts[1]+' shared a routed block and '+counts[2]+' shared a network. These groups overlap.'));
    if(best && best.r!==(anchor===left?right:left)){
      const level=best.match.ips.length?'address':best.match.prefixes.length?'block':'network';
      summary.append(btn('Compare a shared '+level+' · '+best.r.domain,()=>select(anchor,best.r)));
    }
    summary.append(btn('Browse saved neighbours ↓',()=>{$('near').tabIndex=-1;$('near').focus();$('near').scrollIntoView();}),btn('Clear live checks',()=>drawPairs(rows,stamp,file,new URLSearchParams(location.hash.slice(1)))));
    box.append(summary);
  }
  box.append(el('h3',verdict(left,right,match)),el('small',temporary?'Compare the dates below. DNS and routing can change.':'Saved '+stamp+' · Google DNS'));
  const columns=el('div','','sites');
  for(const r of [left,right]){
    const col=el('section');col.append(el('h4',r.domain),el('p',r.networks.join(' · ')||'Network unknown'));
    if(r.live){
      col.prepend(el('small','Live lookup · '+r.live.slice(0,19).replace('T',' ')+' UTC'));
      if(r.aliases.length)col.append(el('p','DNS aliases · '+r.aliases.join(', ')));
      for(const [type,d] of Object.entries(r.dns))col.append(a(type+' · '+d.label,d.source));
      const details=el('details');details.append(el('summary','Addresses and routing sources'));
      for(const ip of r.addresses)details.append(el('p',ip.ip+' · '+(ip.prefix||'Block unknown')+' · '+(ip.asns.map(x=>'AS'+x).join(', ')||'Network unknown')),a('View this address at RIPEstat',ip.source));
      col.append(details,el('small','One Google DNS lookup. No country estimate for live answers.'));
      if(r.limited)col.append(el('small','Routing checked for the first 12 addresses only.'));
      const saved=find(r.domain);
      if(saved)col.append(btn('Compare with its saved answer',()=>select(r,saved)));
    }else{
      col.prepend(el('small','Saved · '+stamp));
      col.append(el('small','Address estimates · '+r.countries.map(country).join(', ')),a('Inspect saved answers',record(r)));
    }
    col.append(a('Check in DNS Lens',dns(r.domain)));columns.append(col);
  }
  box.append(columns);
  const addresses=distinct([...left.ips,...right.ips]);
  if(addresses.length){
    const grid=el('div','','addresses');
    grid.append(el('small',left.domain),el('small','Public address'),el('small',right.domain));
    for(const ip of addresses){
      const side=r=>{const yes=r.ips.includes(ip),node=el('span',yes?'●':'—',yes?'yes':'no');node.setAttribute('aria-label',r.domain+(yes?' returned ':' did not return ')+ip);node.setAttribute('role','img');return node;};
      const label=el('code',ip,match.ips.includes(ip)?'both':'');grid.append(side(left),label,side(right));
    }
    box.append(grid,el('small','A dot means the name returned that address. Two dots mark a match.'));
  }
  if(incomplete(left)||incomplete(right))box.append(el('p','Some DNS or routing evidence is missing. Other matches may be hidden.'));
  const more=el('details');more.append(el('summary','Shared address blocks and networks'));
  for(const [key,title] of [['prefixes','Address blocks'],['asns','Network numbers']]){
    more.append(el('p',title+' · '+(match[key].map(x=>key==='asns'?'AS'+x:x).join(', ')||'No known match')));
  }
  box.append(more,el('p','Many sites can use the same public address. A browser tells the service which name it wants. These answers alone cannot establish ownership, the physical server or where personal data is stored.'));
  const actions=el('div','','actions');
  actions.append(btn('Swap names',()=>select(right,left)));
  if(temporary)actions.append(el('small','Live results last for this comparison only. The address bar, saved filters and CSV exclude live checks.'));
  else actions.append(a('Link to this comparison',url(left.domain,right.domain)),a('See both records in detail',record(left)+'&peer='+encodeURIComponent(right.domain)));
  box.append(actions);
  const near=$('near');
  near.replaceChildren(el('h3','Which saved sites match '+anchor.domain+'?'),el('p','Choose a match to compare with '+anchor.domain+'. The groups overlap.'));
  const tabs=el('div','','actions'),names=el('div','','actions'),explain=el('p');
  near.append(tabs,explain,names);names.setAttribute('aria-live','polite');
  const descriptions=['At least one identical public IP address.','At least one identical routed address block. A block can contain many addresses.','At least one network advertised both names’ addresses. The sites can be far apart.'];
  levels.forEach((key,i)=>{
    const matches=others.filter(x=>x.match[key].length);
    const tab=btn(['Same address','Same block','Same network'][i]+' · '+matches.length,()=>{
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===tab));
      explain.textContent=descriptions[i];names.replaceChildren();
      for(const {r,match} of matches){
        const b=btn(r.domain,()=>select(anchor,r));b.title=match[key].join(', ');b.setAttribute('aria-pressed',String(r===(anchor===left?right:left)));names.append(b);
      }
      if(!matches.length)names.textContent='No other saved name matched here. Try another level or another site.';
    });
    tabs.append(tab);
  });
  const first=levels.findIndex(k=>others.some(x=>x.match[k].length));
  tabs.children[Math.max(0,first)].click();
  if(scroll)$('pickers').scrollIntoView({block:'start'});
}
