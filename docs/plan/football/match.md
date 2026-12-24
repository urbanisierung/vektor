# match: how it feels in the hands

`crates/football`: ball, bodies, touches, pad. The part that decides whether anybody plays twice. Today: it works, simply.

- **M1, the ball**: drag that drops at speed, Magnus curl and dip, knuckle, bounce with spin and friction, wet and snowy grass (weather comes with `options`), net that catches softly with the point of impact as a cue. Tests with known flights: a 25 m free kick that bends 2 m, a goal kick of 60 m.
- **M2, running**: weight. Turning at speed costs, starts and stops have steps, jockeying, shielding with the body, shoulder to shoulder, contact by strength. No foot plants in the state: `motion` plants the feet itself.
- **M3, touches**: dribbling by stride and skill with close control and a longer push at sprint; first touch into space with the stick; passes with assistance that reads the wish (three levels, `options`); driven, chipped, finesse shots, volleys, diving headers, one-twos, ball rolls, step-overs, feints as `Trick`; tackles that win, poke or miss; deflections off bodies; blocks. `Meet` always true to within 5 cm: test it.
- **M4, the pad**: input buffering, a held button shows its power, switching to the man one means, trick stick, keeper rush, restarts aimed by hand (corner, free kick with curl, throw-in, penalty), call a second presser. Must work with a touch stick and four buttons too: agree with `play`. Within 50 ms of a press something moves.
- **M5, two pads** at one screen, in one team or against each other.

Measure feel: write down response times and turning circles next to those of real players. `brains` tests balance with your changes: tell it. Limit: a tick with 22 players under 0.25 ms in Wasm.

## What came of it

All five milestones are in. Tuning: `mod legs` in `body.rs`, the constants at the top of `ball.rs`, `carry`, `tackle` and `kick` in `touch.rs`, the top of `pad.rs`. After a change:
`cargo test --release -p football --test feel --test pad`, then the examples `feel` (the numbers below) and `person 10 1` (somebody with four buttons plays whole matches).

| Player with all skills at 0.6         | here           | the usual professional (from memory, not looked up) |
| ------------------------------------- | -------------- | --------------------------------------------------- |
| 10 m, 30 m from standing              | 1.77 s, 4.07 s | about 1.8 s, 4.2 s                                  |
| Flat out                              | 31 km/h        | 30 to 35 km/h                                       |
| Stops from flat out                   | 3.8 m          | 5 to 7 m: shorter here on purpose, it answers       |
| Turn of 90 and 180 degrees at 25 km/h | 0.68 s, 1.22 s | not known                                           |
| Free kick from 25 m, 8 turns a second | bends 2.8 m    | 2 to 3 m                                            |

From the press: legs after 33 ms, a trick after 17 ms, a tapped pass leaves the foot after 267 ms, a tapped shot after 350 ms (both with 67 ms of tapping; first-time under pressure 67 ms less).

- Warning before a contact (`meetIn`): passes, shots, lofts, headers and tackles always 0.12 s or more, usually 0.18 to 0.27; dribble touches 99 %; first touches 68 %. Of the late ones about half come within 0.1 s of a kick; the other half, long after one, is not explained yet. Test: `meetings_are_true_to_five_centimetres`.
- Nobody plays the ball away from a mate who owns it.
  A tick with 22 players in Wasm: 20 us on average, new brains included, 311 us at worst in 20,000 ticks in the cloud; the limit is 250.

- A contact is planned before it happens (`plan`, `when`): `Meet` says where and when, and follows if somebody else touches the ball.
- A rival takes a dribbled ball without a tackle only when it is clearly nearer to them than to its owner.
- Buttons: a kick waits up to 75 ticks for the ball; pass pressed during a shot's wind-up is a feint; without the ball THROUGH also sends the keeper, and SHOOT from a distance at speed slides.
