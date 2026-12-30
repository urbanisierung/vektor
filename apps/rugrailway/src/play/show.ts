/**
 * The hand that shows how, without a word: it draws a line, taps on the train and points at the button to get in, each
 * until the child has done it. Whoever finds something out alone is not shown it.
 */
import type { P3 } from "../core/room";
import type { Event, World } from "../core/world";

export type Step = "draw" | "tap" | "ride";

/** From the end of the track in a bow over the rug. */
export const BOW: readonly P3[] = [
  [2.1, 0.3, -0.2],
  [4.6, 0.3, -0.7],
  [6.9, 0.3, -2.2],
  [7.2, 0.3, -4.6],
  [5, 0.3, -6],
  [1.6, 0.3, -5.6],
];
/** Seconds: a line and a tap, each with its pause. */
const LINE = 3;
const ROUND: Readonly<Record<Step, number>> = { draw: 4.2, tap: 2.6, ride: 2.6 };
/** Before it begins, after a step is done, and after the child has touched something. */
const [FIRST, AFTER, HANDS_OFF] = [1.5, 3.5, 6];

export class Show {
  /** It is on the screen now, */
  on = false;
  /** and presses. */
  down = false;
  /** Where in the room, unless it points at the button. */
  readonly at: [number, number, number] = [0, 0, 0];
  private readonly did: Record<Step, boolean>;
  private time = -FIRST;

  /** `knows`: the child has been here before. Only an empty room gets its first line shown again. */
  constructor(
    private readonly world: World,
    knows = false,
  ) {
    this.did = { draw: world.net.edges.length > 1, tap: knows, ride: knows };
  }

  get step(): Step | null {
    const { did } = this;
    return did.draw ? (did.tap ? (did.ride ? null : "ride") : "tap") : "draw";
  }
  get done(): boolean {
    return this.step === null;
  }

  /** From the beginning, whatever is known already. */
  again(): void {
    this.did.draw = this.did.tap = this.did.ride = false;
    this.time = -FIRST;
  }

  saw(event: Event): void {
    if (event.kind === "laid" && this.world.net.edges.length > 1) this.mark("draw");
    // Two trains that meet whistle by themselves.
    if (event.kind === "whistle" && this.world.trains[event.train]?.halt !== "meet")
      this.mark("tap");
  }
  /** The child has got in. */
  rode(): void {
    this.mark("ride");
  }
  private mark(step: Step): void {
    if (this.did[step]) return;
    this.did[step] = true;
    this.time = -AFTER;
  }

  /** Once per frame. `busy`: a finger is down, or it is no time for this. */
  update(dt: number, busy: boolean): void {
    const { step } = this;
    if (busy) this.time = Math.min(this.time, -HANDS_OFF);
    else this.time += dt;
    this.on = this.down = false;
    if (!step || busy || this.time < 0) return;
    const t = this.time % ROUND[step];
    if (step === "draw") {
      if (t > LINE) return;
      const k = t / LINE;
      const s = k * k * (3 - 2 * k) * (BOW.length - 1);
      const i = Math.min(BOW.length - 2, Math.floor(s));
      const [a, b] = [BOW[i]!, BOW[i + 1]!];
      for (let j = 0; j < 3; j++) this.at[j] = a[j]! + (b[j]! - a[j]!) * (s - i);
      this.down = true;
    } else {
      if (t > 2.1) return;
      const nose = this.world.trains[0]!.bodies[0]!.pos;
      this.at[0] = nose[0]!;
      this.at[1] = nose[1]! + 0.7;
      this.at[2] = nose[2]!;
      this.down = t > 0.9 && t < 1.3;
    }
    this.on = true;
  }
}
