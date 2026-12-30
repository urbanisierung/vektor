/** What lies about and weighs something. The origin is the middle, as in the physics. */
import type { V3 } from "@vektor/shell";
import { THINGS } from "../core/level";
import { ball, blade, limb } from "../look/forms";
import { Model } from "../look/kit";
import type { Built } from "./islands";
import type { Stock } from "./stock";

const TAU = Math.PI * 2;

function pumpkin(s: Stock): Built {
  const { half, radius } = THINGS[0]!;
  const m = new Model();
  const [n, ribs] = [72, 11];
  const rows = Array.from({ length: 25 }, (_, i) => {
    const e = (i / 24 - 0.5) * Math.PI;
    return Array.from({ length: n }, (__, k): V3 => {
      const a = (k / n) * TAU;
      const rib = 1 - 0.13 * (1 - Math.abs(Math.sin((a * ribs) / 2))) ** 2;
      const r = radius * Math.cos(e) ** 0.72 * rib;
      // Dented above and below.
      const y = half * 1.08 * Math.sin(e) - 0.16 * Math.sign(e) * Math.exp(-((r / 0.2) ** 2));
      return [Math.sin(a) * r, Math.max(-half, y), Math.cos(a) * r];
    });
  });
  m.round(s.pumpkin).grid(rows, true);
  limb(m.round(s.stalk), [[0, half * 0.7, 0], [0.01, half * 1.15, 0], [0.09, half * 1.5, 0.03], [0.2, half * 1.62, 0.05]], [0.11, 0.07, 0.055, 0.07], 9); // prettier-ignore
  for (const [a, l] of [[0.7, 0.4], [2.9, 0.34], [4.6, 0.38]] as const) // prettier-ignore
    blade(m.round(s.vine), [0, half * 0.95, 0], [Math.sin(a) * l, half * 0.98, Math.cos(a) * l], [0, 1, 0], 0.17, undefined, 0.05); // prettier-ignore
  const tendril = Array.from({ length: 30 }, (_, i): V3 => {
    const t = i / 29;
    return [0.1 + t * 0.35, half * 1.2 + 0.05 * Math.sin(t * 22), 0.12 + 0.05 * Math.cos(t * 22)];
  });
  m.round(s.vine).pipe(tendril, 0.01, 5);
  return m.meshes(60);
}

function acorns(s: Stock): Built {
  const { half, radius } = THINGS[1]!;
  const m = new Model();
  const sack = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const y = -half + t * half * 1.75;
    const r = radius * [0.72, 0.95, 1.02, 1.03, 1, 0.97, 0.93, 0.9, 0.87, 0.84, 0.82, 0.82, 0.86, 0.9, 0.86][i]!; // prettier-ignore
    return Array.from({ length: 40 }, (__, k): V3 => {
      const a = (k / 40) * TAU;
      const f = 1 + 0.035 * Math.sin(a * 5 + t * 4) + 0.02 * Math.sin(a * 11);
      return [Math.sin(a) * r * f, y + 0.03 * Math.sin(a * 3) * t, Math.cos(a) * r * f];
    });
  });
  m.round(s.sack).grid([sack[0]!.map((): V3 => [0, -half, 0]), ...sack], true);
  m.round(s.sack).grid(sack.slice(11).toReversed(), true);
  const [at, n] = [half * 0.62, 26];
  ball(m.round(s.cap), [0, at - 0.1, 0], [radius * 0.78, 0.1, radius * 0.78], 16);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const r = radius * 0.74 * Math.sqrt((i + 0.3) / n);
    const c: V3 = [Math.sin(a) * r, at + 0.1 * (1 - (r / radius) ** 2) + 0.03, Math.cos(a) * r];
    const lean = Math.sin(i * 3.1) * 0.05;
    ball(m.round(s.acorn), c, [0.075, 0.105, 0.075], 11);
    ball(m.round(s.cap), [c[0] + lean * 0.3, c[1] + 0.055, c[2]], [0.085, 0.055, 0.085], 11);
    limb(m.round(s.cap), [[c[0], c[1] + 0.09, c[2]], [c[0] + lean, c[1] + 0.16, c[2]]], [0.013, 0.01], 5); // prettier-ignore
  }
  const cord = Array.from({ length: 33 }, (_, k): V3 => {
    const a = (k / 32) * TAU;
    return [Math.sin(a) * radius * 0.88, half * 0.42, Math.cos(a) * radius * 0.88];
  });
  m.round(s.rope).pipe(cord, 0.022, 6);
  return m.meshes(60);
}
export const MAKE = [pumpkin, acorns] as const;
