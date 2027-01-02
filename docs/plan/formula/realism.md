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

Measured on 2027-01-02 with the physics of 04612457, the computer driving five laps and races of 20 at Styria, North Sea and Riviera; gains are set from these ranges:

| Signal                     | Median       | 95 %               | Most       | What it drives                                                                                                                                              |
| -------------------------- | ------------ | ------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bump`, m/s, road and kerb | 0.001        | 0.04, Riviera 0.07 | 0.4        | Cameras. `SEEN` 4 in `ride.ts`: a good road 0.2 px at 1080 lines, 99 % 1.5, the worst 3 to 5; things in the cockpit 0.5, 5 and 14                           |
| `floor`                    | 0            | 0                  | 1          | Strikes last one tick, about 12 hard ones a lap at Styria in the middle setup, 50 when low: hands and grind hold them for 50 to 80 ms, the tip adds them up |
| `slip` of the worst wheel  | 0.16 to 0.33 | 0.6                | 0.7 to 1.2 | The scrub begins at 0.5, a tenth under the hardest bends                                                                                                    |
| `align`                    | 0.3 to 0.7   | 1                  | 1          | Hum in the hands from 0.35. It is 0.9 and more until the front slips by 0.8 of its most, then 0.7, then 0.4: when the hum goes, the front goes              |
| `turbo`                    | 1            | 1                  | 1          | Up within 0.7 s, down within 0.4                                                                                                                            |
| `clutch`                   | 0            | 0                  | 1          | Open on the grid, slips from 7 m/s and shuts at 17, two seconds after the start: plates that rub, louder with the throttle                                  |
| `wake`, `draft`            | 0            | 0.14 to 0.25, 0.8  | 0.38, 1    | Buffeting at the ears, whole at a wake of 0.45                                                                                                              |

The three ready setups, seconds against Balanced on a flying lap by the same driver who leaves little on the road, dry and rain:

| Circuit          | Straights    | Corners      |
| ---------------- | ------------ | ------------ |
| Lombardy (fast)  | -0.59, +0.27 | +0.49, -0.30 |
| Paulista (mixed) | +0.35, +0.59 | +0.07, -0.55 |
| Riviera (walls)  | +0.02, +0.20 | -0.13, -0.35 |

So: small wings on 11 of 15 dry circuits, big ones on all 15 in the rain and dry between walls (and by 0.05 s at Styria),
the middle where a long straight meets many bends (Paulista by 0.07 s and North Sea by 0.04, the thinnest of the margins). `play/setup.test.ts` holds six of these and what brakes, differential and fuel do. A change of the drag or the wings may turn
Paulista round: then change the numbers in `READY` or the words, not the test's claim alone. One step of fuel is 0.6 kg there, 0.01 s a lap.

Without any help a practised driver with a controller or a wheel gets round (`play/bare.test.ts`: a tenth of a second late, gears by hand, at 0.85 of the
ideal speed no spin on six circuits, at 0.95 a spin). With arrow keys nobody does: a key gives all or nothing. The menu says so.

Guesses, no published value behind them: `SEEN` and the gains of the cameras' mounts, the neck's hertz, every loudness, the strength of the rumble, when a tip comes.

Open: steering wheels push back in no browser. "Show it your wheel" in the garage (`feel/teach.ts`) is played with a pretended wheel, never with a real
one, and a wheel whose name `isWheel` does not know is taken for a controller. No help: the rear wheels lock before the front ones at any brake balance.

## Notes: physics

**How it works.** A `Sheet` may have a part `fine`. `FORMULA` has one, `ROAD` has none and runs the old code to the last bit. With it each of the 6 steps of a tick goes through
`crates/racing/src/fine.rs`, in this order: wheels on the ground with bumps and kerb teeth; hubs between spring and tyre (solved implicitly: light mass, hard springs); air (wings, floor by
its height, yaw, wind, wake, damage, plank); engine, clutch, turbo, battery; brakes; four tyres; the speed of the wheels, the rear two together with crank and differential. What a tyre
remembers sits in `Wheel`, what the car remembers in `Car::more`.

- **Tyres**: force by the combined slip with one curve along and one across (Pacejka's form), 0.12 m and 0.30 m late; load raises the grip less than its share. The steering's torque is the
  side force times a trail that shrinks as the front slides.
- **Heat** is the game's part (`rules.rs`, `tyres.rs`): sliding warms the tread, rolling the core, air and road cool. Wear, flat spot, crumbs and air are kept for each tyre.
- **Battery**: up to 350 kW, less from 290 km/h on, nothing at 355. It fills under braking, on part throttle and from what the tyres cannot use; below a fifth the engine fills it at the end
  of the straights.
- **Brakes**: pressure builds up within 0.05 s and lets go within 0.03 (guess). By wire: battery and engine drag are a part of what the foot asks of the rear axle, never on top. The front
  discs take 6 % more than the dial says (`Fine::discs`), so at the usual balance the front locks first at 30, 50 and 80 m/s, at the rear end of the dial the rear.
- **Computer drivers in a queue** reckon with 15 m/s² of braking and more distance, measured along the inside of a bend, where the way is shorter than along the middle of the road.
  Before, they crept towards a bend from 250 m on and were run into. On the way out of the pits they now see who is ahead beyond the last box, too.
- **Help** acts on steering, throttle and brakes only. `help::RACK` (256) limits the angle of the front wheels. All off: nothing is left but the rack's own stop; a test holds that.
- **Strict** (`Command::Strict`): 0 only wings and blows; 1 floor, punctures, bent arms and an empty tank, too.
- **The line** knows of the detail only what `Fine::holds` says, and crests. `it_holds_more_the_faster_it_goes` compares both: after a change to grip or downforce set `holds` until it passes.
- **Computer drivers** slow down by fuel, wake, floor, wing and by what each tyre holds; with a hole they stop at once and keep out of the way until then.
- **On its side or roof** and standing: a computer's race is over, the player's car is set back on its wheels. A car that fails slows down along the edge and leaves the road only when slow.

**Where to tune**: the car in `sheet.rs` (`FORMULA`), heat and compounds in `tyres.rs`, wear, discs and damage in `rules.rs`, roughness of a circuit in `track.rs` (`ROUGH`), pace by level in
`World::skill`. `World::qualify` has a table of laps on paper: after a change of pace `on_paper_a_driver_is_as_fast_as_on_the_road` prints both.

```bash
cargo test --release -p racing --test facts -- --nocapture --test-threads 1   # the car against published numbers
cargo test --release -p formula facts -- --nocapture --test-threads 1         # laps, fuel, wear, garage, damage
cargo run --release -p formula --example watch -- 0 5 0.9 0 15 20             # tyres, discs, fuel: track laps level weather seconds cars
TRACE=30 cargo run --release -p racing --example lap -- crates/formula/tracks/spielberg.bin   # a lap with its energies
TRACK=all cargo run --release -p formula --example races -- 6 4 0.7           # every circuit
```

**Traps.**

- A tyre force that fades by the speed along the wheel is at full strength in a car that slides sideways. That tripped cars and threw them 70 m high. Fade by the speed over the ground.
- The differential drags the inner wheel over the road in a hairpin. A traction help that looks at the worse wheel then gives no throttle at all, and the field jams behind it.
- A broken front wing that costs the front too much makes every beginner leave the road after the first bump. Trials do not show it: drive races with `drive.mjs`, several seeds.
- The line is not a fixed measure: `pace` 1.0 means another speed after every change of `holds`.
- A spring without its own loss at the end of its way throws a car back as fast as it came. `it_lands_without_bouncing_like_a_ball` holds that.
- One bad race among twelve hides in no mean but spoils it: when `nearly standing` or `hard` jumps, print the seeds one by one.
- A world is nearly 20 kB now; the module asks for 2 MiB of stack in `crates/formula-wasm/build.rs`, or it ends with "memory access out of bounds".

**From 0 to 300 on paper.** 776 kg, 400 kW engine and 350 kW battery through a drive of 96 %, drag area 1.24 m² closed and 0.79 open, the thrust bounded by the grip of the rear axle:

| grip of the rear tyres | to 100 | to 200 | to 300 |
| ---------------------- | ------ | ------ | ------ |
| 2.0                    | 2.15 s | 3.92 s | 6.95 s |
| 1.8                    | 2.45 s | 4.42 s | 7.45 s |
| ours in the sim        | 2.70 s | 4.47 s | 7.62 s |

10.6 s, which one reads, belongs to older cars with 120 kW of electric power and more drag. No published time for a car of 2026 was found. Top speed from the same numbers: the engine
alone pushes the closed car to 277 km/h and the open one to 328, with the battery 342. The 340 to 350 that one reads are open and with the battery, which is silent at 345.

**Braking like with like.** A stamped foot on a straight plain is the limit of the car, not a driver. The computer's own braking zones at level 0.9 with 60 kg of fuel average 3.4, 3.3 and
3.2 g where a maker of brakes gives 3.0, 3.0 and 3.1: 11, 9 and 4 % shorter. Fuel for half a race costs 0.17 g, a level from 1 to 0.9 another 0.07 to 0.1, from 0.9 to 0.7 0.2 to 0.3.

**Guesses** (the word stands beside each): mass of the discs, heat of rubber, roughness of circuits, teeth of kerbs, what a broken floor or wing costs, what a blow breaks, camber thrust,
the loss in a tyre pressed flat and in the stop of the spring, how fast a flat spot comes, wind.

**Open.**

- Laps against real poles beyond 4 %: Port Phillip +7.6, North Sea +7.7, Midlands +4.9 %. The maps make that, not the car: Port Phillip has its old tight layout (first bend 31 m of radius,
  since rebuilt wider) and one width throughout; North Sea is cut to 5.0 m each side and its tight bends are at 83 to 113 km/h; the slowest bend of Midlands has 11 m of radius. Better maps
  need data from the network.
- Passes in short races at level 0 and 0.9 to 1 stay at 10 to 14 instead of 19 to 30. The old ones at level 1 came with 65 touches a race, now it is about one. The field starts in the order of its speed, and a bolder driver
  (tried: twice the worth of a slipstream) finds no more.
- 10 kg of fuel cost 0.17 s at Styria; the rule of thumb for a longer lap is 0.3.
- Published numbers were read as summaries of web searches, some are from memory; nobody has compared them with the sources.
