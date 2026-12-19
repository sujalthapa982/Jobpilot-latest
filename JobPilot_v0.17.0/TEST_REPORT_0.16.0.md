# Test report — 0.16.0

All tests below are offline, using dummy data. No real application or real candidate file was submitted.

| Suite | Outcome |
|---|---|
| JavaScript syntax checks (content, background, popup, frontend) | Pass |
| Python backend compilation | Pass |
| Python unittest discovery | 16 passed (includes CV migration, storage isolation, replacement/deletion and state mapping) |
| Apply detection | 9 passed; disabled Already Applied fixture updated to reflect stronger evidence requirement |
| Adaptive action labels | Pass |
| Existing hybrid Chromium fixtures | 11 checks passed |
| Existing browser safety fixture suite | Pass |
| New v0.16 Chromium fixtures | 12 scenarios passed |
| Queue mock regression | Pass; automatic Apply -> unknown external ATS -> autofill, sequential processing, manual Skip, safe deferral and startup recovery |
| Live sites | Not tested |

The new Chromium scenarios cover candidate fields and dynamic controls, phone/code, numeric range, verified radio, preservation of existing values, separate resume/CV attachment, optional Skip, unresolved required answers, legal consent, weak vs strong existing-application indicators, positive confirmation, an unfamiliar short form, French Next, a document CTA revealing file input, and HUD dragging/minimize. Browser fixture tests use a synthetic page identity and actual Chromium DOM/file APIs, not actual external site navigation. The queue test uses mocks, not real employers. No 80–100% live success rate is established.

Reproduce (from project root, with dependencies and Chromium/Playwright available):
```
python -m compileall -q backend
python -m unittest discover -s tests -p 'test_*.py'
node --check extension/content.js
node --check extension/background.js
node --check extension/popup.js
node --check frontend/app.js
node tests/test_apply_detection.mjs
node tests/test_adaptive_detection.mjs
node tests/test_extension_queue.mjs
python tests/test_browser_safety.py
python tests/test_hybrid_browser.py
python tests/test_v16_browser.py
```
