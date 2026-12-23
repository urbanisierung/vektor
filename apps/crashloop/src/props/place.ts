/** The props where `layout.ts` once put them: reads its table and makes the bodies. */
import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { roomOf } from "../building/plan";
import { Kind, type SolidBox } from "../building/solids";
import { bodyOf, boxOf, furnishingBody } from "./bodies";
import { bounds } from "./geometry";
import type { Placed } from "./placed";
import { PLACES } from "./places.gen";
import { frameOf, read } from "./table";

export interface Source {
  prop: Prop;
  from?: string;
}
/** All props of the packs with the moment from which they are there. */
export const sources = (): Source[] =>
  PACKS.flatMap((pack) => [
    ...(pack.props ?? []).map((prop): Source => ({ prop })),
    ...pack.incidents.flatMap((i) => [
      ...(i.props ?? []).map((prop): Source => ({ prop, from: i.id })),
      ...i.problems.flatMap((p) =>
        (p.props ?? []).map((prop): Source => ({ prop, from: `${i.id}/${p.id}` })),
      ),
    ]),
  ]);

let table: ReturnType<typeof read> | undefined;
const once = (): ReturnType<typeof read> => (table ??= read(PLACES));
let made: Placed[] | undefined;

/** A prop that the table does not know yet is left out: a test asks for `scripts/place.mjs` then. */
export function placeProps(): Placed[] {
  if (made) return made;
  const known = new Map(sources().map((s) => [s.prop.id, s]));
  made = once().rows.flatMap(({ id, area, matrix, look = {}, furnishing }): Placed[] => {
    const source = known.get(id);
    if (!source && !furnishing) return [];
    const body = furnishing ? furnishingBody(furnishing) : bodyOf(source!.prop, look);
    return [
      {
        id,
        area,
        ...(source && { prop: source.prop }),
        ...(source?.from && { from: source.from }),
        ...(body.model && { model: body.model }),
        ...(body.flat && { flat: body.flat }),
        matrix,
        ...bounds(boxOf(frameOf(matrix), body)),
      },
    ];
  });
  return made;
}

/** Furniture and large things on the floor, for the walk. Makes no models. */
export const propSolids = (): SolidBox[] =>
  once().stands.map(({ area, min, max, yaw }) => ({
    min,
    max,
    yaw,
    kind: Kind.machine,
    room: roomOf(area),
  }));
