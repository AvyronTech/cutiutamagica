# Universal assembly scene — 2026-12-21

Scope: the existing RO/EN About music box route. The model selector and catalog-specific surfaces in the assembly scene are replaced by one universal atelier model. The scene reuses the existing workshop backdrop, catalog movement and playback controls.

## Model and rendering

- `assembly-profiles.ts` defines the demonstration proportions (6.5 × 5 × 3.6 cm) independently of the catalog. The dimensions are illustrative.
- `assembly-model.ts` assembles an interlocking base and four wooden panels, layered lid, side pivot supports, crank bearing, familiar steel comb, pinned drum and bent hand crank. The order follows the existing eight-piece assembly sequence.
- `assembly-artwork.ts` restores the original atelier emblem, double border and text to the inside of the lid, with high-resolution canvas textures and original ornaments across the outer panels. No SKU artwork is used.
- `AssemblyStory.tsx` uses eased scroll motion, a closer camera and elevated mechanism view, manual lid state synchronization, high-tier shadows and adaptive resolution. Software rendering uses direct fill lighting; the scene recovers resolution after scrolling settles and stops rendering when idle or offscreen.
- Five `universal-stage-*.webp` images were rendered from the actual universal WebGL scene at 1820 × 1870 source pixels and encoded as 1200 × 1080 transparent WebP assets. These preserve chapter content with reduced-motion or WebGL-unavailable settings without loading catalog product photographs.
- `en.json` contains the universal model label and refined chapter translations. The existing controls and soundtrack remain on the same playback flow.

## Verification

- `npm test` — 136 files, 988 tests passed. The focused assembly sequence tests also passed following the profile change.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry` — successful. Existing lint warning in `CarrierMark.tsx`.
- Browser verification passed four cases using `scripts/test-about-scene-browser.mjs` and real local audio: Chromium 1440 px and 390 px with WebGL, Chromium 320 px with reduced motion, and WebKit 390 px with reduced motion. All four passed play/pause and had zero JavaScript page errors. Both WebGL cases passed manual lid open/close.
- English mobile verification passed all five static chapters, image loading, universal dimensions, corrected final heading and viewport overflow check.
- QA captures are local artifacts in `.local-artifacts/about-universal/`. The isolated preview at `http://127.0.0.1:8183/despre-cutiuta` also serves `/en/how-a-music-box-works`.

Publication: keep this change with the cumulative Lovable refinement branch for the final authorized integration and release.
