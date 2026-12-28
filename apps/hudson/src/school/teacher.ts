/** Runs a lesson: where one is, what is said, when it goes on, when a part is flown again. No page: see `coach.ts`. */
import type { Pilot } from "@vektor/hudson-wasm";
import { createDoing, type Doing, rest } from "./demo";
import { type Field, placeOn } from "./fields";
import { type From, type Lesson, LESSONS, type Step, type Tally } from "./lessons";
import { FEET, KNOTS, type Seen, STANDS } from "./seen";
import { createFollow, frames, WAYS, type WayName } from "./ways";

/** Seconds that a mistake lasts before it is named, and that a hint stays. */
const PATIENCE = 1.2;
const STAYS = 3;
/** Seconds between the end of a flight and the new try. */
const PAUSE = 1.2;
/** Metres between two frames. */
const APART = { final: 260, circuit: 330, spot: 90 } as const;

/** What the teacher moves besides the sim. */
export interface Desk {
  /** The levers that the page holds. */
  throttle(share: number): void;
  brake(on: boolean): void;
  /** Metres above the sea. */
  ground(x: number, z: number): number;
}

export function createTeacher(pilot: Pilot, desk: Desk) {
  let lesson: Lesson | null = null;
  let field: Field;
  let at = 0;
  let held = 0;
  let ended = 0;
  let wrong = 0;
  let hinted = 0;
  let hint = "";
  let note = "";
  let finished = false;
  let retries = 0;
  let wayName: WayName | null = null;
  /** The part has just been set up: what is seen is still from before. */
  let fresh = 0;
  const doing = createDoing();
  const tally: Tally = { time: 0, feet: 0, heading: 0, tried: 0, asked: "", way: null };

  const step = (): Step => lesson!.steps[at]!;

  const put = (from: From): void => {
    if (from.on) {
      pilot.stand(
        field.x + Math.sin(field.heading) * 30,
        field.z - Math.cos(field.heading) * 30,
        field.heading,
        from.engine,
      );
      desk.throttle(0);
      desk.brake(from.brake);
      return;
    }
    const [x, z] = placeOn(field, from.along, (from.off ?? 0) * field.side);
    const y = desk.ground(field.x, field.z) + from.feet / FEET + STANDS;
    pilot.put(x, y, z, field.heading + ((from.turned ?? 0) * Math.PI) / 180);
    pilot.flaps(from.flaps ?? 0);
    pilot.settle(from.knots / KNOTS);
    desk.throttle(from.throttle);
    desk.brake(false);
  };
  const begin = (index: number, flown: boolean): void => {
    at = index;
    held = ended = wrong = hinted = 0;
    hint = "";
    tally.time = tally.tried = 0;
    tally.asked = "";
    fresh = 2;
    const { way, from } = step();
    // The frames stay as long as the same way is flown, unless one is put to its start.
    if ((way ?? null) !== wayName || flown) {
      wayName = way ?? null;
      tally.way = way ? createFollow(frames(WAYS[way](field), APART[way])) : null;
    }
    if (flown) put(from!);
  };
  const again = (why: string): void => {
    let back = at;
    while (!lesson!.steps[back]!.from) back--;
    note = why;
    retries++;
    begin(back, true);
  };

  return {
    get lesson() {
      return lesson;
    },
    get step(): Step | null {
      return lesson && !finished ? step() : null;
    },
    get index() {
      return at;
    },
    get finished() {
      return finished;
    },
    /** Why the last part is flown again, or "". Stays for that step. */
    get note() {
      return note;
    },
    get hint() {
      return hint;
    },
    /** Of `hold`, 0..1. */
    get share(): number {
      const hold = lesson && !finished ? step().hold : undefined;
      return hold ? Math.min(1, held / hold) : 0;
    },
    get retries() {
      return retries;
    },
    get field() {
      return field;
    },
    get way() {
      return finished ? null : tally.way;
    },
    start(id: string, where: Field): void {
      lesson = LESSONS.find((l) => l.id === id) ?? null;
      field = where;
      finished = false;
      note = "";
      retries = 0;
      wayName = null;
      if (lesson) begin(0, true);
    },
    stop(): void {
      lesson = null;
      finished = false;
      wayName = null;
      tally.way = null;
    },
    /** An element of the cockpit was looked up; "" goes on with the one that is explained. */
    ask(id: string): void {
      if (!lesson || finished) return;
      const { read, show } = step();
      tally.asked = id || (read ? show![0]! : "");
    },
    /** The part from its last start. */
    repeat(): void {
      if (lesson && !finished) again("");
    },
    /** Once a frame. True when a step or the lesson is done. */
    update(s: Seen, dt: number): boolean {
      if (!lesson || finished) return false;
      if (fresh > 0) {
        // The sim has moved it by the next frame.
        if (--fresh === 0) {
          tally.feet = s.feet;
          tally.heading = s.heading;
        }
        return false;
      }
      const now = step();
      tally.time += dt;
      if (s.ended || ended > 0) {
        ended += dt;
        if (ended > PAUSE) again("That was too close. We go on from a little before.");
        return false;
      }
      tally.way?.update(s.along, s.off);
      const why = now.fail?.(s, tally, field);
      if (why) {
        again(why);
        return false;
      }
      if (now.done(s, tally, field)) held += dt;
      else held = Math.max(0, held - dt * 2);
      if (held > 0 && held >= (now.hold ?? 0)) {
        note = "";
        if (at + 1 === lesson.steps.length) finished = true;
        else begin(at + 1, false);
        return true;
      }
      const slip = now.hints?.find((h) => h.when(s, tally));
      if (slip) {
        wrong += dt;
        if (wrong > PATIENCE) {
          hint = slip.text;
          hinted = STAYS;
        }
      } else wrong = 0;
      if (hint && (hinted -= dt) <= 0) hint = "";
      return false;
    },
    /** How the instructor would fly this moment. Reused: do not keep it. */
    fly(s: Seen): Doing {
      rest(doing);
      if (lesson && !finished) step().fly(doing, s, tally, field);
      return doing;
    },
  };
}
export type Teacher = ReturnType<typeof createTeacher>;
