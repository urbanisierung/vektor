/** What grows, in three sizes, and what lies about in the morning. A bed is 1.6 by 1.7 metres. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import type { CropId, FindId } from "../core/goods";
import { type Kit, Model } from "./kit";
import { dice } from "./noise";
import { ball } from "./tortoise";

/** A blade from its foot, `yaw` where it leans to, both sides. */
export function blade(
  m: Mesher,
  at: V3,
  yaw: number,
  long: number,
  wide: number,
  up: number,
  droop = 0.6,
  cup = 0,
): void {
  // prettier-ignore
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const rows: V3[][] = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const out = long * t * (1 - up * 0.65);
    const y = long * (up * t - droop * t * t * 0.55);
    const w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.75 * 0.5 + 0.004;
    const p: V3 = [at[0] + s * out, at[1] + y, at[2] + c * out];
    rows.push([
      [p[0] - c * w, p[1] + cup * w, p[2] + s * w],
      p,
      [p[0] + c * w, p[1] + cup * w, p[2] - s * w],
    ]);
  }
  m.grid(rows);
  m.grid(rows.map((r) => r.map(([x, y, z]): V3 => [x, y - 0.006, z])).toReversed());
}
type Ring = readonly (readonly [number, number])[];
const turned = (m: Mesher, rings: Ring, at: V3, sides = 12): void => m.lathe(rings, sides, at, "y");

/** Where plants stand in a bed, and which way each looks. */
const spots = (count: number, seed: number): { x: number; z: number; yaw: number; k: number }[] => {
  const roll = dice(seed);
  const across = count > 4 ? 3 : 2;
  return Array.from({ length: count }, (_, i) => {
    const rows = Math.ceil(count / across);
    return {
      x: ((i % across) - (across - 1) / 2) * (1.35 / across) + roll(-0.06, 0.06),
      z: (Math.floor(i / across) - (rows - 1) / 2) * (1.5 / rows) + roll(-0.06, 0.06),
      yaw: roll(0, 6.28),
      k: roll(0.85, 1.12),
    };
  });
};

