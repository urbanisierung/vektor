/** Two pairs of hands on one set of controls: what the instructor flies goes in here, whole or on single controls. */
import type { Pilot } from "@vektor/hudson-wasm";
import type { Doing } from "./demo";
import { hold } from "./helps";
import type { Hands } from "./seen";
import type { Teacher } from "./teacher";

/** The most that a lever moves in one frame. */
const LEVER = 0.02;
const clamp = (v: number): number => Math.max(-LEVER, Math.min(LEVER, v));

/**
 * `stick` is what the learner does and becomes what goes to the sim. `throttle` moves the lever that the page holds.
 */
export function assist(
  teacher: Pick<Teacher, "showing" | "helps">,
  doing: Doing,
  stick: { roll: number; pitch: number; rudder: number; throttle: number },
  throttle: (share: number) => void,
  pilot: Pick<Pilot, "flaps" | "engine">,
  hands: Pick<Hands, "brake">,
): void {
  const { showing, helps } = teacher;
  if (showing) {
    stick.roll = doing.roll;
    stick.pitch = doing.pitch;
    stick.rudder = doing.rudder;
    if (doing.engine !== null) pilot.engine(doing.engine);
    if (doing.brake !== null) hands.brake = doing.brake;
  } else hold(stick, doing, helps);
  if (!showing && !helps.has("power")) return;
  if (doing.throttle !== null) throttle(stick.throttle + clamp(doing.throttle - stick.throttle));
  if (doing.flaps !== null) pilot.flaps(doing.flaps);
}
