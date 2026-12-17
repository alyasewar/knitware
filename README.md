# Knitware

**Delivery preference: local only.** Run and develop this project locally. Do not publish or push changes to Sites unless the user explicitly requests it. A private Sites source copy was created during the initial setup, but no version was deployed.

A responsive, local-first textile studio: draw or import a two-color motif, derive a 24-stitch punch design chart, and preview the resulting knitted fabric.

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by the server. Projects autosave to this browser. Export JSON to keep or transfer work; PNG and SVG exports are generated locally. Image import supports PNG/JPEG/WebP up to 20 MB. Punch charts are not calibrated for a particular machine.

## Validate

```sh
npm test
npm run typecheck
npm run build
```

## Animation

`animation-player/` is the official diffusionstudio/lottie player. Run `npm install && npm run dev` there, then open `http://localhost:3030/main-project/scene-1`. Append `?frame=0`, `?frame=120`, or `?frame=239` for fixed-frame inspection. Background, paper, and yarn colors are editable slots.

`npm run animation:generate` writes the scene and downloadable JSON. `npm run animation:render` renders all 240 frames through CanvasKit/Skottie and encodes the website WebM (requires ffmpeg; see script for path). The website uses a static poster until playback is requested.

## Controls

- Grid: pointer drag to paint or erase; arrow keys move the keyboard cursor, Space paints, Delete erases.
- Undo/redo: Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, or Ctrl+Y. A pointer stroke is one transaction.
- Patterns: 24 columns, 12–96 rows; original procedural presets; symmetry, flips, inversion, shifts; repeat, alternating mirror, and half-drop.
- Run the loom: three-second row reveal with pause, resume, and replay. Editing restores the complete live preview. Playback pauses offscreen or when the tab is hidden. Reduced-motion users get static stages.

No uploaded images leave the browser. Optional WebMCP tools expose read and validated, undoable project replacement through the same state as the UI.
