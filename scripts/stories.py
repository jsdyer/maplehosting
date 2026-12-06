"""Keep these examples tied to the published observations, even after refresh."""
from html import escape
import gzip, json
from urllib.parse import urlencode

STAMP='2026-12-04T19:43:45Z'
CASES=[
 ('iqaluit-toronto','Why did Iqaluit and the University of Toronto have the same web addresses?',
  'iqaluit.ca','utoronto.ca',
  'One municipal name and one university name returned the same IPv4 address and the same two IPv6 addresses. Fastly advertised the address blocks. A shared front door can serve many different sites.',
  'Try CoolCode in place of the university. Its addresses were different, even though Fastly also advertised those blocks. Select Same network to meet the other names in this sample.'),
 ('vancouver-quebec','What did Vancouver and Revenu Québec share on the web?',
  'vancouver.ca','revenuquebec.ca',
  'Google DNS returned the same four public addresses for these two names, in different orders. Cloudflare advertised the block containing all four. The order can change without changing the set.',
  'Choose Same address and then Same network. Many more names used the network than shared these exact numbers. The US country labels alone cannot tell us whether a visitor’s request crossed the border.'),
 ('bank-seneca','Why did the Bank of Canada and Seneca Polytechnic show three countries?',
  'bankofcanada.ca','senecapolytechnic.ca',
  'Each name returned the same three addresses. Amazon advertised all three, but DB-IP assigned a different country to each. A single flag for either name would lose part of the picture.',
  'Open the evidence for each name to inspect the address blocks and country labels. The estimates do not tell us which address a browser used, whether it followed a redirect or where either organization stores records.')
]

def render(root,stage,history,url,reporting):
    entry=next(h for h in history if h['captured_at']==STAMP)
    with gzip.open(root/entry['file'],'rt') as f:
        records={r['domain']:r for r in json.load(f)['records']}
    country={'CA':'Canada','US':'United States','IE':'Ireland'}
    cards=''.join(f'<a href="examples/{slug}/">{escape(title)}</a>' for slug,title,*_ in CASES)
    urls=[url]
    for slug,title,left,right,intro,task in CASES:
        path='examples/'+slug+'/'
        urls.append(url+path)
        l,r=records[left],records[right]
        def evidence(row):
            return {a['ip']:(a['country'],a['prefix'],a['asns']) for a in row['addresses']}
        addresses=evidence(l)
        if not addresses or addresses!=evidence(r):raise ValueError('Review the pinned example')
        items=''.join(f'<li><code>{escape(ip)}</code> · {country[code]} · block {escape(prefix)}</li>'
                      for ip,(code,prefix,_) in addresses.items())
        pair={'left':left,'right':right}
        pinned=escape(urlencode(dict(snapshot=entry['file'],**pair)))
        latest=escape(urlencode(pair))
        folder=stage/path
        folder.mkdir(parents=True)
        page=f'''<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)} · Maple Hosting Index</title><meta name="description" content="{escape(intro)}">
<link rel="canonical" href="{url+path}"><link rel="stylesheet" href="../../style.css">{reporting}</head>
<body data-tool-id="maplehosting"><header><a class="brand" href="https://coolcode.ca/">CoolCode<span>.ca</span></a><a href="../../">Maple Hosting Index</a></header>
<main class="story"><p class="eyebrow">SAVED DNS ANSWERS · DECEMBER 4, 2026</p>
<h1>{escape(title)}</h1><p class="intro">{escape(intro)}</p>
<a class="open" href="../../#{pinned}">Compare the two names →</a>
<h2>What both names returned</h2><p><strong>{left}</strong> and <strong>{right}</strong> · {escape(' · '.join(l['networks']))}</p>
<ul>{items}</ul><p>Google DNS supplied the addresses. RIPE RIS identified the network announcing each block. DB-IP Country Lite estimated the countries.</p>
<h2>How does the right site open?</h2>
<p>Your browser asks for a name such as {left}. Even when two names lead to one address, a service can use the name in the secure connection and the web request to choose which site to serve. This snapshot records the address lookup. It cannot establish shared ownership or a shared physical server.</p>
<p><a href="https://www.rfc-editor.org/rfc/rfc6066.html#section-3">How TLS carries the server name</a> · <a href="https://www.rfc-editor.org/rfc/rfc9110.html#section-7.2">How HTTP identifies the site</a></p>
<h2>Try it yourself</h2><p>{escape(task)}</p>
<p><a href="../../#{latest}">Compare in the latest sample</a> · <a href="../../{entry['file']}">Download the December observation (compressed JSON)</a> · <a href="../../#method">Sources and limits</a></p>
<h2>Keep exploring</h2><div class="examples"><div class="stories">{cards.replace('href="examples/', 'href="../../examples/')}</div></div></main></body></html>'''
        (folder/'index.html').write_text(page)
    (stage/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+escape(u)+'</loc></url>\n' for u in urls)+'</urlset>\n')
    return '<div class="stories">'+cards+'</div>'
