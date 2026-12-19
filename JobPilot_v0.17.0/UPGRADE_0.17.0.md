# v0.17.0 Adaptive Automation Upgrade

This build preserves the completed Winter Edition UI and all three existing Easter eggs. The remaining changes focus on AI and adaptive automation.

## Included
- Multi-provider AI routing: Groq, Gemini, OpenRouter, optional OpenAI compatibility and optional Ollama.
- Provider configuration in Settings.
- AI form interpretation endpoint (`POST /api/ai/interpret-form`).
- ATS detection endpoint (`POST /api/automation/detect-platform`).
- ARIA checkbox and custom combobox/listbox handling in the extension.
- Same-tab/new-tab redirect journey lineage tracking.
- Regression tests and updated test report.

## Configuration
Open JobPilot Settings and enter the API keys for the providers you want to use. The backend stores credentials in `data/integrations.json`; do not share that file. Groq, Gemini and OpenRouter are tried in that order. Enable Ollama only if you want it as a local fallback.

## Important
The new redirect tracker records navigation lineage; unattended cross-tab handoff still needs live validation. New ATS-specific adapters are not all complete. Unknown portals continue through generic detection/automation where possible. AI drafts require human review. CAPTCHA, OTP, legal declarations and uncertain outcomes must pause.

## Upgrade
1. Back up the existing project folder and `data` directory.
2. Extract this release into a new folder.
3. Preserve/migrate the existing `data` directory if the new package is not being used with the included database.
4. Install dependencies and launch using `start-windows.bat`.
5. Configure AI providers in Settings.
6. Reload the unpacked Chrome/Edge extension from the release's `extension` folder.
7. Run synthetic tests, then test a small number of real applications with manual supervision.
