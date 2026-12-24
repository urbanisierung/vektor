# Games on phones: plan

**Goal:** every game is played from start to end on an iPhone 18 Pro in Safari, and on phones two years older (iPhone 16, Pixel 9), by touch alone, smoothly,
without the tab being killed. It must still look like the game on a desktop.

**How to use this plan.** One brief is one session. Read this file, your brief, your game's plan if you need it, and `docs/agents/project.md`. Use the superpowers
skills (`subagent-driven-development`, `test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved:
decide questions of taste and note them. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on different files. Write only what is
needed. Say when a compact helps.

## What exists

| Piece                                                                                                                        | Where                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `isPhone()`; tier `phone`, the default on phones; `isLean(tier)` is true for `phone` and `low`. It starts as a copy of `low` | `packages/engine/src/{phone,api}.ts`, `quality.ts` |
| Touch kit: stick, look area, buttons that come and go. `createPad(root, spec)`, themed by CSS custom properties              | `packages/shell/src/pad.ts`, `pad.css`             |
| `readyPhone()`: page holds still, "turn your phone", screen stays on. `runGame` calls it. `resumeSound(context)` for iOS     | `packages/shell/src/phone.ts`                      |
| Emulated phone: size, touch, only the features and limits an old phone surely has, graphics memory by label, small buttons   | `packages/shell/phone.mjs`                         |
| Touch controls of their own: Deck 9, Parkour Tag, Longshadow, Hudson                                                         | `touch.ts` in each                                 |

```bash
bash scripts/setup.sh                                     # once, in the background
pnpm --filter @vektor/<game>-wasm build && pnpm --filter @vektor/<game> build
cd apps/<game> && node ../../packages/shell/phone.mjs /tmp/a.png "shot=<view>&ticks=3&settle=3" iphone-18-pro    # a still, about 2 min
node ../../packages/shell/phone.mjs /tmp/menu.png "offline" iphone-se portrait                                     # the menu, about 4 min
```

`phonePage` and `fingers` from the same file drive a game with several fingers in a test. Nobody here has an iPhone and Linux WebKit has no WebGPU: say "emulated",
never "works on iPhone".

## Limits on tier `phone`

Apple publishes no limit for a tab. These numbers are our own, chosen to stay well clear of it.

| What                                           | Limit                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| Graphics memory, render targets included       | 250 MB while playing, 300 MB at the peak of loading (874x402, dpr 2) |
| Wasm and JS heap together                      | 150 MB                                                               |
| Buffers                                        | 128 MB a binding, 256 MB a buffer, 8 storage buffers a stage         |
| Triangles / draws in view                      | 300,000 / 150                                                        |
| Frame                                          | 60 a second on an iPhone 16, output capped at 2 pixels a CSS pixel   |
| Download before the first frame that is played | 15 MB                                                                |

Every optional feature in `gpu/device.ts` needs a way without it. Few, large submits: many small ones hang Safari's queue.

## Rules for every game

1. **Touch alone** starts, plays, pauses, ends and restarts the game, with nothing that needs hover, keys, pointer lock, full screen or right click.
   iOS may send no `click` for a second finger: use `pointerup` during play.
2. **Sizes:** 667x375, 874x402, 956x440 sideways; menus also at 402x874 upright. Buttons 44 px or more, 8 px apart. Text 12 px or more. Nothing under the notch or the
   home bar (`env(safe-area-inset-*)`). Menus scroll. Inputs have 16 px text, or Safari zooms in.
3. **Words:** help and prompts name touch buttons, not keys, while touch is in use. A key or gamepad brings the old words back.
4. **Sound** starts at the first touch and comes back after a call or another tab (`resumeSound`).
5. **Away and back:** leaving the tab pauses; progress is saved on `visibilitychange` to hidden, because iOS may drop the page.
6. **Desktops stay as they are:** the other tiers give the same picture and the same controls as before.
7. **"Phone" is a tier** in the settings menu only where `isPhone()`; "Auto" means it there. Settings accept it as a saved value.

## Workstreams

| Brief                       | Owns                                                                       | Model      |
| --------------------------- | -------------------------------------------------------------------------- | ---------- |
| [engine](engine.md)         | `packages/engine`, `packages/shell/src/{run,resolution,stats,bench}*`      | Opus 5.6   |
| [arcade](arcade.md)         | `apps/client`, `apps/tag`, `apps/heist`; `packages/shell/src/{pad,phone}*` | Sonnet 5.6 |
| [crashloop](crashloop.md)   | `apps/crashloop`                                                           | Opus 5.6   |
| [longshadow](longshadow.md) | `apps/longshadow`                                                          | Opus 5.6   |
| [hudson](hudson.md)         | `apps/hudson`, `packages/newyork/src`                                      | Opus 5.6   |

All start at once. The site (`apps/landing`, `packages/hosting`) and the end (merge, play all, pull request) belong to the planning thread. The museum, the football game and the
city builder are planned for phones by their own threads, on this base.

A game that needs something from the engine asks the engine session through its thread; a small fix it needs at once it makes itself, alone in a commit.
Shared engine files stay small in change: the city builder's branch edits `streets.ts`, `streetpaint.ts`, `harbour.ts` and their shaders at the same time.

## Merging

The branch of the whole is `claude/project-thread-gxs5bc`; only the planning thread ("Make all games playable on phones") pushes there. Each session starts from it, pushes its own branch and
at every milestone: merges the branch of the whole, runs lint, typecheck, format:check, test and build of what it touched, takes a still, then tells the planning thread
branch and commit. No pull request per session. Report at the end in five lines: done, not done, memory before and after, what a real phone must still show, pictures
(in `/mnt/project-files/phones/<name>/`). Then resolve your thread.
