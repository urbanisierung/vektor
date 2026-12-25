# show: the broadcast

`apps/football/src/show`: cameras, replays, scenes. Today: one gantry.

- **V1, live camera**: the television picture from the gantry, made for playing: always both the ball and where the attack goes, height and zoom by choice (tele, wide, end to end, behind the player), smooth without lag, operators' small weight. On a phone nearer and lower, players at least 45 px high. Stick directions follow the camera (`play` turns the stick by it: give a yaw).
- **V2, replays**: the last 12 seconds of `Seen` in a ring without allocation; `direct()` puts them back at any speed with interpolation; the match waits meanwhile. Goals, near misses, saves, bookings: three shots each from the best of eight cameras (behind the goal, net, low on the line, spider, steadicam, bench), with depth of field from `light`. Always skippable with one press.
- **V3, scenes**: arrival over the city and stadium, tunnel and walk-out, line-up, coin toss, celebrations followed by a steadicam, substitution, half time, full time, cup ceremony with an own trophy and confetti. Short, cut like television, each skippable. Actors come as `Seen` too: agree with `motion` and `brains` what the state must hold and what the page may invent.
- **V4, pictures around it**: wipes with the clubs' crests, camera changes during breaks, close-ups of who was just involved, fans, coach. A director that never cuts during play.
- **V5, photo mode**: free camera with time stopped, saves a PNG.

`reducedMotion`: no shake, no fast sweeps. Cameras never pass through stand or player. Prove the live camera with a test: over ten matches the ball is in the middle 80 % of the picture for 99.5 % of play.

## State, 2026-12-24

Built: `live.ts` (V1), `tape.ts` and `angles.ts` (V2), `scenes.ts`, `actors.ts`, `props.ts` (V3), `director.ts`, `wipe.ts` (V4), `photo.ts` (V5), wired in `index.ts`.

- Stills: `shot=own@walkout:4,own@cup:9,own@net:1` (a scene or a camera of the replays, seconds into it or back), `view=wide`, `wipe=0.5`. A goal: `seed=58&ticks=1060&home=lanterns&away=belvedere&sky=rain&pads=none,none`.
- Page: `intro=0`, `final=1` (cup ceremony), photo mode from the pause menu. `<html data-show>` says what is on the air: `live`, `close`, `stand`, `replay`, `scene`, `break`.
- Measured: ball in the middle 80 % for 99.99 % of play over ten matches (phone the same), a player at the ball 45 px high on a phone; an emulated iPhone 18 Pro takes 170 MB of graphics memory for the whole game.
- Seen in pictures: all scenes, all cameras of the replays, the four grounds, the phone. Seen in the real page: walk-out and skip, goal with replay, photo mode with a saved picture.

| Cost     | all tiers                                                             |
| -------- | --------------------------------------------------------------------- |
| Draws    | 14 batches, drawn only in the ceremony and the coin toss              |
| Confetti | 1,500 pieces, 400 on `phone` and `low`, written only while they fall  |
| Tape     | 720 pictures of the match, some 2 MB of main memory, none on the card |

Not done: coach and bench pictures, a picture of somebody coming on (a cue shows who leaves), replay stills for the big screens. Never run on a real graphics card, phone or gamepad.