/** `size` 1 half grown, 2 ripe. */
export function cropModel(kit: Kit, id: CropId, size: 1 | 2): Model {
  const m = new Model();
  const ripe = size === 2;
  const s = ripe ? 1 : 0.62;
  const leaf = (hex: number, through = 0.5): MaterialId => kit.of("leaf", hex, { translucency: through, sway: 0 }); // prettier-ignore
  const skin = (hex: number, rough = 0.5): MaterialId => kit.of("leaf", hex, { roughness: rough });
  const wood = kit.of("wood", 0x8a6a42);
  const each = (count: number, put: (at: V3, yaw: number, k: number, i: number) => void): void =>
    spots(count, id.length * 31 + size).forEach((p, i) => put([p.x, 0.1, p.z], p.yaw, p.k * s, i));
  const rosette = (
    material: MaterialId,
    at: V3,
    yaw: number,
    n: number,
    long: number,
    wide: number,
    up: number,
    droop = 0.6,
  ): void => {
    // prettier-ignore
    for (let i = 0; i < n; i++) blade(m.round(material), at, yaw + (i / n) * 6.283, long * (0.85 + 0.15 * ((i * 7) % 3)), wide, up, droop); // prettier-ignore
  };
  switch (id) {
    case "marshbeet":
      each(6, (at, yaw, k) => {
        ball(m.round(skin(0x7a1f45)), [at[0], 0.12, at[2]], 0.17 * k, [1, 0.95, 1], 12);
        rosette(leaf(0x5a7a3a), [at[0], 0.22 * k, at[2]], yaw, 6, 0.52 * k, 0.19 * k, 0.85);
        for (let i = 0; i < 4; i++) blade(m.round(leaf(0xa8325c)), [at[0], 0.2 * k, at[2]], yaw + i * 1.57, 0.34 * k, 0.045, 0.95); // prettier-ignore
      });
      break;
    case "paperleaf":
      each(6, (at, yaw, k) => {
        rosette(leaf(0xe9e4b8, 0.7), at, yaw, 7, 0.5 * k, 0.3 * k, 0.5, 0.35);
        rosette(leaf(0xc9d58a, 0.7), at, yaw + 0.4, 5, 0.36 * k, 0.24 * k, 0.9, 0.2);
      });
      break;
    case "frostick":
      each(9, (at, yaw, k) => {
        turned(m.round(skin(0xe4eef5, 0.35)), [[-0.02, 0.05], [0.06, 0.1], [0.16, 0.115], [0.22, 0.05], [0.23, 0.01]], [at[0], 0.06, at[2]], 9); // prettier-ignore
        rosette(leaf(0x8fc3c4), [at[0], 0.25 * k, at[2]], yaw, 5, 0.4 * k, 0.09, 1, 0.35);
      });
      break;
    case "tumblepea":
      each(4, (at, yaw, k) => {
        const r = 0.3 * k;
        const green = m.round(leaf(0x8aa548));
        for (let i = 0; i < 6; i++) {
          const path: V3[] = Array.from({ length: 11 }, (_, j) => {
            const a = (j / 10) * 6.283;
            const [c, n] = [Math.cos(a) * r, Math.sin(a) * r];
            const t = yaw + i * 0.52;
            return [
              at[0] + Math.sin(t) * c,
              at[1] + r + n * (1 - i * 0.03),
              at[2] + Math.cos(t) * c,
            ];
          });
          green.pipe(path, 0.022, 5);
          blade(green, path[(i * 3) % 10]!, yaw + i, 0.16, 0.1, 0.6);
        }
        if (ripe) for (let i = 0; i < 7; i++) ball(m.round(skin(0xd9c04a)), [at[0] + Math.sin(i * 2.4) * r * 0.62, at[1] + r * (0.5 + (i % 3) * 0.45), at[2] + Math.cos(i * 2.4) * r * 0.62], 0.075, [1, 1, 1], 8); // prettier-ignore
      });
      break;
    case "bellroot":
      each(5, (at, yaw, k) => {
        rosette(leaf(0x4f7f58), at, yaw, 6, 0.42 * k, 0.13, 0.7);
        m.round(leaf(0x6a8a4a)).pipe([at, [at[0], 0.62 * k, at[2]], [at[0] + 0.14 * Math.sin(yaw), 0.82 * k, at[2] + 0.14 * Math.cos(yaw)]], 0.018, 5); // prettier-ignore
        if (!ripe) return;
        for (let i = 0; i < 4; i++) {
          const a = yaw + i * 1.7;
          const p: V3 = [at[0] + Math.sin(a) * 0.12, 0.42 + i * 0.11, at[2] + Math.cos(a) * 0.12];
          turned(m.round(kit.plain(0xc9973f, 0.32)), [[0, 0.075], [0.03, 0.06], [0.1, 0.045], [0.13, 0.005]], p, 9); // prettier-ignore
        }
      });
      break;
    case "grannybean": {
      const h = ripe ? 1.75 : 1.2;
      const feet: V3[] = [[-0.55, 0.05, -0.55], [0.55, 0.05, -0.55], [0.55, 0.05, 0.55], [-0.55, 0.05, 0.55]]; // prettier-ignore
      feet.forEach((f, i) => {
        m.round(wood).pipe([f, [f[0] * 0.08, 1.9, f[2] * 0.08]], 0.022, 5);
        for (let j = 0; j < 7; j++) {
          const t = (j / 7) * (h / 1.9);
          const p: V3 = [f[0] * (1 - 0.92 * t), 0.1 + 1.85 * t, f[2] * (1 - 0.92 * t)];
          for (const o of [0, 2.4]) blade(m.round(leaf(j % 2 ? 0x5d9440 : 0x77a94c)), p, i * 1.57 + j * 1.9 + o, 0.3, 0.24, 0.35, 0.8); // prettier-ignore
          if (ripe && j > 1 && j % 2) for (const o of [0, 0.7]) m.round(skin(0xc23b3b)).pipe([p, [p[0] + Math.sin(j + o) * 0.1, p[1] - 0.12, p[2] + Math.cos(j + o) * 0.1], [p[0] + Math.sin(j + o) * 0.12, p[1] - 0.34, p[2] + Math.cos(j + o) * 0.12]], 0.024, 6); // prettier-ignore
        }
      });
      break;
    }
    case "hushwheat":
      each(ripe ? 20 : 16, (_, yaw, k, i) => {
        const x = (((i * 7) % 20) / 20 - 0.5) * 1.35;
        const z = (((i * 11 + 3) % 20) / 20 - 0.5) * 1.5;
        const straw = leaf(ripe ? 0xdcb45a : 0x9db255);
        const h = 0.95 * k;
        const tip: V3 = [x + Math.sin(yaw) * 0.12, h, z + Math.cos(yaw) * 0.12];
        m.round(straw).pipe([[x, 0.05, z], [x, h * 0.6, z], tip], 0.011, 4);
        blade(m.round(straw), [x, h * 0.3, z], yaw + 2, 0.34, 0.035, 0.8, 1);
        if (ripe) turned(m.round(kit.of("wicker", 0xe8c062, { tiling: 5 })), [[-0.04, 0.012], [0.02, 0.042], [0.12, 0.045], [0.22, 0.008]], tip, 6); // prettier-ignore
      });
      break;
    case "moonleek":
      each(5, (at, yaw, k) => {
        turned(m.round(skin(0xeef2ee, 0.35)), [[-0.05, 0.06], [0.3 * k, 0.065], [0.42 * k, 0.05]], [at[0], 0.08, at[2]], 9); // prettier-ignore
        for (let i = 0; i < 6; i++) blade(m.round(leaf(0x5f86a8)), [at[0], 0.42 * k, at[2]], yaw + (i % 2) * 3.14 + i * 0.12, 0.62 * k, 0.1, 1.05 - i * 0.1, 0.35, 0.5); // prettier-ignore
        if (ripe) ball(m.round(kit.glow(0xcfe4ff, 2.2, true)), [at[0], 1.02, at[2]], 0.06, [1, 1.3, 1], 8); // prettier-ignore
      });
      break;
    case "embersquash":
      each(2, (at, yaw, k) => {
        rosette(leaf(0x5f7f36), at, yaw, 6, 0.6 * k, 0.4 * k, 0.75, 0.75);
        if (ripe) ridged(m.round(kit.of("leaf", 0xd9531e, { emissive: [0.5, 0.07, 0.01], atNight: true })), [at[0] * 0.9, 0.1, at[2] * 0.7 + 0.1], 0.34, 0.26, 9); // prettier-ignore
        if (ripe) m.round(wood).pipe([[at[0] * 0.9, 0.5, at[2] * 0.7 + 0.1], [at[0] * 0.9 + 0.06, 0.66, at[2] * 0.7 + 0.1]], 0.035, 6); // prettier-ignore
      });
      break;
    case "lampgourd": {
      const arch = m.round(wood);
      for (const z of [-0.6, 0.6]) arch.pipe([[-0.62, 0, z], [-0.55, 0.95, z], [0, 1.35, z], [0.55, 0.95, z], [0.62, 0, z]], 0.028, 6); // prettier-ignore
      for (const x of [-0.55, 0, 0.55]) arch.pipe([[x, x ? 0.95 : 1.35, -0.6], [x, x ? 0.95 : 1.35, 0.6]], 0.02, 5); // prettier-ignore
      for (let i = 0; i < (ripe ? 26 : 14); i++) {
        const a = (i / 26) * Math.PI;
        blade(m.round(leaf(i % 2 ? 0x6a9a4a : 0x86ad54)), [Math.cos(a) * 0.6, 0.3 + Math.sin(a) * 1.02, ((i * 5) % 9) / 7.5 - 0.6], i * 2.1, 0.34, 0.3, 0.3, 0.9); // prettier-ignore
      }
      if (ripe)
        for (const [x, z] of [[-0.3, -0.35], [0.28, -0.1], [-0.1, 0.4]] as const) // prettier-ignore
          turned(m.round(kit.material({ baseColor: [0.75, 0.42, 0.08], roughness: 0.45, emissive: [1.5, 0.72, 0.13] })), [[-0.02, 0.01], [0, 0.1], [0.12, 0.17], [0.26, 0.13], [0.36, 0.055], [0.5, 0.03]], [x, 0.62, z], 12); // prettier-ignore
      break;
    }
    case "saltmelon":
      each(3, (at, yaw, k) => {
        rosette(leaf(0x86a98a), at, yaw, 5, 0.55 * k, 0.3 * k, 0.45, 0.7);
        if (!ripe) return;
        ridged(m.round(skin(0xbfe0d2, 0.3)), [at[0] * 0.85, 0.09, at[2] * 0.85], 0.27, 0.27, 12);
        for (let i = 0; i < 7; i++) m.flat(kit.plain(0xf6fbff, 0.15)).box([at[0] * 0.85 + Math.sin(i * 2.2) * 0.15, 0.55 - 0.02 * i, at[2] * 0.85 + Math.cos(i * 2.2) * 0.15], [0.03, 0.03, 0.03], 0, i); // prettier-ignore
      });
      break;
    case "thornplum": {
      const h = ripe ? 1 : 0.62;
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const r = 0.18 + 0.055 * i;
        const top: V3 = [Math.sin(a) * r, h * (1.15 - 0.05 * i), Math.cos(a) * r];
        m.round(kit.of("wood", 0x54402f)).pipe([[0, 0.05, 0], [top[0] * 0.5, top[1] * 0.55, top[2] * 0.5], top], 0.022, 5); // prettier-ignore
        for (let j = 0; j < 5; j++) {
          const t = 0.45 + j * 0.13;
          const p: V3 = [top[0] * t, top[1] * t, top[2] * t];
          blade(m.round(leaf(0x3f6b45)), p, a + j * 2.1, 0.22, 0.14, 0.6, 0.5);
          if (j % 2 === 0)
            blade(m.round(kit.plain(0xd8c49a, 0.5)), p, a + j * 1.3 + 1, 0.11, 0.02, 0.6, 0);
          if (ripe && j > 1) ball(m.round(skin(0x5a2a78, 0.3)), [p[0] + 0.05 * Math.sin(j * 3), p[1] - 0.07, p[2] + 0.05 * Math.cos(j * 3)], 0.062, [1, 1.1, 1], 8); // prettier-ignore
        }
      }
    }
  }
  return m;
}
/** A fruit with ribs, lying on the ground. */
function ridged(m: Mesher, at: V3, wide: number, high: number, ribs: number): void {
  m.grid(
    Array.from({ length: 9 }, (_, i) => {
      const b = -Math.PI / 2 + (i / 8) * Math.PI;
      return Array.from({ length: ribs * 3 }, (__, k): V3 => {
        const a = (k / (ribs * 3)) * Math.PI * 2;
        const r = Math.max(0.02, Math.cos(b)) * wide * (1 - 0.1 * Number(k % 3 === 0)) * (1 - 0.12 * Math.max(0, Math.sin(b)) ** 6); // prettier-ignore
        return [at[0] + Math.sin(a) * r, at[1] + high * (0.96 + Math.sin(b) - 0.24 * Math.max(0, Math.sin(b)) ** 9), at[2] + Math.cos(a) * r]; // prettier-ignore
      });
    }),
    true,
  );
}
export function sproutModel(kit: Kit): Model {
  const m = new Model();
  for (const p of spots(6, 3))
    for (const o of [0, 3.14]) blade(m.round(kit.of("leaf", 0x8fc257, { translucency: 0.6 })), [p.x, 0.08, p.z], p.yaw + o, 0.19, 0.1, 0.75, 0.5); // prettier-ignore
  return m;
}
/** The soil of a bed, and a low board around it. */
export function soilModel(kit: Kit, wet: boolean): Model {
  const m = new Model();
  const soil = kit.of("soil", 0xffffff, wet ? { baseColor: [0.42, 0.4, 0.4], roughness: 0.55 } : { baseColor: [1.5, 1.35, 1.2] }); // prettier-ignore
  const rows: V3[][] = [];
  for (let j = 0; j <= 10; j++) {
    const row: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const [u, v] = [(i / 14) * 2 - 1, (j / 10) * 2 - 1];
      const edge = Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 5);
      row.push([v * 0.8, 0.015 + edge * (0.07 + 0.028 * Math.cos(v * 5 * Math.PI)), u * 0.84]);
    }
    rows.push(row);
  }
  m.round(soil).grid(rows);
  return m;
}

