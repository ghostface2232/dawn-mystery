# 새벽호 (Saebyeokho) — guide for agents

A single-player deduction game set on a night car ferry. The player is the ship's purser, has
from 01:20 to 06:00 to question six people driven by a language model, and files a report before
the coast guard boards. This file tells an agent arriving cold what the project is, what state it
is in, and which decisions are already made. Read it before changing anything.

The owner converses in Korean. Code, comments, commit messages and documentation are in English.
Every string a player can read is Korean and lives in `src/content`.

## Sources of truth

| What | Where |
| --- | --- |
| Story, mechanics, timeline, endings | `추리게임 기획안.md` (Korean design document) |
| Art style | `references/01-cabin-301.png` … `05-vehicle-deck.png` |
| Finish expected of UI screens | `references/ui/01` … `08` |
| Case data the game actually runs on | `src/content/case` |
| Contracts between areas | `src/contracts` |

Where the design document and this file disagree, this file records the later decision.

## State on 2026-11-26

The game is playable from title to ending and voyage log. Routes A, B and C, a wrong accusation
and the 06:00 timeout are covered by unit tests and browser runs. What is not finished:

- **Art is partly final.** Every location view, the six standing figures and the evidence
  close-ups in `public/assets/scenes` are final pictures in the look the owner approved on
  2026-11-26 ("그림체로 진행"); `public/assets/style-ref` holds the approved samples and
  `public/assets/scenes/prompts.json` records how each picture was made. Still in rejected looks:
  the interview pose sheets and CCTV feeds in `public/assets/ui`, the corridor paintings projected
  onto geometry in `public/assets/painted`, and everything in `public/assets/bible` and
  `public/assets/style-board` except the blank UI plates.
- **UI is half moved to the paper-and-ink system.** The notebook, deck plan and clip file are done
  (`src/ui/paper`, `src/ui/Notebook.tsx`, `src/ui/DeckPlan.tsx`). Settings, voyage log, report,
  passenger manifest, patrol log, CCTV controls and the broadcast microphone still look like app
  panels laid over a picture.
- **Dialogue model work is in progress.** See "Language layer" for what was measured and what is
  still wrong.
- Audio has only been checked by signal measurement, never by ear.
- Vertex AI has never been called for real; no key was available.

## Commands

Node 24, pnpm 11.

```sh
pnpm typecheck
pnpm test                       # Vitest, unit tests beside the code
pnpm build                      # typecheck, then Vite build into dist/
pnpm server                     # serves dist/ and the dialogue proxy on a free loopback port
node tests/e2e/game.mjs B       # browser run of the built game: B, C, timeout or manifest
node tests/ui/route-b.mjs A     # browser run of the UI harness: A, B or C
pnpm llm:probe                  # one interrogation and one scene against the configured model
pnpm llm:eval full out.jsonl    # the fixed question battery; see tools/llm-eval/README.md
```

The browser runs read `dist/` from disk, so build first. They need no server and no port.
`pnpm dev` serves `index.html` (the game) and the harness pages `ui.html`, `painted.html`,
`audio.html` and `sample3d.html`.

Copy `.env.example` to `.env` to choose a dialogue provider. Without one the game plays on authored
lines (`LLM_PROVIDER=scripted`).

## Layout

| Path | Holds |
| --- | --- |
| `src/contracts` | Types shared across areas. Change them deliberately; everything depends on them. |
| `src/sim` | Headless, deterministic simulation: clock, schedules, memory ledgers, rumor spread, stage unlocks, report judging. No DOM, no three.js. |
| `src/llm` | Language layer behind `DialogueBrain`: prompts, provider adapters, output validation, authored fallback. |
| `server` | Key-holding proxy that also serves the built game. Fails closed. |
| `src/content` | All Korean text and authored case data: people, memories, questions, evidence, scene manifest (`scenes/ship.json`), UI wording. |
| `src/game` | Integration: scene player, `UiHost` implementation, saves, CCTV picture. |
| `src/ui` | Preact overlay. `src/ui/paper` is the hand-drawn paper-and-ink system. |
| `src/render` | Projection of illustrations onto simple 3D geometry for parallax (`render/painted`). |
| `src/audio` | Web Audio engine. |
| `src/world` | The walker and cabin-door motion from the early free-walk 3D sample. |
| `src/dev` | Harness pages for UI, painted scenes, audio and the early 3D sample. |
| `tools/llm-eval` | Live evaluation harness and its recorded results. |
| `tools/blender`, `tools/paint` | Asset scripts from the earlier 3D direction and for painted plates. |

`src/sim` and `src/llm` never import each other. Both import `src/contracts`.

## Rules that hold everywhere

- The simulation is the authority. UI, world and audio render its state and send it inputs. They
  never decide what is true.
- A character's secrets are gated by stage in the simulation. The language layer is only ever
  handed what that character may say now, so nothing locked can leak through a prompt.
- Seeded randomness only in `src/sim`. No `Math.random()`, no wall-clock time.
- Game time is `GameMinute`: minutes since 00:00, negative before midnight. Play runs 80 to 360.
- No secrets in the client bundle or the repository. Keys are read from the environment by
  `server` only. Never print, log or commit a key or a service-account file.
- No paid assets or paid generation. Record every downloaded asset in `public/assets/CREDITS.md`.
- Write code to be read: conventional formatting, descriptive names, named fields, one concept per
  module. Comments say only what the code cannot: intent, constraints, non-obvious decisions.
