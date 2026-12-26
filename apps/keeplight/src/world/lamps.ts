/**
 * One lamp per card. How bright it burns is how likely the card is still known. A lamp is drawn from places that all
 * lamps share: iron and stone once, glass and flame once per step of brightness.
 */
import { addLight, type Engine, isLean, LightKind, type MeshData, type Rgb } from "@vektor/engine";
import { GROUND } from "@vektor/nature";
import { Mesher, type V3 } from "@vektor/shell";
import type { Spot } from "./sites";
import { createSlots, type Slots } from "./slots";
import { layer } from "./surfaces";

/** Metres from the ground to the flame. */
export const FLAME = 3.35;
const STEPS = 6;
/** The step of a lamp whose card was missed tonight. */
const EMBER = STEPS;

/** What a lamp shows. `glow` 0 is a lamp that was never lit. */
export interface Shown {
  glow: number;
  ember: boolean;
}

const HEX = 6;
const ring = (y: number, r: number, turn = 0): V3[] =>
  Array.from({ length: HEX }, (_, k): V3 => {
    const a = -((k + turn) / HEX) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

/** The post casts shadows. */
function post(near: boolean): MeshData {
  const m = new Mesher();
  const n = near ? 14 : 6;
  // The post grows out of its foot; a short arm on each side for hanging things.
  m.lathe(
    [
      [0.34, 0.2],
      [0.5, 0.1],
      [0.62, 0.075],
      [2.55, 0.055],
      [2.66, 0.12],
      [2.72, 0.12],
      [2.8, 0.05],
    ],
    n,
    [0, 0, 0],
    "y",
  );
  if (near)
    m.pipe(
      [
        [-0.42, 2.42, 0],
        [0.42, 2.42, 0],
      ],
      0.022,
      6,
    );
  return m.build(35);
}

/** The lantern casts none: its floor would put out its own light on the ground around. */
function lantern(near: boolean): MeshData {
  const m = new Mesher();
  m.lathe(
    [
      [2.79, 0.05],
      [2.86, 0.3],
    ],
    near ? 14 : 6,
    [0, 0, 0],
    "y",
  );
  const [floor, rim] = [ring(2.86, 0.4), ring(2.94, 0.42)];
  m.grid([floor, rim, ring(2.95, 0.3)], true);
  m.face(floor, [0, -1, 0]);
  // The roof: a bell with a ring on top.
  m.grid(
    [
      ring(3.82, 0.3),
      ring(3.84, 0.5),
      ring(3.92, 0.5),
      ring(4.08, 0.3),
      ring(4.26, 0.16),
      ring(4.34, 0.05),
    ],
    true,
  );
  m.face(ring(4.34, 0.05), [0, 1, 0]);
  if (near) {
    for (const [x = 0, , z = 0] of ring(0, 0.385)) {
      m.pipe(
        [
          [x, 2.92, z],
          [x, 3.86, z],
        ],
        0.022,
        6,
      );
    }
    m.grid([ring(3.36, 0.4), ring(3.38, 0.405), ring(3.4, 0.4)], true);
    const loop: V3[] = Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      return [Math.sin(a) * 0.11, 4.45 - Math.cos(a) * 0.11, 0];
    });
    m.pipe(loop, 0.018, 6);
  }
  return m.build(35);
}

function foot(): MeshData {
  const m = new Mesher();
  m.lathe(
    [
      [-0.8, 0.62],
      [0.12, 0.56],
      [0.16, 0.5],
      [0.34, 0.44],
      [0.4, 0.38],
      [0.4, 0.001],
    ],
    8,
    [0, 0, 0],
    "y",
  );
  return m.build(20);
}

const glass = (r: number): MeshData => {
  const m = new Mesher();
  m.grid([ring(2.95, r), ring(3.4, r * 1.03), ring(3.83, r)], true);
  return m.build(20);
};

