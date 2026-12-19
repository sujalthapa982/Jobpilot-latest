import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const bgPath = path.resolve('extension/background.js');
const bgCode = fs.readFileSync(bgPath, 'utf8');

const storageData = {};
const createdTabs = [];
const reports = [];
let nextTabId = 100;
let listeners = { onUpdated: [], onMessage: [], onInstalled: [], onAlarm: [], onStartup: [] };

// Scripted scenario for 3 queued Workday jobs:
// Job 1 (tab 101): Apply -> step 1 next_step -> step 2 submitted
// Job 2 (tab 102): Apply -> step 1 needs_review (pauses queue; Job 3 must NOT open!)
// Then user retries Job 2 -> submitted -> Job 3 (tab 103) opens -> submitted!
const tabPhase = {};
const applyClicks = [];
const appliedTabs = new Set();

function makeChromeMock() {
  return {
    storage: {
      local: {
        async get(k) {
          if (typeof k === 'string') return { [k]: storageData[k] };
          if (Array.isArray(k)) return Object.fromEntries(k.map(x => [x, storageData[x]]));
          return { ...storageData };
        },
        async set(obj) { Object.assign(storageData, obj); }
      }
    },
    alarms: {
      async create() {},
      async clear() {},
      onAlarm: { addListener: fn => listeners.onAlarm.push(fn) }
    },
    notifications: {
      async create() {}
    },
    scripting: {
      async executeScript({ func }) {
        if (!func) return [];
        const activeId = createdTabs[createdTabs.length - 1]?.id;
        const activeTab=createdTabs.find(t=>t.id===activeId);
        const needsApply=activeTab?.url.includes("job1")&&!appliedTabs.has(activeId);
        return [{
          frameId: 0,
          result: {
            hasForm: !needsApply,
            isReviewPage: (tabPhase[activeId] || 0) >= 1,
            applyFound: !!needsApply,
            applyText: needsApply?"Apply Now":"",applyKey:needsApply?"Apply Now":"",pageUrl:activeTab?.url,formFieldCount:needsApply?0:3,
            isConfirmation: false,
            isLoginWall: false,
            hasSpinner: false,
            pageSignature: `sig-${activeId}-${tabPhase[activeId] || 0}`,
            pageError: '',
            ats: 'Workday',
            score: 510
          }
        }];
      }
    },
    tabs: {
      async query() { return createdTabs.map(t => ({ ...t })); },
      async get(id) {
        const t = createdTabs.find(x => x.id === id);
        if (!t) throw new Error('Tab closed');
        return { ...t };
      },
      async create({ url }) {
        const id = ++nextTabId;
        const tab = { id, url, status: 'complete', active: true };
        createdTabs.push(tab);
        tabPhase[id] = 0;
        return { ...tab };
      },
      async remove(id) {
        const i = createdTabs.findIndex(x => x.id === id);
        if (i >= 0) createdTabs.splice(i, 1);
      },
      async update(id, { url }) {
        const t = createdTabs.find(x => x.id === id);
        if (t) t.url = url;
      },
      async sendMessage(tabId, msg) {
        if (msg.type === 'JOBPILOT_HUD_UPDATE' || msg.type === 'JOBPILOT_WATCH_CONFIRMATION') return { ok: true };
        if(msg.type==='JOBPILOT_CLICK_APPLY') {
          applyClicks.push(tabId); appliedTabs.add(tabId);
          const t=createdTabs.find(x=>x.id===tabId);t.url='https://unknown-ats.example/job1/application';
          return {ok:true,message:'Clicked Apply',href:t.url};
        }
        if (msg.type === 'JOBPILOT_AUTOMATE_STEP') {
          const t = createdTabs.find(x => x.id === tabId);
          const u = t?.url || '';
          const p = tabPhase[tabId] || 0;
          // Job 1: step 1 -> next_step, step 2 -> submitted
          if (u.includes('job1')) {
            assert.ok(appliedTabs.has(tabId),'Automatic Apply must precede automatic autofill');
            assert.equal(msg.application.__jpVerifiedPageUrl,u,'External ATS identity retained');
            if (p === 0) {
              tabPhase[tabId] = 1;
              return { status: 'next_step', prevSignature: `sig-${tabId}-0`, prevUrl: u };
            }
            return { status: 'submitted', stage: 'confirmation', confirmation_text: 'Thank you for applying' };
          }
          // Job 2: first try pauses with needs_review; retry submits!
          if (u.includes('job2')) {
            if (p === 0) {
              tabPhase[tabId] = 1;
              return { status: 'needs_review', stage: 'validation', message: 'Desired Compensation required' };
            }
            return { status: 'submitted', stage: 'confirmation', confirmation_text: 'Application submitted' };
          }
          // Job 3: submits immediately
          return { status: 'submitted', stage: 'confirmation', confirmation_text: 'Application submitted' };
        }
        return { ok: true };
      },
      onUpdated: { addListener: fn => listeners.onUpdated.push(fn) }
    },
    runtime: {
      onMessage: { addListener: fn => listeners.onMessage.push(fn) },
      onInstalled: { addListener: fn => listeners.onInstalled.push(fn) },
      onStartup: { addListener: fn => listeners.onStartup.push(fn) }
    }
  };
}

