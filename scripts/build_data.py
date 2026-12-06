import json,shutil
from common import validate
from urllib.parse import urlencode
from collections import Counter
from xml.sax.saxutils import escape

from stories import render

def assemble(root,stage,reporting):
    current=validate(json.loads((root/'data/current.json').read_text()))
    history=json.loads((root/'data/history.json').read_text())
    if not history:raise ValueError('Missing archive provenance')
    shutil.copytree(root/'data',stage/'data')
    shutil.copytree(root/'archive',stage/'archive')
    tool=json.loads((root/'tool.json').read_text());url='https://coolcode.ca/'+tool['id']+'/'
    structured = {
        '@context':'https://schema.org', '@type':'Dataset', 'name':tool['title'],
        'description':tool['description'], 'url':url,
        'creator':{'@type':'Person','name':'Jeffrey Dyer'},
        'dateModified':current['checked_at'], 'temporalCoverage':history[0]['captured_at'][:10]+'/'+current['captured_at'][:10],
        'isBasedOn':[s['url'] for s in current['sources']],
        'distribution':{'@type':'DataDownload','contentUrl':url+'data/current.json','encodingFormat':'application/json'}
    }
    metadata=json.dumps(structured,ensure_ascii=False).replace('<',r'\u003c')
    index=stage/'index.html'
    html=index.read_text().replace('</head>','<script type="application/ld+json">'+metadata+'</script></head>')
    html=html.replace('<!-- stories -->',render(root,stage,history,url,reporting))
    groups=Counter(g for r in current['records'] for g in r.get('groups',['Tranco sample']))
    examples=['<a href="#'+urlencode({'f-groups':g})+'">'+escape(g)+' ('+str(n)+')</a>' for g,n in groups.most_common()]
    if any(r['domain']=='canada.ca' for r in current['records']):
        examples.insert(0,'<a href="#name=canada.ca">Inspect Canada.ca</a>')
    html=html.replace('<!-- latest-groups -->','<p>Latest sample · '+escape(current['captured_at'][:10])+'</p><div class="examples">'+' '.join(examples)+'</div>')
    summary=escape(current['coverage'])+' · '+escape(current['captured_at'][:10])
    index.write_text(html.replace('Loading saved public data…',summary).replace('<main>','<main><noscript>Interactive comparisons require JavaScript. <a href="./data/current.json">Download the full capture</a>.</noscript>'))
    items=[]
    for entry in reversed(history[-52:]):
        detail='Initial baseline' if entry['initial'] else f"{entry['added']} added, {entry['changed']} changed, {entry['removed']} removed from the selected dataset"
        items.append('<item><title>'+escape(entry['captured_at']+' · '+detail)+'</title><link>'+url+'</link><guid>'+url+entry['file']+'</guid><description>'+escape(entry['coverage'])+'</description></item>')
    (stage/'feed.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+escape(tool['title']+' · snapshot diary')+'</title><link>'+url+'</link><description>New captures and observed changes; baseline is not a historical event.</description>'+''.join(items)+'</channel></rss>')
