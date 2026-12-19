# JobPilot v0.17.0 — Adaptive Automation Build Test Report

## Scope implemented in this build

- Provider-independent AI router: Groq → Gemini → OpenRouter, optional legacy OpenAI, optional Ollama.
- Local Settings fields for provider API keys; secrets remain in backend integrations storage.
- AI form interpretation endpoint with strict JSON parsing and human-review requirement.
- Deterministic ATS/platform detection endpoint for Workday, Greenhouse, Lever, iCIMS, SmartRecruiters, Ashby, Taleo, SuccessFactors, Jobvite and Naukri; unknown sites fall back to generic adaptive classification.
- Additional ARIA checkbox and custom combobox/listbox selection using existing candidate answer matching.
- Same-tab and new-tab application navigation lineage records, bounded to 12 URL hops and associated with the original queued job.
- Existing UI, Easter eggs, database, queue and original automation code retained.

## Automated checks

| Check | Result |
|---|---|
| Python compilation | PASS |
| Python unittest suite | PASS — 21 tests |
| JavaScript syntax: content.js | PASS |
| JavaScript syntax: background.js | PASS |
| JavaScript syntax: popup.js | PASS |
| JavaScript syntax: frontend/app.js | PASS |
| JavaScript syntax: easter-eggs.js | PASS |
| Apply detection regression | PASS — 9 tests |
| Adaptive detection regression | PASS |
| Extension queue regression | PASS |
| Backend import and platform-detection API smoke test | PASS |

## Important limitations

- No real employer ATS website was exercised in this build environment.
- No real application was submitted.
- Cross-tab and redirect lineage is recorded, but fully unattended cross-tab handoff has not been proven; user live testing is required before claiming it works across every portal.
- The new custom ARIA control handlers are best-effort and require portal-specific validation.
- New ATS-specific adapters for every listed platform are not all complete. Existing Workday/Greenhouse foundations remain; other platforms use detection and generic automation where no dedicated adapter exists.
- Provider API keys, model availability, quotas and connectivity must be configured and tested by the user. Provider fallback is covered by mocked unit tests, not live API calls.
- AI-generated candidate answers remain review-required. Sensitive/legal/eligibility declarations are not auto-answered.

## Release decision

This is an integration build with tested backend, extension and UI syntax/regression coverage. It is not certified as universally compatible or production-ready. Back up the existing JobPilot folder and database before installation. Keep the original v0.16.0 ZIP unchanged.

## AI extension bridge follow-up validation
- Python unittest discovery: 24 passed (including 3 exact-fact AI mapping validation tests).
- JavaScript syntax checks: all extension scripts and frontend app passed.
- Backend Python compile check passed.
- Apply detection regression: 9 passed.
- Adaptive portal detection regression passed.
- Browser safety and hybrid browser suites passed.
- v0.16 synthetic Chromium/browser regression suite passed.
- `tests/test_extension_queue.mjs` did not complete within the 60-second execution window in this environment; no pass is claimed for that test in this follow-up run.
- No real employer ATS or live application submission was performed. Provider connection must be verified by the new Settings → Test AI connection control using the user's own API key.
