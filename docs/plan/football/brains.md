# brains: opponents, mates, keepers, referee

`crates/football`: `brain.rs`, `rules.rs`, `team.rs`, and the files you split off. Today: everybody keeps a formation, the nearest chases, keepers dive, no offside, no fouls.

- **B1, all rules**: offside judged at the moment of the pass, fouls by contact (who, how, from where), advantage, yellow and red, penalties, free kicks with a wall at 9.15 m, corner and throw-in routines, goal kicks, back pass, added time, extra time, shootout (as a phase and as a mode of its own), substitutions with walk-off, a quick restart. Referee and two assistants as people in the state (25 in all; raise ABI early and alone, `motion` and `show` wait for it).
- **B2, a team**: pitch control or space value on a coarse grid, runs behind the line, triangles, overlaps, switching sides, pressing traps, compact lines, counter attacks; `Plan` and formation can be seen from the stand. Skills of each player matter. Different clubs play differently.
- **B3, keepers**: angles, set steps, one on one, crosses claimed or punched, parries to the side, distribution. Saves look earned and never like magnets.
- **B4, mates of a person**: offer themselves, understand the through ball, do not run away with the game; the player who loses the pad goes on sensibly.
- **B5, difficulty and balance**: three levels by quality of decisions, reaction and pass choice, never by speed. For equal teams at 6 minutes a half: 2.2 to 3.2 goals a match, 9 to 15 shots a team, 75 to 88 % of passes arrive, 1 to 4 offsides, 5 to 14 fouls, possession between 35 and 65 %. A team 0.1 stronger wins about half. Prove with 200 matches of `examples/matches`; keep the numbers in a test over fewer.
- Training drills and a shootout as options for `play`.

No match may ever hang: a test over 100 seeds and all modes. The computer's part of a tick: 0.5 ms at most in Wasm, spread over ticks.

## As built

- `brain.rs` decides who does what (`think`, every few ticks per person) and turns it into steps (`want`). `brain/carry.rs` is the one with
  the ball: running, shot, pass and clearance compared by the chance of a goal. `brain/shape.rs`: places, offers, runs, marking.
  `brain/sight.rs`: who is where first, which ways are open, what a place is worth. `flight.rs`: the ball's way, reckoned once for all.
- `LEVELS` in `brain.rs` holds everything that differs between easy, normal and hard, for two computer teams.
- Against a person the computer plays by `RIVALS` instead: it answers passes later, waits further away, presses less, grabs
  a loose ball more seldom, its keeper is later, and the referee lets go most of a person's clumsy tackles (they gave two penalties
  a match). The mates of a person play hard on easy and normal, and normally on hard.
- `examples/person` plays as somebody who only runs at the goal. 40 to 48 matches: easy 33 won, 5 lost, 2.1 to 0.7 goals; normal
  17 won, 20 lost, 1.6 to 2.0; hard 1 won, 36 lost, 2.3 to 4.8. `tests/balance.rs` holds it over fewer.
- `referee.rs`, `rules.rs`, `setpiece.rs`, `subs.rs`, `shootout.rs`, `drill.rs`: the law, dead balls, changes, penalties, training.
- 200 matches at six minutes a half, normal against normal: 2.2 goals, 9.3 shots a team, 77 % of passes arrive, 6.8 fouls, 2.1
  offsides, possession outside 35 to 65 % in one of 200. A team 0.1 stronger wins 48 of 100 and loses 32. Hard beats normal 45 to 26 of
  100, normal beats easy 75 to 8.
- A whole tick in Wasm takes 0.03 ms on average, 0.1 ms in 99 of 100 (cloud machine, Node).
- After a change: `cargo run --release -p football --example matches 100 6 1 1`, then `cargo test --release -p football`. One number
  touches all others: a safer pass costs shots, a looser defence gives fouls. Passers must not run after their own pass, see `follow`.
- `World` must stay small (a test watches it): 64 copies pass over the stack of the browser module.
- Thin: about one corner a match and team (real: more), about two yellow cards in twelve minutes, no planned offside trap.
