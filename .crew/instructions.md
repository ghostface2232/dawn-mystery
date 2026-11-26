# 새벽호 — project instructions

A first-person 3D deduction game with LLM-driven characters, set on a night ferry.
The design document `추리게임 기획안.md` (Korean) is the source of truth for story,
mechanics and look; `references/01..05-*.png` are the target frames for the visuals.
Read the sections your task names before building. Where the document and a brief
disagree, the brief wins; where both are silent, decide, and report the decision.

## Stack

- TypeScript (strict), Vite, pnpm. Three.js (WebGL2) for 3D. Preact + signals for the HTML overlay UI.
- Vitest for unit tests (`*.test.ts` beside the code), Playwright for browser checks (`tests/e2e`).
- Blender 5.3 builds the models; scripts in `tools/blender` export glTF to `public/assets`.
- Dependencies are already installed and declared. Ask the lead before adding one; do not edit
  `package.json` dependencies or `pnpm-lock.yaml` yourself.

## Layout and ownership

| Path | Holds |
| --- | --- |
| `src/contracts` | Types shared across areas. Lead-owned: propose changes in your report, do not edit unless your brief says so. |
| `src/sim` | Headless, deterministic simulation: clock, schedules, memory ledgers, rumor spread, case truth, report judging. No DOM, no three.js. |
| `src/llm`, `server` | Language layer behind `DialogueBrain`, and the key-holding proxy. No DOM, no three.js. |
| `src/content` | All player-facing Korean text and authored case data. |
| `src/render` | Renderer and post-processing (charcoal tones, pen outlines, clue colors, CCTV dither, 4K viewfinder). |
| `src/world` | Level loading, collision, navigation, doors, interactables, player controller, NPC actors. |
| `src/ui` | HTML overlay: HUD, dialogue, notebook, CCTV console, report, ending log. |
| `src/audio` | Web Audio engine. |
| `src/game` | Integration: wires the simulation to world, UI and audio. |

Edit only the paths your brief gives you. `src/sim` and `src/llm` never import each other; both import `src/contracts`.

## Conventions

- Code, identifiers, comments and docs in English. Every string a player can read is Korean and lives in `src/content`, never inline in logic or components.
- Comments say only what the code cannot: intent, constraints, non-obvious decisions.
- Write code to be read: conventional formatting (two-space indent, spaces around operators, one
  statement per line), descriptive names, named fields rather than positional tuples, one concept per
  module. Dense one-line code and single-letter aliases are rejected in review. This holds for
  TypeScript, GLSL and Blender Python alike. Leave code you touch in that shape.
- Game time is `GameMinute` (see `src/contracts/brain.ts`): minutes since 00:00, pre-midnight negative.
- The simulation is the authority. World, UI and audio render its state and send it inputs; they never decide truth.
- Seeded randomness only (pass a seed); no `Math.random()` or wall-clock time in `src/sim`.
- No secrets in the client bundle or the repository. Model keys are read from the environment by `server` only.
- Smallest change that fully does the job; no speculative options or abstractions.

## Art bar

- The illustration look (four ink tones, pen lines, three clue colors) is produced only by the final
  render stage. Underneath it, models, materials, lighting and animation are built to near-photoreal
  fidelity: real dimensions and anatomy, chamfered edges, fixtures and trim, physically based
  materials, rigged and animated characters. Primitive boxes and mannequin figures are rejected.
- Free assets and add-ons only, from reputable sources (Poly Haven, ambientCG, Quaternius, Blender's
  official extensions platform), CC0 or equally permissive. No paid assets or paid generation. Record
  each download in `public/assets/CREDITS.md` with name, source URL and license.

## Commands

- `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm dev`, `pnpm test:e2e`, `pnpm server`.
- Never run `pnpm install`, `pnpm add` or anything else that rewrites `node_modules`: job worktrees share
  the main checkout's folder through a junction, and an install without network empties it for everyone.
  If dependencies look missing, ask the lead.

## This machine

- Windows 11, PowerShell. RTX 4090. Node 24, pnpm 11, Python 3.13. Ollama is installed (`ollama` on PATH). No cloud model keys are set.
- Blender is not on PATH and its Store-installed exe cannot be launched from a job sandbox. The lead
  runs a headless Blender 5.3 code bridge on `127.0.0.1:9877`: send one JSON object
  `{"type":"execute_code","params":{"code":"<python>"}}` per TCP connection and read one JSON reply
  (`{"status":"success","result":{"executed":true,"result":"<stdout>"}}`, or
  `{"status":"error","message":"<traceback>"}`). The Python namespace persists between calls. It has
  no UI: inspect by rendering to a PNG or loading the exported glb. Never call
  `read_factory_settings` or `read_homefile`. Only one job uses it at a time, and only a job whose
  brief says so. If it does not answer, ask the lead to restart it. The user's own Blender on port
  9876 is off limits.
- Anything you start (dev server, headless browser) uses a free port chosen by the system and a
  profile under a temp directory, and is stopped when you finish. Never use a default port.
