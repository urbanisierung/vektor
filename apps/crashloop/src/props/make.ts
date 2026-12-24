/** The props where `layout.ts` once put them, with their bodies. Only for the worker, stills and tests. */
import { bodyOf, boxOf, furnishingBody } from "./bodies";
import { bounds } from "./geometry";
import { placesTable, sources } from "./place";
import type { Placed } from "./placed";
import { frameOf } from "./table";

let made: Placed[] | undefined;

/** A prop that the table does not know yet is left out: a test asks for `scripts/place.mjs` then. */
export function placeProps(): Placed[] {
  if (made) return made;
  const known = new Map(sources().map((s) => [s.prop.id, s]));
  made = placesTable().rows.flatMap(({ id, area, matrix, look = {}, furnishing }): Placed[] => {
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
