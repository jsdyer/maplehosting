from pathlib import Path
import os,contextlib,http.server,socketserver,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
 def log_message(self,*args):pass
with socketserver.TCPServer(('127.0.0.1',0),Handler) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'));page=browser.new_page(viewport={'width':1280,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_address[1]}/');page.locator('#rows tr').first.wait_for(timeout=60000)
  home=page.url
  # Keep this example pinned so a future collection can change any answer.
  page.goto(home+'examples/iqaluit-toronto/')
  page.locator('.open').click()
  page.wait_for_selector('#match .both')
  assert page.locator('#match .both').count()==3
  assert '23.185.0.1' in page.locator('#match').inner_text()
  page.locator('#near button',has_text='Same network').click()
  page.locator('#near button',has_text='coolcode.ca').click()
  assert 'Different addresses' in page.locator('#match h3').inner_text()
  page.go_back()
  page.wait_for_function("document.querySelector('#pick-1')?.value==='utoronto.ca'")
  calls=[]
  def lookup(route):
   url=route.request.url
   calls.append(url)
   if 'dns.google' in url:
    answers=[] if 'type=AAAA' in url else [dict(type=1,data='23.185.0.1')]
    route.fulfill(json=dict(Status=0,Answer=answers))
   else:
    route.fulfill(status=503,body='')
  page.route('https://dns.google/**',lookup)
  page.route('https://stat.ripe.net/**',lookup)
  page.fill('#pick-1','https://outside.ca/private?secret=1')
  assert not calls
  page.get_by_role('button',name='Check outside.ca now').click()
  page.locator('.live-result').wait_for()
  assert len(calls)==3 and 'private' not in ''.join(calls) and 'outside.ca' not in page.url
  page.locator('#near button',has_text='utoronto.ca').click()
  assert page.locator('#match .both').count()==1
  page.get_by_role('button',name='Clear live checks').click()
  assert page.locator('.live-result').count()==0
  page.fill('#pick-0','Township Langley')
  page.press('#pick-0','ArrowDown');page.press('#pick-0','Enter')
  page.fill('#pick-1','https://langleycity.ca/private?ignore=1');page.press('#pick-1','Enter')
  assert 'left=tol.ca&right=langleycity.ca' in page.url and 'private' not in page.url
  assert 'No shared' in page.locator('#match h3').inner_text()
  page.fill('#pick-0','https://www.canada.ca/private?secret=1')
  target=page.locator('.hint a').get_attribute('href')
  assert 'host=www.canada.ca' in target and 'private' not in target and 'secret' not in target
  page.press('#pick-0','Escape')
  page.get_by_role('button',name='Swap names').click()
  assert 'left=langleycity.ca&right=tol.ca' in page.url
  page.set_viewport_size({'width':320,'height':820})
  page.locator('#presets summary').click()
  page.get_by_role('button',name='Bank of Canada and Seneca').click()
  assert 'Ireland' in page.locator('#match').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  page.locator('#match').get_by_text('See both records in detail').click()
  page.wait_for_function("document.querySelector('#peer')?.value==='senecapolytechnic.ca'")
  page.set_viewport_size({'width':1280,'height':900})
  page.goto(home);page.reload();page.locator('#rows tr').first.wait_for()
  page.locator('#query').fill('zzzz_no_such_record_5938');assert page.locator('#rows tr').count()==0;assert page.locator('#empty').is_visible()
  page.locator('#query').fill('');page.locator('#rows tr button').first.click();assert page.locator('#detail').is_visible()
  assert 'compare-resolvers/#host=' in page.get_by_role('link',name='A records',exact=True).get_attribute('href')
  page.locator('#peer').select_option(index=1)
  peer=page.locator('#peer').input_value()
  assert peer in page.locator('#detail').inner_text()
  assert 'peer=' in page.locator('#share').get_attribute('href')
  page.get_by_role('button',name='Trace this name across all captures').click()
  page.locator('#detail table').last.wait_for()
  page.wait_for_function("document.querySelector('#detail').innerText.includes('Open evidence')")
  url=page.locator('#share').evaluate('a=>a.href')
  page.goto(url);page.reload();page.locator('#detail').wait_for()
  assert page.locator('#detail h2').inner_text() in url
  assert page.locator('#peer').input_value()==peer
  page.locator('#reset').click()
  page.locator('#f-country_group').select_option(index=1)
  assert page.locator('#rows tr').count()>0
  page.locator('#reset').click()
  with page.expect_download() as download:page.locator('#export').click()
  assert download.value.suggested_filename.endswith('.csv')
  page.locator('#snapshot').select_option(index=1);page.locator('#rows tr').first.wait_for(timeout=60000)
  page.locator('#detail').evaluate('(el)=>el.hidden=true')
  page.locator('body').press('Control+Home');(ROOT/'browser-checks').mkdir(exist_ok=True);page.screenshot(path=str(ROOT/'browser-checks/desktop.png'),full_page=True)
  page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(ROOT/'browser-checks/mobile.png'),full_page=True)
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), 'Mobile viewport overflow'
  assert not errors,errors
  browser.close()
 server.shutdown()
print('Desktop/mobile flows and CSV passed')
