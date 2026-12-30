# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.9.0] - 2026-12-30

### Added

- Shared right-click menu. `getOverlayPointerRouter(viewer).registerContextMenu(provider, { overlay })` lets overlays and host pages add items for whatever is at the clicked location; all contributions open together as one grouped menu. Items for objects under the cursor come first, front to back, followed by actions for the location itself (`kind: 'place'`).
- `openContextMenu({ clientX, clientY })` and `dismissContextMenu()` on the router, so hosts can open the same menu from code (for example after a long-press).
- Menu items can be `disabled` or styled as destructive with `danger`.
- `demo/contextmenu.html`.

### Changed

- Measurement, field of view and scalebar right-click menus now use the shared menu, so overlapping items appear together instead of only the front-most overlay's.
- Existing `register(overlay, 'contextmenu', ...)` handlers still work: they run first, and claiming the event prevents the shared menu from opening.

## [0.8.0] - 2026-12-01

### Added

- Toolkit and overlay ruler **Linear / Curve** draw modes: multi-segment Curve placement with finish/cancel, mode locked after a segment is committed or while a preview is active.
- Shared upright measurement label helpers (`src/js/utils/rulerPathLabel.mjs`, `src/js/utils/uprightViewItem.mjs`).
- `test/paperBooleanScale.test.mjs` — boolean area stability at image / WSI-like coordinates.

### Changed

- **Breaking (geometry):** Upgraded Paper.js dependency from `0.12.17` to `0.17.0` and removed the vendored `PathItem.inject` boolean fork so brush / polygon / wand / simplify use upstream planar-graph booleans. Contours and division starts may differ vs 0.7.x; areas should match more often.
- **Paper loading (two supported paths):** Bundled builds alias `paperjs.mjs` → `paperjs.bundle.mjs`, which imports `paper/dist/paper-core.js` (no `imports-loader`). Classic script + ESM hosts load Paper **0.17** onto `globalThis` (e.g. `paper-full`) before importing library sources—the same pattern used by the sample HTML pages.
- Large-coordinate float remapper (±1000 scale/translate wrapper) and `Curve.getTimeOf` epsilon patch are **retained** for WSI-scale safety. Disable remapping with `paper.settings.osdBooleanRemap = false` when experimenting. Simple circle unite/subtract at WSI/huge coords already matches small-coord areas on upstream 0.17 alone.
- Kept vendored `PaperOffset.offsetStroke` for brush (Paper 0.17 `PathItem#offset` / `#outline` are not a drop-in for open-path stroke outlining) and SimplifyJS + self-unite cleanup in `doSimplify` (Paper `#simplify` options alone do not replace that pipeline).
- Hit tolerance and tool coordinates updated for Paper 0.17 (`getTolerance`, `toLayerPoint` / related tool fixes).
- Ruler toolbar: Linear/Curve mode toggle beside length, reserved finish/cancel actions, zoom-aware endpoint hits.

### Fixed

- Draw-mode toggle on empty placeholder items (`canChangeDrawMode` when the selected item is a Path without a `children` array).

## [0.7.8] - 2026-11-18

### Added

- WebGL feature overlay for high-performance GeoJSON vector display (`WebglFeatureOverlay`), with optional toolkit `renderer: 'webgl'` loading.
- WebGL continuous heatmap overlay (`WebglHeatmapOverlay`) via additive splat + LUT colorize; replaces the canvas/Paper heatmap path.
- Touch-friendly tool input: Pointer Events–aware primary-contact gating, `touch-action` while capturing, and two-finger pan / one-finger draw while a tool is active.

### Changed

- Ruler idle-select and WebGL hit routing use `pointerdown` instead of `mousedown`.

## [0.7.7] - 2026-10-14

### Added

- Scalebar overlay with settings and right-click context menu.
- Consolidated measurements overlay (ruler integration and related improvements).
- Improved overlay event / pointer dispatching shared by overlays.

## [0.7.6] - 2026-05-15

### Fixed

- Number-input spinner increments for field-of-view (diameter, area), screenshot (aspect ratio, output factor, scalebar length), and ruler scale (`units per pixel`) now step by the smallest decimal place shown (e.g. `0.55` → `0.56`) instead of whole units when `step="any"` was used.
- Ruler Scale field no longer fails HTML5 validation for values such as `1.5` when dynamic `step` was combined with `min=0.0001` (browser had offered only `1.4001` / `1.5001` as valid).

## [0.7.5] - 2026-05-16

### Fixed

- Removed inappropriate double-scoped css rules in webpack.

## [0.7.4] - 2026-05-16

### Fixed

- Webpack bundle (`dist/main.js`) no longer contains `import.meta`, so classic `<script>` hosts (e.g. OSDPlus) can parse and run the library. ESM demos still load CSS via `addcss.mjs` and `import.meta.url`.
- Webpack bundle no longer double-prefixes `annotationui.css` (`.osd-paperjs-annotation .osd-paperjs-annotation`), so scoped rules match the DOM and match native ESM `<link>` loading.
- `ConfigurationWidget` Annotations section works with the split API (`getToolbar`, `getLayerUI`, `addAnnotationLayout`) without deprecated `addAnnotationUI()`. Toolkit owns viewer file button and integration methods; deprecated `addAnnotationUI()` uses the same layout path.

### Changed

- Deprecated `addAnnotationUI()` builds layout via `addAnnotationLayout()`; `AnnotationUI` is a thin wrapper delegating to the toolkit.

## [0.7.3] - 2026-05-16

### Fixed

