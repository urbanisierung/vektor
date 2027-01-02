/** What stays in the browser: settings, the farm, and pictures. Read back as if a stranger had written it. */
import {
  type BuildingId,
  BUILDINGS,
  CATCHES,
  CROP_IDS,
  CROPS,
  FINDS,
  hasBeds,
  isItem,
  type Item,
  PLACE,
  TOOL_IDS,
  TOOLS,
} from "./goods";
import { LETTERS } from "./letters";
import { PERSON_IDS, personOf } from "./people";
import { EDGE, outward } from "./shell";
import { Bond, emptyBeds, freshState, type Road, type State } from "./state";
import { LEGS } from "./tuning";
import { TRAITS, VILLAGES } from "./villages";

export interface Kept {
  sound: number;
  music: number;
  /** The lesson was seen to its end, or refused. */
  taught: boolean;
  farm: State | null;
}
const KEY = "slowacre";
const VERSION = 1;
export const fresh = (): Kept => ({ sound: 0.8, music: 0.6, taught: false, farm: null });

type Raw = Record<string, unknown>;
const object = (v: unknown): Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const num = (v: unknown, least: number, most: number, other: number, whole = true): number =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : other;
const key = <T extends object>(v: unknown, of: T): (keyof T & string) | null =>
  typeof v === "string" && Object.hasOwn(of, v) ? (v as keyof T & string) : null;
const MANY = 1e6;

function road(v: unknown): Road | null {
  const r = object(v);
  const place = key(r["place"], PLACE);
  const trait = key(r["trait"], TRAITS);
  if (!place || !trait) return null;
  const [a, b] = list(r["villages"], 2).map((n) => num(n, 0, VILLAGES[place].length - 1, 0));
  const { roads } = PLACE[place];
  return {
    place,
    trait,
    name: roads.find((n) => n === r["name"]) ?? roads[0]!,
    miles: num(r["miles"], 10, 40, 20),
    villages: [a ?? 0, b ?? 1],
    known: r["known"] === true,
  };
}

