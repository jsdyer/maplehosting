import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup,publicHost,publicAddress} from '../web/live.mjs';

test('only public host names are eligible and pasted URLs lose their paths',()=>{
  assert.equal(publicHost('https://WWW.Example.ca/path?secret=x#key'),'www.example.ca');
  for(const host of ['10.0.0.1','printer.local','localhost','mail.internal','user:password@host.ca','a.onion'])
    assert.equal(publicHost(host),'');
});
test('reject non-public and malformed DNS answers before routing queries',()=>{
  for(const ip of ['10.1.2.3','192.168.1.1','100.68.1.1','127.0.0.1','255.255.255.255','1.2.3.999'])assert.equal(publicAddress(ip,1),'');
  for(const ip of ['::1','fc00::3','fe80::1','2001:db8::1','bad'])assert.equal(publicAddress(ip,28),'');
  assert.equal(publicAddress('2606:4700:0:0::1111',28),'2606:4700::1111');
});
test('partial DNS, aliases, duplicate IPs and origin numbers remain useful',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls.push(url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    const data=url.includes('type=AAAA')?{Status:2}:url.includes('type=A')?{Status:0,Answer:[
      {type:5,data:'alias.ca.'},{type:1,data:'1.1.1.1'},{type:1,data:'1.1.1.1'},{type:1,data:'10.0.0.1'}
    ]}:url.includes('network-info')?{data:{asns:['13335'],prefix:'1.1.1.0/24'}}:{data:{holder:'Cloudflare'}};
    return Response.json(data);
  });
  const r=await lookup('https://example.ca/private?s=1');
  assert.deepEqual(r.ips,['1.1.1.1']);
  assert.deepEqual(r.aliases,['alias.ca']);
  assert.deepEqual(r.networks,['AS13335 · Cloudflare']);
  assert.deepEqual(r.prefixes,['1.1.1.0/24']);
  assert.equal(r.dns_status,'Incomplete DNS');
  assert.equal(calls.length,4);
  assert.ok(!calls.join('').includes('private'));
});
test('name absence is distinct from an unavailable resolver or missing route',async t=>{
  const f=t.mock.method(globalThis,'fetch',async()=>Response.json({Status:3}));
  await assert.rejects(lookup('example.ca'),/could not find/);
  f.mock.mockImplementation(async()=>{throw Error('blocked');});
  await assert.rejects(lookup('example.ca'),/incomplete/);
  f.mock.mockImplementation(async url=>url.includes('google')?Response.json({Status:0,Answer:[{type:1,data:'1.1.1.1'}]}):new Response('',{status:503}));
  const r=await lookup('example.ca');
  assert.deepEqual(r.ips,['1.1.1.1']);
  assert.deepEqual(r.asns,[]);
});