/** Finds, and what has been fished or cooked, when somebody holds it up. */
export function findModel(kit: Kit, id: FindId): Model {
  const m = new Model();
  const o: V3 = [0, 0.02, 0];
  switch (id) {
    case "goosequill":
      blade(m.round(kit.of("cloth", 0xf4f1e6)), [-0.35, 0.05, 0], 1.57, 0.9, 0.22, 0.25, 0.1);
      break;
    case "samphire":
      for (let i = 0; i < 9; i++)
        blade(m.round(kit.of("leaf", 0x5fa06a)), o, i * 0.7, 0.45, 0.06, 0.9, 0.2);
      break;
    case "boglight":
      ball(m.round(kit.glow(0x9dffb0, 3)), [0, 0.3, 0], 0.16, [1, 1.2, 1], 10);
      turned(m.round(kit.material({ baseColor: [0.6, 0.8, 0.7], roughness: 0.1, opacity: 0.35 })), [[0, 0.2], [0.05, 0.24], [0.5, 0.24], [0.56, 0.16]], o, 12); // prettier-ignore
      break;
    case "hatcap":
      for (const [x, z, k] of [
        [0, 0, 1],
        [0.24, 0.12, 0.6],
      ] as const) {
        // prettier-ignore
        turned(m.round(kit.of("plaster", 0xf0e4cc)), [[0, 0.08 * k], [0.3 * k, 0.06 * k]], [x, 0, z], 8);
        turned(m.round(kit.of("leaf", 0x9a5630)), [[0.24 * k, 0.12 * k], [0.25 * k, 0.27 * k], [0.36 * k, 0.2 * k], [0.44 * k, 0.02 * k]], [x, 0, z], 14); // prettier-ignore
      }
      break;
    case "birchbark":
      turned(m.round(kit.of("beechbark", 0xf6f0e0, { baseColor: [1.9, 1.85, 1.7], tiling: 1.5 })), [[0, 0.1], [0.02, 0.13], [0.5, 0.13], [0.52, 0.1]], o, 12); // prettier-ignore
      break;
    case "amberdrop":
      ball(m.round(kit.material({ baseColor: [0.8, 0.3, 0.02], roughness: 0.08, emissive: [0.45, 0.13, 0.01] })), [0, 0.17, 0], 0.17, [1, 1.15, 0.9], 12); // prettier-ignore
      break;
    case "redclay":
      ball(m.round(kit.of("plaster", 0xb04a2a)), [0, 0.14, 0], 0.24, [1.15, 0.7, 1], 10);
      break;
    case "sunstone":
      m.flat(kit.material({ baseColor: [0.9, 0.55, 0.1], roughness: 0.3, emissive: [0.7, 0.32, 0.03] })).lathe([[0, 0.05], [0.12, 0.22], [0.3, 0.16], [0.42, 0.01]], 6, o, "y"); // prettier-ignore
      break;
    case "bonewhistle":
      m.round(kit.of("limestone", 0xe9dfc9)).pipe([[-0.3, 0.1, 0], [-0.05, 0.16, 0.05], [0.28, 0.1, 0]], 0.1, 9); // prettier-ignore
      for (const x of [-0.12, 0.03, 0.17]) ball(m.round(kit.plain(0x1b1512, 0.9)), [x, 0.235, 0.03], 0.032, [1, 0.6, 1], 6); // prettier-ignore
      break;
    case "snowrose":
      for (let i = 0; i < 7; i++) blade(m.round(kit.of("cloth", 0xf7f7ff)), [0, 0.22, 0], i * 0.9, 0.22, 0.16, 0.5, 0.2); // prettier-ignore
      ball(m.round(kit.plain(0xe3c04a, 0.7)), [0, 0.28, 0], 0.05, [1, 1, 1], 6);
      for (let i = 0; i < 4; i++)
        blade(m.round(kit.of("leaf", 0x3f6b4a)), o, i * 1.6, 0.34, 0.16, 0.35);
      break;
    case "pinecone":
      for (let i = 0; i < 6; i++) turned(m.flat(kit.of("wood", 0x8a5a34)), [[0.02 + i * 0.075, 0.03], [0.05 + i * 0.075, 0.2 - Math.abs(i - 2) * 0.035], [0.1 + i * 0.075, 0.03]], o, 8); // prettier-ignore
      break;
    case "icelens":
      ball(m.round(kit.material({ baseColor: [0.7, 0.88, 1], roughness: 0.03, opacity: 0.55 })), [0, 0.24, 0], 0.24, [1, 1, 0.35], 16); // prettier-ignore
      break;
    case "reedflute":
      m.round(kit.of("wood", 0xc9ad62)).pipe(
        [
          [-0.42, 0.06, 0.05],
          [0.42, 0.08, -0.05],
        ],
        0.045,
        8,
      );
      break;
    case "mothwing":
      for (const s of [0.5, -0.5, 2.6, -2.6]) blade(m.round(kit.of("cloth", 0xd9c6f0, { emissive: [0.12, 0.08, 0.22] })), [0, 0.06, 0], s, 0.42, 0.28, 0.45, 0.2); // prettier-ignore
      break;
    case "stillwater":
      turned(m.round(kit.material({ baseColor: [0.15, 0.4, 0.5], roughness: 0.05, opacity: 0.75 })), [[0, 0.02], [0.01, 0.15], [0.3, 0.15], [0.4, 0.05], [0.52, 0.05], [0.53, 0.01]], o, 12); // prettier-ignore
      turned(
        m.round(kit.of("wood", 0xb08a5a)),
        [
          [0.5, 0.045],
          [0.6, 0.05],
          [0.61, 0.01],
        ],
        o,
        8,
      );
      break;
    case "windfall":
      ball(
        m.round(kit.of("leaf", 0xc9382a, { roughness: 0.4 })),
        [0, 0.15, 0],
        0.17,
        [1, 0.92, 1],
        12,
      );
      m.round(kit.of("wood", 0x5a4028)).pipe(
        [
          [0, 0.28, 0],
          [0.03, 0.38, 0],
        ],
        0.012,
        5,
      );
      blade(m.round(kit.of("leaf", 0x6a9a44)), [0.03, 0.34, 0], 1, 0.16, 0.09, 0.5);
      break;
    case "blossom":
      m.round(kit.of("wood", 0x5a4030)).pipe([[-0.35, 0.05, 0], [0, 0.14, 0.05], [0.35, 0.2, 0]], 0.02, 5); // prettier-ignore
      for (let i = 0; i < 11; i++) ball(m.round(kit.of("cloth", i % 3 ? 0xf6c9d8 : 0xfff2f4)), [-0.3 + i * 0.062, 0.16 + 0.05 * Math.sin(i * 2), 0.08 * Math.cos(i * 2.6)], 0.06, [1, 0.8, 1], 7); // prettier-ignore
      break;
    case "seaglass":
      [0x5fc9a8, 0x79b8e0, 0xa8d86a].forEach((c, i) => ball(m.round(kit.plain(c, 0.35, { emissive: [0.03, 0.06, 0.06] })), [-0.16 + i * 0.16, 0.07, 0.08 * (i % 2)], 0.12, [1, 0.5, 0.8], 9)); // prettier-ignore
  }
  return m;
}
