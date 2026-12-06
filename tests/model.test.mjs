import test from 'node:test';import assert from 'node:assert/strict';
import {analyse} from '../web/model.mjs';
test('network shares count a domain once per network, not once per address',()=>{const a=analyse([{networks:['A','A','B'],countries:['CA'],country_group:'Canada only',ipv6:'Yes'}]);assert.equal(a.panels[1].items.find(r=>r.label==='A').value,1);assert.equal(a.metrics[0].value,1);});

import {normalize,cohorts,compare,percent} from '../web/model.mjs';
const row=(domain,asn=1,ip='203.0.113.1')=>normalize({domain,rank:50,networks:['AS'+asn],countries:['CA'],country_group:'Canada only',addresses:[{ip,asns:[asn],family:4}],dns:{A:{status:0},AAAA:{status:0}}});
test('legacy captures remain ranked and incomplete DNS stays visible',()=>{
 const old=row('a.ca');assert.deepEqual(old.groups,['Tranco sample']);
 const partial=normalize({...old,dns:{A:{status:0},AAAA:{status:null}}});
 assert.equal(partial.country_group,'Unknown or incomplete');assert.equal(partial.ipv6,'Lookup unsuccessful');
});
test('groups overlap but count each name once per group',()=>{
 const a={...row('a.ca'),groups:['Tranco sample','New group']};
 const groups=cohorts([a,row('b.ca')]);
 assert.deepEqual(groups.map(g=>g.value),[2,1]);assert.deepEqual(groups[0].parts,[2,0,0,0]);assert.equal(percent(0,0),'—');
});
test('distinguish membership, rank and multiple network changes',()=>{
 const result=compare([row('a.ca',3,'203.0.113.2'),{...row('b.ca'),rank:2},row('new.ca')],[row('a.ca'),row('b.ca'),row('gone.ca')]);
 assert.deepEqual(result.rows.map(r=>r.changes),[['Origin ASN changed','Address changed'],['Rank changed'],['New to sample']]);
 assert.equal(result.absent[0].domain,'gone.ca');
});

import {hostname,neighbours,overlap,suggest} from '../web/model.mjs';
test('an exact address outranks a shared block and a shared network',()=>{
 const a={...row('a.ca'),prefixes:['203.0.113.0/24']};
 const b={...row('b.ca',2,'203.0.113.2'),prefixes:a.prefixes};
 const c=row('c.ca',1,'192.0.2.1'),d=row('d.ca',2);
 const unknown=normalize({...row('empty.ca'),addresses:[]});
 assert.deepEqual(neighbours([a,b,c,d,unknown],a).map(x=>x.r.domain),['d.ca','b.ca','c.ca']);
 assert.deepEqual(overlap(a,d),{ips:a.ips,prefixes:[],asns:[]});
 assert.deepEqual(neighbours([a,b,c,d,unknown],unknown),[]);
});
test('URL matching retains the exact host and discards path, search and fragment',()=>{
 assert.equal(hostname('https://WWW.Example.ca./a?private=1#x'),'www.example.ca');
 assert.equal(hostname('user:secret@example.ca'),'');
 assert.equal(hostname('https://joe:secret@example.ca/'),'');
 assert.equal(hostname('Township of Langley'),'');
 const sample=['tol.ca','langleycity.ca','revenuquebec.ca','canada.ca'].map(domain=>({domain}));
 assert.deepEqual(suggest(sample,'Township Langley'),['tol.ca']);
 assert.deepEqual(suggest(sample,'Revenu Quebec'),['revenuquebec.ca']);
 assert.deepEqual(suggest(sample,'https://www.canada.ca/page'),['canada.ca']);
 assert.deepEqual(suggest(sample,'not-in-sample.ca'),[]);
});
