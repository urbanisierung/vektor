/** Finds a place for every prop: furniture first, then what is on it. Pure, the same every time. */
import type { Prop } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";
import { type AreaId, AREAS, roomOf } from "../building/plan";
import { Kind, type SolidBox } from "../building/solids";
import { bodyOf, furnishingBody } from "./bodies";
import type { Placed } from "./placed";
import { Room } from "./room";
import { floor, type Furnishing, type Rule } from "./rules";
import { STAGE } from "./stage";
import { fallback, WHERE } from "./where";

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

interface Job {
  id: string;
  rules: readonly Rule[];
  source?: Source;
  furnishing?: Furnishing;
}

export interface Layout {
  placed: Placed[];
  solids: SolidBox[];
  /** What stands or hangs where it should not, for the tests and the maker of the tables. */
  problems: string[];
  rooms: ReadonlyMap<AreaId, Room>;
}

/**
 * The first word of an order: furniture, then what stands on the floor, large things before small
 * ones.
 */
const turn = ({ furnishing, rules: [rule] }: Job): number =>
  rule?.on === "floor" ? (furnishing ? 0 : 1) : furnishing ? 2 : 3;

export function layout(all: readonly Source[]): Layout {
  const placed: Placed[] = [];
  const solids: SolidBox[] = [];
  const problems: string[] = [];
  const rooms = new Map<AreaId, Room>();
  for (const area of AREAS) {
    const room = new Room(area);
    rooms.set(area.id, room);
    const jobs: Job[] = [
      ...(STAGE[area.id] ?? []).map((furnishing) => ({
        id: `${area.id}/${furnishing.name}`,
        rules: [furnishing.rule],
        furnishing,
      })),
      ...all
        .filter((s) => s.prop.place === area.id)
        .map((source) => ({
          id: source.prop.id,
          rules: WHERE[source.prop.id] ?? [],
          source,
        })),
    ];
    const order = jobs
      .map((job) => ({ job, turn: turn(job) }))
      .toSorted((a, b) => a.turn - b.turn || size(b.job) - size(a.job));
    let open = false;
    for (const { job, turn: stage } of order) {
      if (stage > 1 && !open) {
        room.open();
        open = true;
      }
      const tries = [
        ...job.rules,
        ...(job.source ? fallback(job.source.prop, room) : []),
        ...(job.source ? [floor(room.middle[0], room.middle[1], 0, { give: 20 })] : []),
      ];
      const done = tries.some((rule, i) => {
        const body = job.source ? bodyOf(job.source.prop, rule) : furnishingBody(job.furnishing!);
        if (i === job.rules.length) problems.push(`${job.id} by guess: ${room.why}`);
        const found = room.place(job.id, body, rule, job.furnishing?.name);
        if (!found) return false;
        placed.push({
          id: job.id,
          area: area.id,
          ...(job.source && { prop: job.source.prop }),
          ...(job.source?.from && { from: job.source.from }),
          ...(body.model && { model: body.model }),
          ...(body.flat && { flat: body.flat }),
          ...found,
        });
        return true;
      });
      if (!done) problems.push(`${job.id}: ${room.why}`);
    }
    if (!open) room.open();
    problems.push(...room.problems.map((p) => `${area.id}: ${p}`));
    solids.push(
      ...room.standing.map(({ min, max, yaw }): SolidBox => ({
        min,
        max,
        yaw,
        kind: Kind.machine,
        room: roomOf(area.id),
      })),
    );
  }
  return { placed, solids, problems, rooms };
}
/** Large papers look for their place before the small ones do. */
const RANK: Readonly<Record<string, number>> = {
  whiteboard: 9,
  poster: 7,
  screen: 6,
  thing: 5,
  food: 5,
  sign: 4,
  letter: 3,
  mug: 2,
  sticker: 1,
  postit: 0,
};
const size = ({ source }: Job): number => (source ? (RANK[source.prop.kind] ?? 0) : 0);

let made: Layout | undefined;
const once = (): Layout => (made ??= layout(sources()));

export const placeProps = (): Placed[] => once().placed;
/** Furniture and large things on the floor, for the walk. */
export const propSolids = (): SolidBox[] => once().solids;
