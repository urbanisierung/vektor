# Keeplight: learning cards as lamps

`apps/keeplight`: every card is a lamp on a night island and burns as brightly as the player still knows it.
No wasm, no server, no accounts. Ages 10 to 14, menus in English (our choices).

## Rules

- An evening: at most 20 of the weakest lamps that are due and 8 new ones (`cards/evening.ts`), about ten minutes.
- Memory is FSRS (`ts-fsrs`, wrapped in `cards/memory.ts`): brightness is the chance to still know the card.
- The question gets harder with knowledge: rings to fly through, say it and compare, write it. A wrong answer
  leaves an ember, and the lamp asks again the same evening. A test date brings a set up in time.
- Never: countdown, lives, streaks, coins, leaderboard.
- Sets come from pasted lines (`cards/set.ts`), rules such as `{2-12} × {2-12}`, or a link that holds the whole set
  (`cards/link.ts`). Results stay in the browser; the backup file moves them.
- A set keeps its island (`places` in the library), also when another one is deleted.

## Where things are

| Folder            | What                                                                    |
| ----------------- | ----------------------------------------------------------------------- |
| `src/cards`       | sets, links, memory, answers, evenings, saving; no pictures, all tested |
| `src/world`       | islands, sea, lamps, houses, lighthouse, boats, stars, the three rings  |
| `src/fly`         | flight, the paper bird, the camera                                      |
| `src/play`        | round (fly, ask, through, read), card, menus, editor, sound             |
| `packages/plants` | trees, grass and ground, shared with Longshadow                         |

## Seeing and playing it

- Stills: `pnpm --filter @vektor/keeplight shot out.png "shot=isle&isles=3"`; views `isle`, `home`, `high`, `low`;
  `texels=256` paints coarser and sooner; `rest=<lamp>` shows a question, `write=` a typed answer.
- The page itself with menus and cards: `node scripts/pictures.mjs out/ gates,write` in the app, after a build.
- Five evenings by keys in under two minutes, nothing drawn: `pnpm --filter @vektor/keeplight play`. By fingers on the
  emulated phone: `... touch [out/]`.
- The vite config must use `wgsl()` of `@vektor/shell/wgsl`: the gallery's own minifier breaks `beyond.ts`.

## The lesson

`src/play/learn.ts`: nine steps on an island of its own with a set of a few cards; the player's own sets and memory are not touched, only the
settings are shared. A new card that is alone comes back at once as rings, so the lesson ends the evening after "Got it" and starts the next one.
`learn.test.ts` flies and answers through the real round. In the page: `FIRST=Space node ../../packages/shell/learn.mjs`, then with `phone`.

## Next, not started

Sync between devices and class codes (Cloudflare D1), "Place it" on a map, "Order it" on a line of time.
