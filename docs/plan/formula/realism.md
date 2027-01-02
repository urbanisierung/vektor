# Purple Sector: a real car on a real road

Asked for on 2027-01-02: "make the formula racing game much more realistic, also in terms of physics". Read this with `README.md` beside it (contracts, law and tone, notes).

**What it means.** Somebody who knows the sport drives three laps and recognises it: cold tyres after the start, a car that wakes up with speed, kerbs that upset it, dirty air that takes the
nose away, a lock-up that is heard for the rest of the stint. And somebody who has never driven still gets round with the usual help. Real names stay out, as ever.

**Three rules**

1. _Physics first, effect second._ Nothing is a scripted effect that could follow from a force. What the sim knows, picture, sound and hands show; what it does not know, they do not pretend.
2. _Every number has a fact beside it_: a test with the published value it is held against, or a word that it is a guess.
3. _Help stays help._ Each aid is an aid that real or simulated cars have, acts through the controls, and can be turned off alone. With all aids off no hidden hand remains: no damping of turning, no limit on the front wheels beyond the rack.

## What was missing on 2027-01-02

| Part       | Before                                                            | Wanted                                                                                                                                                     |
| ---------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tyres      | One curve, force at once, one temperature, wear for the whole car | Force that builds over a rolled distance, along and across of their own, camber, aligning torque, surface and core heat, pressure, wear a tyre, flat spots |
| Air        | Two areas, a fixed balance, a slipstream                          | Downforce by ride height front and rear, and by yaw; a floor that stalls; balance that moves with wings, speed and dirty air; wind with gusts              |
| Drive      | Torque at once, no engine mass                                    | An engine that has to spin up, a clutch that slips at the start, turbo that lags, a battery that fills the gap and brakes the rear, a differential by load |
| Brakes     | Always the same                                                   | Cold, right and too hot discs; balance that the driver moves                                                                                               |
| Weight     | Always 768 kg                                                     | Fuel that burns off                                                                                                                                        |
| Suspension | Four springs on a smooth road                                     | Hubs with a mass of their own, bumps of the road, kerbs with teeth, a floor that hits the ground                                                           |
| Road       | The same everywhere and always                                    | Rubber that grows on the line, dust and crumbs beside it, heat of the day, paint and wet kerbs                                                             |
| Damage     | Front wing, and out                                               | Floor, a bent arm that pulls to one side, a puncture                                                                                                       |
| Picture    | Black asphalt, plain tyres, plastic bodies, empty cockpit         | Below, `look`                                                                                                                                              |

## Workstreams

Three builders, three worktrees, disjoint files. Nobody pushes. Commits `feat(formula): ...`. Ends with notes at the bottom of this file, short.

### physics: the car, the tyres, the road, the drivers

Owns `crates/racing`, `crates/formula`, `crates/formula-wasm`, `packages/formula-wasm`.

- **Contract first, within the first hour, as a commit of its own** (`contract: ...`): everything `feel` and `look` will need, added at the end of `draw.rs` and `index.ts` with sensible values behind it. Per car: aligning
  torque of the front axle (share of its most), ride height front and rear (m), surface heat a tyre beside the core (`HEAT` stays the core), wear a tyre, flat spot a tyre (0..1), bump of each hub (m/s), lock and spin slip apart
  from sideways slip, turbo (0..1), clutch slip, fuel (kg), pull of the steering, floor damage, puncture. Own: brake balance, differential, wind (direction, m/s), road heat as now, rubber of the line per cell and crumbs beside it.
  Commands: brake balance, differential on entry and on throttle, wings front and rear, ride height, springs soft to stiff, fuel, all -1..1 or a share, 0 is the good middle; `help` bits as they are, one more if an aid is split.
- **The data sheet decides.** `ROAD` and Green Wave stay as they are to the last bit: new parts are off where a sheet does not have them. Proof: the races example of Green Wave prints the same before and after.
- **Still deterministic, no allocation, same bits in server and browser.** At most 30 us a tick and car here (9 us today): 20 cars on a phone. Say the number.
- **Facts to hold** (find published values, name the source in the test): 0 to 100, 200 and 300 km/h; 300 to 0; top speed with open and closed wings; g in slow, middle and fast bends and under brakes at 300 and at 100; downforce against speed;
  warm-up of a cold tyre in seconds or bends; what a second behind another car costs in a fast bend and gives on a straight; fuel a lap and seconds a lap per 10 kg; loss of a worn set; lap times of the computer on all fifteen circuits within
  a few per cent of what the class of 2025 and 2026 drives there.
- **It can be lost and caught.** Without help: too much throttle out of a slow bend turns it round, lifting in a fast bend loosens the rear, a small slide can be caught with the wheel, a big one cannot. Trail braking turns it in.
  Too much front pressure locks the unloaded wheel first. Write a test driver for each.
- **The computer drives the same car** by the same rules, looks after its tyres, warms them, lifts in dirty air, and still races: watch `races.rs` at several levels, lengths, circuits and weathers. Few touches, no more cars lost than today, passes
  at least as many as today. Levels keep their meaning for a beginner.