/** Never smaller than a pixel or two: from far away a lamp is its light alone. */
const spark = (r: number): MeshData => {
  const m = new Mesher();
  m.lathe(
    [
      [FLAME - r, 0.001],
      [FLAME - r * 0.7, r * 0.7],
      [FLAME, r],
      [FLAME + r * 0.8, r * 0.62],
      [FLAME + r * 1.35, 0.001],
    ],
    6,
    [0, 0, 0],
    "y",
  );
  return m.build(60);
};
const SPARKS: readonly (readonly [size: number, to: number])[] = [
  [0.42, 190],
  [0.75, 340],
  [1.25, 620],
  [2.1, 1100],
  [3.4, 2600],
];

/** Dark glass, then from a glimmer to a full flame; the last one is an ember. */
const GLASS: readonly Rgb[] = [
  [0.01, 0.014, 0.024],
  [0.9, 0.3, 0.06],
  [2.2, 0.85, 0.2],
  [4.6, 2.1, 0.62],
  [8, 4.1, 1.45],
  [12, 6.8, 2.8],
  [1.5, 0.16, 0.03],
];

export const stepOf = ({ glow, ember }: Shown): number =>
  ember ? EMBER : glow <= 0 ? 0 : Math.min(STEPS - 1, 1 + Math.floor(glow * (STEPS - 1)));

interface Lamp {
  spot: Spot;
  step: number;
  glow: number;
  /** Towards `glow`, for the real light. */
  shown: number;
}

export interface Lamps {
  set(place: number, spot: Spot, shown: Shown): void;
  clear(place: number): void;
  /** Lights what is near the camera. After `lights.count` was set back. */
  update(dt: number, time: number): void;
}

