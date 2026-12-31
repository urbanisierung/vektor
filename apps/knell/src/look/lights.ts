/** The lamps that Pell keeps, coronas of candles, bowls of fire. What they light is worked out by the scene. */
import type { V3 } from "@vektor/shell";
import { floorOf, regionOf } from "../core/map";
import type { City } from "./city";
import type { ModelOf } from "./props";
import { rubble, TAU } from "./shapes";

const { sin, cos, max, round } = Math;
const WARM: V3 = [1, 0.52, 0.2];

/** Regions with lanterns along their walls: how far apart, how high, how far they reach. */
const ROWS: readonly (readonly [id: string, every: number, up?: number, reach?: number])[] = [
  ["lane", 6], ["back-steps", 7, 2.6], ["back-lane", 7, 2.3], ["back-turn", 8, 2.5],
  ["sluice-steps", 7, 2.6], ["sluice-room", 6, 2.6], ["tunnel", 9, 2.2], ["ropewalk", 8, 2.7], ["hollow-room", 6],
  ["garth-steps", 6, 2.7], ["lodge", 7], ["lodge-way", 9, 2.6], ["lodge-steps", 5, 2.5], ["shell-room", 7],
  ["narthex", 8, 3], ["font", 7], ["west-arm", 9, 3.2, 11], ["east-arm", 9, 3.2, 11], ["undercroft", 10, 2.1],
  ["ringing", 9, 3, 11], ["clockwork", 9, 3, 11],
]; // prettier-ignore
/** Single ones: region, place on the wall, and which way it looks. */
const SINGLE: readonly (readonly [id: string, x: number, y: number, z: number, nx: number, nz: number, reach: number])[] = [
  ["market", -24, 2.9, -33, 1, 0, 10], ["market", 18, 2.9, -44, -1, 0, 10], ["market", -24, 2.9, -53, 1, 0, 10],
  ["market", 3, 2.9, -58, 0, 1, 10], ["market", -16, 2.9, -58, 0, 1, 10], ["market", 8, 2.9, -27.5, 0, -1, 10],
  ["terrace", 27, 5.8, -40, 1, 0, 10], ["terrace", 44, 5.8, -29, -1, 0, 10],
  ["cistern", -84, -3.6, -84, 1, 0, 11], ["cistern", -84, -3.6, -62, 1, 0, 11], ["cistern", -42, -3.6, -84, -1, 0, 11],
  ["cistern", -42, -3.6, -62, -1, 0, 11], ["cistern", -74, -3.6, -92, 0, 1, 11], ["cistern", -50, -3.6, -92, 0, 1, 11],
  ["cistern", -74, -3.6, -56, 0, -1, 11],
  // On columns, or its middle would be black.
  ["cistern", -68.54, -3.7, -77, 1, 0, 10], ["cistern", -56.54, -3.7, -71, 1, 0, 10], ["cistern", -62.54, -3.7, -83, 1, 0, 10], ["cistern", -74.54, -3.7, -71, 1, 0, 10],
  ["walk", 32, 6.9, -66, 1, 0, 9], ["walk", 32, 6.9, -98, 1, 0, 9], ["walk", 80, 6.9, -64, -1, 0, 9], ["walk", 80, 6.9, -96, -1, 0, 9],
  ["walk", 44, 6.9, -60, 0, -1, 9], ["walk", 70, 6.9, -104, 0, 1, 9], ["walk", 42, 6.9, -104, 0, 1, 9],
  ["books", 44, 7, -108, 0, -1, 10], ["books", 59, 7, -108, 0, -1, 10], ["books", 47, 7, -128, 0, 1, 10], ["books", 61, 7, -128, 0, 1, 10],
]; // prettier-ignore
const CORONAS: readonly (readonly [id: string, x: number, y: number, z: number, wide: number, top: number])[] = [
  ["nave", -3.5, 7.4, -121, 1.7, 25.5], ["nave", -3.5, 7.4, -137, 1.7, 25.5], ["nave", -3.5, 7.4, -153, 1.7, 25.5],
  ["choir", -14, 7.6, -184, 1.6, 20], ["choir", 7, 7.6, -184, 1.6, 20],
  ["ringing", 38, 35.6, -192, 1.5, 41.8], ["clockwork", 36, 36.4, -222, 1.6, 47.6], ["books", 54, 9.4, -118, 1.4, 13.6],
]; // prettier-ignore

