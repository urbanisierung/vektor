/** "Turn the wheel, press the pedals": how a steering wheel with its axes elsewhere is learnt. The screen for it is in play/flow.ts. */
import type { Wheel, WheelAxis, WheelMap, WheelRole } from "@vektor/racing";
import { prefs, savePrefs } from "./prefs";

export interface Teacher {
  /** A wheel is plugged in, and the browser has heard from it. */
  readonly here: boolean;
  /** Once per frame, by controls.ts after `Wheel.read`. */
  read(wheel: Wheel, pad: Gamepad | null): void;
  /** `ask` says what to move next; true once all three are known and saved, false after `cancel`. */
  teach(ask: (role: WheelRole) => void): Promise<boolean>;
  /** Everything stays as it was before. */
  cancel(): void;
}

const ROLES = ["steer", "throttle", "brake"] as const;
/** Let go: so near to its rest, as a share of its way. */
const NEAR = 0.15;

/** The same way of the same axis twice: somebody moved the one before again. Two pedals may share an axis, each its half. */
const again = (map: WheelMap, role: WheelRole): boolean =>
  ROLES.slice(0, ROLES.indexOf(role)).some(
    (other) =>
      map[other].axis === map[role].axis &&
      (other === "steer" || map[other].full === map[role].full),
  );

export function createTeacher(): Teacher {
  let wheel: Wheel | null = null;
  let pad: Gamepad | null = null;
  let run = 0;
  let waits: { axis: WheelAxis; done(): void } | null = null;

  /** What is still held down when the next one is asked for would be taken for it as it comes back. */
  const letGo = (axis: WheelAxis): Promise<void> => new Promise((done) => (waits = { axis, done }));

  return {
    get here() {
      return pad !== null;
    },
    read(from, now) {
      [wheel, pad] = [from, now];
      if (!waits || !now) return;
      const { axis, done } = waits;
      const away = Math.abs((now.axes[axis.axis] ?? 0) - axis.rest);
      if (away > NEAR * Math.abs(axis.full - axis.rest)) return;
      waits = null;
      done();
    },
    async teach(ask) {
      const mine = ++run;
      if (!wheel) return false;
      let map = wheel.map;
      for (const role of ROLES)
        do {
          ask(role);
          map = await wheel.teach(role);
          if (mine !== run) return false;
          await letGo(map[role]);
          if (mine !== run) return false;
        } while (again(map, role));
      prefs.wheel = map;
      savePrefs();
      return true;
    },
    cancel() {
      run++;
      wheel?.cancel();
      wheel?.use(prefs.wheel);
      waits?.done();
      waits = null;
    },
  };
}

/** The one of this page. */
export const teacher: Teacher = createTeacher();
