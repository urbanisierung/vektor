# brains: opponents, mates, keepers, referee

`crates/football`: `brain.rs`, `rules.rs`, `team.rs`, and the files you split off. Today: everybody keeps a formation, the nearest chases, keepers dive, no offside, no fouls.

- **B1, all rules**: offside judged at the moment of the pass, fouls by contact (who, how, from where), advantage, yellow and red, penalties, free kicks with a wall at 9.15 m, corner and throw-in routines, goal kicks, back pass, added time, extra time, shootout (as a phase and as a mode of its own), substitutions with walk-off, a quick restart. Referee and two assistants as people in the state (25 in all; raise ABI early and alone, `motion` and `show` wait for it).
- **B2, a team**: pitch control or space value on a coarse grid, runs behind the line, triangles, overlaps, switching sides, pressing traps, compact lines, counter attacks; `Plan` and formation can be seen from the stand. Skills of each player matter. Different clubs play differently.
- **B3, keepers**: angles, set steps, one on one, crosses claimed or punched, parries to the side, distribution. Saves look earned and never like magnets.
- **B4, mates of a person**: offer themselves, understand the through ball, do not run away with the game; the player who loses the pad goes on sensibly.
- **B5, difficulty and balance**: three levels by quality of decisions, reaction and pass choice, never by speed. For equal teams at 6 minutes a half: 2.2 to 3.2 goals a match, 9 to 15 shots a team, 75 to 88 % of passes arrive, 1 to 4 offsides, 5 to 14 fouls, possession between 35 and 65 %. A team 0.1 stronger wins about half. Prove with 200 matches of `examples/matches`; keep the numbers in a test over fewer.
- Training drills and a shootout as options for `play`.

No match may ever hang: a test over 100 seeds and all modes. The computer's part of a tick: 0.5 ms at most in Wasm, spread over ticks.
