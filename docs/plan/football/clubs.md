# clubs: who plays, and how it sounds

`apps/football/src/clubs`, then `apps/football/src/sound`. Today: sixteen clubs with kits and colours, players without names, no sound.

- **C0, names**: search the web for each of the sixteen club names; one that a real club bears gets another name (tell `stadium` and `play`). `Aurelia Roma` and `Prater Wien` are the doubtful ones.
- **C1, people (first)**: 18 players per club: invented names that fit a mixed European squad, never a known footballer's (check each surname with first name by a web search in batches), age, foot, position, skills that make sense for it, a style, two stars per club; a coach. Balanced: `brains` tests the strengths. Referees.
- **C2, crests**: one per club, drawn by code as vector (SVG and canvas from the same paths): simple, bold, its own story (lantern, wind, owl, clockwork). None resembles a real one. Kits: collar, trims, fine pattern data for `players`; keepers' kits; clash rules for all 240 pairings, also for the colour-blind.
- **C3, world**: twelve invented brands for boards and shirts with logos drawn by code, banners for fans, a trophy as a drawing for `show`, a short text per club and city.
- **C4, contests**: cup draw, league calendar of 15 days, table, results of matches nobody plays (from strengths, same for a seed), scorers, form: pure functions with tests for `play`.
- **C5, sound, all made by code** (Web Audio, as `apps/hudson/src/sound`): a stadium of thousands from layered noise and voices that follows `Mood` (murmur, swell with an attack, groan, roar for a goal that starts before the net has settled, whistling), four chants with own melodies and drums, kicks by strength, ball on post and net, boots, calls, whistle, announcer's gong, rain; reverberation of a full bowl, places from the camera; menu music with an own theme. Loud never hurts: limiter, sliders. Starts only after a gesture, also in Safari, and comes back after a call (`resumeSound` in the shell). An offline render to WAV to look at spectra, as nobody can listen in the cloud.
- **C6, words (last, may be dropped)**: a commentator as short captions; spoken by the browser's voice only if switched on.

Download of all sound: 0 bytes.
