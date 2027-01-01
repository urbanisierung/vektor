/** Land, quays, water, streets with all that is painted on them. */
import type { MaterialId } from "@vektor/engine";
import { on, tracks } from "../core/tram";
import { breathe } from "@vektor/shell";
import { Chance } from "../core/chance";
import { type City, type Edge, Ground, RAMP, WATER } from "../core/city";
import { LAND, type P2, POND, spread } from "../core/map";
import { type Kit, Model } from "./kit";

type V3 = [number, number, number];
const SIDE = 513;
const MIN = -512;
const BED = -8;
export const SHAPES: readonly (readonly P2[])[] = LAND.map((shape) => shape.map(spread));
export function onLand(x: number, z: number): boolean {
  for (const shape of SHAPES) {
    let inside = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const [ax, az] = shape[i]!;
      const [bx, bz] = shape[j]!;
      if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}
/** Heights of layers over the land: they are painted one over the other, like the real ones. */
const UP = { quay: 0.03, pave: 0.05, kerb: 0.08, road: 0.11, mark: 0.14 } as const;

export async function ground(kit: Kit, city: City): Promise<void> {
  const { engine } = kit;
  const covers = [
    kit.of("earth", 0x9a917c, { porosity: 0.7 }),
    kit.of("setts", 0x9b958a, { porosity: 0.8 }),
    kit.of("grass", 0x5f7d34, { porosity: 0.2, translucency: 0.4 }),
    kit.of("earth", 0x39413a),
    kit.of("slabs", 0x9a938b, { porosity: 0.7 }),
  ];
  const heights = new Float32Array(SIDE * SIDE);
  const cover = new Uint8Array(SIDE * SIDE);
  const land = new Uint8Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) land[j * SIDE + i] = onLand(MIN + i * 2, MIN + j * 2) ? 1 : 0;
  await breathe();
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const k = j * SIDE + i;
      const [x, z] = [MIN + i * 2, MIN + j * 2];
      // A little back from the quays: a strip of stone lies over the seam.
      const dry = land[k] && land[k - 1] !== 0 && land[k + 1] !== 0 && land[k - SIDE] !== 0 && land[k + SIDE] !== 0; // prettier-ignore
      heights[k] = dry ? city.land(x, z) : BED;
      const g = city.groundAt(x, z);
      const where = city.district(x, z);
      cover[k] = !land[k] ? 3 : g === Ground.grass || z > 438 ? 2 : where === "fingers" ? 1 : where === "lines" ? 4 : 0; // prettier-ignore
      if (dry && g === Ground.water) {
        heights[k] = city.land(x, z) - 1.4;
        cover[k] = 3;
      }
    }
  engine.setTerrain({ side: SIDE, spacing: 2, min: [MIN, MIN], heights, cover, layers: covers });
  await breathe();
  const sea = (x0: number, z0: number, x1: number, z1: number, y: number): void => {
    const cells = Math.max(1, Math.round((x1 - x0) / 32));
    const vertices: number[] = [];
    const indices: number[] = [];
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) vertices.push(x0 + ((x1 - x0) * i) / cells, y, z0 + ((z1 - z0) * j) / cells, 0, 1, 0, 0, 0); // prettier-ignore
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        const a = j * (cells + 1) + i;
        indices.push(a, a + cells + 1, a + 1, a + 1, a + cells + 1, a + cells + 2);
      }
    engine.addWater({ mesh: { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }, kind: "still", clarity: [0.12, 0.3, 0.32] }); // prettier-ignore
  };
  sea(-505, -505, 505, 505, WATER);
  const pond = city.land(POND.x, POND.z) - 0.35;
  // Round as its rim: a square of water would lie over the lawn where that slopes away.
  const vertices = [POND.x, pond, POND.z, 0, 1, 0, 0, 0];
  const indices: number[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    vertices.push(POND.x + Math.cos(a) * (POND.r + 0.7), pond, POND.z + (Math.sin(a) * (POND.r + 0.7)) / 1.4, 0, 1, 0, 0, 0); // prettier-ignore
    indices.push(0, 1 + ((i + 1) % 40), 1 + i);
  }
  engine.addWater({ mesh: { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }, kind: "still", clarity: [0.12, 0.3, 0.32] }); // prettier-ignore
  await breathe();

  const m = new Model();
  const stone = kit.of("slabs", 0xb8ad98, { porosity: 0.7 });
  const wall = kit.of("setts", 0x7d766a, { porosity: 0.3 });
  const coping = kit.of("slabs", 0xd6ccb6, { porosity: 0.5 });
  const wood = kit.of("wood", 0x6b5440, { porosity: 0.4 });
  // Quays: a wide strip of stone, its edge, the wall down into the water, piles against ships.
  for (const shape of SHAPES) {
    const n = shape.length;
    let area = 0;
    shape.forEach(([ax, az], i) => {
      const [bx, bz] = shape[(i + 1) % n]!;
      area += ax * bz - bx * az;
    });
    const way = area > 0 ? 1 : -1;
    /** Corner moved inward by `d`. */
    const inward = (i: number, d: number): P2 => {
      const [p, q, r] = [shape[(i + n - 1) % n]!, shape[i % n]!, shape[(i + 1) % n]!];
      const u = [q[0] - p[0], q[1] - p[1]];
      const v = [r[0] - q[0], r[1] - q[1]];
      const [lu, lv] = [Math.hypot(u[0]!, u[1]!), Math.hypot(v[0]!, v[1]!)];
      const nu = [(-u[1]! / lu) * way, (u[0]! / lu) * way];
      const nv = [(-v[1]! / lv) * way, (v[0]! / lv) * way];
      const k = d / Math.max(0.35, 1 + nu[0]! * nv[0]! + nu[1]! * nv[1]!);
      return [q[0] + (nu[0]! + nv[0]!) * k, q[1] + (nu[1]! + nv[1]!) * k];
    };
    for (let i = 0; i < n; i++) {
      const [a, b] = [shape[i]!, shape[(i + 1) % n]!];
      if (a[1] > 420 && b[1] > 420) continue;
      const [ai, bi] = [inward(i, 5.4), inward(i + 1, 5.4)];
      const [ac, bc] = [inward(i, 0.7), inward(i + 1, 0.7)];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
      const at = (p: P2, q: P2, t: number, y: number): V3 => {
        const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        return [x, city.land(x, z) + y, z];
      };
      for (let k = 0; k < steps; k++) {
        const [t, u] = [k / steps, (k + 1) / steps];
        m.flat(stone).face([at(ac, bc, t, UP.quay), at(ac, bc, u, UP.quay), at(ai, bi, u, UP.quay), at(ai, bi, t, UP.quay)], [0, 1, 0]); // prettier-ignore
        m.flat(coping).face([at(a, b, t, 0.16), at(a, b, u, 0.16), at(ac, bc, u, 0.16), at(ac, bc, t, 0.16)], [0, 1, 0]); // prettier-ignore
        const out: V3 = [a[0] - ac[0], 0, a[1] - ac[1]];
        const low = (p: V3): V3 => [p[0], BED, p[2]];
        const [p, q] = [at(a, b, t, 0.16), at(a, b, u, 0.16)];
        m.flat(wall).face([p, q, low(q), low(p)], out);
        const [r, s] = [at(ac, bc, t, 0.16), at(ac, bc, u, 0.16)];
        m.flat(coping).face([r, s, [s[0], s[1] - 0.2, s[2]], [r[0], r[1] - 0.2, r[2]]], [-out[0], 0, -out[2]]); // prettier-ignore
        if (k % 2 === 0) {
          const l = Math.hypot(out[0], out[2]);
          m.flat(wood).box([p[0] + (out[0] / l) * 0.2, -2.6, p[2] + (out[2] / l) * 0.2], [0.18, 2.5, 0.18]); // prettier-ignore
        }
      }
    }
  }
  kit.place(m);
  await breathe();
  // The rim of the pond.
  const rim = new Model();
  for (let k = 0; k < 40; k++) {
    const point = (a: number, d: number): V3 => {
      const r = POND.r + d;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [POND.x + c * r, POND.z + (s * r) / 1.4];
      return [x, city.land(x, z) + 0.06, z];
    };
    const [t, u] = [(k / 40) * Math.PI * 2, ((k + 1) / 40) * Math.PI * 2];
    rim.flat(coping).face([point(t, 0.2), point(u, 0.2), point(u, 1.6), point(t, 1.6)], [0, 1, 0]);
    const [p, q] = [point(t, 0.2), point(u, 0.2)];
    rim.flat(coping).face([p, q, [q[0], q[1] - 1.4, q[2]], [p[0], p[1] - 1.4, p[2]]], [POND.x - p[0], 0, POND.z - p[2]]); // prettier-ignore
  }
  kit.place(rim);
  await streets(kit, city);
}

