# fans: sixty thousand people

New `outdoor/fans*` in the engine, `apps/football/src/fans`, `mood.ts`. A full stadium that lives is what no browser game has. Today: empty seats.

- **F0, contract (first, in an hour)**: `mood.ts` (`Mood`: tension 0..1 and joy -1..1 per camp, waves, chants with beat and their stand) from the match; how a stand hands over its seats (`Seats`: place, facing, camp, stand; 63,000 as packed records). `stadium` and `clubs` wait for it.
- **F1, many**: placement, culling and choice of level on the GPU, as in `outdoor/crowd.ts`; three levels: near people of 400 to 800 triangles for the first rows when a camera is low, 40 to 80 triangles for the middle, flat cards from pictures taken of the real ones for the far stand. No pop, no moiré, no pattern of clones: build, skin, hair, clothes (half in club colours, coats when it is cold), phones, scarves, hats, children on shoulders.
- **F2, alive**: animation in the vertex shader from few numbers per person: sit, lean forward, stand up, clap, arms up, jump in time with a chant, scarf overhead, hands on the head after a miss, the wave, going home when lost. Each with own delay and temper; joy starts where the goal was seen best and runs round the ground.
- **F3, colour**: away corner, standing home end with flags, banners and a choreography before kick-off, phone lights on dark evenings, smoke-free. Own invented banners from `clubs`.
- **F4, near the pitch**: stewards, ball children, photographers, coaches and benches that react (agree with `players`; the skinned body is theirs).

Shadow from the roof lies on them, floodlight reaches them. Limits: 1.2 ms and 400,000 triangles on `high`; phone 80,000 triangles with all seats taken; 30 MB. End with a cost table.

## What came of it

All of F0 to F4. One compute pass (`outdoor/fans_act.wgsl`) decides each frame what everybody does, from the mood, the time and the
number of the seat; nothing is kept per person. It culls, picks the level and fills 13 lists for indirect draws. `fans/arrange.ts` places
the choreography, flags and those who work beside the pitch, `fans/banners.ts` hangs the banners.

|                                                           | phone, low | medium   | high     | ultra    |
| --------------------------------------------------------- | ---------- | -------- | -------- | -------- |
| body in full detail (787 triangles) up to, metres a pixel | 0.0058     | 0.0045   | 0.0058   | 0.0075   |
| simple body (189) up to                                   | 0.0125     | 0.013    | 0.017    | 0.020    |
| texels of a picture (2 triangles)                         | 32 x 64    | 64 x 128 | 64 x 128 | 64 x 128 |
| pictures and lists, 63,400 seats, computed                | 11 MB      | 28 MB    | 28 MB    | 35 MB    |

Triangles per pass (prepass and opaque each draw them), counted from the seats of four grounds:

| camera                        | phone 1280x590   | high 1080p         | high 1440p         |
| ----------------------------- | ---------------- | ------------------ | ------------------ |
| gantry                        | 12,000 to 18,000 | 12,000 to 15,000   | 13,000 to 15,000   |
| wide, half the ground in view | 39,000 to 61,000 | 36,000 to 54,000   | the same           |
| long lens on a stand          | 3,000 to 51,000  | 158,000 to 298,000 | 282,000 to 329,000 |

At most 13 draws per pass, banners one more. The simple body has more than the 40 to 80 triangles planned: it is on the screen 100 to 290
pixels high, where fewer show, and the sum stays inside the limit. Sewing the bodies takes 11 ms, arranging the largest ground 21 ms, once.
**Not measured: the time on a real graphics card** (limit 1.2 ms), nor on a real phone.

Stills: `mood=goal|goalAway|near|foul|end|jump|clap|scarf|arms|wave|calm`, `show=0..1`, `lights=0..1`, `crowd=0..1`. Close to a stand use
`tier=low&ticks=2&settle=3` at 960x442 or less; with `settle=2` jumping people look smeared.

**Second round of realism:** heads, eyes and hands of the bodies come from MakeHuman's CC0 data (`apps/football/bake/fans.mjs`), hair and
hats are laid over the skull, the shader only colours eyes, brows and lips. Near bodies have about 2,200 triangles instead of 787, simple ones
about 400 instead of 189; to pay for it near ones begin at 0.75 of the distance (`near` of `addFans`). The numbers above are from before.

Open: people beside the pitch cast no shadow on the grass; the walk-out only holds up the choreography.
