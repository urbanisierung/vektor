/** Air that moves, made visible: steam that rises, wind with leaves in it. */
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { sheet, turned } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { blade, LEAF, limb } from "../foes/shape";
import { type Make, SEEN } from "./types";

const TAU = Math.PI * 2;
const [STREAKS, LEAVES] = [16, 14];

export const drafts: Make = (kit, world) => {
  const { level } = world;
  const { stuff, engine } = kit;
  const still = new Model();
  if (level.id === "cellar") {
    const pipe = stuff.of("metal", 0xb87850, { metallic: 0.8, roughness: 0.9, tiling: 0.5 });
    const dark = stuff.plain({ baseColor: [0.015, 0.012, 0.01], roughness: 1 });
    const luck = random(17);
    for (const d of level.drafts) {
      if (!d.up) continue;
      const x = d.x + d.w / 2;
      // Where a ledge closes it from below only a torn seam is left of the pipe.
      const shut = level.ledges.some((l) => l.x < x && l.x + l.w > x && Math.abs(l.y - d.y) < 1);
      const top = shut ? d.y - 0.56 : d.y + 0.35;
      const [r, foot] = [shut ? 0.6 : 0.95, shut ? top - 0.1 : -9];
      const teeth = Array.from({ length: 18 }, () => luck());
      const tear = (a: number): number => {
        const at = (a / TAU) * 18;
        const f = 0.5 - 0.5 * Math.cos((at % 1) * Math.PI);
        const v = teeth[Math.floor(at) % 18]! * (1 - f) + teeth[(Math.floor(at) + 1) % 18]! * f;
        return (v - 0.5) * (shut ? 0.1 : 0.42) + (shut ? 0 : 0.26 * Math.sin(a + 0.7));
      };
      const wall = (inner: boolean): void =>
        sheet(still.round(inner ? dark : pipe), 80, 6, (u, v): V3 => {
          const a = (inner ? 1 - u : u) * TAU;
          const lip = v ** 4;
          const q = r * (inner ? 0.95 : 1) + lip * 0.13 * (0.8 + 0.6 * Math.sin(a * 3));
          const y = foot + (top + tear(a % TAU) - foot) * v;
          return [x + Math.sin(a) * q, y, Math.cos(a) * q];
        });
      wall(false);
      wall(true);
      if (!shut)
        for (const y of [top - 1.1, top - 1.35]) {
          turned(
            still.round(pipe),
            [x, y, 0],
            [
              [0, r],
              [0, r + 0.2],
              [0.1, r + 0.2],
              [0.1, r],
            ],
            44,
          );
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * TAU;
            still
              .flat(dark)
              .box(
                [x + Math.sin(a) * (r + 0.12), y + 0.13, Math.cos(a) * (r + 0.12)],
                [0.05, 0.05, 0.05],
              );
          }
        }
    }
    if (still.parts.size > 0) kit.place(still);
  }

  const winds = level.drafts.filter((d) => d.push);
  const streak = new Model();
  const air = stuff.plain({
    baseColor: [0.9, 0.92, 0.95],
    roughness: 1.2,
    opacity: 0.17,
    emissive: [0.05, 0.05, 0.055],
  });
  sheet(streak.flat(air), 20, 2, (u, v): V3 => {
    const wide = 0.045 * Math.sin(u * Math.PI) ** 0.8;
    return [(u - 0.5) * 3.4, 0.12 * Math.sin(u * 5) + (v - 0.5) * 2 * wide, 0];
  });
  const streaks = winds.length > 0 ? kit.mover(streak, winds.length * STREAKS, false) : 0;
  const leaf = new Model();
  blade(
    leaf.round(stuff.of("clay", 0xb8641c, { translucency: 0.4, tiling: 2 })),
    [0, 0, -0.2],
    [0, 0.03, 0.2],
    [0, 1, 0],
    0.12,
    LEAF,
    0.05,
  );
  limb(
    leaf.round(stuff.plain({ baseColor: [0.2, 0.08, 0.02], roughness: 0.8 })),
    [
      [0, 0, -0.33],
      [0, 0.01, -0.18],
    ],
    [0.009, 0.012],
    4,
  );
  const leaves = winds.length > 0 ? kit.mover(leaf, winds.length * LEAVES) : 0;
  const force = new Float32Array(level.drafts.length);
  const gone = new Float32Array(level.drafts.length);

  return {
    update(dt, time) {
      const kx = world.state[S.x]!;
      let wind = 0;
      for (let i = 0; i < level.drafts.length; i++) {
        const d = level.drafts[i]!;
        const near = kx > d.x - 16 && kx < d.x + d.w + 16;
        const blows = world.blows(i);
        if (d.up) {
          if (!near || !blows || dt === 0) continue;
          // More at the foot, a few puffs on the way so that its height is seen.
          const x = d.x + d.w / 2;
          const foot = Math.max(d.y + 0.2, level.bottom);
          for (let k = 0; k < 3; k++) {
            const side = Math.sin(time * 7 + k * 2.1) * d.w * 0.26;
            engine.effects.emit(0, x + side, foot, 0, side * 0.5, d.up * 1.5, 0, 8 * dt);
            const y = foot + d.h * 0.85 * ((time * 2.3 + k * 0.37) % 1);
            engine.effects.emit(0, x - side, y, -0.2, 0, d.up * 1.5, 0, 15 * dt);
          }
          continue;
        }
        const w = wind++;
        force[i]! += ((blows ? 1 : 0) - force[i]!) * (1 - Math.exp(-(blows ? 5 : 2.4) * dt));
        const f = force[i]!;
        gone[i]! += f * 15 * dt;
        for (let k = 0; k < STREAKS; k++) {
          const slot = streaks + w * STREAKS + k;
          const luck = (k * 0.618) % 1;
          const x = d.x + ((luck * d.w + gone[i]! * (1 + 0.35 * luck)) % d.w);
          if (!near || f < 0.04 || Math.abs(x - kx) > SEEN) {
            kit.hide(slot);
            continue;
          }
          const edge = Math.min(1, (x - d.x) / 3, (d.x + d.w - x) / 3);
          const y = d.y + 1 + ((k * 0.382 * 7.3) % 1) * (d.h - 2) + 0.35 * Math.sin(x * 0.5 + k);
          const z = -1.2 + 2.2 * ((k * 0.27) % 1);
          kit.put(slot, x, y, z, 0, 0, 0.17 * Math.cos(x * 0.5 + k), edge * f, f, 1);
        }
        for (let k = 0; k < LEAVES; k++) {
          const slot = leaves + w * LEAVES + k;
          const luck = (k * 0.618 + 0.3) % 1;
          const x = d.x + ((luck * d.w + gone[i]! * (0.62 + 0.25 * luck)) % d.w);
          if (!near || f < 0.04 || Math.abs(x - kx) > SEEN) {
            kit.hide(slot);
            continue;
          }
          const edge = Math.min(1, (x - d.x) / 2, (d.x + d.w - x) / 2);
          const y = d.y + 1.5 + ((k * 2.71) % 1) * (d.h - 3) + 0.6 * Math.sin(x * 0.8 + k * 2);
          const size = Math.max(0.001, edge * Math.min(1, f * 1.6)) * (0.7 + 0.7 * luck);
          kit.put(slot, x, y, -0.9 + 1.6 * ((k * 0.41) % 1), x * 1.3 + k, x * 1.9, x * 0.7, size);
        }
      }
    },
  };
};
