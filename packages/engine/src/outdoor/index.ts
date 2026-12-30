/** Ground, grass, water and characters of open worlds. See README.md. */
import {
  type Camera,
  type CrowdDesc,
  type Effects,
  type Engine,
  type EngineContext,
  type FansDesc,
  type Feature,
  type FiguresDesc,
  type Frame,
  type GrassDesc,
  type Stats,
  type StreetTile,
  type StreetTileDesc,
  type Terrain,
  type TrackDesc,
  type TurfDesc,
  type WaterDesc,
} from "../api";
import { need, type Parts } from "../parts";
import { type Scene } from "./scene";
import { createSkin } from "./skin";

type Land = NonNullable<Parts["land"]>;
type Town = NonNullable<Parts["town"]>;

/** The ground with all that grows and flows on it, and the city if there is one. */
function createLand(
  land: Land,
  town: Town | undefined,
  ctx: EngineContext,
  scene: Scene,
  camera: Camera,
  effects: Effects,
  stats: Stats,
  bend: Float32Array<ArrayBuffer>,
) {
  const terrain = land.createTerrain(ctx, scene, stats);
  const paved = town && createTown(land, town, ctx, scene, camera, stats, () => terrain.ground);
  const ground = () => terrain.ground ?? paved?.ground ?? null;
  const beyond = land.createBeyond(ctx, scene, stats, ground);
  const grass = land.createGrass(ctx, scene, stats, bend, () => terrain.ground);
  const water = land.createWater(ctx, terrain, camera, effects, stats);
  return {
    get ground() {
      return ground();
    },
    paved,
    grass,
    water,
    set(desc: Terrain | null): void {
      const streets = desc?.streets ? desc : null;
      if (streets) need(paved, "town", "a terrain with streets");
      const half = streets ? town!.worldHalf(streets) : null; // throws before anything has changed
      terrain.set(streets ? null : desc);
      paved?.set(streets);
      beyond.set(desc);
      paved?.lay(half, desc);
    },
    reshape(x0: number, z0: number, x1: number, z1: number): void {
      terrain.reshape(x0, z0, x1, z1);
      paved?.reshape(x0, z0, x1, z1);
    },
    destroy(): void {
      water.destroy();
      paved?.destroy();
      beyond.destroy();
      grass.destroy();
      terrain.destroy();
    },
  };
}

function createTown(
  land: Land,
  town: Town,
  ctx: EngineContext,
  scene: Scene,
  camera: Camera,
  stats: Stats,
  open: () => ReturnType<Land["createTerrain"]>["ground"],
) {
  const streets = town.createStreets(ctx, scene, camera);
  /** The same ground with another paint, for a terrain with `streets`. */
  const paved = land.createTerrain(ctx, scene, stats, streets.paint);
  const city = town.createCity(ctx, scene, stats);
  const decks = town.createDecks(ctx, scene, stats, () => open() ?? paved.ground);
  const quays = town.createQuays(ctx, scene, stats, () => paved.ground);
  const harbour = town.createHarbour(ctx, scene, stats, streets);
  return {
    get ground() {
      return paved.ground;
    },
    city,
    raise: harbour.raise,
    set: paved.set,
    /** After the land beyond. */
    lay(half: number | null, desc: Terrain | null): void {
      streets.set(paved.ground);
      harbour.set(half, desc?.streets?.natural?.flow);
    },
    reshape(x0: number, z0: number, x1: number, z1: number): void {
      paved.reshape(x0, z0, x1, z1);
      streets.reshape([x0, z0, x1, z1]);
    },
    add(desc: StreetTileDesc): StreetTile {
      harbour.add(desc);
      const parts = [streets.add(desc)];
      if (desc.decks.length > 0) parts.push(decks.add(desc, desc.decks));
      if (desc.kerbs) parts.push(decks.add(desc, desc.kerbs));
      if (desc.shores.length > 0) parts.push(quays.add(desc));
      return {
        remove() {
          for (const part of parts) part.remove();
        },
      };
    },
    destroy(): void {
      city.destroy();
      decks.destroy();
      quays.destroy();
      harbour.destroy();
      paved.destroy();
      streets.destroy();
    },
  };
}

export function createOutdoor(
  parts: Parts,
  ctx: EngineContext,
  scene: Scene,
  camera: Camera,
  effects: Effects,
  stats: Stats,
  bend: Float32Array<ArrayBuffer>,
) {
  const land =
    parts.land && createLand(parts.land, parts.town, ctx, scene, camera, effects, stats, bend);
  const town = land?.paved;
  const skin = createSkin(ctx, scene);
  const crowd = parts.crowd?.createCrowd(ctx, scene, camera, stats);
  const fans = parts.fans?.createFans(ctx, scene, camera, stats);
  const turf = parts.pitch?.createTurf(ctx, scene, camera, stats);
  const track = parts.track?.createTrack(ctx, scene, camera, stats);
  const figures = parts.pitch?.createFigures(ctx, scene);
  const water = land?.water;
  const feature: Feature = {
    name: "outdoor",
    passes: {
      simulate(frame: Frame) {
        water?.update(frame);
        skin.update(frame);
        turf?.update(frame);
      },
      ...(water && { transparent: water.draw }), // under the scene's glass
    },
    ...(water && { resize: water.resize, warm: water.warm }),
    destroy() {
      land?.destroy();
      crowd?.destroy();
      fans?.destroy();
      turf?.destroy();
      track?.destroy();
      figures?.destroy();
      skin.destroy();
    },
  };
  const theLand = (what: string) => need(land, "land", what);
  const theTown = (what: string) => need(town, "town", what);
  return {
    feature,
    /** Null without a terrain. */
    get ground() {
      return land?.ground ?? null;
    },
    calls: {
      setTerrain(desc) {
        if (desc || land) theLand("setTerrain").set(desc);
      },
      reshapeTerrain: (x0, z0, x1, z1) => theLand("reshapeTerrain").reshape(x0, z0, x1, z1),
      raiseWater: (level, wet) => theTown("raiseWater").raise(level, wet),
      setGrass(desc: GrassDesc | null) {
        if (desc || land) theLand("setGrass").grass.set(desc);
      },
      addWater: (desc: WaterDesc) => theLand("addWater").water.add(desc),
      addCityBlock: (desc) => theTown("addCityBlock").city.add(desc),
      setCityFronts: (wgsl) => theTown("setCityFronts").city.setFronts(wgsl),
      addStreetTile: (desc) => theTown("addStreetTile").add(desc),
      addCrowd: (desc: CrowdDesc) => need(crowd, "crowd", "addCrowd").add(desc),
      addFans: (desc: FansDesc) => need(fans, "fans", "addFans").add(desc),
      setTurf: (desc: TurfDesc) => need(turf, "pitch", "setTurf").set(desc),
      setTrack: (desc: TrackDesc) => need(track, "track", "setTrack").set(desc),
      addFigures: (desc: FiguresDesc) => need(figures, "pitch", "addFigures").add(desc),
      addSkin: skin.addSkin,
      addCharacter: skin.addCharacter,
      removeSkin: skin.removeSkin,
    } satisfies Partial<Engine>,
  };
}
