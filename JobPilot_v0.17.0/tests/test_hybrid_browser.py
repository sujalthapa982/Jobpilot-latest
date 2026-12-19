"""Offline Chromium fixtures for v0.15.0. No real jobs or resumes are submitted."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]

def run():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None,args=['--no-sandbox'])
        context=browser.new_context()
        # All document content is local. Browser policy blocks network navigation in this environment.
        # Supply synthetic page identity only to the script under test; DOM and file APIs remain real Chromium.
        page=context.new_page()
        def setup(html,url='https://jobs.example/job/123'):
            page.goto('about:blank');page.set_content(html)
            page.evaluate('url=>window.__fixtureLocation=new URL(url)',url)
            page.evaluate('''() => {window.chrome={runtime:{onMessage:{addListener:f=>window.jp=f},sendMessage:async()=>({ok:true})}};window.msg=m=>new Promise(r=>window.jp(m,{},r));}''')
            source=(ROOT/'extension/content.js').read_text().replace('(() => {','(() => {\n  const location=window.__fixtureLocation;',1)
            page.add_script_tag(content=source)
        def send(kind,**kw): return page.evaluate('m=>window.msg(m)',{'type':kind,**kw})
        def click(app): return send('JOBPILOT_CLICK_APPLY',application=app,autoSubmit=False)
        def probe():return page.evaluate('window.__jobpilotProbe()')
        # A selected detail panel is inside the overall search results wrapper.
        url='https://www.adecco.com/en-in/job-seeker?jobTitle=ml+engineer&jobId=jn-122026-1213962'
        app={'job_url':url,'job_title':'ai','company':'d'}
        setup('''<main class="search-results"><div class="job-list"><article class="job-card" data-job-id="jn-122026-1111111"><button onclick="window.bad=1">Quick Apply</button></article><article class="job-card selected" data-job-id="jn-122026-1213962"><h2>AI Automation Developer</h2></article></div><aside class="job-detail"><h1>AI Automation Developer</h1><button onclick="window.hit=(window.hit||0)+1">APPLY FOR JOB</button><button onclick="window.hit=(window.hit||0)+1">APPLY FOR JOB</button></aside><button onclick="window.bad=1">SUBMIT YOUR CV</button><section class="similar-jobs"><button onclick="window.bad=1">Apply Now</button></section></main>''',url)
        assert probe()['applyFound']; assert click(app)['ok'];assert page.evaluate('window.hit===1&&!window.bad');print('PASS selected Adecco-style detail, duplicate CTA, stale metadata, unrelated jobs excluded')
        setup('<main><div class="job-card" data-job-id="jn-122026-1111111"><button onclick="window.bad=1">Apply Now</button></div></main>',url)
        assert not click(app)['ok'];assert not page.evaluate('!!window.bad');print('PASS wrong vacancy ID blocked')
        setup('<main><h1>Engineer</h1><button onclick="window.hit=1">Login to Apply</button></main>')
        generic={'job_url':'https://jobs.example/job/123','job_title':'Engineer','company':'Example'}
        assert probe()['applyKind']=='auth_apply' and not probe()['isLoginWall'];assert click(generic)['ok'] and page.evaluate('window.hit===1');print('PASS login CTA entry, no credential entry')
        setup('<main><h1>Engineer</h1><div role="button" tabindex="0" onclick="window.hit=1">Continue to apply</div></main>')
        assert click(generic)['ok'] and page.evaluate('window.hit===1');print('PASS custom Continue to apply')
        setup('<main><h1>Engineer</h1><button onclick="window.hit=1">Apply with CV</button></main>')
        assert click(generic)['ok'] and page.evaluate('window.hit===1');print('PASS Apply with CV')
        setup('<main><h1>Engineer</h1><div id="host"></div></main>')
        page.evaluate('''()=>{const r=document.getElementById('host').attachShadow({mode:'open'});r.innerHTML='<button>Apply Now</button>';r.querySelector('button').onclick=()=>window.hit=1;}''')
        assert click(generic)['ok'] and page.evaluate('window.hit===1');print('PASS open Shadow DOM Apply')
        setup('<main><h1>Engineer</h1><a href="https://ats.example/application/123" target="_blank" onclick="event.preventDefault();window.hit=1;window.open(&quot;about:blank&quot;)">Apply on company site</a></main>')
        with context.expect_page() as new_page:
            assert click(generic)['ok']
        target=new_page.value;target.wait_for_load_state();assert target.url=='about:blank' and page.evaluate('window.hit===1');target.close();print('PASS real Chromium click creates a new tab (offline fixture)')
        setup('<main><h1>Engineer</h1><button disabled>Apply Now</button><button onclick="window.bad=1">Apply Filters</button></main>')
        assert not click(generic)['ok'];assert not page.evaluate('!!window.bad');print('PASS disabled and filter actions ignored')
        dest='https://foeurope.my.salesforce-sites.com/jobboard/JobRegisterForm?JobId=fixture123'
        upload='''<main><h1>Application not yet completed</h1><h2>Choose how to upload your resume</h2><div><label for="cv">Your device — Resume PDF</label><input type="file" id="cv" accept=".pdf" style="display:none" onchange="window.attached=this.files[0].name;window.fileChanges=(window.fileChanges||0)+1"></div><div><label for="cover">Cover letter</label><input type="file" id="cover"></div><button onclick="window.sent=1">Submit</button></main>'''
        setup(upload,dest)
        resume={'name':'fixture.pdf','type':'application/pdf','base64':'JVBERi0xLjQKJSBkdW1teSBmaXh0dXJlCg=='}
        # An external URL is authorized only through verified handoff, not fuzzy metadata.
        r=send('JOBPILOT_AUTOMATE_STEP',application=app,resume=resume,options={'autoSubmit':False})
        assert r['stage']=='target_identity' and not page.evaluate('!!window.attached');print('PASS unrelated external target rejected')
        assert probe()['hasForm'] and probe()['resumeStage'];verified={**app,'__jpVerifiedPageUrl':dest}
        r=send('JOBPILOT_AUTOMATE_STEP',application=verified,resume=resume,options={'autoSubmit':False})
        assert r['resumeAttached'],r
        assert page.evaluate('window.attached==="fixture.pdf" && document.querySelector("#cover").files.length===0 && !window.sent');assert r['stage']=='review_before_submit',r
        r=send('JOBPILOT_AUTOMATE_STEP',application=verified,resume=resume,options={'autoSubmit':False});assert r['resumeAttached'] and page.evaluate('window.fileChanges===1');print('PASS Salesforce-style hidden resume input, correct candidate file, no duplicate attachment, no submission')
        setup(upload,dest.replace('https:','http:'))
        r=send('JOBPILOT_AUTOMATE_STEP',application={**app,'__jpVerifiedPageUrl':dest.replace('https:','http:')},resume=resume,options={'autoSubmit':False});assert r['stage']=='target_identity' and not page.evaluate('!!window.attached');print('PASS insecure external upload blocked')
        browser.close()
if __name__=='__main__':run()
