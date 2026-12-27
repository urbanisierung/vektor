/** Ground, grass, water and characters of open worlds. See README.md. */
import {
  type Camera,
  type Effects,
  type EngineContext,
  type Feature,
  type Stats,
  type StreetTile,
  type StreetTileDesc,
  type Terrain,
} from "../api";
import { createBeyond } from "./beyond";
import { createCity } from "./city";
import { createDecks } from "./decks";
import { createFigures } from "./figures";
import { createCrowd } from "./crowd";
import { createFans } from "./fans";
import { createGrass } from "./grass";
import { createHarbour } from "./harbour";
import { createQuays } from "./quays";
import { type Scene } from "./scene";
import { createSkin } from "./skin";
import { worldHalf } from "./streetplan";
import { createStreets } from "./streets";
import { createTerrain } from "./terrain";
import { createTrack } from "./track";
import { createTurf } from "./turf";
import { createWater } from "./water";

export function createOutdoor(
  ctx: EngineContext,
  scene: Scene,
  camera: Camera,
  effects: Effects,
  stats: Stats,
  bend: Float32Array<ArrayBuffer>,
) {
  const terrain = createTerrain(ctx, scene, stats);
  const streets = createStreets(ctx, scene, camera);
  /** The same ground with another paint, for a terrain with `streets`. */
  const town = createTerrain(ctx, scene, stats, streets.paint);
  const beyond = createBeyond(ctx, scene, stats, () => terrain.ground ?? town.ground);
  const grass = createGrass(ctx, scene, stats, bend, () => terrain.ground);
  const water = createWater(ctx, terrain, camera, effects, stats);
  const skin = createSkin(ctx, scene);
  const city = createCity(ctx, scene, stats);
  const decks = createDecks(ctx, scene, stats, () => terrain.ground ?? town.ground);
  const quays = createQuays(ctx, scene, stats, () => town.ground);
  const harbour = createHarbour(ctx, scene, stats, streets);
  const crowd = createCrowd(ctx, scene, camera, stats);
  const fans = createFans(ctx, scene, camera, stats);
  const turf = createTurf(ctx, scene, camera, stats);
  const track = createTrack(ctx, scene, camera, stats);
  const figures = createFigures(ctx, scene);
  const feature: Feature = {
    name: "outdoor",
    passes: {
      simulate(frame) {
        water.update(frame);
        skin.update(frame);
        turf.update(frame);
      },
      transparent: water.draw, // under the scene's glass
    },
    resize: water.resize,
    warm: water.warm,
    destroy() {
      water.destroy();
      city.destroy();
      decks.destroy();
      quays.destroy();
      harbour.destroy();
      crowd.destroy();
      fans.destroy();
      turf.destroy();
      track.destroy();
      figures.destroy();
      beyond.destroy();
      grass.destroy();
      skin.destroy();
      terrain.destroy();
      town.destroy();
      streets.destroy();
    },
  };
  return {
    feature,
    setTerrain(desc: Terrain | null): void {
      const paved = desc?.streets ? desc : null;
      const half = paved ? worldHalf(paved) : null; // throws before anything has changed
      terrain.set(paved ? null : desc);
      town.set(paved);
      beyond.set(desc);
      streets.set(town.ground);
      harbour.set(half, desc?.streets?.natural?.flow);
    },
    reshapeTerrain(x0: number, z0: number, x1: number, z1: number): void {
      terrain.reshape(x0, z0, x1, z1);
      town.reshape(x0, z0, x1, z1);
      streets.reshape([x0, z0, x1, z1]);
    },
    raiseWater: harbour.raise,
    /** Null without a terrain. */
    get ground() {
      return terrain.ground ?? town.ground;
    },
    setGrass: grass.set,
    addWater: water.add,
    addCityBlock: city.add,
    setCityFronts: city.setFronts,
    addStreetTile(desc: StreetTileDesc): StreetTile {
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
    addCrowd: crowd.add,
    addFans: fans.add,
    setTurf: turf.set,
    setTrack: track.set,
    addFigures: figures.add,
    addSkin: skin.addSkin,
    addCharacter: skin.addCharacter,
    removeSkin: skin.removeSkin,
  };
}