export function createLamps(engine: Engine, places: number): Lamps {
  const lean = isLean(engine.context.quality.tier);
  const bodies = createSlots(engine, places);
  const metal = engine.addMaterial({
    baseColor: [0.05, 0.055, 0.06],
    roughness: 0.42,
    metallic: 0.9,
  });
  const stone = engine.addMaterial({
    baseColor: [0.75, 0.75, 0.76],
    roughness: 1,
    layer: layer("limestone"),
    tiling: 2 / GROUND.layers["limestone"]!,
  });
  const body = (
    mesh: MeshData,
    material: typeof metal,
    near: number,
    far: number,
    castsShadow = near === 0,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: bodies.transforms,
      instances: bodies.all,
      near,
      far,
      castsShadow,
    });
  };
  body(post(true), metal, 0, 45);
  body(post(false), metal, 45, 260);
  body(lantern(true), metal, 0, 45, false);
  body(lantern(false), metal, 45, 260);
  body(foot(), stone, 0, 200);

  const pane = engine.addMesh(glass(0.33));
  const sparks = SPARKS.map(([size]) => engine.addMesh(spark(size)));
  const flames: Slots[] = GLASS.map((emissive, step) => {
    const slots = createSlots(engine, places);
    const material = engine.addMaterial({
      baseColor: step ? [0.4, 0.3, 0.2] : [0.03, 0.04, 0.05],
      roughness: step ? 0.6 : 0.12,
      emissive,
    });
    const add = (mesh: typeof pane, near: number, far: number): void => {
      engine.addBatch({
        mesh,
        material,
        transforms: slots.transforms,
        instances: slots.all,
        near,
        far,
        castsShadow: false,
      });
    };
    add(pane, 0, step ? 110 : 220);
    if (step) SPARKS.forEach(([, to], i) => add(sparks[i]!, SPARKS[i - 1]?.[1] ?? 110, to));
    return slots;
  });

  const lamps: (Lamp | undefined)[] = Array.from({ length: places });
  const most = lean ? 14 : 44;
  const nearest = new Int32Array(most).fill(-1);
  const distances = new Float32Array(most);
  /** Which lamp each of the engine's lights is. One keeps its place, or its shadows would be drawn anew. */
  const seats = new Int32Array(most).fill(-1);
  let count = 0;
  let wait = 0;
  /** The nearest lamps that burn, by insertion into a short list. */
  const choose = (): void => {
    const [x = 0, y = 0, z = 0] = engine.camera.position;
    count = 0;
    for (let i = 0; i < places; i++) {
      const lamp = lamps[i];
      if (!lamp || lamp.step === 0) continue;
      const d = (lamp.spot.x - x) ** 2 + (lamp.spot.y - y) ** 2 * 0.5 + (lamp.spot.z - z) ** 2;
      if (count === most && d >= distances[most - 1]!) continue;
      let k = count < most ? count++ : most - 1;
      while (k > 0 && distances[k - 1]! > d) {
        distances[k] = distances[k - 1]!;
        nearest[k] = nearest[k - 1]!;
        k--;
      }
      distances[k] = d;
      nearest[k] = i;
    }
    const kept = nearest.subarray(0, count);
    for (let k = 0; k < most; k++) if (!kept.includes(seats[k]!)) seats[k] = -1;
    for (const i of kept) if (!seats.includes(i)) seats[seats.indexOf(-1)] = i;
  };
  const light = {
    kind: LightKind.point,
    position: [0, 0, 0] as [number, number, number],
    direction: [0, -1, 0] as const,
    color: [0, 0, 0] as [number, number, number],
    range: 24,
    castsShadow: false,
  };
  // The engine leaves lights of a tiny range alone.
  const parked = { ...light, position: [0, 0, 0], color: [0, 0, 0], range: 0.1 } as const;
  return {
    set(place, spot, shown) {
      const step = stepOf(shown);
      const known = lamps[place];
      if (known) {
        flames[known.step]!.clear(place);
        known.spot = spot;
        known.step = step;
        known.glow = shown.ember ? 0.16 : shown.glow;
      } else lamps[place] = { spot, step, glow: shown.glow, shown: shown.glow };
      bodies.put(place, spot.x, spot.y, spot.z, spot.yaw, 1);
      flames[step]!.put(place, spot.x, spot.y, spot.z, spot.yaw, 1);
      wait = 0;
    },
    clear(place) {
      const known = lamps[place];
      if (!known) return;
      flames[known.step]!.clear(place);
      bodies.clear(place);
      lamps[place] = undefined;
      wait = 0;
    },
    update(dt, time) {
      bodies.flush();
      for (let i = 0; i < flames.length; i++) flames[i]!.flush();
      wait -= dt;
      if (wait <= 0) {
        wait = 0.2;
        choose();
      }
      const edge = count === most ? Math.sqrt(distances[most - 1]!) : 1e9;
      const [x = 0, y = 0, z = 0] = engine.camera.position;
      for (let k = 0; k < most; k++) {
        const lamp = lamps[seats[k]!];
        if (!lamp) {
          addLight(engine.lights, parked);
          continue;
        }
        lamp.shown += (lamp.glow - lamp.shown) * Math.min(1, dt * 3);
        // Those at the edge of the list fade, so that none jumps on or off.
        const { spot } = lamp;
        const away = Math.sqrt((spot.x - x) ** 2 + (spot.y - y) ** 2 * 0.5 + (spot.z - z) ** 2);
        const fade = Math.min(1, Math.max(0, (edge - away) / (0.2 * edge)));
        const flicker =
          1 + 0.05 * Math.sin(time * 8.7 + lamp.spot.x) * Math.sin(time * 5.1 + lamp.spot.z);
        const strength = (0.12 + lamp.shown) * fade * flicker;
        light.position[0] = lamp.spot.x;
        light.position[1] = lamp.spot.y + FLAME;
        light.position[2] = lamp.spot.z;
        light.color[0] = 120 * strength;
        light.color[1] = (lamp.step === EMBER ? 16 : 62) * strength;
        light.color[2] = (lamp.step === EMBER ? 4 : 23) * strength;
        addLight(engine.lights, light);
      }
    },
  };
}