- Annotation UI styles load for split integration paths (`getToolbar`, `getLayerUI`, `addAnnotationLayout`, constructor `toolbar` / `layerUI` / `layout`) without calling deprecated `addAnnotationUI()`. Fixes missing styles when bundlers tree-shake `annotationui.mjs`.
- Official toolbar and layer UI roots include an internal scope wrapper so external placement works without adding `osd-paperjs-annotation` to host mount containers.


## [0.7.2] - 2026-05-15

### Added

- Exported `mppFromTiledImage`, `mppFromActiveViewerImage`, and `applyRulerPhysicalScaleFromMpp` to sync ruler mm/µm scale from `tiledImage.source.mpp` (isotropic +X via `mpp.x`, same as field-of-view). Ruler must be in the toolset; syncing updates toolbar display and in-progress segment labels, not persisted measurement metadata until the user measures again.

### Changed

- **Demos:** Ruler demo (`demo/ruler.html`) shows px default, WSI scale from `tiledImage.source.mpp`, and programmatic `applyRulerPhysicalScaleFromMpp`. Field-of-view demo documents both ruler paths; shared DSA helpers in `demo/dsa-wsi.mjs`.
- **CSS scoping:** `annotationui.css` is generated with PostCSS under `.osd-paperjs-annotation`, fixing global leakage of bootstrap-shim rules (`input[type=range]`, `.btn`, `.hidden`, `button[disabled]`, etc.) into host pages. Edit `src/css/annotationui.unscoped.css`, then run `npm run scope-css`. `AnnotationToolkit` adds the scope class to `viewer.element`; UI mounted outside the viewer must wrap mount points with the same class. Exported `ANNOTATION_UI_SCOPE_CLASS`. See [docs/css-scoping.md](docs/css-scoping.md).
- Webpack-injected styles are marked with `data-osd-paperjs-annotation`; `addCSS()` link tags use the same attribute.

### Fixed

- Demos and `addAnnotationUI()` broken layout / missing viewer image after initial CSS scoping (scope on `viewer.element`; `annotation-ui-grid` unchanged from pre-scoping DOM).
- Embedders no longer need host-specific CSS overrides for unrelated header controls (e.g. magnification range sliders) when loading the bundle before page chrome.

## [0.7.1] - 2026-05-13

### Added

- `src/js/overlays/annotations/`: optional `ConfigurationWidget` integration for `AnnotationToolkit` (`attachAnnotationToolkitConfigurationWidget`, `AnnotationToolkit#registerWithConfigurationWidget`); documented in that folder's `README.md`. Also exported on `OSDPaperjsAnnotation`.
- Added support for saving user choices for configuration locally via localstorage.

### Changed

- Field of view overlay: viewer and configuration UI icon updated from binoculars to microscope (`fa-microscope`)

## [0.7.0] - 2026-05-12

### Added

- Configuration overlay for discovering and toggling overlay-related options, with a demo page.
- Shared `ViewerOverlayBase` helper for common overlay lifecycle, viewer controls, and optional registration with the configuration UI.

### Changed

- Field-of-view, screenshot, and rotation overlays adopt the shared overlay base and integrate with the configuration UI where applicable.
- Screenshot overlay reorganized into focused modules under `src/js/overlays/screenshot/` for clearer structure and maintenance.

### Fixed

- Screenshot overlay: incorrect or inconsistent region and export sizing when the viewport was rotated.

## [0.6.0] - 2026-05-04

### Added

- Field-of-view overlay.
- Screenshot overlay improvements, including optional scalebar text.
- New demo pages for field-of-view and screenshot overlays.

### Changed

- `PaperOverlay#getPaperLayer(osdObject)` — returns this overlay’s `paper.Layer` for a given `TiledImage`, `Viewport`, or `Viewer`.
- Multi-overlay support: `tiledImage.paperLayer` / `viewport.paperLayer` / `viewer.paperLayer` lazily resolve to the topmost matching `PaperOverlay` by walking `viewer.PaperOverlays` in stack order when more than one scope is registered.

## [0.5.0] - 2026-04-10

### Added

- Tool and project event API: tools emit `item-created`, `item-updated`, and `item-converted`; the project re-emits them for external consumers.
- Ability to remove event listeners registered on tool events.
- Exhaustive demo page for exercising tools and events.
- Ruler tool precision API for programmatic control of displayed measurements.

### Changed

- Event payloads and timing aligned with underlying behavior rather than only UI actions.
- `item-updated` is fired for a broader set of annotation changes.
- Standardized tool CSS class usage for consistent cursor styling.
- Improved magic wand threshold handling.
- Ruler measurement module filename capitalization (`rulermeasurement.mjs`).

### Fixed

- GeoJSON import/export for point and point text items, including stroke and fill opacity and point text behavior.
- Line string tool and import fixes, including correct LineString GeoJSON type spelling.
- Export merges group rescaling with shape styling for point-based items.
- Ruler tool with non-pixel CSS units; measurement label text offset.
- `enhancedReplaceWith` and paper item replacement: annotation item references stay in sync and item data survives replacement.
- Detection and handling when paper items with invalid geometries are added as annotation subtypes.
- Ignore drawing actions from non-primary mouse buttons (e.g. middle or right click).

[0.8.0]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.8...v0.8.0
[0.7.8]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.7...v0.7.8
[0.7.4]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.3...v0.7.4
[0.7.3]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/pearcetm/osd-paperjs-annotation/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/pearcetm/osd-paperjs-annotation/releases/tag/v0.7.0
[0.6.0]: https://github.com/pearcetm/osd-paperjs-annotation/releases/tag/v0.6.0
[0.5.0]: https://github.com/pearcetm/osd-paperjs-annotation/releases/tag/v0.5.0
