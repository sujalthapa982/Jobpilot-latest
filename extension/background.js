const DEFAULT_API='http://127.0.0.1:8000';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function isWebUrl(url) {
  try {
    const u=new URL(url);
    return u.protocol==='http:' || u.protocol==='https:';
  } catch {
    return false;
  }
}

async function getApiBase() {
  const s=await getState();
  if(s?.apiBase) return s.apiBase;
  const stored=(await chrome.storage.local.get('apiBase')).apiBase;
  return stored || DEFAULT_API;
}

async function api(path,options={}) {
  const base=await getApiBase();
  const response=await fetch(base+path,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
  if(!response.ok) throw new Error(`JobPilot API ${response.status}: ${await response.text()}`);
  return response.json();
}

async function report(application_id,status,stage,message,page_url='',confirmation_text='') {
  return api('/api/extension/report',{method:'POST',body:JSON.stringify({application_id,status,stage,message,page_url,confirmation_text})});
}

async function getState(){return (await chrome.storage.local.get('jobpilotBatch')).jobpilotBatch||null;}
async function setState(state){await chrome.storage.local.set({jobpilotBatch:state});}

async function getTrackedTabs(){return (await chrome.storage.local.get('trackedAppsByTab')).trackedAppsByTab||{};}
async function trackTabApp(tabId, applicationId, candidateId, status='in_progress') {
  if(!tabId || !applicationId) return;
  const map=await getTrackedTabs();
  map[String(tabId)]={application_id:applicationId,candidate_id:candidateId||'',status,updatedAt:Date.now()};
  const keys=Object.keys(map);
  if(keys.length>150) {
    keys.sort((a,b)=>(map[a].updatedAt||0)-(map[b].updatedAt||0));
    for(const k of keys.slice(0,keys.length-150)) delete map[k];
  }
  await chrome.storage.local.set({trackedAppsByTab:map});
}

function syncBatchOutcome(s, applicationId, outcome) {
  if(!s || !applicationId) return;
  if(!Array.isArray(s.submittedIds)) s.submittedIds=[];
  if(!Array.isArray(s.exceptionIds)) s.exceptionIds=[];
  if(outcome==='submitted') {
    s.exceptionIds=s.exceptionIds.filter(id=>id!==applicationId);
    if(!s.submittedIds.includes(applicationId)) s.submittedIds.push(applicationId);
  } else if(outcome==='exception') {
    if(!s.submittedIds.includes(applicationId) && !s.exceptionIds.includes(applicationId)) {
      s.exceptionIds.push(applicationId);
    }
  }
  s.submitted=s.submittedIds.length;
  s.exceptions=s.exceptionIds.length;
}

async function notifyBatch(title,message) {
  try { await chrome.notifications.create('jobpilot-'+Date.now(),{type:'basic',iconUrl:'icons/icon128.png',title,message}); } catch {}
}

async function pushHud(tabId, s, stageText='') {
  if(!tabId || !s) return;
  const total=s.queue?.length || 0;
  const idx=s.index || 0;
  const item=s.queue?.[idx] || null;
  const remaining=Math.max(0, total - idx);
  const currentNum=idx < total ? idx + 1 : total;
  const hud={
    running:!!s.running,
    jobState:s.jobState || (s.running ? 'loading' : 'needs_review'),
    total,
    index:idx,
    currentNum,
    submitted:s.submitted || 0,
    exceptions:s.exceptions || 0,
    remaining,
    company:item?.company || '',
    jobTitle:item?.job_title || '',
    stage:stageText || s.lastStage || (s.running ? 'Working…' : 'Paused'),
    lastMessage:s.lastMessage || ''
  };
  try {
    await chrome.scripting.executeScript({target:{tabId,frameIds:[0]},files:['content.js']});
    await chrome.tabs.sendMessage(tabId,{type:'JOBPILOT_HUD_UPDATE',hud},{frameId:0});
  } catch {}
}

async function resumeAsBase64(candidateId) {
  const base=await getApiBase();
  const r=await fetch(`${base}/api/extension/resume/${encodeURIComponent(candidateId)}`);
  if(!r.ok) return null;
  const blob=await r.blob(),buf=await blob.arrayBuffer(),bytes=new Uint8Array(buf);
  let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return {name:decodeURIComponent(r.headers.get('content-disposition')?.match(/filename\*=utf-8''([^;]+)/i)?.[1]||r.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/i)?.[1]||'resume.pdf'),type:blob.type||'application/octet-stream',base64:btoa(binary)};
}

async function waitForTabComplete(tabId, timeoutMs=45000) {
  const started=Date.now();
  while(Date.now()-started<timeoutMs) {
    let tab;
    try { tab=await chrome.tabs.get(tabId); } catch { throw new Error('The application tab was closed before it finished loading.'); }
    if(tab.status==='complete' && tab.url && isWebUrl(tab.url)) return tab;
    await sleep(350);
  }
  throw new Error('The application page did not finish loading in time.');
}

async function probeTabFrames(tabId) {
  try {
    await chrome.scripting.executeScript({target:{tabId,allFrames:true},files:['content.js']});
  } catch {
    try { await chrome.scripting.executeScript({target:{tabId,frameIds:[0]},files:['content.js']}); } catch {}
  }
  let raw=[];
  try {
    raw=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:()=>window.__jobpilotProbe?window.__jobpilotProbe():null});
  } catch {
    try {
      raw=await chrome.scripting.executeScript({target:{tabId,frameIds:[0]},func:()=>window.__jobpilotProbe?window.__jobpilotProbe():null});
    } catch { return []; }
  }
  return (raw||[]).filter(r=>r?.result).map(r=>({frameId:r.frameId,...r.result}));
}

