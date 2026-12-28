/** The world around the visitor: the museum, or one of the places that the lift goes to. There is only ever one. */
import type { Engine } from "@vektor/engine";

import { stops, type Stop } from "../art/hang";
import { createStream, type Stream } from "../art/stream";
import { createGallery, type Gallery } from "../build/gallery";
import { boxes, buildingBlocks } from "../build/solids";
import { Kit, RoomKit } from "../look/kit";
import { createTextures } from "../look/textures";
import { LIFT, roomAt, roomIndex, ROOMS } from "../plan";
import { type Air, AIRS } from "../play/sound";
import { type FloorId, floorOf, type PlaceId, RECIPES } from "./floors";
import { createLift, type Lift, liftDoor, liftWalls } from "./lift";
import { type Built, createTools } from "./place";

export interface World {
  readonly id: FloorId;
  readonly kit: Kit;
  readonly stream: Stream;
  readonly stops: readonly Stop[];
  readonly lift: Lift;
  /** For the walk: see `Sim.solids`. */
  readonly solids: Float32Array<ArrayBuffer>;
  readonly loop: number;
  /** Only in the museum. */
  readonly gallery: Gallery | null;
  /** Which of its parts a point lies in, as in `Stop.room`; -1 for none. */
  room(x: number, z: number): number;
  roomName(room: number): string;
  air(room: number): Air;
  bend: Built["bend"] | undefined;
  /** `focus`: the work that the visitor looks at closely. Returns whether the doors of the lift have begun to move. */
  update(dt: number, x: number, z: number, focus?: string): boolean;
}
const everywhere = (): boolean => true;
export interface Options {
  /** For quick stills, see `createGallery`. */
  texels?: number;
  only?: readonly string[];
}

export async function createWorld(
  engine: Engine,
  id: FloorId,
  options: Options,
  passable: (open: boolean) => void,
): Promise<World> {
  return id === "museum" ? museum(engine, options, passable) : place(engine, id, options, passable);
}

export const museumSolids = (): Float32Array<ArrayBuffer> =>
  boxes([...buildingBlocks(), liftDoor(LIFT)]);

async function museum(
  engine: Engine,
  options: Options,
  passable: (open: boolean) => void,
): Promise<World> {
  let lift: Lift | undefined;
  const gallery = await createGallery(engine, options, (kit) => {
    lift = createLift(kit, LIFT, kit.room("lift"), kit.room("foyer"), "museum", false, passable);
  });
  return {
    id: "museum",
    kit: gallery.kit,
    stream: gallery.stream,
    stops: stops(),
    lift: lift!,
    solids: museumSolids(),
    loop: 0,
    gallery,
    room: roomAt,
    roomName: (room) => ROOMS[room]!.name,
    air: (room) => AIRS[ROOMS[room]!.id],
    bend: undefined,
    update(dt, x, z, focus) {
      gallery.update(dt, x, z, roomAt(x, z), focus);
      const moved = lift!.update(dt, x, z);
      gallery.door(lift!.open > 0 || roomAt(x, z) === roomIndex("lift"));
      return moved;
    },
  };
}

async function place(
  engine: Engine,
  id: PlaceId,
  { texels }: Options,
  passable: (open: boolean) => void,
): Promise<World> {
  const recipe = await RECIPES[id]();
  const textures = await createTextures(engine, recipe.scans.length, texels, recipe.surfaces);
  const kit = new Kit(engine, recipe.surfaces);
  const stream = createStream(engine);
  const { environment } = engine;
  environment.rain = environment.wetness = 0;
  const built = await recipe.build(
    createTools(kit, stream, textures, recipe.scans, texels !== undefined && texels < 1024),
  );
  const all = new RoomKit(kit, -1);
  const lift = createLift(kit, built.lift, all, all, id, true, passable);
  kit.flush();
  const { name } = floorOf(id);
  return {
    id,
    kit,
    stream,
    stops: built.stops,
    lift,
    solids: boxes([...built.solids, ...liftWalls(built.lift), liftDoor(built.lift)]),
    loop: built.loop ?? 0,
    gallery: null,
    room: () => 0,
    roomName: () => name,
    air: () => built.air,
    bend: built.bend?.bind(built),
    update(dt, x, z, focus) {
      built.update(dt, x, z);
      stream.update(dt, x, z, everywhere, focus);
      return lift.update(dt, x, z);
    },
  };
}
