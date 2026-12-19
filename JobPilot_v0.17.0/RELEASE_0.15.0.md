# JobPilot 0.15.0 Hybrid — portal test build

Base: supplied v0.12.0 archive (4), whose source identified itself as v0.12.1. Donor: supplied v0.14.0 Global Adaptive No Login. Base candidate management, backend API, smart autofill and dashboard retained. No live portal success is certified by this release.

## Changes
- Adapted donor-style Apply labels, candidate scoring, custom controls and open Shadow DOM detection. Relaxed broad search-result container rejection for associated job detail panels; stable job IDs and exact page identity can outweigh stale imported metadata. Equivalent CTA selection is allowed when association is established; ambiguous unrelated controls remain blocked.
- Added login-to-apply and continue-to-apply handling, application navigation/handoff checks, and recognition of resume-selection stages. Secure verified external destinations only for private candidate data. HTTP-only application forms require manual review.
- Adapted resume input detection including hidden inputs associated with resume labels. Existing selected candidate resume API retained; avoid duplicate attachment; distinguish browser attachment from server confirmation and submission.
- Retained existing final-submission authorization and unknown-outcome protection.

## Install and test
1. Stop the old backend. Extract this archive into a fresh folder. Keep your existing project and data backed up. If retaining profiles is necessary, copy your own compatible data directory only after backup; the archive contains no runtime candidate data.
2. Run start-windows.bat and open http://127.0.0.1:8000 .
3. Disable previous JobPilot extensions in chrome://extensions, enable Developer mode, Load unpacked, select the new extension directory. Verify extension and dashboard both say 0.15.0. Grant site access for the intended test destinations when requested.
4. Create/select a test profile and authorized resume. Import one job URL at a time. Turn OFF Auto-submit validated applications, Auto Workday sign-in & create account, and Continue after recoverable failures for diagnostic testing. Start bulk apply. Note that some portal Apply buttons themselves may constitute a one-click submission; use dummy/sandbox jobs or explicitly authorized real applications only.
5. Record Apply clicked, navigation reached, resume attached, and server acknowledgement separately. Do not mark as submitted without confirmation.

## Local verification
- 9/9 Apply detection tests; adaptive label regression passed.
- 11/11 offline Chromium hybrid fixture checks, plus original browser safety checks passed.
- 15 Python regression tests passed in the integration session.
- Extension queue regression passed (sequential queue, skip advance, startup recovery, EEO negative matching, Hirist CTC/notice checks).
- JavaScript syntax checked for content, background and frontend app.

## Live portal checklist (pending)
Peerlist, Michael Page, Jobringer, JustJob, Hirist: check donor behaviour remains intact. MyCareernet: login CTA then authentication pause. Jobiba: correct company-site/continue CTA and navigation. Adecco: automatic correct Apply, Salesforce transition, resume selection and attachment. Check each against a legitimate intended job. External site access was unavailable in the local test browser; browser fixtures use synthetic page identity and real DOM/file APIs, not real website traffic. No real submissions performed. Actual server acceptance of uploads, portal-specific timing and Windows installation remain unverified. This is a test build, not a production certification.

## Files
Runtime changes: extension/content.js, extension/background.js, extension/manifest.json, frontend/index.html, backend/main.py (version). Added/updated local tests and release documentation. Historical reports are not evidence for this release.