const mockFetch = async (url, opts = {}) => {
  if (url.includes('/api/extension/queue')) {
    return {
      ok: true,
      async json() {
        return {
          queue: [
            { application_id: 'app-1', candidate_id: 'cand-1', company: 'CrowdStrike', job_title: 'Cloud Eng', job_url: 'https://wd1.myworkdayjobs.com/job1', email: 'a@test.com', answer_bank: {} },
            { application_id: 'app-2', candidate_id: 'cand-1', company: 'Solenis', job_title: 'DevOps', job_url: 'https://wd1.myworkdayjobs.com/job2', email: 'a@test.com', answer_bank: {} },
            { application_id: 'app-3', candidate_id: 'cand-1', company: 'Acme', job_title: 'SRE', job_url: 'https://wd1.myworkdayjobs.com/job3', email: 'a@test.com', answer_bank: {} }
          ]
        };
      }
    };
  }
  if (url.includes('/api/extension/report')) {
    reports.push(JSON.parse(opts.body));
    return { ok: true, async json() { return { ok: true }; } };
  }
  if (url.includes('/api/extension/resume/') || url.includes('/api/extension/cv/')) {
    return { ok: false };
  }
  return { ok: true, async json() { return {}; } };
};

const ctx = {
  chrome: makeChromeMock(),
  fetch: mockFetch,
  URL,
  crypto: { randomUUID: () => 'nonce-' + Math.random().toString(36).slice(2) },
  console,
  setTimeout,
  clearTimeout
};
vm.createContext(ctx);
vm.runInContext(bgCode, ctx);

function sendRuntimeMessage(msg) {
  return new Promise((resolve) => {
    listeners.onMessage[0](msg, {}, resolve);
  });
}

async function waitUntil(pred, timeoutMs = 15000) {
  const s = Date.now();
  while (Date.now() - s < timeoutMs) {
    if (await pred()) return;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for condition');
}

// 1. Start 3-job sequential batch
const startRes = await sendRuntimeMessage({ type: 'JOBPILOT_START_BATCH', candidate_id: 'cand-1' });
assert.equal(startRes.ok, true);
assert.equal(startRes.count, 3);

// Wait until Job 2 pauses with needs_review (Job 1 must have finished first, Job 3 must NOT have opened!)
await waitUntil(() => {
  const b = storageData.jobpilotBatch;
  return b && !b.running && b.index === 1 && b.jobState === 'needs_review';
}, 20000);

assert.equal(applyClicks.length,1,'Exactly one Apply click before automatic autofill');
assert.equal(storageData.jobpilotBatch.submitted, 1, 'Job 1 should be counted submitted');
assert.equal(storageData.jobpilotBatch.exceptions, 1, 'Job 2 should pause with exception');
assert.equal(nextTabId, 102, 'Job 3 tab must NOT open while Job 2 is paused');

// 2. Retry Job 2 -> should finish Job 2 as submitted, then open Job 3, finish Job 3, and complete batch!
const retryRes = await sendRuntimeMessage({ type: 'JOBPILOT_RETRY_CURRENT' });
assert.equal(retryRes.ok, true);

await waitUntil(() => {
  const b = storageData.jobpilotBatch;
  return b && !b.running && b.index === 3 && b.finishedAt;
}, 25000);

assert.equal(storageData.jobpilotBatch.submitted, 3, 'All 3 jobs should be submitted sequentially');
assert.equal(storageData.jobpilotBatch.exceptions, 0, 'Exception count should reconcile to 0 after retry');
assert.equal(nextTabId, 103, 'Exactly 3 tabs opened sequentially');

// 3. Test Skip / Next advances to next unvisited job and NEVER reopens the same job
const skipStart = await sendRuntimeMessage({ type: 'JOBPILOT_START_BATCH', candidate_id: 'cand-1' });
assert.equal(skipStart.ok, true);
await waitUntil(() => storageData.jobpilotBatch && storageData.jobpilotBatch.index === 1 && !storageData.jobpilotBatch.running, 20000);
const tabBeforeSkip = nextTabId;
const skipRes = await sendRuntimeMessage({ type: 'JOBPILOT_RESUME_BATCH' });
assert.equal(skipRes.ok, true);
await waitUntil(() => storageData.jobpilotBatch && storageData.jobpilotBatch.index === 3 && !storageData.jobpilotBatch.running, 20000);
assert.equal(storageData.jobpilotBatch.queue[1].jobState, 'skipped', 'Job 2 must be marked skipped');
assert.equal(storageData.jobpilotBatch.queue[2].jobState, 'submitted', 'Job 3 must open and complete after skipping Job 2');
assert.ok(nextTabId > tabBeforeSkip, 'A new tab for Job 3 must open rather than reopening Job 2');

// New opt-in behavior: defer validation failure and proceed without manual Skip.
const autoStart=await sendRuntimeMessage({type:'JOBPILOT_START_BATCH',candidate_id:'cand-1',options:{autoDefer:true,autoSubmit:true}});
assert.equal(autoStart.ok,true);
await waitUntil(()=>storageData.jobpilotBatch.index===3&&!storageData.jobpilotBatch.running,20000);
assert.equal(storageData.jobpilotBatch.queue[1].jobState,'deferred');
assert.equal(storageData.jobpilotBatch.queue[2].jobState,'submitted');
assert.equal(storageData.jobpilotBatch.exceptions,1);

// 4. Test browser restart recovery preserves unfinished state
storageData.jobpilotBatch.running = true;
storageData.jobpilotBatch.activeLock = true;
storageData.jobpilotBatch.submittingClicked = true;
await listeners.onStartup[0]();
assert.equal(storageData.jobpilotBatch.running, false);
assert.equal(storageData.jobpilotBatch.activeLock, false);
assert.equal(storageData.jobpilotBatch.jobState, 'submission_unknown');

// 5. Verify EEO / Veteran negative option matching never matches positive protected-veteran option
const contentCode = fs.readFileSync(path.resolve('extension/content.js'), 'utf8');
const eeoSnippet = contentCode.slice(contentCode.indexOf('function escapeRegex'), contentCode.indexOf('function nativeSet'));
const buildSyn = contentCode.slice(contentCode.indexOf('function buildOptionSynonyms'), contentCode.indexOf('function getValidDropdownOptions'));
const eeoCtx = {
  norm: s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),
  US_STATES: {}
};
vm.createContext(eeoCtx);
vm.runInContext(eeoSnippet + '\n' + buildSyn, eeoCtx);

