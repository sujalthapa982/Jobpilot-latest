# Changelog

## 0.12.1 — automation repair
- Removed the dashboard login/registration gate; the app opens directly in local single-user mode. Server still binds to `127.0.0.1`.
- Apply detection now works in fill-only mode: Apply/Apply-for-job is clicked regardless of `autoSubmit`, while form submission stays gated on `autoSubmit`.
- Target verification relaxed so same-site redirects and pages that drop the job title still continue.
- Recommendation/similar-job containers are excluded but legitimate sidebar/sticky Apply buttons are no longer rejected.
- Expanded Apply, login-to-apply, and already-applied recognition (`Apply for Job`, `Apply with CV`, `1-Click Apply`, `Login to Apply`, `Already Applied`).
- Job-detail pages with a newsletter/email box are no longer misclassified as application forms.
- Added `already_applied` status (DB/report/frontend) so existing applications are recorded and the queue advances instead of pausing as Needs Review.
- Post-submit `Applied` badges now count as confirmation (fixes portals like Jobringer recording successful submits as Needs Review).
- Added runnable Apply-detection regression test: `node tests/test_apply_detection.mjs`.

## 0.12.0 — test release
- Scoped job actions and confirmation recognition; safer handling of ambiguous controls.
- Expanded candidate onboarding, resume suggestions, skills and experience extraction, missing question filter.
- More conservative answer matching and no default referral or eligibility answers.
- Optional queue deferral, restart/uncertain-submission safeguards, new-tab opener checks.
- Session-only Workday credential entry and expected-origin validation.
- Improved Workday upload validation and login-wall detection.
- Isolated DB tests, resume tests, Chromium fixture tests, and queue deferral regression coverage.
- Existing API/data schema preserved; no destructive migration. `JOBPILOT_DATA_DIR` can override local runtime directory.

## 0.16.0
- Adaptive post-Apply field filling, CV storage and routing, phone and option matching, optional Skip, contextual progression, confirmation safeguards and draggable HUD. See RELEASE_0.16.0.md for limitations.


## 0.17.0 — Adaptive automation foundation
- Added Groq → Gemini → OpenRouter AI provider routing, with optional OpenAI and Ollama compatibility.
- Added provider configuration fields to local Settings and kept credentials backend-side.
- Added AI form interpretation endpoint with strict JSON validation and human-review requirement.
- Added deterministic ATS/platform detection endpoint.
- Extended accessible ARIA checkbox and custom combobox/listbox handling using verified candidate answers.
- Added bounded same-tab/new-tab application navigation lineage records.
- Preserved Winter Edition visuals, all three Easter eggs, existing candidate data, queue, database and baseline automation.
- Live ATS compatibility remains subject to user-run testing.

### AI extension bridge completion
- Wired the content script's eligible-field scan to the background service worker and local `/api/ai/interpret-form` endpoint.
- Added deterministic exact-match validation against candidate profile and answer-bank facts before any AI-proposed value can be used.
- Added an AI provider connection test endpoint and Settings button so users can verify a real provider response after saving keys.
- AI keys remain backend-only. Legal, sensitive, compensation, authorization and uncertain fields remain excluded from automatic AI mapping.
