/** The whole house: rooms, works, light. */
import type { Engine, ReflectionProbe, Rooms } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import { hangPaintings } from "../art/hang";
import { standScreens, standSculptures, PARTS } from "../art/stand";
import { createStream, type Stream } from "../art/stream";
import { Kit } from "../look/kit";
import { createTextures } from "../look/textures";
import { OPENINGS, roomIndex, roomOf, ROOMS, type RoomId } from "../plan";
import { type Aurora, buildAurora } from "../rooms/aurora";
import { buildCabinet } from "../rooms/cabinet";
import { buildEndless, type Endless } from "../rooms/endless";
import { buildFoyer } from "../rooms/foyer";
import { buildGold } from "../rooms/gold";
import { buildHall, VAULT_TOP } from "../rooms/hall";
import { buildJourney, type Journey, HOOD } from "../rooms/journey";
import { buildLong } from "../rooms/long";
import { buildOutside } from "../rooms/outside";
import { createHours, type Hours } from "./hours";
import { portals } from "./solids";

export interface Gallery {
  readonly kit: Kit;
  readonly stream: Stream;
  readonly hours: Hours;
  readonly rooms: Rooms;
  /** Null when their rooms were not built. */
  readonly aurora: Aurora | null;
  readonly journey: Journey | null;
  readonly endless: Endless | null;
  /** Whether one can look through the door of the lift. */
  door(open: boolean): void;
  /** The copper wave dances. */
  celebrate(): void;
  /** Once per frame, with the visitor's feet. Does not allocate. */
  update(dt: number, x: number, z: number, room: number, focus?: string): void;
}

/** What shiny things in a room reflect, from its middle. */
const probe = (id: RoomId, y = 1.8): ReflectionProbe => {
  const { min, max } = roomOf(id);
  return {
    position: [(min[0] + max[0]) / 2, y, (min[2] + max[2]) / 2],
    min,
    max: id === "hall" ? [max[0], VAULT_TOP, max[2]] : max,
  };
};
const PLAIN = {
  hall: buildHall,
  long: buildLong,
  cabinet: buildCabinet,
  gold: buildGold,
} as const;

const FOYER = roomIndex("foyer");
const HALL = roomIndex("hall");
const AURORA = roomIndex("aurora");
const JOURNEY = roomIndex("journey");
const ENDLESS = roomIndex("endless");
const SHAFT = OPENINGS.findIndex(({ between }) => between.includes("lift"));

/** `texels`: side of the painted textures; below 1024 the scans stay plain. `only`: the
 * rooms to build. For quick stills. */
export async function createGallery(
  engine: Engine,
  { texels, only }: { texels?: number; only?: readonly string[] } = {},
  /** Builds the lift. */
  lift?: (kit: Kit) => void,
): Promise<Gallery> {
  const wanted = (id: RoomId): boolean => !only || only.includes(id);
  const textures = await createTextures(engine, PARTS.length, texels);
  const kit = new Kit(engine);
  const stream = createStream(engine);
  await buildOutside(kit);
  await breathe();
  lift?.(kit);
  await breathe();
  const wave = wanted("foyer") ? buildFoyer(kit) : null;
  for (const id of ["hall", "long", "cabinet", "gold"] as const) {
    await breathe();
    if (wanted(id)) PLAIN[id](kit);
  }
  await breathe();
  const aurora = wanted("aurora") ? buildAurora(kit) : null;
  await breathe();
  const way = wanted("journey") ? buildJourney(kit) : null;
  await breathe();
  const lattice = wanted("endless") ? buildEndless(kit) : null;
  await Promise.all([
    way?.ready,
    hangPaintings(kit, stream, (p) => p.id !== "bierstadt" && wanted(p.room)),
    wanted("gold") && standScreens(kit, stream),
    standSculptures(kit, textures, wanted, texels !== undefined && texels < 1024),
  ]);
  kit.flush();
  const rooms = engine.setRooms(
    ROOMS.map(({ min, max }) => ({ min, max })),
    portals(),
  );
  engine.setReflectionProbes([
    probe("foyer", 2.2),
    { ...probe("hall", 2.4), position: [0, 2.4, -9] },
    probe("long"),
    probe("cabinet"),
    { ...probe("gold"), position: [18, 1.7, -22] },
    probe("aurora"),
    { ...probe("journey"), position: [0, 1.8, -29] },
  ]);
  engine.setLightVolume({ min: [-24.5, 0, -47], max: [26.5, VAULT_TOP, 15], smallest: 0.03 });
  // Every floor lies at the same height, so one mirror serves them all.
  engine.setMirror({ height: 0, min: [-24.75, -62], max: [48, 15.25] });
  const endless = lattice?.(rooms) ?? null;
  const hours = createHours(kit);
  const neighbours = ROOMS.map((_, i) =>
    ROOMS.map(
      (__, k) =>
        i === k ||
        portals().some(({ rooms: [a, b] }) => (a === i && b === k) || (a === k && b === i)),
    ),
  );
  let here = roomIndex("foyer");
  let hooded = true;
  const near = (room: number): boolean => neighbours[here]![room]!;
  return {
    kit,
    stream,
    hours,
    rooms,
    aurora,
    journey: way?.journey ?? null,
    endless,
    door(open) {
      rooms.open[SHAFT] = +open;
    },
    celebrate: () => wave?.celebrate(),
    update(dt, x, z, room, focus) {
      if (room >= 0) here = room;
      hours.update(dt);
      if (here === FOYER || here === HALL) wave?.update(dt, x, z);
      aurora?.update(dt, x, z, here === AURORA, near(AURORA) || near(JOURNEY));
      if (hooded !== (here === JOURNEY || here === AURORA)) {
        hooded = !hooded;
        kit.show(HOOD, hooded);
      }
      way?.journey.update(dt, x, z, here === JOURNEY);
      endless?.update(dt, x, z, here === ENDLESS, near(ENDLESS));
      stream.update(dt, x, z, near, focus);
    },
  };
}