const vetOptions = [
  { text: 'I identify as one or more of the classifications of a protected veteran' },
  { text: 'I am a protected veteran' },
  { text: 'I am not a protected veteran' },
  { text: 'I do not wish to answer' }
];
for (const negVal of ['Not a Veteran', 'I am not a protected veteran', 'No']) {
  const picked = eeoCtx.matchOptionElement(vetOptions, [negVal], o => o.text);
  assert.equal(picked?.text, 'I am not a protected veteran', `"${negVal}" must match negative option only`);
}
const posPicked = eeoCtx.matchOptionElement(vetOptions, ['I am a protected veteran'], o => o.text);
assert.equal(posPicked?.text, 'I am a protected veteran', 'Positive value must match positive option');

// 6. Verify Hirist CTC/Notice strict Answer Bank lookup (never fabricated) + how_heard priority
const semCtx = {
  norm: s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),
  findBankAnswer: (bank, candidates) => {
    for (const c of candidates) {
      const k = Object.keys(bank).find(x => semCtx.norm(x) === semCtx.norm(c));
      if (k) return bank[k];
    }
    return undefined;
  },
  resolveCandidateCountry: () => ({ country: 'India', code: '+91', label: 'India (+91)' })
};
vm.createContext(semCtx);
const semSnippet = contentCode.slice(contentCode.indexOf('function classifyQuestion'), contentCode.indexOf('function escapeRegex'));
vm.runInContext(semSnippet, semCtx);
assert.equal(semCtx.matchSemanticAnswer(['Current CTC'], {}, {}), undefined, 'Missing CTC must NEVER be invented');
assert.equal(semCtx.matchSemanticAnswer(['Expected CTC'], { 'Expected CTC': '24 LPA' }, {}), '24 LPA', 'Verified CTC must be returned');
assert.equal(semCtx.matchSemanticAnswer(['Notice Period'], { 'Notice Period': '30 days' }, {}), '30 days', 'Verified Notice Period must be returned');
assert.equal(semCtx.classifyQuestion('Current CTC (LPA)'), 'compensation_notice');
assert.equal(semCtx.matchSemanticAnswer(['How Did You Hear About Us?'], {}, {}), undefined, 'Missing referral source must not be invented');

assert.equal(semCtx.matchSemanticAnswer(['Relevant Experience'], {'Total Experience':'5'}, {}), undefined);
assert.equal(semCtx.matchSemanticAnswer(['Annual compensation you are seeking'], {'Expected Salary':'120000'}, {}),'120000');
assert.equal(semCtx.matchSemanticAnswer(['Are you at least 18 years old?'], {}, {}),undefined);
console.log('ALL_V16_EXTENSION_QUEUE_TESTS_PASSED: Apply -> external ATS -> automatic autofill, sequential queue, skip advance, startup recovery, EEO negative matching, and Hirist strict CTC/Notice checks verified.');