function pickBestFrame(probes, key) {
  const matching=probes.filter(p=>p[key]);
  if(!matching.length) return null;
  matching.sort((a,b)=>(b.score||0)-(a.score||0) || (a.frameId===0?-1:1));
  return matching[0];
}

// ============================================================================
// Centralized Sequential Workday Execution & Queue Controller
// Guarantees:
//  - Only ONE application runs at a time (in-memory mutex + persisted activeLock).
//  - Next queued job opens ONLY after verified 'submitted' or explicit user 'skipped'.
//  - Never treats readyState==='complete' alone as form-ready.
// ============================================================================
const QueueController = (() => {
  let mutexTail = Promise.resolve();
  let activeExecution = false;
  let scheduledTimer = null;

  function runExclusive(fn) {
    const next = mutexTail.then(fn, fn);
    mutexTail = next.catch(() => {});
    return next;
  }

  function clearAdvanceTimers() {
    if(scheduledTimer) { clearTimeout(scheduledTimer); scheduledTimer=null; }
    chrome.alarms.clear('jobpilot-next').catch(()=>{});
  }

  function scheduleAdvance(delayMs=900) {
    clearAdvanceTimers();
    scheduledTimer = setTimeout(() => {
      scheduledTimer = null;
      advanceIfReady().catch(()=>{});
    }, delayMs);
    chrome.alarms.create('jobpilot-next', {when: Date.now() + Math.max(30000, delayMs + 5000)}).catch(()=>{});
  }

  async function setJobState(jobState, stageText='', extra={}) {
    const s=await getState();
    if(!s) return null;
    s.jobState=jobState;
    if(stageText) s.lastStage=stageText;
    Object.assign(s, extra);
    await setState(s);
    if(s.tabId) await pushHud(s.tabId, s, stageText || s.lastStage);
    return s;
  }

  async function stopBatch(reason, notify=true) {
    clearAdvanceTimers();
    const s=await getState();
    if(!s) return;
    s.running=false;
    s.activeLock=false;
    s.processing=false;
    s.submittingClicked=false;
    s.lastMessage=reason;
    s.finishedAt=new Date().toISOString();
    if(s.index>=s.queue.length) s.jobState='submitted';
    await setState(s);
    if(s.tabId) await pushHud(s.tabId, s, reason);
    if(notify) {
      await notifyBatch('JobPilot batch finished',`${s.submitted} submitted, ${s.exceptions} item(s) needing attention.`);
    }
  }

  async function waitForStableForm(tabId, timeoutMs=45000) {
    let lastSignature='';
    let stableCount=0;
    const started=Date.now();
    while(Date.now()-started<timeoutMs) {
      const s=await getState();
      if(!s?.running) return {stopped:true};
      const probes=await probeTabFrames(tabId);
      const conf=pickBestFrame(probes,'isConfirmation');
      if(conf) return {conf};
      const login=pickBestFrame(probes,'isLoginWall');
      if(login) return {login};
      const candidate=pickBestFrame(probes,'hasForm');
      if(!candidate || candidate.hasSpinner) {
        stableCount=0;
        await sleep(550);
        continue;
      }
      const sig=candidate.pageSignature||'';
      stableCount = sig===lastSignature ? stableCount+1 : 0;
      lastSignature=sig;
      if(stableCount>=2) return {formFrame:candidate, probes};
      await sleep(500);
    }
    return {timeout:true};
  }

  async function tryWorkdayAuth(tabId, frameId, item) {
    const s=await getState();
    if(!s?.running) return {ok:false,stopped:true};
    if(s.options?.autoLogin===false) {
      return {ok:false,reason:'Workday sign-in required (auto sign-in is disabled).'};
    }
    const email=(item?.email||'').trim();
    const password=(s.options?.workdayPassword || 'India@1234');
    if(!email || !password) {
      return {ok:false,reason:'Candidate email or saved Workday password is missing.'};
    }
    const bank=item?.answer_bank||{};
    const termsAns=Object.entries(bank).find(([k])=>/terms|consent|privacy/i.test(k))?.[1]||'';
    const consentAuthorized=s.options?.autoCreateAccount!==false && !/^(no|false|0)$/i.test(String(termsAns).trim());

    await setJobState('loading','Authenticating on Workday…');
    await report(item.application_id,'in_progress','auto_login','Attempting Workday authentication using saved candidate credentials.');
    try {
      const res=await chrome.tabs.sendMessage(tabId,{
        type:'JOBPILOT_ATTEMPT_LOGIN',
        email,
        password,
        allowCreateAccount:s.options?.autoCreateAccount!==false,
        consentAuthorized
      },{frameId});
      if(res?.status==='logged_in' || res?.status==='account_created') {
        await report(item.application_id,'in_progress','auto_login',res.message||'Authenticated on Workday.');
        await sleep(1000);
        return {ok:true,message:res.message};
      }
      return {ok:false,reason:res?.message||'Workday authentication requires manual action.'};
    } catch(e) {
      return {ok:false,reason:`Authentication handoff failed: ${e.message}`};
    }
  }

  async function resolveFormFrame(tabId, item) {
    let redirectedIframe=false;
    let loginTried=false;
    for(let hop=0;hop<5;hop++) {
      const probes=await probeTabFrames(tabId);
      let conf=pickBestFrame(probes,'isConfirmation');
      if(conf) return {status:'already_confirmed',confirmationText:conf.confirmationText||'',tabId};

      let formFrame=pickBestFrame(probes,'hasForm');
      if(formFrame) {
        const st=await waitForStableForm(tabId, 45000);
        if(st.stopped) return {status:'stopped',tabId};
        if(st.conf) return {status:'already_confirmed',confirmationText:st.conf.confirmationText||'',tabId};
        if(st.login && !loginTried) {
          loginTried=true;
          const lr=await tryWorkdayAuth(tabId, st.login.frameId, item);
          if(lr.stopped) return {status:'stopped',tabId};
          if(lr.ok) continue;
          return {status:'login_required',reason:lr.reason,tabId};
        }
        if(st.formFrame) return {status:'ready',frameId:st.formFrame.frameId,probe:st.formFrame,tabId};
      }

      let loginFrame=pickBestFrame(probes,'isLoginWall');
      if(loginFrame) {
        if(!loginTried) {
          loginTried=true;
          const lr=await tryWorkdayAuth(tabId, loginFrame.frameId, item);
          if(lr.stopped) return {status:'stopped',tabId};
          if(lr.ok) continue;
          return {status:'login_required',reason:lr.reason,tabId};
        }
        return {status:'login_required',reason:'Workday authentication still requires manual verification.',tabId};
      }

      if(!redirectedIframe) {
        const hint=probes.find(p=>p.iframeHintUrl && isWebUrl(p.iframeHintUrl))?.iframeHintUrl;
        if(hint) {
          const curTab=await chrome.tabs.get(tabId);
          if(hint!==curTab.url) {
            redirectedIframe=true;
            await chrome.tabs.update(tabId,{url:hint});
            await waitForTabComplete(tabId,35000);
            await sleep(1200);
            continue;
          }
        }
      }

      let applyFrame=pickBestFrame(probes,'applyFound');
      if(!applyFrame) {
        await sleep(2200);
        const retryProbes=await probeTabFrames(tabId);
        conf=pickBestFrame(retryProbes,'isConfirmation');
        if(conf) return {status:'already_confirmed',confirmationText:conf.confirmationText||'',tabId};
        const st2=await waitForStableForm(tabId, 8000);
        if(st2.formFrame) return {status:'ready',frameId:st2.formFrame.frameId,probe:st2.formFrame,tabId};
        loginFrame=pickBestFrame(retryProbes,'isLoginWall');
        if(loginFrame) {
          if(!loginTried) {
            loginTried=true;
            const lr=await tryWorkdayAuth(tabId, loginFrame.frameId, item);
            if(lr.stopped) return {status:'stopped',tabId};
            if(lr.ok) continue;
            return {status:'login_required',reason:lr.reason,tabId};
          }
          return {status:'login_required',reason:'Workday authentication required.',tabId};
        }
        applyFrame=pickBestFrame(retryProbes,'applyFound');
        if(!applyFrame) return {status:'no_form',tabId};
      }

      const currentTab=await chrome.tabs.get(tabId);
      const prevUrl=currentTab.url;
      const prevApplyKey=(applyFrame.applyKey||'').toLowerCase();
      const tabsBefore=await chrome.tabs.query({});
      const knownTabIds=new Set(tabsBefore.map(t=>t.id));
      await report(item.application_id,'in_progress','apply_button_detected',`Detected Apply action: ${applyFrame.applyText||'Apply'}.`,prevUrl);
      await setJobState('loading', `Clicking "${applyFrame.applyText||'Apply'}"…`);

      let clickRes=null;
      try {
        clickRes=await chrome.tabs.sendMessage(tabId,{type:'JOBPILOT_CLICK_APPLY'},{frameId:applyFrame.frameId});
      } catch {}
      if(!clickRes?.ok && applyFrame.applyHref && isWebUrl(applyFrame.applyHref)) {
        await chrome.tabs.update(tabId,{url:applyFrame.applyHref});
      } else if(!clickRes?.ok) {
        throw new Error(clickRes?.message||'Could not activate the detected Apply button.');
      }

      let nextHopNeeded=false;
      for(let attempt=0;attempt<36;attempt++) {
        await sleep(750);
        const sCheck=await getState();
        if(!sCheck?.running) return {status:'stopped',tabId};
        try {
          const allTabs=await chrome.tabs.query({});
          const opened=allTabs.find(t=>!knownTabIds.has(t.id) && (t.openerTabId===tabId || t.active) && isWebUrl(t.url||''));
          if(opened) {
            const oldId=tabId;
            tabId=opened.id;
            sCheck.tabId=tabId;
            await trackTabApp(tabId, item.application_id, item.candidate_id, 'in_progress');
            await setState(sCheck);
            try { if(oldId!==tabId) await chrome.tabs.remove(oldId); } catch {}
          }
          const cur=await chrome.tabs.get(tabId);
          if(cur.status==='loading') continue;
          const p2=await probeTabFrames(tabId);
          conf=pickBestFrame(p2,'isConfirmation');
          if(conf) return {status:'already_confirmed',confirmationText:conf.confirmationText||'',tabId};
          formFrame=pickBestFrame(p2,'hasForm');
          if(formFrame && !formFrame.hasSpinner) {
            const st3=await waitForStableForm(tabId, 15000);
            if(st3.formFrame) return {status:'ready',frameId:st3.formFrame.frameId,probe:st3.formFrame,tabId};
          }
          loginFrame=pickBestFrame(p2,'isLoginWall');
          if(loginFrame && attempt>=2) {
            if(!loginTried) {
              loginTried=true;
              const lr=await tryWorkdayAuth(tabId, loginFrame.frameId, item);
              if(lr.stopped) return {status:'stopped',tabId};
              if(lr.ok) { nextHopNeeded=true; break; }
              return {status:'login_required',reason:lr.reason,tabId};
            }
            return {status:'login_required',reason:'Workday authentication required.',tabId};
          }
          const nextApply=pickBestFrame(p2,'applyFound');
          if(nextApply && (cur.url!==prevUrl || (nextApply.applyKey||'').toLowerCase()!==prevApplyKey)) {
            nextHopNeeded=true;
            break;
          }
        } catch {}
      }
      if(nextHopNeeded) continue;
      return {status:'no_form_after_apply',tabId};
    }
    return {status:'no_form_after_apply',tabId};
  }

  async function processTabSession(tabId, expectedNonce) {
    let s=await getState();
    if(!s||!s.running||s.tabId!==tabId||s.executionNonce!==expectedNonce||s.index>=s.queue.length) return;
    const item=s.queue[s.index];
    if(item.application_id!==s.currentApplicationId) return;

    await trackTabApp(tabId, item.application_id, item.candidate_id, 'in_progress');

    const pauseForManualLogin=async(message,pageUrl)=>{
      await report(item.application_id,'needs_review','login_required',message,pageUrl);
      const latest=await getState();
      if(!latest || latest.executionNonce!==expectedNonce) return;
      latest.running=false;
      latest.activeLock=false;
      latest.processing=false;
      latest.submittingClicked=false;
      latest.pausedForLogin=true;
      latest.pausedForReview=false;
      latest.jobState='needs_review';
      latest.lastMessage=`Paused: ${message}`;
      await setState(latest);
      await pushHud(tabId, latest, 'Paused · complete sign-in here, then click Continue ↻');
      await notifyBatch('JobPilot paused for sign-in',`${item.company||'Workday'}: ${message}`);
    };

    const finishItem=async(status,stage,message,pageUrl='',confirmationText='')=>{
      await report(item.application_id,status,stage,message,pageUrl,confirmationText);
      await trackTabApp(tabId, item.application_id, item.candidate_id, status);
      const latest=await getState();
      if(!latest || latest.executionNonce!==expectedNonce) return;
      syncBatchOutcome(latest, item.application_id, status==='submitted'?'submitted':'exception');
      latest.activeLock=false;
      latest.processing=false;
      latest.submittingClicked=false;
      latest.pausedForLogin=false;
      latest.lastCompletedStatus=status;

      if(status==='submitted') {
        if(latest.queue?.[latest.index]) latest.queue[latest.index].jobState='submitted';
        latest.jobState='submitted';
        latest.pausedForReview=false;
        latest.lastMessage=`Applied ✓: ${item.company} — ${item.job_title}`;
        latest.index++;
        await setState(latest);
        await pushHud(tabId, latest, 'Applied ✓ · Opening next job…');
        if(latest.running) scheduleAdvance(1100);
      } else {
        if(latest.queue?.[latest.index]) latest.queue[latest.index].jobState=status;
        latest.jobState=status;
        latest.running=false;
        latest.pausedForReview=true;
        latest.lastMessage=`Paused (${item.company}): ${message}`;
        await setState(latest);
        await pushHud(tabId, latest, `${status==='submission_unknown'?'Submission unconfirmed':'Needs review'} · Queue paused`);
        await notifyBatch('JobPilot paused for review',`${item.company||'Current employer'}: ${message}`);
      }
    };

    try {
      await setJobState('loading','Waiting for application DOM…');
      await sleep(1100);
      let tab=await chrome.tabs.get(tabId);
      if(!isWebUrl(tab.url)) throw new Error('Not a supported http/https webpage.');
      await report(item.application_id,'in_progress','page_opened','Application page opened by JobPilot.',tab.url);

      const resolved=await resolveFormFrame(tabId,item);
      if(resolved.tabId) tabId=resolved.tabId;
      tab=await chrome.tabs.get(tabId);

      if(resolved.status==='stopped') {
        await setJobState('needs_review','Stopped by user.',{activeLock:false,processing:false});
        return;
      }
      if(resolved.status==='already_confirmed') {
        const txt=resolved.confirmationText||'';
        if(/already applied|submitted/i.test(txt)) {
          await finishItem('submitted','confirmation','Employer portal confirms you have already applied.',tab.url,txt);
        } else {
          await finishItem('needs_review','preflight','Existing confirmation detected; no new submission attempted.',tab.url,txt);
        }
        return;
      }
      if(resolved.status==='login_required') {
        const msg=resolved.reason || 'Employer portal requires sign-in before continuing.';
        if((await getState())?.options?.pauseOnLogin!==false) {
          await pauseForManualLogin(msg,tab.url);
        } else {
          await finishItem('needs_review','login_required',msg,tab.url);
        }
        return;
      }
      if(resolved.status==='no_form' || resolved.status==='no_form_after_apply') {
        const msg=resolved.status==='no_form_after_apply'
          ? 'Apply was clicked, but an application form did not stabilize within 25 seconds.'
          : 'No clear Apply button or application form was found on this page.';
        await finishItem('needs_review','preflight',msg,tab.url);
        return;
      }

      const resume=await resumeAsBase64(item.candidate_id);
      if(resume && item.resume_name) resume.name=item.resume_name;

      let targetFrameId=resolved.frameId;
      let sameSigRetries=0;
      let midLoginTried=false;
      for(let step=1;step<=16;step++) {
        s=await getState();
        if(!s||!s.running||s.executionNonce!==expectedNonce) {
          await setJobState('needs_review','Paused.',{activeLock:false,processing:false});
          return;
        }
        const preProbes=await probeTabFrames(tabId);
        const activeProbe=preProbes.find(p=>p.frameId===targetFrameId) || pickBestFrame(preProbes,'hasForm');
        if(activeProbe?.frameId!==undefined) targetFrameId=activeProbe.frameId;
        const stepJobState=activeProbe?.isReviewPage ? 'reviewing' : 'filling';
        await setJobState(stepJobState, activeProbe?.isReviewPage ? `Step ${step} · Verifying Review stage…` : `Step ${step} · Filling & validating fields…`);

        let result=null;
        try {
          result=await chrome.tabs.sendMessage(tabId,{
            type:'JOBPILOT_AUTOMATE_STEP',
            application:item,
            resume,
            options:s.options||{autoSubmit:true,useAiAnswers:true},
            step
          },{frameId:targetFrameId});
        } catch(err) {
          s=await getState();
          const maxWait=s?.submittingClicked ? 22000 : 12000;
          const startPoll=Date.now();
          let conf=null, nextForm=null, login=null;
          while(Date.now()-startPoll<maxWait) {
            await sleep(800);
            try { tab=await chrome.tabs.get(tabId); } catch { break; }
            if(tab.status==='loading') continue;
            const probes=await probeTabFrames(tabId);
            conf=pickBestFrame(probes,'isConfirmation');
            if(conf) break;
            login=pickBestFrame(probes,'isLoginWall');
            if(login) break;
            nextForm=pickBestFrame(probes,'hasForm');
            if(nextForm && !nextForm.hasSpinner && !s?.submittingClicked) break;
          }
          if(conf) {
            await finishItem('submitted','confirmation','Submission confirmation detected after navigation.',tab.url,conf.confirmationText||'');
            return;
          }
          if(s?.submittingClicked) {
            await finishItem('submission_unknown','response','Submit was clicked and page navigated, but confirmation could not be verified.',tab.url);
            return;
          }
          if(login) {
            if(!midLoginTried) {
              midLoginTried=true;
              const lr=await tryWorkdayAuth(tabId, login.frameId, item);
              if(lr.ok) {
                const stAfter=await waitForStableForm(tabId, 20000);
                if(stAfter.formFrame) { targetFrameId=stAfter.formFrame.frameId; continue; }
              }
            }
            const msg='Employer portal requested sign-in mid-flow.';
            if(s?.options?.pauseOnLogin!==false) await pauseForManualLogin(msg,tab.url);
            else await finishItem('needs_review','login_required',msg,tab.url);
            return;
          }
          if(!nextForm) {
            await finishItem('needs_review','navigation',`Page navigated during step ${step}, but form disappeared: ${err.message}`,tab.url);
            return;
          }
          targetFrameId=nextForm.frameId;
          continue;
        }

        if(!result) throw new Error('No automation result returned from page.');
        if(result.status==='next_step') {
          const prevSig=result.prevSignature||'';
          const prevUrl=result.prevUrl||tab.url;
          await setJobState('loading', `Step ${step} saved · waiting for next section…`);
          const waitStarted=Date.now();
          let advancedForm=null, conf=null, login=null, samePageErr='';
          while(Date.now()-waitStarted<25000) {
            await sleep(700);
            const sCheck=await getState();
            if(!sCheck?.running || sCheck.executionNonce!==expectedNonce) {
              await setJobState('needs_review','Paused.',{activeLock:false,processing:false});
              return;
            }
            try { tab=await chrome.tabs.get(tabId); } catch { break; }
            if(tab.status==='loading') continue;
            const probes=await probeTabFrames(tabId);
            conf=pickBestFrame(probes,'isConfirmation');
            if(conf) break;
            login=pickBestFrame(probes,'isLoginWall');
            if(login) break;
            const candidateForm=pickBestFrame(probes,'hasForm');
            if(candidateForm) {
              if(candidateForm.hasSpinner && Date.now()-waitStarted<18000) continue;
              const moved=(candidateForm.pageSignature && candidateForm.pageSignature!==prevSig) || tab.url!==prevUrl;
              if(moved) {
                const stMoved=await waitForStableForm(tabId, 12000);
                advancedForm=stMoved.formFrame || candidateForm;
                if(stMoved.conf) conf=stMoved.conf;
                sameSigRetries=0;
                break;
              }
              if(candidateForm.pageError && Date.now()-waitStarted>=2200) {
                samePageErr=candidateForm.pageError;
                advancedForm=candidateForm;
                break;
              }
              if(!candidateForm.hasSpinner && Date.now()-waitStarted>=4500) {
                advancedForm=candidateForm;
                break;
              }
            }
          }

          if(conf) {
            await finishItem('submitted','confirmation','Submission confirmation detected.',tab.url,conf.confirmationText||'');
            return;
          }
          if(login) {
            if(!midLoginTried) {
              midLoginTried=true;
              const lr=await tryWorkdayAuth(tabId, login.frameId, item);
              if(lr.ok) {
                const stAfter=await waitForStableForm(tabId, 20000);
                if(stAfter.conf) {
                  await finishItem('submitted','confirmation','Submission confirmation detected.',tab.url,stAfter.conf.confirmationText||'');
                  return;
                }
                if(stAfter.formFrame) { targetFrameId=stAfter.formFrame.frameId; continue; }
              }
            }
            const msg='Employer portal requested sign-in before the next step.';
            if((await getState())?.options?.pauseOnLogin!==false) await pauseForManualLogin(msg,tab.url);
            else await finishItem('needs_review','login_required',msg,tab.url);
            return;
          }
          if(!advancedForm) {
            await finishItem('needs_review','navigation','Moved to next step, but no form fields or confirmation rendered within 25s.',tab.url);
            return;
          }
          if(samePageErr) {
            sameSigRetries++;
            if(sameSigRetries>1) {
              await finishItem('needs_review','validation',`Portal stayed on step ${step} due to validation: ${samePageErr}`,tab.url);
              return;
            }
          }
          targetFrameId=advancedForm.frameId;
          continue;
        }

        const finalStatus=result.status==='apply_action_required'?'needs_review':(result.status||'failed');
        await finishItem(finalStatus,result.stage||'automation',result.message||'Automation completed.',tab.url,result.confirmation_text||'');
        return;
      }
      await finishItem('needs_review','step_limit','The application exceeded 16 steps. Paused for manual review.',tab.url);
    } catch(e) {
      const latest=await getState();
      const unknown=!!latest?.submittingClicked;
      await finishItem(
        unknown?'submission_unknown':'needs_review',
        'extension_error',
        unknown?`Submit was triggered, but outcome could not be confirmed: ${e.message}`:`Automation paused: ${e.message}`,
        item.apply_url||item.job_url
      );
    }
  }

  async function openCurrentInternal() {
    clearAdvanceTimers();
    if(activeExecution) return;
    const s=await getState();
    if(!s || !s.running) return;
    if(s.activeLock && s.tabId) {
      try {
        await chrome.tabs.get(s.tabId);
        return; // An application tab is still active and locked; never open a second tab.
      } catch {
        s.activeLock=false;
      }
    }
    const doneSet=new Set([...(s.submittedIds||[]), ...(s.skippedIds||[])]);
    while(s.index<s.queue.length && (doneSet.has(s.queue[s.index].application_id) || ['submitted','skipped'].includes(s.queue[s.index].jobState))) {
      s.index++;
    }
    if(s.index>=s.queue.length) {
      await stopBatch(`Batch complete. ${s.submitted} submitted; ${s.exceptions} item(s) needing attention.`);
      return;
    }

    activeExecution=true;
    const nonce=crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+'-'+Math.random();
    try {
      const item=s.queue[s.index];
      item.jobState='opening';
      s.activeLock=true;
      s.processing=true;
      s.submittingClicked=false;
      s.pausedForLogin=false;
      s.pausedForReview=false;
      s.jobState='opening';
      s.executionNonce=nonce;
      s.currentApplicationId=item.application_id;
      s.lastStage=`Opening #${s.index+1}: ${item.company||''}`;
      await setState(s);

      const dest=item.apply_url||item.job_url;
      if(!isWebUrl(dest)) {
        await report(item.application_id,'needs_review','unsupported_url','Invalid or unsupported job URL.',dest||'');
        syncBatchOutcome(s, item.application_id, 'exception');
        s.jobState='needs_review';
        s.activeLock=false;
        s.processing=false;
        s.running=false;
        s.pausedForReview=true;
        s.lastMessage=`Paused (${item.company}): Invalid or unsupported job URL.`;
        await setState(s);
        return;
      }

      if(s.tabId && s.lastCompletedStatus==='submitted') {
        try { await chrome.tabs.remove(s.tabId); } catch {}
      }
      const tab=await chrome.tabs.create({url:dest,active:true});
      s.tabId=tab.id;
      s.lastCompletedStatus='';
      await trackTabApp(tab.id, item.application_id, item.candidate_id, 'in_progress');
      await setState(s);
      await waitForTabComplete(s.tabId);
      await pushHud(s.tabId, s, 'Page loaded · checking form readiness…');
      await processTabSession(s.tabId, nonce);
    } catch(e) {
      const latest=await getState();
      if(latest && latest.executionNonce===nonce) {
        const item=latest.queue?.[latest.index];
        if(item) {
          await report(item.application_id,'failed','navigation',`Could not open job URL: ${e.message}`,item.apply_url||item.job_url||'');
          syncBatchOutcome(latest, item.application_id, 'exception');
        }
        latest.jobState='failed';
        latest.activeLock=false;
        latest.processing=false;
        latest.running=false;
        latest.pausedForReview=true;
        latest.lastMessage=`Paused: ${e.message}`;
        await setState(latest);
        if(latest.tabId) await pushHud(latest.tabId, latest, 'Failed to load · Queue paused');
      }
    } finally {
      activeExecution=false;
    }
  }

  async function advanceIfReady() {
    return runExclusive(() => openCurrentInternal());
  }

  async function startBatch(message) {
    return runExclusive(async () => {
      const existing=await getState();
      if(existing?.running || activeExecution) throw new Error('A batch is already active.');
      let data=await api(`/api/extension/queue?candidate_id=${encodeURIComponent(message.candidate_id)}&limit=100`);
      if(!data.queue?.length) {
        await api('/api/extension/prepare-queue',{method:'POST',body:JSON.stringify({candidate_id:message.candidate_id,threshold:75,job_ids:[]})});
        data=await api(`/api/extension/queue?candidate_id=${encodeURIComponent(message.candidate_id)}&limit=100`);
      }
      if(!data.queue?.length) throw new Error('No eligible jobs in queue. Import jobs or prepare matches first.');
      const queue=data.queue.map(q=>({...q, jobState:'queued'}));
      const state={
        running:true,activeLock:false,processing:false,submittingClicked:false,pausedForLogin:false,pausedForReview:false,
        jobState:'queued',
        candidateId:message.candidate_id,
        apiBase:message.apiBase||await getApiBase(),
        options:message.options||{autoSubmit:true,useAiAnswers:true,pauseOnLogin:true,autoLogin:true,autoCreateAccount:true,workdayPassword:'India@1234'},
        queue,index:0,submitted:0,exceptions:0,
        submittedIds:[],exceptionIds:[],lastCompletedStatus:'',
        tabId:null,currentApplicationId:null,executionNonce:'',
        startedAt:new Date().toISOString(),lastMessage:'Starting sequential bulk application run.'
      };
      await setState(state);
      scheduleAdvance(100);
      return {ok:true,count:queue.length};
    });
  }

  async function skipAndContinue(message={}) {
    clearAdvanceTimers();
    const s=await getState();
    if(!s||s.index>=s.queue.length) throw new Error('No active or paused queue item to skip.');
    if(message.options) s.options=message.options;
    if(message.apiBase) s.apiBase=message.apiBase;
    if(!Array.isArray(s.skippedIds)) s.skippedIds=[];
    const curItem=s.queue[s.index];
    if(curItem) {
      const curAppId=curItem.application_id;
      const st=s.submittingClicked?'submission_unknown':'skipped';
      curItem.jobState='skipped';
      if(!s.skippedIds.includes(curAppId)) s.skippedIds.push(curAppId);
      syncBatchOutcome(s, curAppId, 'exception');
      s.lastCompletedStatus=st;
      try { await report(curAppId,st,'user_skipped','Skipped job by user; advancing to next queued job.'); } catch {}
      s.index++;
    }
    const doneSet=new Set([...(s.submittedIds||[]), ...(s.skippedIds||[])]);
    while(s.index<s.queue.length && (doneSet.has(s.queue[s.index].application_id) || ['submitted','skipped'].includes(s.queue[s.index].jobState))) {
      s.index++;
    }
    activeExecution=false;
    s.executionNonce='';
    s.running=true;s.activeLock=false;s.processing=false;s.submittingClicked=false;s.pausedForLogin=false;s.pausedForReview=false;
    s.jobState='queued';
    s.lastMessage=`Skipped previous job; loading #${Math.min(s.index+1, s.queue.length)}/${s.queue.length}…`;
    await setState(s);
    scheduleAdvance(150);
    return {ok:true};
  }

  async function retryCurrent(message={}) {
    return runExclusive(async () => {
      const s=await getState();
      if(!s||s.index>=s.queue.length||s.running||!s.tabId||activeExecution) throw new Error('No paused application tab to continue.');
      try { await chrome.tabs.get(s.tabId); } catch { throw new Error('The paused tab was closed. Use Skip & next instead.'); }
      if(message.options) s.options=message.options;
      if(message.apiBase) s.apiBase=message.apiBase;
      const nonce=crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+'-'+Math.random();
      s.running=true;s.activeLock=true;s.processing=true;s.submittingClicked=false;s.pausedForLogin=false;s.pausedForReview=false;
      s.jobState='loading';s.executionNonce=nonce;
      s.currentApplicationId=s.queue[s.index].application_id;
      s.lastMessage=`Continuing ${s.queue[s.index].company||''} — ${s.queue[s.index].job_title||''}`;
      await setState(s);
      await pushHud(s.tabId, s, 'Resuming application on this tab…');
      activeExecution=true;
      processTabSession(s.tabId, nonce).finally(()=>{activeExecution=false;});
      return {ok:true};
    });
  }

  async function handleTabUpdated(tabId, tab) {
    const s=await getState();
    if(s?.running && s.tabId===tabId) {
      await pushHud(tabId, s, 'Page loaded · checking form readiness…');
    }
    const probes=await probeTabFrames(tabId);
    if(s && !s.running && !activeExecution && s.pausedForLogin && s.tabId===tabId) {
      const hasForm=pickBestFrame(probes,'hasForm');
      const isLogin=pickBestFrame(probes,'isLoginWall');
      if(hasForm && !isLogin) {
        await retryCurrent();
        return;
      }
    }
    const map=await getTrackedTabs();
    const entry=map[String(tabId)];
    if(!entry || entry.status==='submitted') return;
    if(s?.running && s.tabId===tabId && (s.activeLock || activeExecution)) return;
    const conf=pickBestFrame(probes,'isConfirmation');
    if(conf) {
      await markTrackedSubmitted(tabId, tab.url, conf.confirmationText||'');
    } else {
      for(const p of probes) {
        try { await chrome.tabs.sendMessage(tabId,{type:'JOBPILOT_WATCH_CONFIRMATION'},{frameId:p.frameId}); } catch {}
      }
    }
  }

  async function markTrackedSubmitted(tabId, pageUrl, confirmationText) {
    const map=await getTrackedTabs();
    const entry=map[String(tabId)];
    if(!entry || entry.status==='submitted') return false;
    await report(entry.application_id,'submitted','confirmation','Submission confirmation detected automatically.',pageUrl||'',confirmationText||'');
    entry.status='submitted';
    entry.updatedAt=Date.now();
    map[String(tabId)]=entry;
    await chrome.storage.local.set({trackedAppsByTab:map});
    const s=await getState();
    if(s && (s.currentApplicationId===entry.application_id || s.queue?.some(q=>q.application_id===entry.application_id))) {
      syncBatchOutcome(s, entry.application_id, 'submitted');
      const idxItem=s.queue?.[s.index];
      const shouldAutoAdvance=!s.running && s.pausedForReview && !s.activeLock && idxItem?.application_id===entry.application_id && idxItem?.jobState!=='submitted';
      if(idxItem?.application_id===entry.application_id) idxItem.jobState='submitted';
      if(s.currentApplicationId===entry.application_id) {
        s.jobState='submitted';
        s.lastCompletedStatus='submitted';
      }
      s.lastMessage=`Applied ✓: ${confirmationText||'Confirmed'}`;
      if(shouldAutoAdvance) {
        s.index++;
        s.running=true;
        s.pausedForReview=false;
        await setState(s);
        await pushHud(tabId, s, 'Applied ✓ (auto-verified) · Opening next job…');
        scheduleAdvance(1100);
      } else {
        await setState(s);
        await pushHud(tabId, s, 'Applied ✓ (auto-verified)');
        if(s.tabId && s.tabId!==tabId) await pushHud(s.tabId, s);
      }
    }
    return true;
  }

  return {startBatch, skipAndContinue, retryCurrent, stopBatch, advanceIfReady, handleTabUpdated, markTrackedSubmitted};
})();

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab)=>{
  if(changeInfo.status!=='complete' || !isWebUrl(tab?.url||'')) return;
  QueueController.handleTabUpdated(tabId, tab).catch(()=>{});
});

chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  (async()=>{
    if(message?.apiBase) await chrome.storage.local.set({apiBase:message.apiBase});

    if(message?.type==='JOBPILOT_TRACK_TAB') {
      await trackTabApp(message.tabId, message.applicationId, message.candidateId, message.status||'in_progress');
      return {ok:true};
    }

    if(message?.type==='JOBPILOT_TAB_CONFIRMED') {
      const tabId=sender?.tab?.id;
      if(tabId) {
        const updated=await QueueController.markTrackedSubmitted(tabId, message.page_url||sender.tab.url||'', message.confirmation_text||'');
        return {ok:true,updated};
      }
      return {ok:false};
    }

    if(message?.type==='JOBPILOT_START_BATCH') return await QueueController.startBatch(message);
    if(message?.type==='JOBPILOT_RESUME_BATCH') return await QueueController.skipAndContinue(message);
    if(message?.type==='JOBPILOT_RETRY_CURRENT') return await QueueController.retryCurrent(message);
    if(message?.type==='JOBPILOT_STOP_BATCH') { await QueueController.stopBatch('Stopped by user.', false); return {ok:true}; }

    if(message?.type==='JOBPILOT_GENERATE_ANSWER') {
      return await api('/api/ai/application-answer',{method:'POST',body:JSON.stringify({
        candidate_id:message.candidate_id,job_id:message.job_id||'',job_title:message.job_title||'',
        job_description:message.job_description||'',question:message.question||''
      })});
    }

    if(message?.type==='JOBPILOT_GET_BATCH') return {state:await getState()};

    if(message?.type==='JOBPILOT_SUBMITTING') {
      const s=await getState();
      if(s && s.currentApplicationId===message.application_id) {
        s.submittingClicked=true;
        s.jobState='submitting';
        await setState(s);
        if(s.tabId) await pushHud(s.tabId, s, 'Submitting application…');
      }
      try { await report(message.application_id,'submitting','submit_clicked','JobPilot triggered the application submit control.',message.page_url||''); } catch(e) { return {ok:false,error:e.message}; }
      return {ok:true};
    }
  })().then(sendResponse).catch(e=>sendResponse({ok:false,error:e.message}));
  return true;
});

chrome.runtime.onInstalled.addListener(()=>console.info('JobPilot automation engine v0.11.0 installed.'));
chrome.alarms.onAlarm.addListener(a=>{
  if(a.name==='jobpilot-next') {
    QueueController.advanceIfReady().catch(()=>{});
  }
});
chrome.runtime.onStartup.addListener(async()=>{
  const s=await getState();
  if(s?.running || s?.activeLock){
    const interruptedState=s.submittingClicked ? 'submission_unknown' : 'needs_review';
    s.running=false;
    s.activeLock=false;
    s.processing=false;
    s.submittingClicked=false;
    s.jobState=interruptedState;
    s.pausedForReview=true;
    s.lastMessage=interruptedState==='submission_unknown'
      ? 'Browser restarted during submit; verify confirmation before retrying.'
      : 'Browser restarted mid-application; click Continue ↻ to resume without skipping.';
    await setState(s);
  }
});