const cobbled = (e: Edge): boolean => e.cls === "lane" || (e.district === "fingers" && e.cls === "street" && !e.bridge) || e.district === "thumb"; // prettier-ignore
async function streets(kit: Kit, city: City): Promise<void> {
  const chance = new Chance(31);
  const road = kit.of("asphalt", 0x63646a, { porosity: 0.5 });
  const old = kit.of("setts", 0x74706a, { porosity: 0.9 });
  const pave = kit.of("slabs", 0xa39c95, { porosity: 0.75 });
  const pale = kit.of("slabs", 0xb9b1a7, { porosity: 0.75 });
  const kerb = kit.of("plaster", 0xd9d2c2, { porosity: 0.6 });
  const white = kit.of("plaster", 0xe9e4d4, { porosity: 0.6 });
  const amber = kit.of("plaster", 0xe2ac3c, { porosity: 0.6 });
  const iron = kit.of("sheet", 0x4a4c50, { porosity: 0.5 });
  const slate = kit.of("slabs", 0x5f6470, { porosity: 0.6 });
  const brickish = kit.of("setts", 0x96705c, { porosity: 0.7 });
  const m = new Model();
  const marks = new Model();
  const mid = (e: Edge, s: number): { x: number; z: number; y: number } => {
    const a = city.nodes[e.a]!;
    const [x, z] = [a.x + e.dx * s, a.z + e.dz * s];
    const y = city.high(x, z);
    return { x, z, y: y < -1 ? city.land(x, z) : y };
  };
  /** A band of a street from s to t metres along it, between two distances to the right of its middle. */
  const band = (
    into: Model,
    what: MaterialId,
    e: Edge,
    s: number,
    t: number,
    left: number,
    right: number,
    up: number,
  ): void => {
    // prettier-ignore
    // On a hill in small pieces both ways: a plate as wide as the street would sink into the layers below it.
    const hill = city.land(mid(e, s).x, mid(e, s).z) > 0.02 || city.land(mid(e, t).x, mid(e, t).z) > 0.02 || city.land(mid(e, (s + t) / 2).x, mid(e, (s + t) / 2).z) > 0.02; // prettier-ignore
    const n = Math.max(1, Math.ceil((t - s) / (hill ? 2.5 : 4)));
    const wide = hill ? Math.ceil((right - left) / 2.5) : 1;
    for (let k = 0; k < n; k++) {
      const p = mid(e, s + ((t - s) * k) / n);
      const q = mid(e, s + ((t - s) * (k + 1)) / n);
      const at = (o: typeof p, d: number): V3 => {
        const [x, z] = [o.x - e.dz * d, o.z + e.dx * d];
        return [x, o.y + city.land(x, z) - city.land(o.x, o.z) + up, z];
      };
      for (let i = 0; i < wide; i++) {
        const [l, r] = [left + ((right - left) * i) / wide, left + ((right - left) * (i + 1)) / wide]; // prettier-ignore
        into.flat(what).face([at(p, l), at(p, r), at(q, r), at(q, l)], [0, 1, 0]);
      }
    }
  };
  const disc = (what: MaterialId, x: number, z: number, r: number, up: number): void => {
    const rings = Math.ceil(r / 2.5);
    const at = (i: number, k: number): V3 => {
      const a = (k / 28) * Math.PI * 2;
      const [px, pz] = [x + (Math.cos(a) * r * i) / rings, z + (Math.sin(a) * r * i) / rings];
      return [px, city.land(px, pz) + up, pz];
    };
    for (let i = 0; i < rings; i++) for (let k = 0; k < 28; k++) m.flat(what).face(i ? [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)] : [at(0, 0), at(1, k), at(1, k + 1)], [0, 1, 0]); // prettier-ignore
  };
  // Trams: two rails in a bed of setts, bent round the corners as the cars go.
  const railed = new Set(["Heart Line", "Life Line", "Fate Line", "Head Line"]);
  const rail = kit.plain(0xa9adb0, 0.35, { metallic: 0.9 });
  const [p, q] = [
    { x: 0, z: 0 },
    { x: 0, z: 0 },
  ];
  for (const track of tracks(city)) {
    const at = (s: number, d: number, up: number): V3 => {
      on(track, Math.max(0, s - 4), p);
      on(track, Math.min(track.long, s + 4), q);
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      const [x, z] = [(p.x + q.x) / 2 - ((q.z - p.z) / l) * d, (p.z + q.z) / 2 + ((q.x - p.x) / l) * d]; // prettier-ignore
      return [x, city.high(x, z) + up, z];
    };
    const [from, to] = [track.ends[0], track.long - track.ends[1]];
    const n = Math.ceil((to - from) / 2.5);
    for (let i = 0; i < n; i++) {
      const [s, t] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
      const strip = (what: MaterialId, a: number, b: number, up: number): void =>
        marks.flat(what).face([at(s, a, up), at(s, b, up), at(t, b, up), at(t, a, up)], [0, 1, 0]);
      strip(old, -1.15, 1.15, UP.mark - 0.012);
      for (const d of [-0.72, 0.72]) strip(rail, d - 0.055, d + 0.055, UP.mark + 0.006);
    }
    await breathe();
  }
  /** Stones laid in patterns: waves of slate along the avenues, a course of setts before the houses, lids. */
  const pattern = (e: Edge, wide: number): void => {
    if (e.bridge) return;
    const { half } = e;
    const [a, b] = [city.nodes[e.a]!, city.nodes[e.b]!];
    const [from, to] = [a.size + 0.6, e.long - b.size - 0.6];
    if (to - from < 3) return;
    const at = (s: number, d: number): V3 => {
      const [x, z] = [a.x + e.dx * s - e.dz * d, a.z + e.dz * s + e.dx * d];
      const y = city.high(x, z);
      return [x, (y < -1 ? city.land(x, z) : y) + UP.kerb - 0.004, z];
    };
    for (const side of [-1, 1]) {
      const quad = (what: MaterialId, s: number, t: number, l0: number, r0: number, l1: number, r1: number): void => void m.flat(what).face([at(s, l0 * side), at(s, r0 * side), at(t, r1 * side), at(t, l1 * side)], [0, 1, 0]); // prettier-ignore
      if (e.cls === "avenue") {
        // Two waves that meet and part.
        const long = 5.75;
        const step = long / 8;
        for (let s = from; s + step <= to; s += step) {
          const [u, v] = [Math.sin(((s - from) / long) * Math.PI * 2), Math.sin(((s + step - from) / long) * Math.PI * 2)]; // prettier-ignore
          const row = half + 1.95;
          quad(slate, s, s + step, row - 0.62 + u * 0.36, row - 0.26 + u * 0.36, row - 0.62 + v * 0.36, row - 0.26 + v * 0.36); // prettier-ignore
          quad(slate, s, s + step, row + 0.5 - u * 0.36, row + 0.86 - u * 0.36, row + 0.5 - v * 0.36, row + 0.86 - v * 0.36); // prettier-ignore
        }
      } else if (e.cls === "street" && e.district !== "fingers") {
        // Diamonds.
        for (let s = from + 1; s + 1.1 < to; s += 2.6) {
          const row = half + e.pave * 0.6;
          m.flat(slate).face([at(s, row * side), at(s + 0.5, (row + 0.5) * side), at(s + 1, row * side), at(s + 0.5, (row - 0.5) * side)], [0, 1, 0]); // prettier-ignore
        }
      }
      for (let s = from; s < to; s += 5) quad(brickish, s, Math.min(to, s + 5), wide - 0.42, wide, wide - 0.42, wide); // prettier-ignore
      for (let s = from + chance.between(3, 16); s + 0.9 < to; s += chance.between(13, 30)) {
        const d = half + 0.55 + chance.next() * 0.3;
        // Lids of cellars and pipes, a dark frame round each.
        m.flat(slate).face([at(s - 0.08, (d - 0.43) * side), at(s - 0.08, (d + 0.43) * side), at(s + 0.78, (d + 0.43) * side), at(s + 0.78, (d - 0.43) * side)], [0, 1, 0]); // prettier-ignore
        const lid = [at(s, (d - 0.35) * side), at(s, (d + 0.35) * side), at(s + 0.7, (d + 0.35) * side), at(s + 0.7, (d - 0.35) * side)] as V3[]; // prettier-ignore
        for (const o of lid) o[1] += 0.012;
        m.flat(iron).face(lid, [0, 1, 0]);
      }
    }
  };
  for (const e of city.edges) {
    const { half, long } = e;
    const wide = half + e.pave;
    const stones = e.cls === "avenue" ? pale : pave;
    band(m, stones, e, 0, long, -wide, wide, UP.pave);
    band(m, kerb, e, 0, long, -half - 0.28, half + 0.28, UP.kerb);
    band(m, cobbled(e) ? old : road, e, 0, long, -half, half, UP.road);
    if (e.id % 10 === 0) await breathe();
    pattern(e, wide);
    const [a, b] = [city.nodes[e.a]!, city.nodes[e.b]!];
    const [from, to] = [a.size + 1, long - b.size - 1];
    if (cobbled(e) || to - from < 4) continue;
    // Broken line in the middle, two whole ones on an avenue.
    if (e.cls === "avenue" && !railed.has(e.name)) for (const d of [-0.24, 0.24]) band(marks, amber, e, from + 3, to - 3, d - 0.07, d + 0.07, UP.mark); // prettier-ignore
    else for (let s = from + 3; s + 2.4 < to - 3; s += 6) band(marks, white, e, s, s + 2.4, -0.07, 0.07, UP.mark); // prettier-ignore
    for (const [n, s, dir] of [
      [a, from, 1],
      [b, to, -1],
    ] as const) {
      if (n.edges.length < 3 || !n.lit) continue;
      // Where to stop, and a crossing before it.
      const line = s + dir * 3.4;
      band(marks, white, e, Math.min(line, line + dir * 0.45), Math.max(line, line + dir * 0.45), dir > 0 ? -half + 0.3 : 0.35, dir > 0 ? -0.35 : half - 0.3, UP.mark); // prettier-ignore
      for (let d = -half + 0.5; d < half - 0.4; d += 1.15) band(marks, white, e, Math.min(s, s + dir * 2.4), Math.max(s, s + dir * 2.4), d, d + 0.6, UP.mark); // prettier-ignore
    }
    // Lids of drains, patches.
    for (let s = from + 6; s < to - 6; s += chance.between(14, 34)) {
      const d = chance.between(-half * 0.7, half * 0.7);
      band(marks, iron, e, s, s + 0.8, d - 0.4, d + 0.4, UP.mark - 0.01);
    }
  }
  for (const n of city.nodes) {
    const mine = n.edges.map((i) => city.edges[i]!);
    const half = Math.max(...mine.map((e) => e.half));
    const wide = Math.max(...mine.map((e) => e.half + e.pave));
    disc(mine.some((e) => e.cls === "avenue") ? pale : pave, n.x, n.z, wide, UP.pave - 0.005);
    disc(kerb, n.x, n.z, half + 0.28, UP.kerb - 0.005);
    disc(mine.every(cobbled) ? old : road, n.x, n.z, half, UP.road + 0.012);
  }
  kit.place(m, false);
  kit.place(marks, false);
  await breathe();

  // Bridges: parapets with lamps, arches, and boards to jump from.
  const b = new Model();
  const stone = kit.of("slabs", 0xc4b79e, { porosity: 0.3 });
  const dark = kit.of("setts", 0x6e675c, { porosity: 0.2 });
  for (const o of city.bridges) {
    const at = (s: number, d: number): V3 => {
      const [x, z] = [o.ax + o.dx * s, o.az + o.dz * s];
      return [x - o.dz * d, city.high(x, z), z + o.dx * d];
    };
    const n = Math.ceil(o.long / 4);
    for (let k = 0; k < n; k++) {
      const [s, t] = [(k / n) * o.long, ((k + 1) / n) * o.long];
      for (const side of [-1, 1]) {
        const [p1, q1] = [at(s, side * o.half), at(t, side * o.half)];
        const [p2, q2] = [at(s, side * (o.half + 0.45)), at(t, side * (o.half + 0.45))];
        const up = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]];
        const out: V3 = [-o.dz * side, 0, o.dx * side];
        const high = k === 0 || k === n - 1 ? 0.2 : 0.95;
        b.flat(stone).face([up(p1, high), up(q1, high), up(q2, high), up(p2, high)], [0, 1, 0]);
        b.flat(stone).face([p1, q1, up(q1, high), up(p1, high)], [-out[0], 0, -out[2]]);
        // The side goes down as an arch.
        const arch = (u: number): number => Math.max(BED, WATER - 0.2 - 40 * Math.abs(u / o.long - 0.5) ** 3 + 1.9); // prettier-ignore
        b.flat(dark).face([up(p2, high), up(q2, high), [q2[0], Math.min(q1[1] - 0.8, arch(t)), q2[2]], [p2[0], Math.min(p1[1] - 0.8, arch(s)), p2[2]]], out); // prettier-ignore
      }
    }
    for (const s of [0.12, 0.88])
      for (const side of [-1, 1]) {
        const post = at(o.long * s, side * (o.half + 0.2));
        b.flat(stone).box(
          [post[0], post[1] + 0.8, post[2]],
          [0.5, 1, 0.5],
          0.06,
          -Math.atan2(o.dz, o.dx),
        );
      }
  }
  const boards = kit.of("wood", 0xb98a52);
  const stripe = [kit.plain(0xf2efe4, 0.7), kit.plain(0xd2452f, 0.7)];
  for (const r of city.ramps) {
    const y = city.land(r.x, r.z);
    const at = (s: number, d: number, up: number): V3 => [r.x + r.dx * s - r.dz * d, y + up, r.z + r.dz * s + r.dx * d]; // prettier-ignore
    const [h, w] = [RAMP.long / 2, RAMP.half];
    b.flat(boards).face([at(-h, -w, 0.12), at(-h, w, 0.12), at(h, w, RAMP.high + 0.1), at(h, -w, RAMP.high + 0.1)], [0, 1, 0]); // prettier-ignore
    b.flat(boards).face([at(h, -w, 0), at(h, w, 0), at(h, w, RAMP.high + 0.1), at(h, -w, RAMP.high + 0.1)], [r.dx, 0, r.dz]); // prettier-ignore
    for (const side of [-w, w]) b.flat(boards).face([at(-h, side, 0), at(h, side, 0), at(h, side, RAMP.high + 0.1), at(-h, side, 0.12)], [-r.dz * side, 0, r.dx * side]); // prettier-ignore
    for (let k = 0; k < 6; k++) {
      const [s, t] = [h - 1.1, h - 0.1];
      const [d, e] = [-w + (k * w) / 3, -w + ((k + 1) * w) / 3];
      const high = (u: number): number => ((u + h) / RAMP.long) * RAMP.high + 0.15;
      b.flat(stripe[k % 2]!).face([at(s, d, high(s)), at(s, e, high(s)), at(t, e, high(t)), at(t, d, high(t))], [0, 1, 0]); // prettier-ignore
    }
  }
  kit.place(b);
}
