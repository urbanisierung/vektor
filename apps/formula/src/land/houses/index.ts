/** The villages around the circuit and the power line across them. */
import { type Engine, isLean, type Material, type Rgb } from "@vektor/engine";
import {
  buildHouse,
  buildMast,
  buildSpan,
  chainPylons,
  groundUnder,
  hooks,
  Mesher,
  type Point,
  type Pylon,
  readHouse,
  type Stuff,
} from "./plan";

/** Metres a side of the squares that are merged into one mesh per material. */
const TILE = 512;
/** Where the detailed houses give way to the plain ones. */
const SWITCH = 900;

export type WallColours = Partial<Record<Stuff, Rgb>>;

function materials(surfaces: Readonly<Record<string, number>>): Record<Stuff, Material> {
  const layered = (name: string, baseColor: Rgb, more: Partial<Material> = {}): Material => ({
    baseColor,
    roughness: 1,
    layer: surfaces[name]!,
    ...more,
  });
  const wall = (baseColor: Rgb) =>
    layered("facade", baseColor, { windows: [2, 2], atNight: true, emissive: [1.4, 0.95, 0.5] });
  /** Triplanar, for plaster and stone. */
  const stone = (baseColor: Rgb) => layered("concrete", baseColor, { tiling: 1 / 3 });
  return {
    wall0: wall([0.82, 0.8, 0.76]),
    wall1: wall([0.8, 0.7, 0.48]),
    wall2: wall([0.78, 0.53, 0.2]),
    wall3: wall([0.64, 0.44, 0.24]),
    wall4: wall([0.52, 0.66, 0.44]),
    roofRed: layered("tiles", [0.25, 0.1, 0.062]),
    roofGrey: layered("tiles", [0.085, 0.085, 0.097]),
    roofMetal: layered("boards", [0.36, 0.38, 0.4], { metallic: 0.6, roughness: 0.6 }),
    roofFlat: stone([0.45, 0.45, 0.46]),
    boards: layered("boards", [0.19, 0.098, 0.047]),
    weathered: layered("boards", [0.26, 0.2, 0.14]),
    base: stone([0.6, 0.56, 0.5]),
    metal: layered("boards", [0.5, 0.53, 0.56], { metallic: 0.5, roughness: 0.65 }),
    door: layered("boards", [0.07, 0.085, 0.1], { metallic: 0.3, roughness: 0.7 }),
    glass: { baseColor: [0.015, 0.02, 0.03], roughness: 0.1 },
    copper: stone([0.35, 0.9, 0.7]),
    solar: layered("boards", [0.012, 0.026, 0.08], { metallic: 0.4, roughness: 0.25 }),
  };
}

const tileOf = (x: number, z: number) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
const middleOf = (key: string, heightAt: (x: number, z: number) => number): Point => {
  const [x, z] = key.split(",").map((i) => (Number(i) + 0.5) * TILE) as [number, number];
  return [x, heightAt(x, z), z];
};

const direction = ([c, s]: Pylon): Pylon => {
  const length = Math.hypot(c, s);
  return length > 1e-6 ? [c / length, s / length] : [1, 0];
};

/**
 * `houses`: rows of [kind, x, z, halfLength, halfWidth, degrees, eaves] in decimetres. `pylons`: [x, z] in metres.
 * `surfaces`: layer of each surface texture, those of `HOUSES` and `concrete`.
 */
