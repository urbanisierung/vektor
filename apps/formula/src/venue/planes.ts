/** Aeroplanes that take off one after the other behind the hills, climb across the view from the grid and go into the haze. */
import type { Ground, Part } from "../part";
import { heightAt } from "./ground";
import type { Placed } from "./index";
import type { Venue } from "./plan";

/** Seconds from one to the next. */
export const EVERY = 150;
/** Metres a second squared on the runway, and the speed at which one lifts off. */
const PUSH = 2;
const LIFTS = 82;
/** Metres after which it is out of sight. */
const OUT = 7500;
/** Radians of the climb, and of the nose over it. */
const CLIMB = 0.13;
const NOSE = 0.06;

export interface Way {
  /** Metres from where it began to roll. */
  gone: number;
  /** Over the runway. */
  up: number;
  nose: number;
}
/** `time` seconds after one began to roll; null while none is there. */
export function wayAt(time: number): Way | null {
  const t = ((time % EVERY) + EVERY) % EVERY;
  const roll = LIFTS / PUSH;
  if (t < roll) return { gone: (PUSH * t * t) / 2, up: 0, nose: NOSE * Math.max(0, t - roll + 3) };
  const flown = (t - roll) * LIFTS;
  if (flown > OUT) return null;
  // Six seconds until it climbs as steeply as it will.
  const bend = LIFTS * 6;
  const up = CLIMB * (flown < bend ? (flown * flown) / (2 * bend) : flown - bend / 2);
  return { gone: (roll * LIFTS) / 2 + flown, up, nose: NOSE * 3 };
}

/** The first instance of `placed` flies, the others stand where they were put. */
export function createPlanes(ground: Ground, { runway }: Venue, placed: Placed | undefined): Part {
  if (!runway || !placed) return { update() {} };
  const { transforms, matrices: m } = placed;
  const bearing = (runway.heading * Math.PI) / 180;
  const [ax, az] = [Math.sin(bearing), -Math.cos(bearing)];
  const [x, z] = runway.at;
  const floor = heightAt(ground, x, z);
  return {
    update(_, time) {
      const way = wayAt(time + 40);
      m.fill(0, 0, 16);
      if (way) {
        // Its nose looks along -z.
        const [c, s] = [Math.cos(way.nose), Math.sin(way.nose)];
        m[0] = -az;
        m[2] = ax;
        m[4] = -ax * s;
        m[5] = c;
        m[6] = -az * s;
        m[8] = -ax * c;
        m[9] = -s;
        m[10] = -az * c;
        m[12] = x + ax * way.gone;
        m[13] = floor + way.up;
        m[14] = z + az * way.gone;
        m[15] = 1;
      }
      transforms.write(m);
    },
  };
}