export function buildLights(city: City, of: ModelOf): void {
  const { s, lamps } = city;
  const lantern = (
    id: string,
    x: number,
    y: number,
    z: number,
    nx: number,
    nz: number,
    reach = 9,
  ): void => {
    const m = of(regionOf(id));
    const [px, pz] = [x + nx * 0.45, z + nz * 0.45];
    m.round(s.iron).pipe([[x - nx * 0.1, y + 0.55, z - nz * 0.1], [x + nx * 0.3, y + 0.62, z + nz * 0.3], [px, y + 0.42, pz]], 0.03, 5); // prettier-ignore
    m.round(s.iron).lathe(
      [
        [0.2, 0.15],
        [0.3, 0.13],
        [0.42, 0.02],
        [0.42, 0],
      ],
      6,
      [px, y, pz],
      "y",
    );
    m.round(s.iron).lathe(
      [
        [-0.22, 0],
        [-0.22, 0.1],
        [-0.18, 0.13],
      ],
      6,
      [px, y, pz],
      "y",
    );
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      m.round(s.iron).pipe([[px + sin(a) * 0.12, y - 0.2, pz + cos(a) * 0.12], [px + sin(a) * 0.145, y + 0.22, pz + cos(a) * 0.145]], 0.011, 4); // prettier-ignore
    }
    m.round(s.flame).lathe([[-0.13, 0], [-0.09, 0.045], [-0.02, 0.05], [0.06, 0.03], [0.13, 0]], 8, [px, y, pz], "y"); // prettier-ignore
    lamps.push({ x: px + nx * 0.1, y, z: pz + nz * 0.1, colour: WARM, reach, flicker: 1 });
  };
  for (const [id, every, up = 2.7, reach = 9] of ROWS) {
    const r = regionOf(id);
    const [x0, z0, x1, z1] = r.box!;
    const alongX = x1 - x0 > z1 - z0;
    const long = alongX ? x1 - x0 : z1 - z0;
    const n = max(1, round(long / every));
    for (let i = 0; i < n; i++) {
      const u = (alongX ? x0 : z0) + (long * (i + 0.5)) / n;
      // From one side to the other.
      const k = i % 2 ? -1 : 1;
      const [x, z] = alongX ? [u, k > 0 ? z0 : z1] : [k > 0 ? x0 : x1, u];
      lantern(id, x, floorOf(r, x, z) + up, z, alongX ? 0 : k, alongX ? k : 0, reach);
    }
  }
  for (const one of SINGLE) lantern(...one);

  for (const [id, x, y, z, wide, top] of CORONAS) {
    const m = of(regionOf(id));
    const ring = Array.from({ length: 25 }, (_, i): V3 => [x + sin((i / 24) * TAU) * wide, y, z + cos((i / 24) * TAU) * wide]); // prettier-ignore
    m.round(s.bronzeDark).pipe(ring, 0.07, 6);
    m.round(s.bronzeDark).pipe(ring.map(([a, b, c]): V3 => [a, b + 0.35, c]), 0.03, 5); // prettier-ignore
    for (let i = 0; i < 3; i++) m.round(s.iron).pipe([ring[i * 8]!, [x, y + 2.2, z]], 0.02, 4);
    m.round(s.iron).pipe(
      [
        [x, y + 2.2, z],
        [x, top, z],
      ],
      0.03,
      4,
    );
    for (let i = 0; i < 12; i++) {
      const at = ring[i * 2]!;
      m.round(s.trim).lathe(
        [
          [0.05, 0.035],
          [0.3, 0.035],
          [0.3, 0],
        ],
        6,
        at,
        "y",
      );
      m.round(s.flame).lathe(
        [
          [0.31, 0],
          [0.35, 0.026],
          [0.4, 0.02],
          [0.47, 0],
        ],
        6,
        at,
        "y",
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      lamps.push({ x: x + sin(a) * wide * 0.8, y: y + 0.25, z: z + cos(a) * wide * 0.8, colour: [1, 0.56, 0.24], reach: 15, flicker: 0.5 }); // prettier-ignore
    }
  }
  // Bowls of fire where somebody great is waiting.
  const bowl = (id: string, x: number, z: number): void => {
    const r = regionOf(id);
    const m = of(r);
    const y = floorOf(r, x, z);
    m.round(s.iron).lathe([[0, 0], [0, 0.4], [0.08, 0.36], [0.16, 0.1], [0.95, 0.08], [1.05, 0.2], [1.3, 0.5], [1.34, 0.46], [1.16, 0.2], [1.16, 0]], 12, [x, y, z], "y"); // prettier-ignore
    for (let i = 0; i < 9; i++) rubble(m.flat(s.coal), [x + sin(i * 2.4) * 0.05 * i, y + 1.28, z + cos(i * 2.4) * 0.05 * i], 0.12, () => 0.5); // prettier-ignore
    lamps.push({ x, y: y + 1.9, z, colour: [1, 0.42, 0.12], reach: 15, flicker: 1.6 });
  };
  const around = (id: string, x: number, z: number, r: number, from: number): void => {
    for (let i = 0; i < 4; i++) {
      const a = from + (i / 4) * TAU;
      bowl(id, x + sin(a) * r, z + cos(a) * r);
    }
  };
  around("yard", -3.5, -78, 14.4, 0.785);
  around("belfry", 36, -256, 16.6, 0.785);
  around("island", -108, -74, 10.6, 0.785);
  around("court", 92, -118, 14, 0.62);
  for (const x of [-17.5, 10.5]) for (const z of [-176, -196]) bowl("choir", x, z);
}
