import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const background = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');

// Load the same pure label classifiers used by the content script.
const start = content.indexOf('  const actionNorm = value =>');
const end = content.indexOf('  // Query open shadow roots', start);
assert.ok(start >= 0 && end > start, 'adaptive detection helpers exist');
const helpers = content.slice(start, end);
const context = {
  norm: value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
  actionNorm: value => String(value || '').normalize('NFKD').replace(/([\p{Script=Latin}])\p{M}+/gu,'$1').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim(),
};
vm.createContext(context);
vm.runInContext(`${helpers}\nthis.isApplyActionLabel=isApplyActionLabel;this.isSubmitActionLabel=isSubmitActionLabel;this.isNextActionLabel=isNextActionLabel;this.isStrongSubmissionSignal=isStrongSubmissionSignal;this.hasAppliedTick=hasAppliedTick;`, context);

for (const label of [
  'Apply', 'Apply Now', 'Easy Apply', 'Quick Apply', 'One-Click Apply', '1 Click Apply',
  'Apply for this job', 'Apply to this role', 'Apply for this opportunity', 'Start Application',
  'Apply on company website', 'I am interested in this role'
]) assert.equal(context.isApplyActionLabel(label), true, `${label} should be recognized as an Apply CTA`);
for (const label of ['Applied', 'Already Applied', 'Save Job', 'Search Jobs', 'Sign In', 'Job Alerts']) {
  assert.equal(context.isApplyActionLabel(label), false, `${label} must not be clicked as an Apply CTA`);
}


for (const label of [
  'Postuler maintenant', 'Candidater', 'Solicitar ahora', 'Jetzt bewerben', 'Nu solliciteren',
  'Candidati ora', 'Aplikuj teraz', 'Ansök nu', 'Başvur', '応募する', '지원하기', '立即申请',
  'Откликнуться', 'قدم الآن', 'अभी आवेदन करें', 'Lamar Sekarang', 'Ứng tuyển ngay'
]) assert.equal(context.isApplyActionLabel(label), true, `${label} should be recognized as an international Apply CTA`);

for (const label of ['Submit', 'Submit Application', 'Complete Application', 'Finish Application']) {
  assert.equal(context.isSubmitActionLabel(label), true, `${label} should be recognized as final submit`);
}
for (const label of ['Next', 'Continue', 'Continue Application', 'Review Application', 'Proceed to Next Step']) {
  assert.equal(context.isNextActionLabel(label), true, `${label} should be recognized as a progression action`);
}

for (const signal of [
  'Applied ✓', 'Application submitted successfully', 'Thank you for applying',
  'We have received your application', 'Your application has been received', 'Already applied'
]) assert.equal(context.isStrongSubmissionSignal(signal), true, `${signal} should count as positive submission evidence`);
assert.equal(context.hasAppliedTick('Applied ✓'), true, 'Applied tick must count as positive confirmation');
assert.equal(context.hasAppliedTick('Applied'), true, 'A primary Applied status is a positive confirmation');
assert.equal(context.hasAppliedTick('Application saved as draft'), false, 'Draft is not submitted');

for (const signal of ['Congratulations!', 'Application saved as draft', 'Your profile was updated', 'Apply now']) {
  assert.equal(context.isStrongSubmissionSignal(signal), false, `${signal} is not enough to claim submission`);
}

assert.match(content, /External employer\/ATS redirects are valid apply flows/);
assert.doesNotMatch(content, /target\.origin\s*!==\s*location\.origin/,
  'cross-domain Apply destinations must not be rejected by origin');
assert.match(content, /role=\\?"status\\?"/);
assert.match(background, /t\.openerTabId===tabId/,
  'redirected tabs must be correlated to the tab that clicked Apply');
assert.doesNotMatch(background, /chrome\.tabs\.remove\(oldId\)/,
  'source job page must stay open during redirect continuation');

console.log('Adaptive portal detection regression tests passed.');
