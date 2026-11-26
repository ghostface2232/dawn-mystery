# Ferry overlay illustrations

The plates use Codex built-in image generation. The attached ferry frames and eight UI references guided the ink palette, scale and lighting. The UI references are visual direction only.

- `prompts.json` contains the scene and character prompts. Use the portrait prefix with each individual character description. The first six-person contact sheet was a casting study. The game uses individual pose sheets.
- `stations.json` contains the clock, filing drawer, manifest and patrol server prompts. Use the common style in `prompts.json`. Encode single-frame plates in WebP at quality 92. The clock hands, live documents and broadcast lamp are drawn separately.
- `cctv.txt` describes the four harness feed settings. Live clients supply their own picture through `UiHost.mountFrame`.
- `sources/` holds the painted masters used for atlas slicing and portrait mattes. From the repository root, run `python tools/paint/ui/finish.py tools/paint/ui/sources` in an art environment with Pillow, NumPy and SciPy to rebuild those derivatives. Runtime and build have no Python dependency.
- `public/assets/ui/` holds the single-frame plates and finished derivatives. The harness retains the existing stern reference as its original-footage stand-in.
