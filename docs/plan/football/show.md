# show: the broadcast

`apps/football/src/show`: cameras, replays, scenes. Today: one gantry.

- **V1, live camera**: the television picture from the gantry, made for playing: always both the ball and where the attack goes, height and zoom by choice (tele, wide, end to end, behind the player), smooth without lag, operators' small weight. On a phone nearer and lower, players at least 45 px high. Stick directions follow the camera (`play` turns the stick by it: give a yaw).
- **V2, replays**: the last 12 seconds of `Seen` in a ring without allocation; `direct()` puts them back at any speed with interpolation; the match waits meanwhile. Goals, near misses, saves, bookings: three shots each from the best of eight cameras (behind the goal, net, low on the line, spider, steadicam, bench), with depth of field from `light`. Always skippable with one press.
- **V3, scenes**: arrival over the city and stadium, tunnel and walk-out, line-up, coin toss, celebrations followed by a steadicam, substitution, half time, full time, cup ceremony with an own trophy and confetti. Short, cut like television, each skippable. Actors come as `Seen` too: agree with `motion` and `brains` what the state must hold and what the page may invent.
- **V4, pictures around it**: wipes with the clubs' crests, camera changes during breaks, close-ups of who was just involved, fans, coach. A director that never cuts during play.
- **V5, photo mode**: free camera with time stopped, saves a PNG.

`reducedMotion`: no shake, no fast sweeps. Cameras never pass through stand or player. Prove the live camera with a test: over ten matches the ball is in the middle 80 % of the picture for 99.5 % of play.
