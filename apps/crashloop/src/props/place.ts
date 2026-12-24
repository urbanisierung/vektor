/** What the page needs of the props from the start: which there are, and where the solid ones stand. */
import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { roomOf } from "../building/plan";
import { Kind, type SolidBox } from "../building/solids";
import { PLACES } from "./places.gen";
import { read } from "./table";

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
export const placesTable = (): ReturnType<typeof read> => (table ??= read(PLACES));
/** Furniture and large things on the floor, for the walk. Makes no models. */
export const propSolids = (): SolidBox[] =>
  placesTable().stands.map(({ area, min, max, yaw }) => ({
    min,
    max,
    yaw,
    kind: Kind.machine,
    room: roomOf(area),
  }));
