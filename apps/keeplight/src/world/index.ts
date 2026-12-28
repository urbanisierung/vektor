/** The night sea: puts islands into it, keeps their lamps, houses and animals as bright as what is remembered. */
import type { Engine, GrassKind, MaterialId, MeshData, Rgb } from "@vektor/engine";
import { GROUND } from "@vektor/plants";
import { breathe, inTurn } from "@vektor/shell";
import { PER_ISLAND } from "../cards/set";
import { createHouses } from "./houses";
import { createLamps, FLAME, type Shown } from "./lamps";
import { createLife } from "./life";
import { createLighthouse, HOUSE_BEAMS } from "./lighthouse";
import { smooth } from "./noise";
import { createPlants } from "./plants";
import { createSea, FROM, type Sea } from "./sea";
import { Ground, type Land, SIDE, SITES, SPACING, type Spot } from "./sites";
import { setSky } from "./sky";
import { createStars, type Stars } from "./stars";
import { layer, loadSurfaces } from "./surfaces";

const LANDS = SITES.length + 1;
/** The lighthouse's place among the lands. */
const HOME_SLOT = SITES.length;
/** Seconds in which an island comes up. */
const RISE = 7;
/** Metres under its place where it starts. */
const DEEP = 52;
const SEA = [0.62, 0.8, 0.82] as const;

/** By `Ground`: layer, tint, size compared with the true one. */
const COVERS: Readonly<Record<keyof typeof Ground, readonly [string, Rgb, number?]>> = {
  turf: ["turf", [1, 1, 1]],
  wood: ["leaves", [0.62, 0.78, 0.72]],
  rock: ["limestone", [0.8, 0.8, 0.83], 1.5],
  sand: ["beach", [1.05, 1.02, 0.96]],
  path: ["trodden", [1.1, 1.05, 1]],
  gravel: ["gravel", [1, 0.98, 0.95]],
  heath: ["turf", [0.95, 0.8, 0.85]],
};
const GROWS: Readonly<Partial<Record<keyof typeof Ground, GrassKind>>> = {
  turf: {
    height: 0.34,
    color: [0.12, 0.19, 0.045],
    flowers: [0.8, 0.8, 0.7],
    dry: 0.18,
    reeds: 1.1,
  },
  path: { height: 0.14, color: [0.13, 0.17, 0.04], dry: 0.4 },
  heath: { height: 0.3, color: [0.14, 0.15, 0.06], flowers: [0.5, 0.2, 0.62], dry: 0.3 },
};
const NAMES = (Object.keys(Ground) as (keyof typeof Ground)[]).toSorted(
  (a, b) => Ground[a] - Ground[b],
);

