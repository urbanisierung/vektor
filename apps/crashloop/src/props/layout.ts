/**
 * Finds a place for every prop: furniture first, then what is on it. Pure, the same every time, and slow:
 * `scripts/place.mjs` runs it once and writes `places.gen.ts`, which is all that the page reads.
 */
import { type AreaId, AREAS, areaOf } from "../building/plan";
import { bodyOf, furnishingBody, type Look, lookOf } from "./bodies";
import type { Source } from "./place";
import type { Placed } from "./placed";
import { Room } from "./room";
import { floor, type Furnishing, type Rule } from "./rules";
import { STAGE } from "./stage";
import type { Row, Stand } from "./table";
import { fallback, WHERE } from "./where";

export type Laid = Placed & Row;

interface Job {
  id: string;
  rules: readonly Rule[];
  source?: Source;
  furnishing?: Furnishing;
}

export interface Layout {
  placed: Laid[];
  stands: Stand[];
  /** What stands or hangs where it should not, for the tests and the maker of the tables. */
  problems: string[];
  /** Props whose rules found no place: they are where there was room. */
  guesses: string[];
  rooms: ReadonlyMap<AreaId, Room>;
}

/**
 * The first word of an order: furniture, then what stands on the floor, large things before small
 * ones.
 */
const turn = ({ furnishing, rules: [rule] }: Job): number =>
  rule?.on === "floor" ? (furnishing ? 0 : 1) : furnishing ? 2 : 3;

/** Whether a rule puts things on something and not against it. */
const lies = (rule: Rule, area: AreaId): boolean =>
  rule.on === "spot"
    ? areaOf(area).spots.find((s) => s.name === rule.spot)?.on === "table"
    : rule.on === "host" || rule.on === "drop" || (rule.on === "flank" && rule.flank === "top");

export function layout(all: readonly Source[], only?: readonly AreaId[]): Layout {
  const out: Layout & { rooms: Map<AreaId, Room> } = {
    placed: [],
    stands: [],
    problems: [],
    guesses: [],
    rooms: new Map(),
  };
  for (const area of AREAS) {
    if (only && !only.includes(area.id)) continue;
    const room = new Room(area);
    out.rooms.set(area.id, room);
    const jobs: Job[] = [
      ...(STAGE[area.id] ?? []).map((furnishing) => ({
        id: `${area.id}/${furnishing.name}`,
        rules: [furnishing.rule],
        furnishing,
      })),
      ...all
        .filter((s) => s.prop.place === area.id)
        .map((source) => ({ id: source.prop.id, rules: WHERE[source.prop.id] ?? [], source })),
    ];
    const order = jobs
      .map((job) => ({ job, turn: turn(job) }))
      .toSorted((a, b) => a.turn - b.turn || size(b.job) - size(a.job));
    let open = false;
    const homeless: [job: Job, why: string][] = [];
    for (const { job, turn: stage } of order) {
      if (stage > 1 && !open) {
        room.open();
        open = true;
      }
      const why = settle(room, job, job.rules, out);
      if (why !== null && job.source) homeless.push([job, why]);
      else if (why !== null) out.problems.push(`${job.id}: ${why}`);
    }
    if (!open) room.open();
    // Last, so that they take nobody's place.
    for (const [job, why] of homeless) {
      out.guesses.push(`${job.id}: ${why || "no rule"}`);
      const anywhere = floor(room.middle[0], room.middle[1], 0, { give: 20 });
      const guesses = [...fallback(job.source!.prop, room), anywhere];
      const still = settle(room, job, guesses, out);
      if (still !== null) out.problems.push(`${job.id}: ${still}`);
    }
    // Whoever got covered moves on.
    const read = new Set(jobs.filter((j) => j.source).map((j) => j.id));
    for (const id of room.hidden(read)) {
      if (!room.take(id)) continue;
      out.placed.splice(
        out.placed.findIndex((p) => p.id === id),
        1,
      );
      const job = jobs.find((j) => j.id === id)!;
      out.guesses.push(`${id}: hidden by what came later`);
      const why = settle(room, job, [...job.rules, ...fallback(job.source!.prop, room)], out);
      if (why !== null) out.problems.push(`${id}: ${why}`);
    }
    out.problems.push(...room.hidden(read).map((id) => `${id}: hidden by what came later`));
    out.problems.push(...room.problems.map((p) => `${area.id}: ${p}`));
    out.stands.push(...room.standing.map((s) => ({ area: area.id, ...s })));
  }
  return out;
}

/** Puts something where the first of the rules allows it, or says what is against all of them. */
function settle(
  room: Room,
  { id, source, furnishing }: Job,
  rules: readonly Rule[],
  out: Layout,
): string | null {
  const area = room.area.id;
  const whys: string[] = [];
  for (const rule of rules) {
    const look: Look = source ? lookOf(source.prop, rule, lies(rule, area)) : {};
    const scale = rule.scale;
    const body = source
      ? bodyOf(source.prop, look)
      : furnishingBody({ ...furnishing!, ...(scale && { scale }) });
    const found = room.place(id, body, rule, furnishing?.name);
    if (!found) {
      whys.push(room.why);
      continue;
    }
    out.placed.push({
      id,
      area,
      ...(source && { prop: source.prop, look }),
      ...(source?.from && { from: source.from }),
      ...(furnishing && {
        furnishing: {
          model: furnishing.model,
          ...(furnishing.text && { text: furnishing.text }),
          ...(furnishing.screen && { screen: furnishing.screen }),
          ...(scale && { scale }),
        },
      }),
      ...(body.model && { model: body.model }),
      ...(body.flat && { flat: body.flat }),
      ...found,
    });
    return null;
  }
  return whys.join(", ");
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
