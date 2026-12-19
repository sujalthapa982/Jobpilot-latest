# JobPilot v0.17.0 Winter UI refinement

## Included
- Light and dark theme modes with local persistence.
- Dark mode uses a restrained charcoal/evergreen palette, matching the light-mode layout.
- Handcrafted inline SVG winter cabin and tree scene in the dashboard banner.
- In dark mode, tiny tree bulbs softly twinkle and cabin windows transition slowly through muted warm/cool colours.
- Shared lightweight snowfall layer across the app, with Off / Light / Normal intensity.
- Cursor movement gently nudges nearby flakes; clicks on open page space create a small snow scatter.
- Theme and snowfall controls in the top bar and Appearance settings.
- Reduced-motion preference support; snowfall and seasonal motion are suppressed when requested.
- Dark-mode text, forms, tables, cards, statuses and controls receive dedicated contrast styling.

## Preserved
- Existing application logic, AI router, extension, database and queue.
- Existing Winter Edition layout and Easter egg assets/handlers.
- No changes to candidate or application data structures.

## Validation
- Python unit suite: 24 tests passed.
- Apply detection: 9 tests passed.
- Adaptive detection regression passed.
- Extension queue regression passed.
- Browser safety, hybrid browser and v0.16 synthetic browser checks passed.
- JavaScript syntax checks passed for frontend and extension scripts.
- Backend compileall passed.
- Live ATS portals and real provider credentials were not tested in this environment.
