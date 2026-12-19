# JobPilot v0.17.0 — Winter Edition

## Included in this build

- A full visual refresh for the web dashboard and Chrome/Edge extension popup, using a layered evergreen, warm ivory, cranberry, clay and brass palette rather than the previous blue/gold treatment.
- New editorial typography, softer card geometry, improved hover states, a seasonal dashboard feature ribbon and restrained snowfall texture.
- Time-aware dashboard greeting: morning, afternoon, evening and night, using the computer's local time.
- A rotating set of short, sarcastic progress/status messages. Messages are cosmetic and do not represent application outcomes.
- Existing Good Morning 15-click Easter egg retained in `frontend/app.js` without changing its click threshold or popup behavior.
- Project Nightfall: hold Shift and type `PILOTMODE` while on the dashboard. Inputs and editable fields are excluded.
- Raigen's Break Room: click the coffee button five times on the dashboard, then play Snake. The reveal triggers after exactly two apples and uses the user-supplied image at `frontend/assets/raigen-break-room-baby.jpg` with the requested message.
- Easter egg overlays are cosmetic and do not touch the application queue or candidate data.
- Extension manifest version updated to 0.17.0.

## Preserved

- Existing backend, SQLite schema and data paths.
- Existing candidate, resume/CV, dataset, matching, application tracker, queue, ATS detection and browser automation code.
- Existing v0.16.0 regression tests and test fixtures.

## Validation performed

- Python unittest discovery: 16 tests passed.
- Python backend compile check passed.
- JavaScript syntax checks passed for frontend/app.js, frontend/easter-eggs.js, extension/content.js, extension/background.js and extension/popup.js.
- Adaptive portal detection regression test passed.
- Apply-target regression suite: 9 tests passed.

The extension queue test did not finish within the execution time limit in this build session; it is not reported as passed here.

## Important scope note

This Winter Edition applies the UI refresh, time-aware greeting, progress-message rotation and the three agreed Easter eggs. It preserves the v0.16.0 automation engine. The larger v0.17 roadmap items—provider-independent AI routing (Groq/Gemini/OpenRouter with optional Ollama), full redirect-journey orchestration, and expanded universal radio/custom-dropdown/autocomplete form handling—remain separate engineering work and are not claimed as completed or universally compatible in this package. Real ATS/live employer testing is still required.
