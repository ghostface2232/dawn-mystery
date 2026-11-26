# Cabin 301 painted pilot

Open `painted.html` through the project's normal Vite entry handling. Drag to turn, hold A/D to lean and W to lean forward. Point near the reader, picture, window or gap for its inspection label, then click. The character button frames Seo Yujin in the corridor. Click her to enter the interview, then click the scene or ask again to change her pose. The 3D button uses the existing ink renderer with the same moving camera.

## Rebuild and capture from disk

Run from the repository root in PowerShell. Vite's runner config loader keeps its transient config outside the shared dependency junction. The capture program uses a fresh headless Chromium and fulfills each request from the named build directory with Playwright routing. No listener is started. Supply an installed Chromium executable via `CHROMIUM_PATH` when Playwright's matching revision is unavailable.

```powershell
pnpm typecheck
pnpm exec vite build --configLoader runner --config vite.painted.config.ts --outDir "$env:TEMP/paint-build"
node tools/paint/capture.mjs "$env:TEMP/paint-build" tools/paint/guides
```

To make the portable, double-clickable edition, start with a fresh build directory, then run the following commands. The HTML embeds the compiled modules, geometry, paintings, physical textures and environment. The portable check opens the file with external HTTP requests blocked.

```powershell
node tools/paint/portable.mjs "$env:TEMP/paint-build" "$env:TEMP/painted-offline.html"
node tools/paint/capture.mjs "$env:TEMP/painted-offline.html" "$env:TEMP/paint-frames" portable
```

1. Load the immutable deck GLB with its authored transforms. Set the hinge to the resting three-centimetre gap and hide volumes and transparent glazing. The fixed 16:10 projectors in `src/render/painted/deck.ts` are shared between export and playback. Hall, offset, gap and right use 96° vertical FOV. Left and detail use 60°. Each exports a lit Lambert base, camera-space normals, logarithmic camera depth and per-mesh IDs at 1600 × 1000. IDs use the visible-mesh traversal index. Changes to the GLB or hinge pose require fresh guides.
2. Use built-in image generation with the exact text in `prompts.json`. Keep the image input order in the table. Store accepted originals in `public/assets/painted` with the indicated names. The pilot's returned environment plates are 1586 × 992. Portrait cutouts are 887 × 1774 RGBA. Generation is stochastic. Inspect edges and facial continuity for every new output.
3. Run `python tools/paint/prepare.py` and `python tools/paint/surfaces.py` with Pillow, NumPy and SciPy available. It exports runtime depth textures and builds an object-indexed atlas by extending visible painted samples inside each object's projected bounding rectangle. The second script isolates close-up paint by object ID at its native projection resolution and extends clean edge pixels behind occluders. It prevents alternate views from doubling the numbers and lever. The 48-pixel tiles are a last fill for fragments occluded from all usable views. The pilot enumerates 1600 possible mesh indices, sufficient for this deck. Update that bound for larger decks.
4. Rebuild using the command above. Run the checks below to capture the fixed views, five lean positions, interactions and interview. The capture throws on page or shader errors. `boards.py` uses the provided current 3D sample for the requested middle comparison panel.

```powershell
node tools/paint/capture.mjs "$env:TEMP/paint-build" "$env:TEMP/paint-frames" evidence
python tools/paint/boards.py "$env:TEMP/paint-frames" references/01-cabin-301.png <current-ink.png> <output-directory>
```

| Prompt | Output | Inputs in order |
| --- | --- | --- |
| hall | hall.png | hall base, depth, normals, IDs, reference 01 |
| detail | detail.png | detail-physical.png (supplied physical ref01 at 60°), hall.png, reference 01 |
| offset | offset.png | offset base, hall.png |
| right | right.png | right base, hall.png |
| left | left.png | left base, left-reprojection.png (saved intermediate from first lean review) |
| gap | gap.png | gap base, reference 01 |
| char | yujin.png with alpha | reference 02 |
| guard | guarded.png with alpha | yujin.png |

## Projection and character setup

The renderer batches the geometry in world metres, projects each fragment into the five stored cameras and tests its distance against each camera's depth guide. The detail painting shares the hall camera origin. Its 60° crop feathers into the wide plate. An enclosing sky receiver supplies distant harbor pixels through the window. Camera translation blends in the corresponding lateral painting, and the authored gap move gives its painting priority. The red LED uses the live clue mesh. Runtime luminance sampling makes the rest of the architecture achromatic.

Seo Yujin stands 1.70 m tall on a subdivided alpha-cut plane. Separate analytical depth bulges shape the head, nose, chest and hands. The lower edge stays anchored while breathing and head motion deform the upper mesh. Each pose has its own eye positions for the brief eyelid warp. Two soft contact patches follow the shoe positions on the carpet. The interview camera approaches to roughly 0.7 m and preserves the face, costume and phone from the full-body painting. Another facing direction needs another image and relief pass.

## Production planning

Count art and cleanup separately from building the underlying room. This pilot used six accepted location paintings (wide, detail, two lateral endpoints, corridor offset and gap) plus two character poses. Budget 2–4 accepted plates for a simpler spot with fewer near occluders, or 5–6 for a close prop with a secondary inspection view. Allow 2–4 artist-hours for a simple spot and 4–8 for a spot of this complexity after the geometry exists. Include guide review, generation iterations, registration, camera placement and motion inspection.

Allow roughly 1–2 artist-hours for a character's first full-body identity, alpha edge, relief and contact placement, then 0.5–1.5 hours for each additional pose including identity checks, eye placement and motion review. A four-pose set therefore needs four accepted images and roughly 2.5–6.5 hours per character, or 24 accepted images and 15–39 hours for six characters. Twenty-five locations at the rates above span roughly 50–200 artist-hours. These are planning allowances, not measured throughput. The counts exclude rejected generations, new geometry, lip-sync and reverse angles.


