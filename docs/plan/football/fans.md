# fans: sixty thousand people

New `outdoor/fans*` in the engine, `apps/football/src/fans`, `mood.ts`. A full stadium that lives is what no browser game has. Today: empty seats.

- **F0, contract (first, in an hour)**: `mood.ts` (`Mood`: tension 0..1 and joy -1..1 per camp, waves, chants with beat and their stand) from the match; how a stand hands over its seats (`Seats`: place, facing, camp, stand; 63,000 as packed records). `stadium` and `clubs` wait for it.
- **F1, many**: placement, culling and choice of level on the GPU, as in `outdoor/crowd.ts`; three levels: near people of 400 to 800 triangles for the first rows when a camera is low, 40 to 80 triangles for the middle, flat cards from pictures taken of the real ones for the far stand. No pop, no moiré, no pattern of clones: build, skin, hair, clothes (half in club colours, coats when it is cold), phones, scarves, hats, children on shoulders.
- **F2, alive**: animation in the vertex shader from few numbers per person: sit, lean forward, stand up, clap, arms up, jump in time with a chant, scarf overhead, hands on the head after a miss, the wave, going home when lost. Each with own delay and temper; joy starts where the goal was seen best and runs round the ground.
- **F3, colour**: away corner, standing home end with flags, banners and a choreography before kick-off, phone lights on dark evenings, smoke-free. Own invented banners from `clubs`.
- **F4, near the pitch**: stewards, ball children, photographers, coaches and benches that react (agree with `players`; the skinned body is theirs).

Shadow from the roof lies on them, floodlight reaches them. Limits: 1.2 ms and 400,000 triangles on `high`; phone 80,000 triangles with all seats taken; 30 MB. End with a cost table.
