# 새벽호 — instructions for Crew jobs

Read `AGENTS.md` at the repository root first. It holds the project's state, layout, rules and the
owner's decisions, and it applies to every job. This file adds only what is specific to jobs run by
the lead on the lead's machine.

- Edit only the paths your brief gives you. `src/contracts` is lead-owned: propose changes in your
  report unless your brief says to edit it.
- Dependencies are installed and declared. Ask the lead before adding one; do not edit
  `package.json` dependencies or `pnpm-lock.yaml` yourself.
- Where the design document and a brief disagree, the brief wins; where both are silent, decide,
  and report the decision.
- Image jobs: give the image generator `references/01-cabin-301.png` to
  `references/05-vehicle-deck.png` as style inputs and ask for the same style. Do not describe the
  style in words, in a prompt or anywhere else.

## Commands

- `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm dev`, `pnpm test:e2e`, `pnpm server`.
- Never run `pnpm install`, `pnpm add` or anything else that rewrites `node_modules`: job worktrees share
  the main checkout's folder through a junction, and an install without network empties it for everyone.
  If dependencies look missing, ask the lead.

## This machine

- Windows 11, PowerShell. RTX 4090. Node 24, pnpm 11, Python 3.13. Job sandboxes have no network.
- Model keys live in the lead's `.env`, which jobs do not receive. A job cannot make a live model
  call; ask the lead to run `pnpm llm:eval` and send back the recording.
- Blender is not on PATH and its Store-installed exe cannot be launched from a job sandbox. No
  Blender bridge is running; if a job needs one, ask the lead. The user's own Blender on port 9876
  is off limits.
- Anything you start (dev server, headless browser) uses a free port chosen by the system and a
  profile under a temp directory, and is stopped when you finish. Never use a default port.