const sheet = (reach: number): MeshData => ({
  vertices: new Float32Array(
    [
      [-reach, -reach],
      [-reach, reach],
      [reach, reach],
      [reach, -reach],
    ].flatMap(([x, z]) => [x!, 0, z!, 0, 1, 0, 0.12, 0.08]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

export interface World {
  readonly sea: Sea;
  readonly stars: Stars;
  /** Mean brightness of everything, 0..1: how far the lighthouse shines. */
  strength(value: number): void;
  /** Shows as many lamps as there are values, on the island at `site`. `rising`: it comes out of the sea. */
  show(site: number, lamps: readonly Shown[], rising: boolean): void;
  hide(site: number): void;
  /** One lamp that is already there. */
  light(site: number, place: number, shown: Shown): void;
  /** Where the lamp stands. */
  spot(site: number, place: number): Spot;
  /** Lamps under a soft ray of light: those that call tonight. At most `most`, x, y, z each. */
  readonly calls: { readonly places: Float32Array; count: number };
  /** Height of the ground, or of the bed of the sea. */
  height(x: number, z: number): number;
  /** An island is on its way up. */
  readonly rising: number;
  update(dt: number, time: number): void;
}

export const MOST_CALLS = 40;

const mean = (shown: readonly Shown[]): number =>
  shown.reduce((s, l) => s + (l.ember ? 0 : l.glow), 0) / (shown.length || 1);

export async function createWorld(engine: Engine, texels?: number): Promise<World> {
  setSky(engine);
  const surfaces = loadSurfaces(engine, texels);
  const sea = await inTurn(createSea);
  const layers = NAMES.map((name): MaterialId => {
    const [surface, baseColor, size = 1] = COVERS[name];
    return engine.addMaterial({
      baseColor,
      roughness: 1,
      layer: layer(surface),
      tiling: 1 / (GROUND.layers[surface]! * size),
    });
  });
  const { heights, cover, grass } = sea;
  engine.setTerrain({
    side: SIDE,
    spacing: SPACING,
    min: [FROM, FROM],
    heights,
    cover,
    layers,
    beyond: {
      reach: 14000,
      peaks: [620, 380, 0, 0, 0, 0, 260, 520],
      snow: 430,
      layers: { low: Ground.turf, wood: Ground.wood, steep: Ground.rock, high: Ground.gravel },
    },
  });
  const sow = (): void =>
    engine.setGrass({ density: grass, kinds: NAMES.map((name) => GROWS[name] ?? null) });
  engine.addWater({ mesh: sheet(14000), kind: "sea", clarity: SEA });
  const plants = await inTurn(() => createPlants(engine, LANDS));
  const houses = await inTurn(() => createHouses(engine, LANDS));
  const lamps = await inTurn(() => createLamps(engine, SITES.length * PER_ISLAND));
  const life = await inTurn(() => createLife(engine, LANDS));
  const tower = await inTurn(() => createLighthouse(engine, sea.home));
  const stars = createStars(engine);
  await breathe();
  plants.put(HOME_SLOT, sea.home, 0);
  houses.put(HOME_SLOT, sea.home, 0, 1);

  interface Isle {
    shown: Shown[];
    /** 0 deep, 1 in its place. */
    up: number;
  }
  const isles: (Isle | undefined)[] = Array.from({ length: SITES.length });
  let sown = false;
  const dress = (site: number, land: Land, sunk: number, glow: number): void => {
    plants.put(site, land, sunk);
    houses.put(site, land, sunk, glow);
    life.put(site, land, sunk, sunk ? 0 : glow);
  };
  const reshape = (box: readonly [number, number, number, number]): void =>
    engine.reshapeTerrain(...box);
  const calls = { places: new Float32Array(MOST_CALLS * 3), count: 0 };
  await surfaces;

  const world: World = {
    sea,
    stars,
    calls,
    height: sea.height,
    get rising() {
      return isles.findIndex((isle) => isle && isle.up < 1);
    },
    strength(value) {
      tower.strength = value;
    },
    show(site, shown, rising) {
      const known = isles[site];
      const land = sea.land(site);
      isles[site] = { shown: shown.map((s) => ({ ...s })), up: known ? known.up : rising ? 0 : 1 };
      for (let i = 0; i < PER_ISLAND; i++) {
        const s = shown[i];
        if (s && isles[site].up >= 1) lamps.set(site * PER_ISLAND + i, land.lamps[i]!, s);
        else lamps.clear(site * PER_ISLAND + i);
      }
      if (isles[site].up >= 1) dress(site, land, 0, mean(shown));
      if (!known) {
        reshape(sea.raise(site, isles[site].up));
        if (isles[site].up >= 1) sown = false;
      }
    },
    hide(site) {
      if (!isles[site]) return;
      isles[site] = undefined;
      for (let i = 0; i < PER_ISLAND; i++) lamps.clear(site * PER_ISLAND + i);
      plants.clear(site);
      houses.clear(site);
      life.clear(site);
      reshape(sea.raise(site, 0));
      sown = false;
    },
    light(site, place, shown) {
      const isle = isles[site];
      if (!isle) return;
      isle.shown[place] = { ...shown };
      const land = sea.land(site);
      lamps.set(site * PER_ISLAND + place, land.lamps[place]!, shown);
      const glow = mean(isle.shown);
      houses.put(site, land, 0, glow);
      life.put(site, land, 0, glow);
    },
    spot: (site, place) => sea.land(site).lamps[place]!,
    update(dt, time) {
      for (let site = 0; site < isles.length; site++) {
        const isle = isles[site];
        if (!isle || isle.up >= 1) continue;
        isle.up = Math.min(1, isle.up + dt / RISE);
        const land = sea.land(site);
        const share = smooth(0, 1, isle.up);
        reshape(sea.raise(site, share));
        dress(site, land, (1 - share) * DEEP, 0);
        // Water runs off the rim.
        for (let k = 0; k < 10; k++) {
          const a = time * 7 + k * 0.63;
          const r = 88 + 10 * Math.sin(k * 5.1 + time * 3);
          engine.effects.emit(
            2,
            land.x + Math.cos(a) * r,
            0.4,
            land.z + Math.sin(a) * r,
            0,
            4,
            0,
            2,
          );
        }
        if (isle.up >= 1) {
          sown = false;
          isle.shown.forEach((s, i) => lamps.set(site * PER_ISLAND + i, land.lamps[i]!, s));
          dress(site, land, 0, mean(isle.shown));
        }
      }
      if (!sown) {
        sown = true;
        sow();
      }
      plants.flush();
      houses.flush();
      life.flush();
      engine.lights.count = 0;
      tower.update(time);
      lamps.update(dt, time);
      houses.update(dt);
      life.update(time, sea.height);
      stars.update();
      const { data } = engine.beams;
      const n = Math.min(calls.count, MOST_CALLS);
      for (let i = 0; i < n; i++) {
        const o = (HOUSE_BEAMS + i) * 12;
        const [x, y, z] = [
          calls.places[i * 3]!,
          calls.places[i * 3 + 1]!,
          calls.places[i * 3 + 2]!,
        ];
        const pulse = 0.8 + 0.2 * Math.sin(time * 1.7 + i * 1.3);
        data[o] = data[o + 4] = x;
        data[o + 1] = y + FLAME + 0.9;
        data[o + 2] = data[o + 6] = z;
        data[o + 3] = 0.9;
        data[o + 5] = y + 62;
        data[o + 7] = 1;
        data[o + 8] = 0.36 * pulse;
        data[o + 9] = 0.6 * pulse;
        data[o + 10] = 0.9 * pulse;
        data[o + 11] = 0;
      }
      engine.beams.count = HOUSE_BEAMS + n;
    },
  };
  return world;
}
