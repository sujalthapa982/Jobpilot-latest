import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const CONTENT = fs.readFileSync(fileURLToPath(new URL('../extension/content.js', import.meta.url)), 'utf8');

function makeEl(text, opts = {}) {
  return {
    innerText: text,
    value: opts.value || '',
    title: opts.title || '',
    disabled: !!opts.disabled,
    href: opts.href || '',
    tagName: opts.tagName || 'BUTTON',
    type: opts.type || '',
    _inMain: !!opts.inMain,
    _inRelated: !!opts.inRelated,
    clicked: 0,
    getAttribute: (k) => (opts.attrs || {})[k] || (k === 'aria-label' ? opts.ariaLabel || '' : '') || '',
    closest: (sel) => {
      if (!sel) return null;
      if (opts.inRelated && /recommend|similar|related|suggest|job-card|jobcard|job-list|search-result|nav|footer/i.test(sel)) return {};
      return null;
    },
    scrollIntoView() {},
    focus() {},
    click() { this.clicked += 1; },
    dispatchEvent() {},
    getBoundingClientRect() { return { width: 120, height: 40, top: 100, left: 100, right: 220, bottom: 140 }; },
  };
}

function boot({ buttons = [], inputs = [], fileInputs = [], mainText = '', bodyText = '', statusEls = [], mainText2 = '' } = {}) {
  let listener = null;
  const mainEl = {
    contains: (el) => !!el._inMain,
    getAttribute: () => '',
    closest: () => null,
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    innerText: mainText || bodyText,
    querySelectorAll: (sel) => qsAll(sel),
  };
  const qsAll = (sel) => {
    if (sel.includes('a,button') || sel.includes('button,[role="button"]') || sel.includes('button,span,div')) return buttons;
    if (sel.includes('main,[role="main"]')) return [mainEl];
    if (sel.includes('input:not([type="hidden"])')) return inputs.filter((el) => !el._file);
    if (sel.startsWith('input[type="file"]')) return fileInputs;
    if (sel.includes('[role="status"]')) return statusEls;
    return [];
  };
  const sandbox = {
    console, URL, setTimeout, clearTimeout, Date,
    window: { top: {}, self: {} },
    document: {
      title: mainText || bodyText,
      body: { innerText: bodyText || mainText },
      querySelectorAll: qsAll,
      querySelector: (sel) => {
        if (sel.includes('main')) return mainEl;
        return null;
      },
      getElementById: () => null,
    },
    location: { href: 'https://example.com/jobs/123', hostname: 'example.com', origin: 'https://example.com' },
    sessionStorage: { getItem: () => null, setItem() {} },
    chrome: { runtime: { onMessage: { addListener(fn) { listener = fn; } }, sendMessage: async () => ({}) } },
    MutationObserver: class { observe() {} disconnect() {} },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', pointerEvents: 'auto' }),
  };
  sandbox.self = sandbox.window;
  sandbox.window.window = sandbox.window;
  sandbox.window.self = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(CONTENT, sandbox, { filename: 'content.js' });
  assert.ok(listener, 'content script registered a message listener');
  return { probe: () => sandbox.window.__jobpilotProbe(), send: (msg) => new Promise((res) => listener(msg, {}, res)) };
}

let passed = 0;
function ok(name, fn) { fn(); passed += 1; console.log('ok -', name); }

ok('target job Apply wins over a recommended-job Apply', () => {
  const mainApply = makeEl('Apply for this job', { inMain: true });
  const recommendedApply = makeEl('Apply', { inRelated: true });
  const { probe } = boot({
    buttons: [mainApply, recommendedApply],
    mainText: 'Senior DevOps Engineer at Acme Corp',
    bodyText: 'Senior DevOps Engineer at Acme Corp',
  });
  const p = probe();
  assert.equal(p.applyFound, true, 'apply found');
  assert.equal(p.applyKind, 'apply');
  assert.equal(mainApply.clicked, 0);
});

