/** The whole picture: the room, the railway in it, its passengers, and what they set off. */
import { type Engine, isLean, ParticleKind } from "@vektor/engine";
import { breathe, coarsen, inTurn } from "@vektor/shell";
import { loadLayers } from "@vektor/shell/surfaces";
import type { Laid } from "../core/line";
import { ROOM } from "../core/room";
import type { Event, World } from "../core/world";
import { Kit } from "../look/kit";
import { SURFACES } from "../look/materials";
import { createBlocks } from "./blocks";
import { buildFurniture } from "./furniture";
import { createLight, type Light } from "./light";
import { buildRug } from "./rug";
import { createShed, type Shed } from "./shed";
import { buildShell } from "./shell";
import { createToys, type Toys } from "./toys";
import { createTrack } from "./track";
import { createTrains } from "./trains";

export interface Bedroom {
  readonly light: Light;
  readonly toys: Toys;
  readonly shed: Shed;
  /** Something has happened in the world. */
  show(event: Event): void;
  /** Click of a piece that has come to lie: `i` counts along the line. */
  onClick(x: number, y: number, z: number, i: number): void;
  update(dt: number): void;
}

export async function createBedroom(
  engine: Engine,
  world: World,
  texels?: number,
): Promise<Bedroom> {
  const { tier } = engine.context.quality;
  const lean = isLean(tier);
  coarsen(tier === "phone");
  await loadLayers(engine, SURFACES, texels ?? (lean ? 512 : 1024));
  const kit = new Kit(engine);
  buildShell(kit);
  await inTurn(() => buildFurniture(kit));
  await breathe();
  buildRug(kit, tier === "phone" ? 7 : lean ? 9 : 13, tier === "phone" ? 5 : lean ? 9 : 15);
  const track = await inTurn(() => createTrack(kit, world.net));
  const trains = await inTurn(() => createTrains(kit, world));
  const toys = await inTurn(() => createToys(kit, world));
  const blocks = await inTurn(() => createBlocks(kit, world.blocks));
  const shed = await inTurn(() => createShed(kit, world));
  const light = await inTurn(() => createLight(kit));
  coarsen(false);
  const { min, max } = ROOM;
  engine.setReflectionProbes([{ position: [0, 9, 3], min, max }]);
  // With the niche of the window.
  engine.setLightVolume({ min: [min[0], min[1], min[2] - 2.6], max, smallest: 0.02 });

  const strokes: (Laid | null)[] = [];
  let drawing = false;
  const rain = { left: 0 };
  const bedroom: Bedroom = {
    light,
    toys,
    shed,
    onClick() {},
    show(event) {
      if (event.kind === "laid") track.lay(event.edges, event.at.length > 0);
      else if (event.kind === "taken") track.lay([], false);
      else if (event.kind === "night") light.set(event.on);
      else if (event.kind === "giggle") toys.giggle(event.who);
      else if (event.kind === "arrive") {
        const p = world.riders.find((r) => r.who === event.who)!;
        if (p.pos[0]! < -11.4 && p.pos[1]! < 3) light.stars = 1;
        if (event.who === "frog" && p.pos[1]! > 6) {
          rain.left = 5;
          for (let i = 0; i < 10; i++) {
            const a = i * 0.628;
            engine.effects.emit(
              ParticleKind.splash,
              event.at[0]!,
              event.at[1]! + 0.2,
              event.at[2]!,
              Math.cos(a) * 2.2,
              5 + (i % 3),
              Math.sin(a) * 2.2,
              6,
            );
          }
        }
      }
    },
    update(dt) {
      strokes.length = 0;
      for (const stroke of world.strokes.values()) strokes.push(world.preview(stroke));
      if (strokes.length > 0 || drawing) track.draw(strokes);
      drawing = strokes.length > 0;
      track.update(dt, bedroom.onClick);
      trains.update(dt);
      toys.update(dt);
      blocks();
      shed.update(dt);
      light.update(dt, trains.lamps, world.trains.length);
      if (rain.left > 0) {
        rain.left -= dt;
        // It rains on the train, wherever that is.
        for (const { pos } of world.trains[0]?.bodies ?? [])
          engine.effects.emit(
            ParticleKind.splash,
            pos[0]! + (Math.random() - 0.5),
            pos[1]! + 3.2,
            pos[2]! + (Math.random() - 0.5),
            0,
            -1,
            0,
            30 * dt,
          );
      }
      kit.flush();
    },
  };
  return bedroom;
}