/** A farm that the rules can go on with, or null when it is none. */
export function parseFarm(v: unknown): State | null {
  const raw = object(v);
  const s = freshState(num(raw["seed"], 0, 2 ** 32, 1));
  s.roads = list(raw["roads"], LEGS).map(road).filter((r) => r !== null); // prettier-ignore
  if (s.roads.length === 0 || s.roads[0]!.place !== "marsh") return null;
  const last = s.roads.length === LEGS;
  s.forks = last ? [] : list(raw["forks"], 3).map(road).filter((r) => r !== null); // prettier-ignore
  if (!last && s.forks.length === 0) return null;
  // The last road leads to the coast, whatever has been written.
  if (last && s.roads.at(-1)!.place !== "coast") return null;
  if (s.roads.length === LEGS - 1 && s.forks[0]!.place !== "coast") return null;
  s.round = num(raw["round"], 0, 999, 0);
  s.day = num(raw["day"], 1, 99_999, 1);
  s.hour = num(raw["hour"], 6, 23, 6, false);
  s.miles = num(raw["miles"], 0, s.roads.at(-1)!.miles, 0, false);
  s.turn = num(raw["turn"], -1, s.forks.length - 1, -1);
  s.pace = num(raw["pace"], 0, 2, 2);
  s.resting = raw["resting"] === true;
  s.weather = (["clear", "rain", "mist"] as const).find((w) => w === raw["weather"]) ?? "clear";
  for (const k of ["tired", "thirst", "comfort"] as const) s[k] = num(raw[k], 0, 100, s[k], false);
  s.trust = num(raw["trust"], 0, MANY, 0, false);
  s.scratched = num(raw["scratched"], 0, 9, 0);
  s.sung = raw["sung"] === true;
  s.treat = num(raw["treat"], 0, 20, 0);
  s.barrel = num(raw["barrel"], 0, 120, 40);
  s.can = num(raw["can"], 0, 30, 0);
  for (const k of ["buttons", "boards", "hob", "eaten", "earned"] as const)
    s[k] = num(raw[k], 0, MANY, 0);
  s.walked = num(raw["walked"], 0, MANY, 0, false);
  for (const [id, n] of Object.entries(object(raw["bag"])))
    if (isItem(id) && num(n, 1, 9999, 0)) s.bag[id] = n as number;
  const [seeds, tools, friends] = [object(raw["seeds"]), object(raw["tools"]), object(raw["friends"])]; // prettier-ignore
  for (const c of CROP_IDS) s.seeds[c] = num(seeds[c], 0, 9999, 0);
  const crops = (some: unknown, most = CROP_IDS.length) => [...new Set(list(some, most).map((c) => key(c, CROPS)).filter((c) => c !== null))]; // prettier-ignore
  s.seen = [...new Set([...s.seen, ...crops(raw["seen"])])];
  s.here = crops(raw["here"]);
  s.pick = key(raw["pick"], CROPS) ?? s.pick;
  for (const t of TOOL_IDS) s.tools[t] = num(tools[t], 0, TOOLS[t].steps.length - 1, 0);

  const counts = new Map<BuildingId, number>();
  list(raw["plates"], s.plates.length).forEach((p, i) => {
    const { open, kind, beds, wait, ready } = object(p);
    const plate = s.plates[i]!;
    if (i < 3) return void (i === 2 && (plate.beds = readBeds(beds)));
    plate.open = open === true;
    const what = plate.open ? key(kind, BUILDINGS) : null;
    const n = what ? (counts.get(what) ?? 0) : 0;
    if (!what || n >= BUILDINGS[what].most) return;
    counts.set(what, n + 1);
    plate.kind = what;
    plate.beds = hasBeds(what) ? readBeds(beds) : [];
    plate.wait = num(wait, 0, 9, 0);
    plate.ready = num(ready, 0, 12, 0);
  });
  for (const id of PERSON_IDS) {
    const f = object(friends[id]);
    s.friends[id] = {
      bond: num(f["bond"], 0, Bond.guest, 0),
      scene: num(f["scene"], 0, personOf(id).scenes.length, 0),
      asked: f["asked"] === true,
      from: num(f["from"], 0, s.day + 9, 0),
      talked: num(f["talked"], 0, s.day, 0),
      said: num(f["said"], 0, MANY, 0),
    };
    // At home is who has a house: one, and nobody else in it.
    const berth = list(raw["berths"], s.berths.length).indexOf(id);
    if (berth >= 0) {
      s.berths[berth] = id;
      s.friends[id].bond = Bond.home;
    } else if (object(friends[id])["bond"] === Bond.home) s.friends[id].bond = Bond.guest;
  }
  s.chest = list(raw["chest"], s.roads.length).map((g, i) => {
    const { crop, find, catch: fish } = object(g);
    const [a, b] = [key(find, FINDS), key(fish, CATCHES)];
    const { place } = s.roads[i]!;
    return {
      crop: key(crop, CROPS),
      find: a && FINDS[a].place === place ? a : null,
      catch: b && CATCHES[b].place === place ? b : null,
    };
  });
  const mark = (spot: unknown): { x: number; z: number } | null => {
    const { x, z } = object(spot);
    const at = { x: num(x, -40, 40, NaN, false), z: num(z, -40, 40, NaN, false) };
    return outward(at.x, at.z) <= EDGE ? at : null;
  };
  s.itches = list(raw["itches"], 4).map(mark).filter((m) => m !== null); // prettier-ignore
  for (const f of list(raw["finds"], 9)) {
    const at = mark(f);
    const id = key(object(f)["id"], FINDS);
    if (at && id) s.finds.push({ ...at, id });
  }
  const me = mark(raw);
  if (me) Object.assign(s, me);
  s.next = num(raw["next"], 0, 2, 2);
  s.market = market(raw["market"], s);
  s.letter = LETTERS.find((l) => l.id === raw["letter"])?.id ?? "";
  const ids = new Set(LETTERS.map((l) => l.id));
  s.read = [...new Set(list(raw["read"], 999).filter((r): r is string => ids.has(r as string)))];
  s.found = [...new Set(list(raw["found"], 999).filter((f): f is Item => typeof f === "string" && isItem(f)))]; // prettier-ignore
  s.arrived = raw["arrived"] === true && last && s.miles >= s.roads.at(-1)!.miles;
  if (last && s.miles >= s.roads.at(-1)!.miles) s.arrived = true;
  return s;
}
function readBeds(v: unknown): State["plates"][number]["beds"] {
  const beds = emptyBeds();
  list(v, 12).forEach((b, i) => {
    const { crop, grown, wet } = object(b);
    const id = key(crop, CROPS);
    if (id) beds[i] = { crop: id, grown: num(grown, 0, CROPS[id].days, 0, false), wet: wet === true }; // prettier-ignore
  });
  return beds;
}
function market(v: unknown, s: State): State["market"] {
  const m = object(v);
  const place = key(m["place"], PLACE);
  if (!place || place !== s.roads.at(-1)!.place) return null;
  const o = object(m["order"]);
  const item = typeof o["item"] === "string" && isItem(o["item"]) ? o["item"] : null;
  const same = VILLAGES[place].flatMap((w) => w.wants).find((w) => w.item === item);
  return {
    place,
    village: num(m["village"], 0, VILLAGES[place].length - 1, 0),
    day: num(m["day"], s.day, s.day + 1, s.day),
    hour: num(m["hour"], 6, 20, 12),
    order: same ? { item: same.item, count: same.count, why: same.why, pays: num(o["pays"], 1, 2000, 20) } : null, // prettier-ignore
    seeds: [...new Set(list(m["seeds"], 12).map((c) => key(c, CROPS)).filter((c) => c !== null))], // prettier-ignore
    boards: num(m["boards"], 0, 9999, 0),
  };
}

export function parse(json: string | null): Kept {
  const out = fresh();
  let raw: Raw;
  try {
    raw = object(JSON.parse(json ?? "{}"));
  } catch {
    return out;
  }
  for (const k of ["sound", "music"] as const) out[k] = num(raw[k], 0, 1, out[k], false);
  out.taught = raw["taught"] === true;
  if (raw["version"] === VERSION) out.farm = parseFarm(raw["farm"]);
  return out;
}
export const write = (kept: Kept): string => JSON.stringify({ version: VERSION, ...kept });
export function load(): Kept {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return fresh();
  }
}
/** False when the browser refuses: then it says so in the settings. */
export function save(kept: Kept): boolean {
  try {
    localStorage.setItem(KEY, write(kept));
    return true;
  } catch {
    return false;
  }
}
