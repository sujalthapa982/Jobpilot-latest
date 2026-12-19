# JobPilot v0.17.0 Winter UI Fix

## What changed
- Fixed the snowfall canvas stacking order so flakes render visibly in open page areas while remaining non-interactive.
- Added a clear, persistent light/dark theme control in the top bar.
- Connected the existing theme toggle to the `jp-theme` local preference.
- Kept the snow intensity control (Off / Light / Normal) persistent through `jp-snow`.
- Made light-mode flakes use a muted evergreen-grey stroke for visibility on the cream background; dark mode uses soft warm-white flakes.
- Refined the banner illustration with layered distant hills, snowy roofline, cabin windows, door, fence, tree silhouettes and individual bulbs.
- Dark mode uses a muted charcoal-evergreen palette with slow, low-intensity cabin window and tree-light animation.
- Added focused regression tests for the theme and snowfall wiring.
- The snow canvas remains pointer-transparent and respects `prefers-reduced-motion`.

## Validation
- Python unit tests: 27 passed.
- Apply detection: 9 passed.
- Adaptive detection regression: passed.
- Extension queue regression: passed.
- JavaScript syntax checks: passed for frontend and extension scripts.
- Full live-browser visual verification could not be completed in this environment. Please check the result in the local browser after extraction.
