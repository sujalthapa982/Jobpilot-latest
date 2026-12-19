# Dashboard layering fix

Fixed the winter snowfall stacking order. The snow canvas was above the app's main content because the app shell's stacking context was reset to `z-index:auto`. The app shell now sits above the decorative canvas, while the canvas remains fixed, transparent to pointer events, and visible through the transparent main background. Sidebar and main content retain their normal internal stacking.

No dashboard layout, theme, application workflow, extension, AI, or Easter egg behavior was changed.
