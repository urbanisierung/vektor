/** Fur: a skin that is parted into colours, and thousands of hairs on it, lit like the skin they stand on. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { add, cross, scale, unit, type V3 } from "@vektor/shell";
import { random } from "../../look/kit";

const FLOATS = 8;

export interface Coat {
  /** How many hairs, how long and how wide they are. */
  hairs: number;
  long: number;
  wide: number;
  /** Where they lie down to: 0 stands up, 1 lies flat. */
  comb?: V3;
  flat?: number;
  /** The colour of a place, null for bare skin that is covered by something else. */
  tone(p: V3, n: V3): MaterialId | null;
  /** Hairs of other colours among those of one tone: a share of 0 to 1 each. */
  mix?: Partial<Record<MaterialId, readonly [MaterialId, number][]>>;
  /** How far the colours reach into each other. */
  blend?: number;
  /** Longer or shorter in places; 0 for none. */
  grow?(p: V3, n: V3): number;
}

class Pile {
  readonly vertices: number[] = [];
  readonly indices: number[] = [];
  point(p: V3, n: V3): number {
    this.vertices.push(...p, ...n, 0, 0);
    return this.vertices.length / FLOATS - 1;
  }
}

/** Skin and hairs of one body, by material. `skin` is a closed, round mesh. */
export function fur(skin: MeshData, coat: Coat, seed: number): [MaterialId, MeshData][] {
  const { vertices: v, indices } = skin;
  const piles = new Map<MaterialId, Pile>();
  const pile = (m: MaterialId): Pile => {
    let p = piles.get(m);
    if (!p) piles.set(m, (p = new Pile()));
    return p;
  };
  const corner = (i: number, from: number): V3 => {
    const o = i * FLOATS + from;
    return [v[o]!, v[o + 1]!, v[o + 2]!];
  };
  const faces: { p: [V3, V3, V3]; n: [V3, V3, V3]; upTo: number }[] = [];
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const at = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    const p = at.map((k) => corner(k, 0)) as [V3, V3, V3];
    const n = at.map((k) => corner(k, 3)) as [V3, V3, V3];
    const side = cross(
      [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]],
      [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]],
    );
    const middle = scale(add(add(p[0], p[1]), p[2]), 1 / 3);
    const tone = coat.tone(middle, unit(add(add(n[0], n[1]), n[2])));
    if (tone === null) continue;
    const on = pile(tone);
    on.indices.push(...p.map((q, k) => on.point(q, n[k]!)));
    area += Math.hypot(...side) / 2;
    faces.push({ p, n, upTo: area });
  }
  const luck = random(seed);
  const comb = coat.comb ?? [0, -1, 0];
  const flat = coat.flat ?? 0.6;
  for (let i = 0; i < coat.hairs; i++) {
    const want = luck() * area;
    let [low, high] = [0, faces.length - 1];
    while (low < high) {
      const mid = (low + high) >> 1;
      if (faces[mid]!.upTo < want) low = mid + 1;
      else high = mid;
    }
    const { p, n } = faces[low]!;
    const r = Math.sqrt(luck());
    const [a, c] = [1 - r, luck() * r];
    const b = r - c;
    const on = (q: [V3, V3, V3]): V3 => [
      q[0][0] * a + q[1][0] * b + q[2][0] * c,
      q[0][1] * a + q[1][1] * b + q[2][1] * c,
      q[0][2] * a + q[1][2] * b + q[2][2] * c,
    ];
    const foot = on(p);
    const up = unit(on(n));
    const astray = (luck() - 0.5) * 2 * (coat.blend ?? 0);
    let tone = coat.tone([foot[0], foot[1] + astray, foot[2] + astray], up);
    let part = luck();
    for (const [other, share] of (tone !== null && coat.mix?.[tone]) || []) {
      if (part >= 0 && part < share) tone = other;
      part -= share;
    }
    const grown = coat.grow ? coat.grow(foot, up) : 1;
    if (tone === null || grown <= 0) continue;
    // Combed along the skin, never into it.
    const into = comb[0] * up[0] + comb[1] * up[1] + comb[2] * up[2];
    const lies = add(comb, scale(up, -into));
    const stray: V3 = [luck() - 0.5, luck() - 0.5, luck() - 0.5];
    const way = unit(
      add(add(scale(up, 1.05 - flat * 0.85), scale(lies, flat)), scale(stray, 0.55)),
    );
    const long = coat.long * grown * (0.65 + 0.7 * luck());
    const across = scale(unit(cross(way, add(up, scale(stray, 0.8)))), coat.wide / 2);
    const tip = add(foot, scale(way, long));
    const root = add(foot, scale(up, -0.006));
    // Hairs shade like the skin, a little like themselves.
    const shade = unit(add(up, scale(stray, 0.5)));
    const top = unit(add(up, scale(way, 0.7)));
    const m = pile(tone);
    const k = [
      m.point(add(root, across), shade),
      m.point(add(root, scale(across, -1)), shade),
      m.point(tip, top),
    ] as const;
    m.indices.push(k[0], k[1], k[2], k[1], k[0], k[2]);
  }
  return [...piles].map(([material, { vertices, indices: all }]) => [
    material,
    { vertices: new Float32Array(vertices), indices: new Uint32Array(all) },
  ]);
}
