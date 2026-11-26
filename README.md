# 새벽호 (Saebyeokho)

A deduction game on a night car ferry. You are the purser. A passenger is dead in cabin 301, the
coast guard boards at 06:00, and until then you question six people whose answers come from a
language model that only knows what each of them saw, heard and is willing to say.

The design document is `추리게임 기획안.md`. The game is playable end to end; its art and part of
its interface are still drafts. `AGENTS.md` describes the current state, the architecture and the
decisions already made, and is the place to start before changing anything.

## Run it

Node 24 and pnpm 11.

```sh
pnpm install
pnpm build
pnpm server      # prints a loopback URL; open it
```

Without configuration the characters speak authored lines. To use a model, copy `.env.example` to
`.env`, choose `LLM_PROVIDER` and set that provider's key. Keys stay on the server and never reach
the browser.

## Check it

```sh
pnpm typecheck
pnpm test
node tests/e2e/game.mjs B    # after pnpm build
```

Asset sources and licenses are listed in `public/assets/CREDITS.md`.
