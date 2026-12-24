# longshadow: the valley in a hand

1. **Memory** (first): 321 MB without render targets on `low` before. Land, plants, far pictures of trees, surfaces, people: what is held, at what size, and what could come and go with the place one is in. The engine's own
   part is the engine session's; agree with it early. The peak while loading counts, and the worker's memory.
2. **Controls:** twelve buttons are on the screen at once. Show what the moment needs: walking (jump, sprint, use when there is something), fighting (strike, guard, dodge, lock), parasol, lamp and
   hour as small ones. Lock onto a foe helps the camera. Use the shared kit if that makes less code.
3. **Fights** must be fair by touch: play the first fights with `fingers` on the emulated phone; wider windows by touch if needed, not a different fight.
4. **Talks, map, journal, menus** at all sizes: tap to go on, drag and pinch on the map, readable text.
5. **Loading:** what the first minute does not need comes later. Saved games survive the page being dropped at any moment.
6. A test: the first chapter is played on the emulated phone with fingers only.

## Tasks

Decided: no change to the simulation and no easier foes unless the fights of task 4 are lost by touch; help comes from the controls (locks on by itself, sprint by one tap).

### Task 1: controls (`src/play/{touch,controls}*`, `input.css`, `game.ts`)

- `touch.ts` on the shared kit `createPad` (`packages/shell/src/pad.ts`); its own stick, look and button code goes. The hour stays its own button (press, drag, let go), as a
  small one. A tap on the hour that is not dragged opens the ring and leaves it open; a tap on an hour picks it, a tap elsewhere closes it.
- What is on the screen (`setHolds`), a pure function `padFor(state)` with tests: always Jump (the largest) and Sprint. `Use` when `Hero.use` is not `none` or the story offers something, labelled with what
  it does (`useLabel`: Talk, Ring the bell, ...). Lamp, Parasol, Strike and Hour from the moment she has them (`Flag.TOOLS + 0, 1, 2`; any of `Flag.HOURS + 1..5`). `Guard`, `Dodge`
  and `Lock` only in a fight: a foe with alarm >= 0.5 that is neither asleep nor broken nor held, within 16 m, or a lock; it lasts 3 s longer, so that nothing flickers. In water Dodge is there as "Dive". In the air Parasol is large, in Jump's reach.
- Sprint on touch: a tap turns it on until the stick is let go or she is out of breath; holding works as well.
- A strike by touch without a lock, in a fight: locks on to the nearest foe in front first (a tick of `Button.lock`), so the blow goes there. "Lock" lets go and then stays off until the fight ends.
- Pause and Map act on `pointerup`, 44x44 or more, under the notch's inset.
- `visibilitychange` to hidden: autosave and pause, as `pagehide` saves now. Also save every 60 s of play and after each fight, when `HeroBit.safe` or on the ground.
- 667x375, 874x402, 956x440: nothing overlaps the prompt, the embers or the talk; buttons 44 px or more, 8 px apart; no allocation per frame.

### Task 2: screens (`src/play/{menu,map,map-data,hud,hud-state,settings,loop}*`, `src/play/{menu,hud}.css`, `src/story/`, `src/sound/`, `index.html`)

- Settings: "Phone" as a quality where `isPhone()`, accepted as a saved value everywhere. Where `isPhone()`: no key table and no "press once" switches, Graphics and Sound first.
- Menus at 667x375, 874x402, 956x440 and 402x874: everything reachable by scrolling, rows 44 px or more, safe-area insets, text 12 px or more. No focus ring on a touch.
- Map: pinch zooms (1 to 4 times) about the fingers, one finger drags, a tap (under 10 px, under 400 ms) sets or removes a pin, 44 px reach by touch. Mouse: the wheel zooms, a drag moves, a click pins as before.
  Beside the sheet, not under it, stand the hour buttons when the screen is wide and low. Sharp at each zoom without a canvas over 2048 px.
- Talks: a tap goes on, choices 44 px or more, all of it readable and scrollable at 667x375, clear of the thumbs' buttons. Hour ring and notices fit.
- Words name touch buttons while `#hud` has the class `touching`, keys otherwise ("press R" in `talks/haverley.ts` and any other).
- Sound: `resumeSound(context)` of the shell in place of the module's own way, so that iOS's "interrupted" comes back.

### Task 3: memory

Tier `phone` only, 874x402 at dpr 2, `DRY=1 DPR=2`: 409 MB before (537 at the peak of loading), 249 MB now (255), the same at every place. The engine's own work took it to 334.

- Close shapes of all places (48 MB) come and go: `src/places/kit/stash.ts`. `Site.finish` hands them over, they wait in the browser's Cache storage and are fetched 60 m before they show. Their room, for the most that is ever
  near, is kept from the start (`Engine.reserveMeshes`), so the buffer never grows. Far shapes stand in until they are there. Without Cache storage (plain http) all stays in memory as on a desktop.
- Two shapes of each tree instead of three, two of three small plants, far mountains at half their width, far shade 640 instead of 1024 a side, shadow maps for the lamp 512.
- On a phone the settings offer no desktop tier: the valley there is one buffer of 144 MB, more than every phone can bind.

### Task 4: played by fingers (`scripts/fingers.mjs`, `package.json`)

`pnpm --filter @vektor/longshadow fingers <folder>`, about ten minutes.
The first chapter on the emulated phone with `fingers` of `phone.mjs` and the clock of `play.mjs`: title, new game, Bram, wheel, tools, first fight, first hour, map, pause, page dropped and Continue. Only touches, no keys, no `set_input`.

## A trip across the valley

Measure memory on a trip, not only at one place: `?bench` flies one, its report on a phone names now and at most. It
found that villagers were dressed near them and never undressed (28 MB for all), and that each growth of the geometry
buffer copies all of it (peak 363 MB). Now `Engine.removeSkin` gives bodies back, phones have fine bodies for the
nearest six alone (`people/crowd.ts`), and `CROWD_BYTES` is reserved at the start, so nothing grows: 256 MB, at most
262, also in the menu and with all 32 people in the last scene.