ok('recommended Apply alone is ignored (no target Apply)', () => {
  const recommendedApply = makeEl('Apply', { inRelated: true });
  const { probe } = boot({ buttons: [recommendedApply], mainText: 'Senior DevOps Engineer', bodyText: 'Senior DevOps Engineer' });
  assert.equal(probe().applyFound, false);
});

ok('login/register login-to-apply is clickable', () => {
  const { probe } = boot({ buttons: [makeEl('Login to Apply', { inMain: true })], mainText: 'Data Analyst at Beta', bodyText: 'Data Analyst at Beta' });
  const p = probe();
  assert.equal(p.applyFound, true);
  assert.equal(p.applyKind, 'auth_apply');
});

ok('ambiguous twin Apply buttons are not auto-clicked', () => {
  const a = makeEl('Apply', { inMain: true });
  const b = makeEl('Apply', { inMain: true });
  const { probe } = boot({ buttons: [a, b], mainText: 'Engineer at Gamma', bodyText: 'Engineer at Gamma' });
  assert.equal(probe().applyFound, false);
});

ok('job detail with newsletter email is not misread as an application form', () => {
  const email = makeEl('', { tagName: 'INPUT', type: 'email', value: '', attrs: { placeholder: 'Email address' } });
  const apply = makeEl('Apply Now', { inMain: true });
  const { probe } = boot({ buttons: [apply], inputs: [email], mainText: 'Architect at Delta', bodyText: 'Architect at Delta Get similar jobs by email' });
  const p = probe();
  assert.equal(p.hasForm, false, 'detail page must not look like a form');
  assert.equal(p.applyFound, true);
});

ok('already-applied state is recognized without clicking Apply', () => {
  const applied = makeEl('Already Applied', { inMain: true, disabled: true });
  const { probe } = boot({ buttons: [applied], mainText: 'QA Lead at Epsilon', bodyText: 'QA Lead at Epsilon' });
  const p = probe();
  assert.equal(p.alreadyApplied, true);
  assert.equal(p.applyFound, false);
});

ok('fill-only mode still clicks the target Apply button', async () => {
  const apply = makeEl('Apply', { inMain: true });
  const { send } = boot({ buttons: [apply], mainText: 'SRE at Zeta', bodyText: 'SRE at Zeta' });
  const res = await send({ type: 'JOBPILOT_CLICK_APPLY', application: { job_title: 'SRE', company: 'Zeta' } });
  assert.equal(res.ok, true);
  assert.equal(apply.clicked, 1);
});

ok('Workday Autofill with Resume is preferred over Apply Manually', () => {
  const auto = makeEl('Autofill with Resume', { inMain: true, attrs: { 'data-automation-id': 'autofillWithResume' } });
  const manual = makeEl('Apply Manually', { inMain: true, attrs: { 'data-automation-id': 'applyManually' } });
  const { probe } = boot({ buttons: [auto, manual], mainText: 'Engineer at Eta', bodyText: 'Engineer at Eta' });
  const p = probe();
  assert.equal(p.applyFound, true);
  assert.match(p.applyText, /Autofill with Resume/i);
});

ok('a bare unstyled Applied label is not treated as already applied', () => {
  const tab = makeEl('Applied', { tagName: 'SPAN', inMain: true });
  const { probe } = boot({ buttons: [tab], mainText: 'Analyst at Zeta', bodyText: 'Analyst at Zeta' });
  assert.equal(probe().alreadyApplied, false);
});

console.log(`\nALL ${passed} APPLY DETECTION TESTS PASSED`);

const bg = fs.readFileSync(fileURLToPath(new URL('../extension/background.js', import.meta.url)), 'utf8');
assert.ok(!bg.includes('Fill-only mode: open the application form manually.'), 'old fill-only no_form guard must be gone');
assert.ok(bg.includes("s.options?.autoSubmit!==true"), 'submission must still be gated on autoSubmit');
assert.ok(!/JOBPILOT_CLICK_APPLY[^\n]*autoSubmit!==true/.test(CONTENT), 'Apply click must not require autoSubmit');
