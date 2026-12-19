"""Optional Chromium regression tests. Run: python tests/test_browser_safety.py"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def run_browser_checks():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None,args=['--no-sandbox'])
        page=browser.new_page()
        page.route('http://127.0.0.1:8765/**', lambda route: route.fulfill(status=200, content_type='text/html',body='<html><body></body></html>'))
        def setup(html):
            page.goto('about:blank');page.set_content(html)
            page.evaluate('''() => {window.chrome={runtime:{onMessage:{addListener:f=>window.jp=f},sendMessage:async()=>({ok:true})}};window.msg=m=>new Promise(r=>window.jp(m,{},r));}''')
            page.add_script_tag(path=str(ROOT/'extension/content.js'))
        def send(kind,**kwargs):return page.evaluate('m=>window.msg(m)',{'type':kind,**kwargs})
        app={'job_url':'about:blank','job_title':'Engineer','company':'Acme'}
        setup('<main><h1>Engineer</h1><p>Acme</p><button id="target" onclick="window.hit=1">Apply Now</button><section class="similar-jobs">'+''.join(f'<button onclick="window.bad=1">Apply Now</button>' for _ in range(20))+'</section></main><aside>Application submitted</aside>')
        assert send('JOBPILOT_CLICK_APPLY',application=app,autoSubmit=True)['ok'];assert page.evaluate('window.hit===1 && !window.bad')
        assert not send('JOBPILOT_CLICK_APPLY',application={**app,'job_url':'http://127.0.0.1:8765/jobs/99','job_title':'Other'},autoSubmit=True)['ok']
        assert not send('JOBPILOT_CHECK_CONFIRMATION')['confirmation_text']
        setup('<main><h1>Engineer</h1><p>Acme</p><button>Apply Now</button><button>Apply Now</button></main>')
        assert not send('JOBPILOT_CLICK_APPLY',application=app,autoSubmit=True)['ok']
        setup('<main><h1>Engineer</h1><form><label for="a">Expected CTC</label><input id="a"><label for="b">Relevant Experience</label><input id="b"><label for="c">How did you hear about us?</label><select id="c"><option value="">Select</option><option>LinkedIn</option></select></form></main>')
        send('JOBPILOT_AUTOFILL_CURRENT_PAGE',profile={'answer_bank':{'Expected CTC':'20 LPA','Total Experience':'5'}})
        assert page.locator('#a').input_value()=='20 LPA';assert page.locator('#b').input_value()=='';assert page.locator('#c').input_value()==''
        print('Chromium: target vs 20 recommendations; wrong job; false confirmation; ambiguous buttons; semantic autofill and missing answer checks passed.')
        browser.close()

if __name__=="__main__": run_browser_checks()
