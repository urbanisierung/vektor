/** What every way through the game is made of. */
import {
  Button,
  Flag,
  Foe,
  FOE_STRIDE,
  FOES_AT,
  FoeKind,
  HELD_STRIDE,
  Hero,
  MAX_FOES,
  Thing,
  THING_STRIDE,
  THINGS_AT,
} from "@vektor/longshadow-wasm";
import { type Pilot, seconds } from "./pilot";

export type Route = (p: Pilot) => Promise<void>;
export type Spot = { at: readonly [number, number]; y?: number };

export const near = (p: Pilot, spot: Spot, by = 1.6) => p.walk(spot.at[0], spot.at[1], by);
export const visit = async (
  p: Pilot,
  spot: Spot,
  label: string,
  wants?: string[],
): Promise<void> => {
  await near(p, spot);
  await p.meet(label, wants);
};
/** The held thing that `is` accepts and that stands nearest to a point. */
export const thing = (p: Pilot, kind: number, x: number, y: number, z: number): number => {
  let best = -1;
  let least = Infinity;
  const all = p.nav.held;
  for (let i = 0; i * HELD_STRIDE < all.length; i++) {
    const o = i * HELD_STRIDE;
    if (all[o] !== kind) continue;
    const d = Math.hypot(all[o + 1]! - x, all[o + 2]! - y, all[o + 3]! - z);
    if (d < least) [best, least] = [i, d];
  }
  return best;
};
export const at = (p: Pilot, i: number): [number, number, number] => {
  const o = i * HELD_STRIDE;
  return [p.nav.held[o + 1]!, p.nav.held[o + 2]!, p.nav.held[o + 3]!];
};
export const progress = (p: Pilot, i: number): number =>
  p.f[THINGS_AT + i * THING_STRIDE + Thing.progress]!;

/** The bell warden here, until it lies broken. */
export const duel = async (p: Pilot, hour: number, what: string): Promise<void> => {
  if (p.has(Flag.BELL_WARDENS + hour)) return;
  for (let tries = 1; tries <= 3; tries++) {
    const find = (): number => {
      for (let i = 0; i < MAX_FOES; i++) {
        const o = FOES_AT + i * FOE_STRIDE;
        if (p.f[o] === FoeKind.bell && p.f[o + Foe.extra] === hour) return i;
      }
      return -1;
    };
    await p.until(`${what} is there`, 300, () => find() >= 0);
    const begun = p.ticks;
    const lost = p.falls;
    await p.fight(find(), seconds(600)).catch((e) => {
      if (tries === 3) throw e;
    });
    await p.wait(30);
    if (p.has(Flag.BELL_WARDENS + hour)) {
      const left = p.f[Hero.embers];
      return p.need(
        `${what} broken in ${((p.ticks - begun) / 60).toFixed(0)} s, ${left} embers left`,
        Flag.BELL_WARDENS + hour,
      );
    }
    throw new Error(`${what} has beaten her: ${p.falls - lost} falls, ${p.pos()}`);
  }
};

/** Out of a height: a jump, the parasol, and down to a point. */
export const glide = async (p: Pilot, x: number, z: number): Promise<void> => {
  for (let t = 0; t < seconds(90); t++) {
    const a = p.act();
    if (p.off(x, z) < 6 && a === 0) return;
    const jump = t % 50 < 6 && t < 200;
    const open = a === 1 && t % 30 < 2 && t > 12;
    await p.step({
      y: 1,
      yaw: p.facing(x, z),
      buttons: (jump ? Button.jump : 0) | (open ? Button.parasol : 0),
    });
    if (t > 200 && a === 0) return;
  }
};
