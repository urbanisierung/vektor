/** The rules for every prop of the packs, and a guess for those that are not known here yet. */
import type { Prop } from "@vektor/incidents";
import { SIDES, type Room } from "./room";
import { at, floor, on, type Rule, wall } from "./rules";
import { BACK_ROOMS } from "./where-back";
import { MACHINE_ROOMS } from "./where-ground";
import { FRONT_OF_HOUSE } from "./where-lobby";
import { UPSTAIRS } from "./where-upper";

export const WHERE: Readonly<Record<string, readonly Rule[]>> = {
  ...FRONT_OF_HOUSE,
  ...MACHINE_ROOMS,
  ...BACK_ROOMS,
  ...UPSTAIRS,
};

/** Heights of what hangs, by the size of a grown-up. */
const HEIGHT: Partial<Record<Prop["kind"], number>> = {
  postit: 1.5,
  whiteboard: 1.55,
  screen: 1.7,
};
const LIES: ReadonlySet<Prop["kind"]> = new Set(["thing", "food", "mug", "letter"]);

/** Paper to the walls, things to the tables, and what finds nothing lies on the floor. */
export function fallback({ kind }: Prop, room: Room): Rule[] {
  const walls = SIDES.map((side) => {
    const [from, , to] = room.wall(side).whole;
    return wall(side, (from + to) / 2, HEIGHT[kind] ?? 1.55, { give: (to - from) / 2 });
  });
  const { spots } = room.area;
  const tables = [
    ...spots.filter((s) => s.on === "table").map((s) => at(s.name, 0, 0, { give: 0.45 })),
    ...room.tables.map((name) => on(name, 0, 0, { give: 0.7 })),
  ];
  const [x, z] = room.middle;
  const down = floor(x, z, 0, { give: 12 });
  return LIES.has(kind) ? [...tables, down, ...walls] : [...walls, down, ...tables];
}