- **A beginner keeps it**: `drive.mjs beginner|casual|quick` with the usual help, no worse than today (note today's numbers first).

### look: what a camera beside the track would see

Owns `apps/formula/src/{road,cars,land,venue}`, `src/sky.ts`, `src/surfaces.ts`, engine files `outdoor/track*`; additions to the engine only in the ways of `packages/engine/AGENTS.md`.

- **Light of the picture first**: compare with photographs in mind: asphalt in sun is a middle grey (about 0.12 to 0.2 of the light), not black; a tyre is darker than the road. Bright enough foreground at every hour of `HOURS`.
- **Asphalt** that shows its grain near the camera, older sheets, repairs, a darker and smoother line of rubber that grows with the race, marks of lock-ups and slides, crumbs beside the line, heat shimmer far away, glitter against a low sun.
- **Tyres**: shoulder and sidewall with lettering of our own compounds, a tread that goes from shiny new to grained and torn, flat spots, a bulge under load, blur when they turn, discs that glow through the rims, dust.
- **Bodies**: paint with a clear coat that mirrors sky, road and walls, metal flakes, bare carbon with its weave, panel gaps, rivets, mud and rubber that gather, soft contact shadow, wings that bend with speed, arms that follow the hubs.
- **Cockpit**: gloves with seams and fingers that hold the wheel, sleeves with folds, belts, the edge of the cockpit with padding, screws, a display one could read, reflections in the visor; mirrors as honest as before.
- **Around it**: grass with length and colour that is not one plane, gravel one can count near the camera, walls with marks of past accidents, people who look like people and not confetti at 60 m.
- Every change seen in stills before and after, in sun, dusk, overcast and rain, on at least three circuits, and on the emulated phone: at most 10 MB more there. Say draws, triangles and memory.

### feel: in the seat

Owns `packages/racing/src`, `apps/formula/src/{feel,sound,play,show,names}`. Green Wave uses `packages/racing`: additions only, its picture and sound stay.

- Starts with what needs no new numbers (cameras, sound), takes over the contract as soon as the merging thread says so.
- **Cameras**: a head on a neck that g pushes about, the horizon that stays level while the car rolls, eyes that look into the bend, shake out of bumps of the hubs and the floor instead of noise by speed, a chase camera with weight; field of view
  like a television's onboard. Calm mode without all of it.
- **Hands**: the wheel in the cockpit and the rumble follow the aligning torque: light when the front slides. Rumble for a locked wheel, a flat spot by its turns, kerb teeth, a shift. Steering wheels in full angle, without help 1:1.
  Keys stay drivable: what the keys do is smoothing of the hand, not of the car.
- **Sound out of the sim**: turbo that spools and sighs, engine by load, gear whine, the electric motor by its flow, tyres that scrub before they slide, lock-up against slide, flat spot, floor on asphalt, kerb teeth, wind with its gusts,
  the hole in the air behind another car, echo beside walls and in tunnels.
- **Display**: a page of the tyres (core, surface, wear, flat spots each), brake balance, fuel, battery; small by default, on demand more. After a lap: speed, pedals and steering against the best lap along the road.
- **The garage gets a setup** out of the contract's commands: front and rear wing, height, springs, brake balance, differential; each with a word on what it does and what it costs, three ready ones, saved per circuit; brake balance on two keys while driving.
- **Simulation** as a third step beside the two kinds of help: no aids, all damage, real fuel. The lesson explains what is new, each thing when it is first felt.
- Words short, all reached by keys, pad and thumb; tests for every menu; the phone still clear of pads.

## Done

Tests, lint, types, format, build of every package one touched; the races; `drive.mjs`; `play.mjs` whole by keys and by thumbs; stills looked at. Nothing here was ever on a real graphics card: say so.

## Notes: feel

Where to tune:

- Cameras: shapes in `apps/formula/src/feel/index.ts` (`ride`: hertz, damping, gain of the mount; `neck`), what hubs, floor and blows do to
  a mount in `packages/racing/src/ride.ts` (top). `Followed.hubs` is `Car.bump`; on a tape it is made from `press`. Calm mode switches ride and neck off.
- Rumble: `packages/racing/src/rumble.ts`; what is felt: `feelOf` in `apps/formula/src/feel/controls.ts`.
- Sound: what is heard when in `sound/hear.ts` of the game; the voices in `packages/racing/src/sound/{drive,contact,echo}.ts`, each with its numbers at the top.
- Setup: words, steps and the three ready ones in `play/setup.ts`. The circuit keeps it; the lesson drives the middle.
- Lap against the best: `play/trace.ts` (every 10 m), drawn by `play/trace-view.ts`. Words at the first time: `play/tips.ts`, kept as `told` in the store.
- Page of the car: `T`, d-pad down, a tap on the dials. Brakes `1` and `2`, L3 and R3, minus and plus on the page.

Commands: sounds as files and spectra without speakers `NODE_PATH=$(npm root -g) node src/sound/render.mjs out/ [rubber around lap street ...]` in
`apps/formula`; menus, setup, lap and page in the real page `PICTURES=0 pnpm --filter @vektor/formula play out/ trial weekend garage`.

Traps:

- All of `packages/racing` that is new is opt-in: a shape without `ride`, `neck` and `weight`, a `Feeling` without `flat`, `turns` and `front` and
  the old voices do to the last bit what they did. Green Wave uses them so.
- Help saved before `Help.rack` existed gets that bit once (`helps` in the store says which bits were known). A new bit does the same.
- A press of a key must come from an event, not from a look once a frame: at few frames a second short presses are lost.
- The tape has 12 words a car. `along` and `across` in a replay come out of `spin`, `speed` and `slip`; wind and wake are not on it.

Guesses, no published value behind them: gains of the cameras' mounts, the neck's hertz, every loudness, the strength of the rumble, when a tip comes.

Open: to be tuned once the physics is whole: gains of the cameras, `turbo` and clutch in the sound, fuel and damage on the page, the numbers behind
the three ready setups (so far only words: nobody has timed them). Steering wheels push back in no browser. The pedals and axes of a wheel can be taught (`feel.inputs.wheel.teach`), but no menu does.
