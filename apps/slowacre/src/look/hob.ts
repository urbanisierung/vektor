/** The hill by the bay, which is none: Hob, grown over, with sheep around him, a tree on top, and one eye. */
import { growTree } from "@vektor/plants";
import { breathe, type V3 } from "@vektor/shell";
import { groundAt, LONG, WIDE } from "../core/shell";
import { cushion, growSkirt } from "./carapace";
import { blade } from "./crops";
import { compose, type Kit, Model, moved, multiply, unitMat } from "./kit";
import type { Land } from "./land";
import { dice, hills } from "./noise";
import { ball } from "./tortoise";

/** How much bigger than she, and how deep he has sunk in. */
const BIG = 1.12;
const DEEP = -0.6;

/** Him from outside: a dome, softened by grass and years, whose old plates can still be guessed. */
const dome = (x: number, z: number): number => {
  const r = Math.min(1, Math.hypot(x / WIDE, z / LONG) / 1.03);
  return 1.1 + 12.5 * (1 - r * r) ** 0.72 + 0.5 * hills(x / 6, z / 6, 21) * (1 - r) + 0.35 * Math.sqrt(groundAt(x * 0.96, z * 0.96).seam); // prettier-ignore
};

export interface Hob {
  /** 0 asleep, 1 as awake as he can be. */
  awake: number;
  /** Where the eye is, in the world. */
  readonly eye: { x: number; y: number; z: number; yaw: number };
  show(land: Land): void;
  update(time: number): void;
}
export async function createHob(kit: Kit): Promise<Hob> {
  const m = new Model();
  const turf = m.round(kit.of("turf", 0xffffff, { baseColor: [1.02, 1.05, 0.75] }));
  // The same shell, softened by grass and years.
  const n = 44;
  const rows: V3[][] = [];
  for (let j = 0; j <= n; j++) {
    const v = 1 - (j / n) * 2;
    rows.push(Array.from({ length: n + 1 }, (_, i): V3 => {
      const u = (i / n) * 2 - 1;
      const x = u * Math.sqrt(1 - (v * v) / 2) * WIDE * 1.03;
      const z = v * Math.sqrt(1 - (u * u) / 2) * LONG * 1.03;
      return [x, dome(x, z), z];
    })); // prettier-ignore
  }
  turf.grid(rows);
  await breathe();
  m.add(kit.drawn("scute", 0xb8b09a), growSkirt());
  const roll = dice(4);
  const moss = m.round(kit.of("moss", 0xffffff));
  for (let i = 0; i < 230; i++) {
    // Thick here, thin there.
    const a = roll(0, 6.283) + 0.25 * Math.sin(i);
    const out = roll(0.78, 1.05);
    const [x, z] = [Math.sin(a) * WIDE * out, Math.cos(a) * LONG * out];
    cushion(moss, x, dome(x, z) - (out > 0.98 ? roll(0, 1.6) : 0.3), z, out > 0.98 ? roll(0.6, 2) : roll(0.3, 0.75), roll(0.3, 0.7)); // prettier-ignore
  }
  await breathe();
  const tall = m.round(kit.of("leaf", 0x7f9a45, { translucency: 0.7, sway: 0.4 }));
  for (let i = 0; i < 1500; i++) {
    const [a, r] = [i * 2.4, Math.sqrt(i / 1500) * 0.96];
    const [x, z] = [Math.sin(a) * WIDE * r, Math.cos(a) * LONG * r];
    blade(tall, [x, dome(x, z) - 0.1, z], roll(0, 6.3), roll(0.6, 1.3), 0.1, 0.85); // prettier-ignore
  }
  const tree = growTree(3, 1).levels[0]!;
  const top = dome(2, 2) - 0.2;
  const bark = kit.of("beechbark", 0xffffff, { baseColor: [0.55, 0.48, 0.42], tiling: 0, sway: 0.1 }); // prettier-ignore
  m.add(bark, moved(tree.wood!, 2, top, 2, 1, 1.9));
  m.add(kit.of("twigs", 0xffffff, { baseColor: [1.6, 1.4, 0.8], cutout: 0.5, translucency: 1, sway: 0.2, tiling: 0 }), moved(tree.leaves!, 2, top, 2, 1, 1.9)); // prettier-ignore
  for (let i = 0; i < 24; i++) ball(m.round(kit.of("leaf", 0xc9382a, { roughness: 0.4 })), [2 + Math.sin(i * 2.4) * roll(1, 5), top + roll(4.5, 8), 2 + Math.cos(i * 2.4) * roll(1, 5)], 0.22, [1, 0.95, 1], 8); // prettier-ignore

  // His head lies on the ground, out of the grass.
  const hide = kit.of("hide", 0xffffff, { baseColor: [0.8, 0.9, 0.62] });
  const h = new Model();
  h.round(hide).grid([[-9, 3.6, 3.4], [-5, 3.3, 3.2], [-1.5, 3.2, 3], [1.5, 3.9, 3.6], [4.5, 4.1, 3.7], [7.4, 3.3, 3], [9.4, 2, 1.9], [10.2, 0.3, 0.3]].map(([z, w, y]) => Array.from({ length: 28 }, (_, i): V3 => { // prettier-ignore
    const a = -(i / 28) * 6.283;
    const c = Math.cos(a);
    return [Math.sin(a) * w!, 2.7 + c * y! * (c < 0 ? 0.75 : 1), z!];
  })), true); // prettier-ignore
  h.round(kit.plain(0x2c2a1e, 0.8)).pipe([[-3.3, 1.9, 5.6], [-2.4, 1.45, 8.3], [0, 1.3, 9.9], [2.4, 1.45, 8.3], [3.3, 1.9, 5.6]], 0.13, 6); // prettier-ignore
  for (const s of [-1, 1]) ball(h.round(kit.plain(0x1c1a12, 0.9)), [s * 0.75, 3.6, 9.55], 0.26, [1, 0.8, 0.7], 8); // prettier-ignore
  const lids = h.round(kit.of("moss", 0xffffff));
  for (let i = 0; i < 46; i++) cushion(lids, roll(-2.8, 2.8), 5.9, roll(-6, 4.6), roll(0.6, 1.2), roll(0.4, 0.8)); // prettier-ignore
  const eye = new Model();
  for (const s of [-1, 1]) {
    ball(eye.round(kit.material({ baseColor: [0.05, 0.16, 0.05], roughness: 0.04, emissive: [0.03, 0.12, 0.035] })), [s * 3.55, 3.9, 4.1], 0.95, [0.7, 1, 1], 20); // prettier-ignore
    ball(eye.round(kit.material({ baseColor: [0.32, 0.55, 0.12], roughness: 0.05, emissive: [0.12, 0.24, 0.04] })), [s * 3.78, 3.9, 4.2], 0.74, [0.7, 1, 1], 18); // prettier-ignore
    ball(eye.round(kit.plain(0x050705, 0.03)), [s * 4.05, 3.9, 4.3], 0.5, [0.6, 1.1, 1], 14);
    ball(eye.round(kit.glow(0xffffff, 1.5)), [s * 4.28, 4.15, 4.5], 0.08, [1, 1, 1], 6);
  }
  const lid = new Model();
  for (const s of [-1, 1]) {
    ball(lid.round(hide), [s * 3.52, 0, 0], 1.12, [0.75, 1, 1.05], 18);
    for (let i = 0; i < 9; i++) cushion(lid.round(kit.of("moss", 0xffffff)), s * (3.5 + 0.25 * Math.sin(i)), 0.72 + 0.1 * Math.cos(i), (i - 4) * 0.22, 0.34, 0.3); // prettier-ignore
  }
  const sheep = new Model();
  const wool = kit.of("cloth", 0xf1ebdc, { tiling: 2.5 });
  ball(sheep.round(wool), [0, 0.72, 0], 0.46, [0.85, 0.85, 1.3], 14);
  for (let i = 0; i < 12; i++) ball(sheep.round(wool), [Math.sin(i * 2.4) * 0.3, 0.74 + 0.16 * Math.cos(i * 1.7), -0.5 + i * 0.085], 0.22, [1, 1, 1], 8); // prettier-ignore
  const face = kit.of("cloth", 0x3a322c);
  ball(sheep.round(face), [0, 0.74, 0.72], 0.17, [0.8, 1, 1.35], 10);
  for (const s of [-1, 1]) {
    ball(sheep.round(face), [s * 0.17, 0.83, 0.62], 0.07, [1.5, 0.5, 0.8], 7);
    for (const z of [-0.32, 0.32])
      sheep.round(face).pipe(
        [
          [s * 0.2, 0, z],
          [s * 0.2, 0.5, z],
        ],
        0.055,
        6,
      );
  }
  const count = 14;
  const body = kit.mover(m, 1, true, "land");
  const head = kit.mover(h, 1, true, "land");
  const eyes = kit.mover(eye, 1, false, "land");
  const lidded = kit.mover(lid, 1, false, "land");
  const flock = kit.mover(sheep, count, true, "land");
  const at = unitMat();
  const local = unitMat();
  const out = unitMat();
  let here: Land | null = null;
  const hob: Hob = {
    awake: 0,
    eye: { x: 0, y: 0, z: 0, yaw: 0 },
    show(land) {
      here = land.hob ? land : null;
      if (here) return;
      for (const s of [body, head, eyes, lidded]) kit.hide(s);
      for (let i = 0; i < count; i++) kit.hide(flock + i);
    },
    update(time) {
      if (!here?.hob) return;
      const { x, z, yaw } = here.hob;
      const y = here.ground(x, z);
      const breath = 0.16 * Math.sin(time * 0.26);
      compose(at, 0, x, y, z, yaw, 0, 0, BIG);
      const place = (
        slot: number,
        px: number,
        py: number,
        pz: number,
        pitch: number,
        size = 1,
      ): void => {
        // prettier-ignore
        compose(local, 0, px, py, pz, 0, pitch, 0, size);
        multiply(out, 0, at, local, 0);
        kit.set(slot, out);
      };
      place(body, 0, DEEP + 3.4 + breath, 0, 0);
      const lift = hob.awake * 0.7;
      place(head, 0, -0.55 + lift * 0.5, LONG + 6, -0.05 * lift);
      place(eyes, 0, -0.55 + lift * 0.5, LONG + 6, -0.05 * lift);
      const blink = Math.max(0, Math.sin(time * 0.37) * 14 - 13);
      place(
        lidded,
        0,
        4.15 - 0.55 + lift * 0.5 + 1.2 * Math.max(0, hob.awake - blink),
        LONG + 6 + 4.1,
        0,
      );
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      const [ex, ez] = [3.9 * BIG, (LONG + 10) * BIG];
      hob.eye.x = x + c * ex + s * ez;
      hob.eye.z = z - s * ex + c * ez;
      hob.eye.y = y + 4 * BIG;
      hob.eye.yaw = yaw;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + Math.sin(time * 0.011 + i) * 0.4;
        const r = 46 + ((i * 7) % 13) * 1.7;
        const [sx, sz] = [x + Math.sin(a) * r * 0.85, z + Math.cos(a) * r];
        kit.put(flock + i, sx, here.ground(sx, sz) - 0.03, sz, a * 3 + 0.3 * Math.sin(time * 0.1 + i), 0, 0, 1.25); // prettier-ignore
      }
    },
  };
  return hob;
}
