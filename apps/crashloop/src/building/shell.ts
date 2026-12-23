/** Draws the plan with flat materials: one batch per place and material, and the lamps. */
import {
  addLight,
  type Engine,
  LightKind,
  type Material,
  type MaterialId,
  type Rgb,
  type Rooms,
} from "@vektor/engine";
import { Flat, solidsMesh } from "@vektor/shell";
import { type Area, AREAS } from "./plan";
import { Kind, type KindId, portals } from "./solids";

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** Metres between lamps. */
const SPACING = 7;
/** Half length and half width of a lamp. */
const LAMP = [0.6, 0.06] as const;
const LIGHT: Rgb = [15, 14.4, 13.4];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** What a surface of an area looks like. */
const looks: Readonly<Record<Exclude<KindId, typeof Kind.machine>, (area: Area) => Material>> = {
  [Kind.floor]: (a) => ({ baseColor: mix([0.12, 0.12, 0.13], a.color, 0.25), roughness: 0.5 }),
  [Kind.wall]: (a) => ({ baseColor: a.color, roughness: 0.9 }),
  [Kind.ceiling]: () => ({ baseColor: [0.4, 0.4, 0.4], roughness: 0.95 }),
  [Kind.furniture]: () => ({ baseColor: [0.16, 0.17, 0.19], roughness: 0.6 }),
  [Kind.glass]: () => ({ baseColor: [0.6, 0.8, 0.85], roughness: 0.05, opacity: 0.12 }),
  [Kind.screen]: () => ({ baseColor: [0, 0, 0], emissive: [0.1, 0.9, 0.35], roughness: 0.4 }),
};

/** Middles of an area's lamps. In a tall stairwell one hangs under every landing. */
function lampsOf({ id, min, max }: Area): Rgb[] {
  if (id === "stairs")
    return [3.4, 7.4, 11.4].flatMap((y): Rgb[] => [
      [-9.85, y, -3.8],
      [-9.85, Math.min(y + 1.9, 11.4), -12],
    ]);
  const counts = [max[0] - min[0], max[2] - min[2]].map((size) => Math.ceil(size / SPACING));
  const [nx, nz] = counts as [number, number];
  return Array.from({ length: nx * nz }, (_, i) => [
    min[0] + (((i % nx) + 0.5) * (max[0] - min[0])) / nx,
    max[1] - 0.25,
    min[2] + ((Math.floor(i / nx) + 0.5) * (max[2] - min[2])) / nz,
  ]);
}

/** `solids` as in `Sim.solids`. The result opens and closes doors for the eye, in the order of `OPENINGS`. */
export function createBuilding(engine: Engine, solids: Float32Array): Rooms {
  const transforms = engine.createTransforms(1);
  transforms.write(IDENTITY);
  const instances = new Uint32Array([0]);
  const materials = new Map<string, MaterialId>();
  const material = (look: Material): MaterialId => {
    const key = JSON.stringify(look);
    let id = materials.get(key);
    if (id === undefined) materials.set(key, (id = engine.addMaterial(look)));
    return id;
  };
  const kinds = Object.values(Kind).filter((k) => k !== Kind.machine);

  AREAS.forEach((area, room) => {
    for (const kind of kinds) {
      const mesh = solidsMesh(solids, (k, r) => k === kind && r === room);
      if (!mesh) continue;
      engine.addBatch({
        mesh: engine.addMesh(mesh),
        material: material(looks[kind](area)),
        transforms,
        instances,
        castsShadow: kind !== Kind.glass,
        room,
      });
    }
    const light = area.light ?? 1;
    const glow = new Flat();
    // Tall rooms need more from each lamp.
    const strength = light * Math.max(1, (area.max[1] - area.min[1]) / 3.7);
    for (const position of lampsOf(area)) {
      glow.box([position[0], position[1] + 0.06, position[2]], [LAMP[0], 0.03, LAMP[1]]);
      addLight(engine.lights, {
        kind: LightKind.tube,
        position,
        direction: [1, 0, 0],
        halfLength: LAMP[0],
        color: [LIGHT[0] * strength, LIGHT[1] * strength, LIGHT[2] * strength],
        range: Math.max(11, 2 * (area.max[1] - area.min[1])),
      });
    }
    engine.addBatch({
      mesh: engine.addMesh(glow.build()),
      material: material({ baseColor: [0, 0, 0], emissive: [9 * light, 8.6 * light, 8 * light] }),
      transforms,
      instances,
      castsShadow: false,
      room,
    });
  });

  const { environment } = engine;
  environment.ambient = [0.05, 0.055, 0.065];
  environment.fogColor = [0.006, 0.008, 0.012];
  environment.fogDensity = 0.004;
  environment.exposure = 1.1;
  environment.rain = environment.wetness = 0;
  return engine.setRooms(AREAS, portals());
}