export function createHouses(
  engine: Engine,
  houses: readonly number[][],
  pylons: readonly number[][],
  heightAt: (x: number, z: number) => number,
  free: (x: number, z: number) => boolean,
  surfaces: Readonly<Record<string, number>>,
  colours: WallColours = {},
  /** Degrees of the roofs. */
  steep?: number,
): void {
  const lean = isLean(engine.context.quality.tier);
  const stuffs = materials(surfaces);
  for (const [stuff, baseColor] of Object.entries(colours) as [Stuff, Rgb][])
    stuffs[stuff] = { ...stuffs[stuff], baseColor };
  const ids = new Map<Stuff, ReturnType<Engine["addMaterial"]>>();
  const idOf = (stuff: Stuff) => {
    let id = ids.get(stuff);
    if (id === undefined) ids.set(stuff, (id = engine.addMaterial(stuffs[stuff])));
    return id;
  };
  const place = ([x, y, z]: Point) => {
    const transforms = engine.createTransforms(1);
    transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]));
    return transforms;
  };
  const instances = new Uint32Array([0]);

  const tiles = new Map<string, { near: Map<Stuff, Mesher>; far: Map<Stuff, Mesher> }>();
  houses.forEach((row, i) => {
    const house = readHouse(row);
    if (!free(house.x, house.z)) return;
    const key = tileOf(house.x, house.z);
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, (tile = { near: new Map(), far: new Map() }));
    const ground = groundUnder(house, heightAt);
    if (!lean) buildHouse(house, i, ground, true, tile.near, steep);
    buildHouse(house, i, ground, false, tile.far, steep);
  });
  for (const [key, { near, far }] of tiles) {
    const origin = middleOf(key, heightAt);
    const transforms = place(origin);
    for (const [meshes, range] of [
      [near, { far: SWITCH }],
      [far, lean ? {} : { near: SWITCH }],
    ] as const)
      for (const [stuff, mesher] of meshes)
        engine.addBatch({
          mesh: engine.addMesh(mesher.build(origin)),
          material: idOf(stuff),
          transforms,
          instances,
          ...range,
        });
  }

  // The power line: galvanised masts, then cables from hook to hook.
  const spans = chainPylons(pylons);
  const masts = new Map<string, { at: Pylon; base: Point; ahead: [number, number] }>();
  const mastOf = (at: Pylon) => {
    let mast = masts.get(`${at}`);
    if (!mast) {
      const base: Point = [at[0], heightAt(at[0], at[1]), at[1]];
      masts.set(`${at}`, (mast = { at, base, ahead: [0, 0] }));
    }
    return mast;
  };
  for (const [a, b] of spans) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const { ahead } of [mastOf(a), mastOf(b)]) {
      ahead[0] += (b[0] - a[0]) / length;
      ahead[1] += (b[1] - a[1]) / length;
    }
  }
  const lines = new Map<string, { steel: Mesher; wire: Mesher }>();
  const linesAt = (x: number, z: number) => {
    const key = tileOf(x, z);
    let line = lines.get(key);
    if (!line) lines.set(key, (line = { steel: new Mesher(), wire: new Mesher() }));
    return line;
  };
  for (const { base, ahead } of masts.values())
    buildMast(linesAt(base[0], base[2]).steel, base, direction(ahead));
  for (const [a, b] of spans) {
    const [from, to] = [mastOf(a), mastOf(b)];
    const { wire } = linesAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    const ends = hooks(to.base, direction(to.ahead));
    hooks(from.base, direction(from.ahead)).forEach((start, i) => {
      buildSpan(start, ends[i]!, i === ends.length - 1 ? 0.02 : 0.035, 4.5, wire);
    });
  }
  const steel = engine.addMaterial({
    baseColor: [0.3, 0.32, 0.34],
    roughness: 0.5,
    metallic: 0.7,
    lines: true,
  });
  const wire = engine.addMaterial({
    baseColor: [0.12, 0.13, 0.14],
    roughness: 0.45,
    metallic: 0.8,
    lines: true,
  });
  for (const [key, line] of lines) {
    const origin = middleOf(key, heightAt);
    const transforms = place(origin);
    for (const [mesher, material] of [
      [line.steel, steel],
      [line.wire, wire],
    ] as const)
      if (mesher.indices.length > 0)
        engine.addBatch({
          mesh: engine.addMesh(mesher.build(origin)),
          material,
          transforms,
          instances,
          castsShadow: material === steel,
        });
  }
}