- Find the cause before fixing, and prefer the smallest change that fully solves the problem. No
  speculative options, no unrelated refactoring.
- Commit messages are one plain English sentence in the imperative. Do not push, merge or open a
  pull request unless the owner asks.

## Decisions the owner has made

These came from the owner in their own words. Do not reopen them.

- **Web stack.** TypeScript, Vite, Three.js, Preact. No game engine.
- **Presented as illustrations, not free-walk 3D.** "일단 이미지 기반으로 가고 3D 더한 퀄리티 보고
  더할거야". Fixed viewpoints, generated pictures, depth and parallax.
- **Art style comes from the reference images only.** "그냥 텍스트로 지정을 하지 말고 레퍼런스
  폴더와 같은 그림체로 작업하라고만 해줘 깨끗하게 새 세션에서". Give the image generator
  `references/01` to `05` as style inputs and ask for the same style. Never describe the style in
  words, in a prompt, a brief or a document: three attempts to paraphrase it each produced the wrong
  look. Describe only what a picture shows. Start each art job from a clean session that has not
  seen earlier attempts.
- **A clue is never singled out in a picture.** A locker picture where only locker 204 carried a
  number was rejected: "저렇게 대놓고 보란 듯이 다른 사물함에는 번호가 없고 204만 강조되는 게
  맞냐는 거야". Numbered sets are drawn whole and uniform by the image model (lockers 201–208,
  life-jacket boxes A-1 to D-4) with the clue's number as one of them. Evidence props are present
  but not spotlit.
- **Objects carry no colour of their own.** Asked whether to keep a green soju bottle and an orange
  life jacket, the owner answered "무채색으로 바꿔". Colour is left to lights and case marks: the
  reader's red light, a phone's glow, blood, the yellow crossing bands on Kang's jacket.
- **Every screen is an object in the purser's world.** "그냥 문서 앱 같아서 진짜 실감나게
  뜯어고쳐". Return of the Obra Dinn and Professor Layton are references for structure and craft
  only, never for their art.
- **Text and drawings are made in code and read as written on the object.** "지금은 배경 그림 위에
  그냥 얹혀져 있는 것 같음". Documents, plans and handwriting come from `src/ui/paper`: seeded
  hand-drawn strokes, ink filters, multiply blending onto painted blank plates.
- **The notebook shows one large sheet at a time** in a clip file that flips over the top, not a
  two-page spread.
- **Dialogue providers stay selectable by environment.** The shipping plan is Gemini through
  OpenRouter. Vertex AI was added to use Google Cloud credits, and Claude Haiku 5.5 through the
  Anthropic API is under evaluation. Claude runs with adaptive thinking at effort low.

## Language layer

`DialogueBrain` (`src/contracts/brain.ts`) has two calls: `interrogate` for one reply to the
purser, and `synthesizeScene` for a conversation between characters that the purser overhears.
Each call builds a prompt (`src/llm/prompts.ts`), asks the provider for JSON against a schema,
validates the result (`src/llm/index.ts`), retries once, and falls back to authored lines
(`src/llm/scripted.ts`).

How a fact reaches the player:

1. The simulation passes the facts a character may disclose at the current stage (`revealable`)
   and the authored topic table (`topics`: keywords, an authored line, the facts it reveals).
2. The prompt tells the model which topic the purser's words fell under (`subject`), because the
   model cannot see the keyword table. For a requested fact the model speaks the authored text.
3. A fact is credited only when the reply contains its complete authored text as the character's
   own statement, or carries all of its anchor phrases in one asserting sentence. A tag without
   that support is dropped. Credit drives the notebook and the report, so a false credit is worse
   than a missed one.

Providers: `openrouter`, `vertex`, `anthropic`, `gemini`, `openai`, `ollama`, `scripted`
(`src/llm/providers.ts`, settings in `.env.example`). `tools/llm-eval/RESULTS.md` holds the
measurements; read it before changing a prompt or a validator, and rerun the battery after.

Known problems, in order of weight:

- **Overheard scenes mostly fail validation** and fall back to authored lines. The grounding check
  in `src/llm/scene-grounding.ts` requires every noun with an object or place particle to appear in
  one of the speaker's claims, which rejects harmless lines such as a question about someone's
  whereabouts. It needs a recorded corpus of attempts and a narrower rule that still blocks
  invented case details.
- **A character does not know who the others are.** Sheets refer to people by description, so a
  model at low effort can attach the wrong description to a name.
- The evaluation asks each question with empty history, so verbal tics repeat across replies. That
  is an artifact of the harness, not yet checked in real play.

## Open work

1. Remaining art in the approved look: six interview pose sheets (`public/assets/ui/<who>.webp`,
   a 3 × 2 grid read by `src/ui/Portrait.tsx`), the four CCTV feeds, and the corridor paintings,
   which must be repainted in register with the geometry guides (`tools/paint/README.md`).
   Picture-only jobs do not need a frontier model.
2. Move the remaining screens onto the paper-and-ink system and make CCTV buttons and the
   microphone switch painted hardware rather than floating controls.
3. Fix scene validation, then rerun the evaluation on the provider that will ship.
4. A real call through Vertex AI once a service-account key is in place
   (`tools/llm-eval/README.md` has the setup steps).
5. Listening pass on audio.
6. Final full check: typecheck, tests, build, the browser runs.
