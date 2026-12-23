# ws/game: rules, camera, HUD, audio

Turn a driving scene into a game someone wants to play again.

**G1, feel (merge)**

- Camera: spring arm that follows the velocity more than the heading, so slides show the car's flank;
  pulls in at walls and low ceilings (test against `sim.boxes`), FOV 60 to 78 with speed, shake from
  events, look back on a key. Never clips into concrete.
- Effects from telemetry and events: smoke by wheel slip, skid marks, splash by speed on wet floor,
  sparks and shake by event strength.
- Audio, all synthesised in an AudioWorklet or Web Audio nodes: engine with load and rpm, gear
  changes, tyre squeal by slip, impacts, rain, garage reverb. Starts on the first key or click.
  Other cars are positional.

**G2, Infected (merge)**

- `mode.rs`: lobby until two players, 5 s countdown, 3 minutes, 10 s results, repeat. One random
  infected (derive from tick and slots, no RNG state). A touch infects, with 1 s of immunity after
  one. The last clean driver wins. One point per second clean, 10 per infection. Late joiners start
  infected. If all infected leave, pick a new one.
- Alone or offline: free drive with a drift score.

**G3, interface (merge)**

- HUD in DOM and CSS: speed, gear and rpm arc, boost, timer, who is infected, arrows to nearby
  players, event feed, results. Readable over bright and dark. Writes the DOM only on change.
- Start screen over the live scene: name, play, controls, quality tier, volume. Remember settings.
  Pause, gamepad navigation, remappable keys. Touch controls are out of scope; say so on phones.
- Respects `prefers-reduced-motion` (no shake, no FOV change). Contrast AA. All text in `en`.

**Accept**

- Unit tests for every rule above, including leave and join in each phase and simultaneous touches.
- Camera test: 60 s of fuzzed driving, the eye is never inside a level box.
- No allocation in `update`. Muted tab is silent. No sound before a gesture, and no console warning.
- Keyboard-only and gamepad-only runs reach a match and back.
