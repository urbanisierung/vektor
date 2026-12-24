# panels: everything written

Built with `@cascivo/react` and its tokens (as in `apps/landing`; signals for what changes, no other UI library), over the running picture. Main thread 0.5 ms a frame: numbers change five times a second at most. Loaded after the first picture; 150 KB gzip at most, or say what it costs.

1. **P1:** frame of the display replacing `hud.ts`: city's name, date, speed, money with last month's change, people, wishes of the five zones; tools below in groups with pictures of `civic`'s models, price, upkeep, reach, and what is locked until how many people. Calm: glass-like dark or light panels at the edges, the city stays the hero. Night follows.
   One look that is our own, not a copy of a known game.
2. **Ask a thing:** card for building, road, vehicle: who, how many, happy or not and the six reasons in plain sentences, each with a button that shows its view or picks its tool.
3. **City:** budget with sliders that show next month's result before letting go, policies, loans, services with places and use, lines, curves of the past (read the `dataviz` skill), views with legend.
4. **Voices:** news as short lines from citizens and three advisers with names and tempers (money, building, people), written with humour, some 300 sentences, never the same twice in an hour; quiet mode. A click flies there.
5. **Start:** title over a living city at the hour of the player's clock, continue, scenarios with medals and pictures (`story/` of `scenarios`), free play with maps, settings (quality, sound, keys, colours, motion, units, language of numbers). Playing within two clicks.
6. **Saves** in IndexedDB: autosave each month and on `visibilitychange`, ten slots with picture, to and from a file, old versions refused kindly. Screenshots to a file.
7. **Sound** from code (see `apps/hudson/src/sound`): the city by what is in view and how near, tools that click well, news, music that is generated, slow and optional.
8. **Phones:** 667x375 to 956x440 sideways and 402x874 upright; sheets from below, 44 px, safe areas, `docs/plan/phones/README.md`.
9. **Page** in `apps/landing/src/pages/wayleave/`; entries in shared lists are left to `final`.

Tests: each reason, fault, item, policy and news number has a sentence; the display at five sizes as stills; keyboard reaches everything; a screen reader hears the news politely.
