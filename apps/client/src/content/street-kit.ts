/** What the buildings and the street share: materials, window tones and facade coordinates. */
import type { Engine, MaterialId, Rgb } from "@vektor/engine";
import { Kit } from "./garage-kit";
import type { Materials } from "./materials";
import { add, cross, type Mesher, mix, scale, type V3 } from "./mesh";

/** Lit rooms: a bright ceiling and the shade under the sill, relative to the wall between. */
export const ROOM = [1.9, 0.42] as const;

/** Window light, linear HDR: incandescent, amber, neutral, TV blue, office green, dimmed blind. */
const TONES: readonly Rgb[] = [
  [0.95, 0.56, 0.22],
  [0.62, 0.27, 0.06],
  [0.66, 0.62, 0.5],
  [0.2, 0.34, 0.72],
  [0.4, 0.62, 0.48],
  [0.2, 0.12, 0.055],
];

/** Sky from the horizon up (sine of the height, colour): sodium haze fading into blue black. */
const SKY: readonly (readonly [number, Rgb])[] = [
  [0, [0.034, 0.02, 0.015]],
  [0.06, [0.022, 0.014, 0.014]],
  [0.16, [0.01, 0.0085, 0.013]],
  [0.35, [0.0042, 0.0048, 0.0105]],
  [1, [0.0014, 0.002, 0.006]],
];
export const SKY_BANDS = 26;
/** Upper edge of band `i` as the sine of its height: narrow at the horizon. */
export const skyEdge = (i: number): number => (i / SKY_BANDS) ** 1.8;
function skyColor(sine: number): Rgb {
  const next = Math.max(
    1,
    SKY.findIndex(([at]) => at >= sine),
  );
  const [a, b] = [SKY[next - 1], SKY[next]] as [(typeof SKY)[number], (typeof SKY)[number]];
  return mix(a[1], b[1], (sine - a[0]) / (b[0] - a[0]));
}

export function streetMaterials(engine: Engine, materials: Materials) {
  const glow = (emissive: Rgb): MaterialId =>
    engine.addMaterial({ baseColor: [0, 0, 0], roughness: 1, emissive });
  // The city's own glow keeps unlit walls just above black.
  const wall = (baseColor: Rgb): MaterialId =>
    engine.addMaterial({
      baseColor,
      emissive: scale(baseColor, 0.022),
      roughness: 1,
      layer: 6,
      tiling: 0.3,
      porosity: 0.2,
    });
  return {
    ...materials,
    walls: [
      wall([0.14, 0.075, 0.055]),
      wall([0.2, 0.18, 0.15]),
      wall([0.085, 0.095, 0.11]),
    ] as readonly MaterialId[],
    glass: engine.addMaterial({ baseColor: [0.012, 0.016, 0.022], roughness: 0.08 }),
    tower: engine.addMaterial({
      baseColor: [0.022, 0.025, 0.032],
      emissive: [0.0026, 0.0026, 0.0042],
      roughness: 0.6,
    }),
    tones: TONES.map(glow),
    ceilings: TONES.map((t) => glow(scale(t, ROOM[0]))),
    shades: TONES.map((t) => glow(scale(t, ROOM[1]))),
    /** Shop windows are large, so dimmer than a flat's: warm, neutral, greenish. */
    shops: [glow([0.42, 0.24, 0.1]), glow([0.3, 0.3, 0.26]), glow([0.18, 0.3, 0.26])],
    beacon: glow([3.5, 0.08, 0.05]),
    sky: Array.from({ length: SKY_BANDS }, (_, i) => glow(skyColor(skyEdge(i + 0.5)))),
  };
}
export type StreetMaterials = ReturnType<typeof streetMaterials>;

/** A wall seen from the front: u runs right from `at`, v up, d towards the viewer. */
export class Wall {
  readonly right: V3;

  constructor(
    readonly at: V3,
    readonly normal: V3,
  ) {
    this.right = cross([0, 1, 0], normal);
  }

  point(u: number, v: number, d: number): V3 {
    return add(add(add(this.at, scale(this.right, u)), [0, v, 0]), scale(this.normal, d));
  }

  /** Flat rectangle facing the viewer. */
  panel(m: Mesher, u0: number, v0: number, u1: number, v1: number, d: number): void {
    m.face(
      [this.point(u0, v0, d), this.point(u1, v0, d), this.point(u1, v1, d), this.point(u0, v1, d)],
      this.normal,
    );
  }

  /** Solid block without its back face. */
  block(m: Mesher, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number): void {
    const p = this.point.bind(this);
    this.panel(m, u0, v0, u1, v1, d1);
    m.face([p(u0, v1, d0), p(u1, v1, d0), p(u1, v1, d1), p(u0, v1, d1)], [0, 1, 0]);
    m.face([p(u0, v0, d0), p(u1, v0, d0), p(u1, v0, d1), p(u0, v0, d1)], [0, -1, 0]);
    for (const [u, s] of [
      [u0, -1],
      [u1, 1],
    ] as const) {
      m.face([p(u, v0, d0), p(u, v1, d0), p(u, v1, d1), p(u, v0, d1)], scale(this.right, s));
    }
  }
}

export { Kit };
