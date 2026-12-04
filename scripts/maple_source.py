#!/usr/bin/env python3
"""Reproducible Maple fixture, DB-IP geography (CCBY4.0), RIPE RIS origin networks."""
import re
import bisect,csv,gzip,hashlib,ipaddress,json,urllib.request,urllib.parse
from network_extract import ROOT,fetch,attempt,map4,dns,iso
from datetime import datetime,timezone
GEO_MONTH=datetime.now(timezone.utc).strftime('%Y-%m')
GEO_URL=f'https://download.db-ip.com/free/dbip-country-lite-{GEO_MONTH}.csv.gz'
def geo_for(ips,path):
 targets={4:[],6:[]}
 for ip in ips:
  a=ipaddress.ip_address(ip);targets[a.version].append((int(a),ip))
 for family in targets:targets[family].sort()
 numbers={f:[p[0] for p in v] for f,v in targets.items()};result={}
 with gzip.open(path,'rt') as f:
  for row in csv.reader(f):
   start=ipaddress.ip_address(row[0]);end=ipaddress.ip_address(row[1]);family=start.version
   if family!=end.version:raise ValueError('Mixed-family range')
   i=bisect.bisect_left(numbers[family],int(start))
   while i<len(numbers[family]) and numbers[family][i]<=int(end):
    result[targets[family][i][1]]=row[2] if row[2]!='ZZ' else None;i+=1
 return result

def network(ip):
 url='https://stat.ripe.net/data/network-info/data.json?'+urllib.parse.urlencode({'resource':ip});d,error=attempt(url)
 data=d.get('data',{}) if d else {};return {'ip':ip,'asns':[int(a) for a in data.get('asns',[])],'prefix':data.get('prefix'),'network_source':url,'network_time':d.get('time') if d else None,'error':error}
def selection(raw, config):
 limit=config['ranked_limit']
 if type(limit) is not int or limit<1:raise ValueError('ranked_limit must be a positive integer')
 ranked=[(int(r[0]),r[1].lower()) for r in csv.reader(raw.decode().splitlines()) if len(r)==2 and r[1].lower().endswith('.ca')]
 chosen={name:{'rank':rank,'groups':['Tranco sample']} for rank,name in ranked[:limit]}
 if len(chosen)!=limit:raise ValueError('Not enough distinct .ca names in the ranking prefix')
 ranks={name:rank for rank,name in ranked}
 for group,names in config['additional'].items():
  if not group.strip() or group=='Tranco sample' or not isinstance(names,list):raise ValueError('Invalid comparison group')
  for name in names:
   if not re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+ca',name) or len(name)>253:raise ValueError('Expected a lowercase .ca hostname')
   groups=chosen.setdefault(name,{'rank':ranks.get(name),'groups':[]})['groups']
   if group not in groups:groups.append(group)
 return chosen

def main():
 meta=fetch('https://tranco-list.eu/api/lists/date/latest');url=meta['download'].rsplit('/',1)[0]+'/100000'
 # Previously downloaded ranking is immutable by ID. A fresh run downloads this source.
 if meta['list_id']=='46YLX' and (ROOT/'tranco-top100k.csv').exists():raw=(ROOT/'tranco-top100k.csv').read_bytes()
 else:
  with urllib.request.urlopen(url,timeout=45) as f:raw=f.read(10000000)
 config=json.loads((ROOT.parent/'sample.json').read_text())
 chosen=selection(raw,config)
 records=map4(dns,[(info['rank'] or 0,name) for name,info in chosen.items()])
 for row in records:row.update(chosen[row['domain']])
 ips=sorted({a['ip'] for r in records for a in r['addresses']});print('DNS done',len(records),len(ips),flush=True)
 networks={r['ip']:r for r in map4(network,ips)};print('Networks done',len(networks),flush=True)
 path=ROOT/f'dbip-country-lite-{GEO_MONTH}.csv.gz'
 if not path.exists():
  req=urllib.request.Request(GEO_URL,headers={'User-Agent':'CoolCode public-data research (https://coolcode.ca/)','Accept':'application/gzip,application/octet-stream,*/*'})
  with urllib.request.urlopen(req,timeout=45) as f:path.write_bytes(f.read(15000000))
 countries=geo_for(ips,path)
 asns=sorted({a for n in networks.values() for a in n['asns']})
 def holder(asn):
  d,error=attempt(f'https://stat.ripe.net/data/as-overview/data.json?resource=AS{asn}');return str(asn), d.get('data',{}).get('holder') if d else None
 holders=dict(map4(holder,asns))
 for r in records:
  for a in r['addresses']:a.update(networks[a['ip']],country=countries.get(a['ip']),geo_date=GEO_MONTH,geo_source=GEO_URL)
  cs={a['country'] for a in r['addresses'] if a['country']};unknown=any(a['country'] is None for a in r['addresses'])
  r['country_group']='Unknown or incomplete' if not cs or unknown else 'Canada only' if cs=={'CA'} else 'Outside Canada only' if 'CA' not in cs else 'Canada and abroad'
 data={'schema':1,'captured_at':iso(),'source':{'ranking':meta,'downloaded_prefix':url,'ranking_sha256':hashlib.sha256(raw).hexdigest(),'selected':len(chosen),'ranked_limit':config['ranked_limit'],'policy':'Ranked .ca names plus separately labelled selected Canadian hosts. Rank is blank outside the downloaded prefix. Google DNS A and AAAA with ECS disabled.'},'geography':{'provider':'DB-IP Country Lite','date':GEO_MONTH,'source_url':GEO_URL,'source_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'attribution_url':'https://db-ip.com','license':'CC BY4.0'},'holders':holders,'records':records,'method':'RIPE RIS origin ASNs and DB-IP Country Lite estimated countries. Unknown stays null. CDN and anycast geography is misleading; this is not data residency. DNS apex does not establish which host serves the actual website. DNS uses one Google resolver vantage with ECS disabled.'}
 (ROOT/'maplehosting-final-fixture.json').write_text(json.dumps(data,separators=(',',':'))+'\n');print('Saved maplehosting-final-fixture.json',len(records),flush=True)
if __name__=='__main__':main()
