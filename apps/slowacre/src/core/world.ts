/** The rules: a farm on a tortoise, day by day. Without a picture, sixty steps a second. */
import { Chance } from "./chance";
import {
  BOARD,
  type BuildingId,
  BUILDINGS,
  type CatchId,
  catchesOf,
  type CropId,
  CROP_IDS,
  CROPS,
  type DishId,
  DISHES,
  type FindId,
  FINDS,
  CATCHES,
  findsOf,
  FISH,
  hasBeds,
  HOUSE,
  type Item,
  ITEMS,
  PLACE,
  type Place,
  type ToolId,
  TOOLS,
} from "./goods";
import { leanOf, LEVEL, LOPSIDED } from "./lean";
import { type Letter, LETTERS } from "./letters";
import { type PersonId, PERSON_IDS, personOf, type Scene } from "./people";
import {
  BERTHS,
  EDGE,
  FIRST,
  HEARTH,
  LANDING,
  NAPE,
  outward,
  PERCH,
  PLATES,
  rim,
  type Spot,
} from "./shell";
import { type Bed, Bond, emptyBeds, freshState, type Gifts, type Road, type State } from "./state";
import {
  BARREL,
  CANS,
  CISTERN,
  DAWN,
  DUSK,
  FASTER,
  GROW,
  HOUR,
  HZ,
  LEGS,
  PACE,
  PAUSE,
  POST,
  ROADSIDE,
  SPEED,
  STOPS,
  THIRST,
  TIRED,
  TRUST,
  WALKS,
  YIELD,
} from "./tuning";
import { TRAIT_IDS, VILLAGES } from "./villages";

export type ThingKind =
  | "bed"
  | "barrel"
  | "hearth"
  | "door"
  | "plans"
  | "map"
  | "chest"
  | "bell"
  | "trough"
  | "basket"
  | "sign"
  | "shed"
  | "store"
  | "itch"
  | "find"
  | "person"
  | "edge";
export interface Thing extends Spot {
  kind: ThingKind;
  /** Plate and bed (plate * 12 + bed), place in a list, or which person. */
  n: number;
  reach: number;
}
export type What =
  | "sow"
  | "water"
  | "harvest"
  | "fill"
  | "dry"
  | "noseed"
  | "pick"
  | "scratch"
  | "sigh"
  | "pour"
  | "sing"
  | "cast"
  | "bite"
  | "slip"
  | "catch"
  | "open"
  | "gather"
  | "sell"
  | "buy"
  | "cook"
  | "eat"
  | "build"
  | "plate"
  | "village"
  | "leave"
  | "fork"
  | "rest"
  | "arrive"
  | "night"
  | "morning"
  | "give"
  | "gift"
  | "late";
/** Something to be seen or heard. Emptied by whoever shows the world. */
export interface Happening {
  what: What;
  n: number;
  x: number;
  z: number;
  /** An item, a crop, a person. */
  id: string;
}
export interface Walker extends Spot {
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Where they look, unit. */
  dx: number;
  dz: number;
  moving: boolean;
}
/** What somebody says, and what one can do about it. */
export interface Talk {
  who: PersonId;
  lines: readonly string[];
  want?: { items: readonly Item[]; count: number; say: string; have: Item | null };
  ask?: Scene["ask"];
  /** They need a house, and one can be built. */
  house?: boolean;
}
/** A line in the water. */
export interface Line {
  phase: "wait" | "bite" | "pull";
  ticks: number;
  /** Where the mark is, and the part in which one has to press: 0..1. */
  at: number;
  from: number;
  to: number;
  id: CatchId;
}

const walker = (x: number, z: number): Walker => ({ x, z, px: x, pz: z, dx: 0, dz: 1, moving: false }); // prettier-ignore
const clamp = (v: number, a = 0, b = 100): number => Math.min(b, Math.max(a, v));

/** Where things stand that are always there. */
export const HUT: Spot = { x: 0, z: 1.7 };
export const FIXED = {
  door: { x: 0, z: -1.5 },
  hearth: { x: 3.1, z: -2.3 },
  barrel: { x: -2.9, z: -1.1 },
  plans: { x: -3.3, z: -3.2 },
  map: { x: 0, z: 24.6 },
  chest: { x: 2.7, z: 22.3 },
  bell: { x: -2.7, z: 22.3 },
  trough: { x: 0, z: 29.6 },
} as const satisfies Readonly<Partial<Record<ThingKind, Spot>>>;
export const bedAt = (plate: number, bed: number): Spot => ({
  x: PLATES[plate]!.x + ((bed % 4) - 1.5) * 1.9,
  z: PLATES[plate]!.z + (Math.floor(bed / 4) - 1) * 2,
});
/** A house, and where its owner stands before it. */
export const houseAt = (berth: number): Spot => rim(BERTHS[berth]!, 0.885);
export const porchAt = (berth: number): Spot => rim(BERTHS[berth]!, 0.755);
/** What a building is to feet: circles around its middle. */
const SOLID: Readonly<Partial<Record<BuildingId, number>>> = {
  cistern: 2.5,
  pond: 2.7,
  shed: 2.3,
  stage: 2.6,
  loft: 2.2,
  teahouse: 2.6,
};

const rank = ({ when }: Letter): number =>
  when?.day ? 5 : when?.arrive ? 4 : when?.state || when?.plates ? 3 : when?.friend ? 2 : when?.leg || when?.round ? 1 : 0; // prettier-ignore
export class World {
  s: State;
  readonly input = { x: 0, z: 0, act: false };
  readonly me = walker(0, -4);
  readonly walkers: Record<PersonId, Walker>;
  /** `day`: one plays; `morning`: the letter lies there. */
  phase: "morning" | "day" = "morning";
  /** What the hand would do now. */
  aim: Thing | null = null;
  line: Line | null = null;
  readonly events: Happening[] = [];
  /** What the night has brought, for the morning. */
  news: string[] = [];
  /** The clock stands: for the lesson. */
  still = false;
  things: readonly Thing[] = [];
  private walls: { x: number; z: number; r: number }[] = [];
  private stale = true;
  private chance: Chance;
  private held = false;
  private cool = 0;
  private scratching = 0;
  tick = 0;

  constructor(from: State | number) {
    this.s = typeof from === "number" ? freshState(from) : from;
    this.chance = new Chance(this.s.seed + this.s.day * 7919);
    this.walkers = Object.fromEntries(PERSON_IDS.map((p) => [p, walker(LANDING.x - 3, LANDING.z)])) as Record<PersonId, Walker>; // prettier-ignore
    if (this.s.roads.length === 0) {
      this.s.roads.push(this.road("marsh", 17));
      this.fork();
      this.litter();
    }
    Object.assign(this.me, { x: this.s.x, z: this.s.z, px: this.s.x, pz: this.s.z });
    this.settle();
    if (this.s.hour > DAWN) this.phase = "day";
  }

  // ---- what can be read ----
  get onRoad(): Road {
    return this.s.roads.at(-1)!;
  }
  get place(): Place {
    return this.onRoad.place;
  }
  get leg(): number {
    return this.s.roads.length - 1;
  }
  get lean(): number {
    return leanOf(this.s);
  }
  get dusk(): number {
    return DUSK + (this.home("lucjan") ? 1 : 0);
  }
  get atFork(): boolean {
    return this.s.miles >= this.onRoad.miles;
  }
  /** She is putting one foot before the other right now. */
  get walking(): boolean {
    const { s } = this;
    return this.phase === "day" && this.speed(s.hour) > 0;
  }
  get barrelSize(): number {
    return BARREL + (this.has("cistern") ? CISTERN : 0);
  }
  get canSize(): number {
    return CANS[this.s.tools.can]!;
  }
  has(kind: BuildingId): boolean {
    return this.s.plates.some((p) => p.kind === kind);
  }
  home(id: PersonId): boolean {
    return this.s.friends[id].bond === Bond.home;
  }
  count(item: Item): number {
    return this.s.bag[item] ?? 0;
  }
  /** Trust that the next plate needs, null when all are open. */
  get nextPlate(): number | null {
    const open = this.s.plates.filter((p) => p.open).length - 3;
    return TRUST[open] ?? null;
  }
  get gifts(): Gifts {
    const { chest } = this.s;
    while (chest.length <= this.leg) chest.push({ crop: null, find: null, catch: null });
    return chest[this.leg]!;
  }
  /** Things in the chest. */
  get filled(): number {
    return this.s.chest.reduce(
      (n, g) => n + Number(!!g.crop) + Number(!!g.find) + Number(!!g.catch),
      0,
    );
  }
  mood(crop: CropId): "thrives" | "sulks" | "fine" {
    const { thrives, sulks } = CROPS[crop];
    return thrives === this.place ? "thrives" : sulks === this.place ? "sulks" : "fine";
  }

  // ---- a step ----
  step(): void {
    this.tick++;
    const { s, me } = this;
    me.px = me.x;
    me.pz = me.z;
    for (const id of PERSON_IDS) {
      const w = this.walkers[id];
      w.px = w.x;
      w.pz = w.z;
    }
    if (this.phase !== "day") return;
    if (this.stale) this.settle();
    this.walk();
    this.live();
    const pressed = this.input.act && !this.held;
    this.held = this.input.act;
    if (this.cool > 0) this.cool--;
    if (this.line) this.fish(pressed);
    else {
      this.aim = this.nearest();
      if (this.aim && this.input.act) this.act(this.aim, pressed);
      if (this.aim?.kind !== "itch" || !this.input.act) this.scratching = 0;
    }
    if (this.still) return;
    const dh = 1 / (HOUR * HZ);
    s.hour += dh;
    this.travel(dh, s.hour);
    if (s.hour >= this.dusk) {
      this.say("late");
      this.sleep();
    }
  }
  private walk(): void {
    const { me, input, s } = this;
    let { x, z } = input;
    const l = Math.hypot(x, z);
    me.moving = l > 0.05 && !this.line;
    if (!me.moving) return;
    if (l > 1) [x, z] = [x / l, z / l];
    const speed = (SPEED * (s.tools.boots ? FASTER : 1)) / HZ;
    me.dx = input.x / l;
    me.dz = input.z / l;
    me.x += x * speed;
    me.z += z * speed;
    const [fromX, fromZ] = [s.x, s.z];
    this.keepOut(me, 0.35);
    // Straight against something round one would stand for ever: a little to the side, and one slides past.
    if (Math.hypot(me.x - fromX, me.z - fromZ) < speed * Math.min(1, l) * 0.1) {
      me.x += me.dz * 0.02;
      me.z -= me.dx * 0.02;
    }
    s.x = me.x;
    s.z = me.z;
  }
  /** Out of walls, and not over the edge. */
  private keepOut(w: Walker, size: number): void {
    for (const c of this.walls) {
      const [dx, dz] = [w.x - c.x, w.z - c.z];
      const d = Math.hypot(dx, dz);
      const r = c.r + size;
      if (d >= r) continue;
      const k = r / (d || 1);
      w.x = c.x + (d ? dx : 1) * k;
      w.z = c.z + dz * k;
    }
    const e = outward(w.x, w.z) / EDGE;
    if (e > 1) {
      w.x /= e;
      w.z /= e;
    }
  }
  /** Where somebody would like to be at this hour. */
  private wish(id: PersonId, i: number): Spot {
    const { s } = this;
    const { bond } = s.friends[id];
    if (bond < Bond.home)
      return { x: LANDING.x - 3.4 - (i % 3), z: LANDING.z - 2.2 + (i % 4) * 1.4 };
    const berth = s.berths.indexOf(id);
    const porch = porchAt(Math.max(0, berth));
    const { hour } = s;
    if (hour < 9 || hour >= 21) return porch;
    if (hour >= 17.5 || (hour >= 12 && hour < 13)) {
      // Around the fire.
      const a = (i / PERSON_IDS.length) * Math.PI * 2;
      return { x: FIXED.hearth.x + Math.cos(a) * 2.1, z: FIXED.hearth.z - 0.7 + Math.sin(a) * 1.7 };
    }
    // From one open plate to the next, each at their own time.
    const open = PLATES.filter((_, k) => s.plates[k]!.open);
    const p = open[(i * 5 + Math.floor((hour + i * 0.37) / 2.2) + s.day) % open.length]!;
    const a = i * 2.4 + Math.floor(hour / 2);
    return { x: p.x + Math.cos(a) * 3.9, z: p.z + Math.sin(a) * 3.4 };
  }
  private live(): void {
    PERSON_IDS.forEach((id, i) => {
      if (!this.s.friends[id].bond) return;
      const w = this.walkers[id];
      const to = this.wish(id, i);
      const [dx, dz] = [to.x - w.x, to.z - w.z];
      const far = Math.hypot(dx, dz);
      // They stop for whoever comes to talk.
      const near = Math.hypot(this.me.x - w.x, this.me.z - w.z);
      w.moving = far > (w.moving ? 0.3 : 1.2) && near > 2.2;
      if (!w.moving) {
        if (near < 3.4) {
          w.dx = (this.me.x - w.x) / (near || 1);
          w.dz = (this.me.z - w.z) / (near || 1);
        }
        return;
      }
      const way = steer(w, to, this.walls);
      w.dx += (way.x - w.dx) * 0.12;
      w.dz += (way.z - w.dz) * 0.12;
      const speed = 1.7 / HZ;
      w.x += way.x * speed;
      w.z += way.z * speed;
      this.keepOut(w, 0.3);
    });
  }

  // ---- her way ----
  private speed(hour: number): number {
    const { s } = this;
    if (hour < WALKS[0] || hour >= WALKS[1] || s.resting || s.market || this.atFork || s.arrived)
      return 0;
    return (
      PACE[s.pace]! *
      (this.home("marguerite") ? 1.1 : 1) *
      (s.thirst > 85 ? 0.6 : 1) *
      // At the coast she cannot be held back.
      (this.leg === LEGS - 1 ? 1.15 : 1)
    );
  }
  private travel(dh: number, hour: number): void {
    const { s } = this;
    const { trait, miles, place } = this.onRoad;
    if (s.market && (s.day > s.market.day || (s.day === s.market.day && hour >= s.market.hour))) {
      s.market = null;
      this.stale = true;
      this.say("leave");
    }
    const step = this.speed(hour) * dh;
    if (step > 0) {
      const before = s.miles;
      s.miles = Math.min(miles, s.miles + step);
      s.walked += s.miles - before;
      s.tired = clamp(s.tired + step * TIRED.mile * (trait === "steep" ? TIRED.steep : 1));
      if (s.next < 2 && s.miles >= STOPS[s.next]! * miles) this.arriveAt(s.next++, hour);
      if (s.miles >= miles) this.end();
    } else {
      const night = hour >= WALKS[1] || hour < WALKS[0];
      s.tired = clamp(
        s.tired - dh * (night ? TIRED.night : TIRED.stand) * (trait === "grass" ? 1.5 : 1),
      );
    }
    s.thirst = clamp(
      s.thirst + dh * THIRST.hour * PLACE[place].dry * (trait === "dry" ? THIRST.dry : 1),
    );
    if (place === "lake") s.thirst = clamp(s.thirst - dh * 6);
    if (!s.resting && s.tired > TIRED.stops) {
      s.resting = true;
      this.say("rest");
    } else if (s.resting && s.tired < TIRED.goes) s.resting = false;
  }
  private arriveAt(n: number, hour: number): void {
    const { s, chance } = this;
    const { place, villages } = this.onRoad;
    const village = villages[n]!;
    const { wants } = VILLAGES[place][village]!;
    const { item, count, why } = wants[(s.round + s.day) % wants.length]!;
    const here = CROP_IDS.filter((c) => CROPS[c].thrives === place);
    // What will like the next country, if one knows which it is.
    const other = chance.some(CROP_IDS.filter((c) => CROPS[c].thrives !== place), 4); // prettier-ignore
    s.market = {
      place,
      village,
      day: s.day + 1,
      hour: hour > 15 ? 16 : 12,
      order: { item, count, why, pays: Math.round(ITEMS[item].price * count * 1.9 + 14) },
      seeds: [...here, ...other],
      boards: 14 + 2 * s.round,
    };
    for (const c of s.market.seeds) if (!s.seen.includes(c)) s.seen.push(c);
    s.thirst = clamp(s.thirst - 35);
    // Somebody tells about one of the roads ahead.
    const unknown = s.forks.filter((f) => !f.known);
    if (unknown.length) unknown[chance.below(unknown.length)]!.known = true;
    // One of those who live here has packed a bag.
    const come = PERSON_IDS.find((p) => personOf(p).from === place && !s.friends[p].bond);
    if (come) {
      s.friends[come].bond = Bond.new;
      const w = this.walkers[come];
      Object.assign(w, { x: LANDING.x - 2, z: LANDING.z, px: LANDING.x - 2, pz: LANDING.z });
    }
    this.stale = true;
    this.say("village", village);
  }
  private end(): void {
    const { s } = this;
    if (this.leg === LEGS - 1) {
      s.arrived = true;
      this.say("arrive");
    } else this.say("fork");
  }
  private road(place: Place, miles = 0): Road {
    const { chance } = this;
    const { roads } = PLACE[place];
    const some = chance.some([0, 1, 2], 2) as [number, number];
    let trait = TRAIT_IDS[chance.below(TRAIT_IDS.length)]!;
    if (place === "lake" && (trait === "dry" || trait === "steep")) trait = "soft";
    if (place === "canyon" && trait === "wet") trait = "finds";
    return {
      place,
      name: roads[chance.below(roads.length)]!,
      miles: miles || 19 + chance.below(7),
      trait,
      villages: some,
      known: false,
    };
  }
  /** The roads that part at the end of this one. */
  private fork(): void {
    const { s, chance } = this;
    s.turn = -1;
    s.next = 0;
    s.forks = [];
    if (this.leg >= LEGS - 1) return;
    if (this.leg === LEGS - 2) {
      s.forks = [this.road("coast", 18)];
      s.turn = 0;
    } else {
      const been = new Set(s.roads.map((r) => r.place));
      const middle = (["birch", "canyon", "snow", "lake"] as const).filter((p) => p !== this.place);
      const news = chance.some(middle.filter((p) => !been.has(p)), 2); // prettier-ignore
      const rest = chance.some(middle.filter((p) => !news.includes(p)), 2 - news.length); // prettier-ignore
      s.forks = [...news, ...rest].map((p) => this.road(p));
      if (s.round > 0) {
        const third = middle.find((p) => !s.forks.some((f) => f.place === p));
        if (third) s.forks.push(this.road(third));
      }
    }
    if (this.home("marguerite")) for (const f of s.forks) f.known = true;
  }

  // ---- hands ----
  private near(kind: ThingKind, within = 4.5): boolean {
    return this.things.some(
      (t) => t.kind === kind && Math.hypot(t.x - this.me.x, t.z - this.me.z) < within,
    );
  }
  private useful(t: Thing): boolean {
    const { s } = this;
    if (t.kind !== "bed") return true;
    const { crop, grown, wet } = this.bed(t.n);
    if (!crop) return s.seeds[s.pick] > 0;
    return grown >= CROPS[crop].days || !wet;
  }
  bed(n: number): Bed {
    return this.s.plates[Math.floor(n / 12)]!.beds[n % 12]!;
  }
  private nearest(): Thing | null {
    const { me } = this;
    const [x, z] = [me.x + me.dx * 0.55, me.z + me.dz * 0.55];
    let best: Thing | null = null;
    let least = Infinity;
    for (const t of this.things) {
      const d = Math.hypot(t.x - x, t.z - z);
      const score = d / t.reach;
      if (score < 1 && score < least && this.useful(t)) [best, least] = [t, score];
    }
    PERSON_IDS.forEach((id, n) => {
      if (!this.s.friends[id].bond) return;
      const w = this.walkers[id];
      const d = Math.hypot(w.x - x, w.z - z) / 1.7;
      if (d < 1 && d * 0.8 < least) {
        this.person.x = w.x;
        this.person.z = w.z;
        this.person.n = n;
        [best, least] = [this.person, d * 0.8];
      }
    });
    return best;
  }
  private readonly person: { -readonly [K in keyof Thing]: Thing[K] } = {
    kind: "person",
    n: 0,
    x: 0,
    z: 0,
    reach: 1.7,
  };

  private act(t: Thing, pressed: boolean): void {
    const { s } = this;
    if (t.kind === "bed") {
      if (this.cool > 0) return;
      this.cool = 13;
      this.tend(t);
      return;
    }
    if (t.kind === "itch") {
      if (this.scratching % 20 === 0) this.say("scratch", 0, t);
      if (++this.scratching < (s.tools.broom ? 55 : 110)) return;
      this.scratching = 0;
      s.itches.splice(t.n, 1);
      s.scratched++;
      this.stale = true;
      this.held = true;
      this.say("sigh", s.itches.length, t);
      return;
    }
    if (!pressed) return;
    switch (t.kind) {
      case "find": {
        const { id } = s.finds[t.n]!;
        s.finds.splice(t.n, 1);
        this.gain(id);
        this.stale = true;
        this.say("pick", 1, t, id);
        break;
      }
      case "barrel": {
        const want = Math.min(this.canSize - s.can, s.barrel);
        s.can += want;
        s.barrel -= want;
        this.say(want > 0 ? "fill" : s.can < this.canSize ? "dry" : "fill", want, t);
        break;
      }
      case "store": {
        const plate = s.plates[t.n]!;
        const id = plate.kind === "hives" ? "honey" : plate.kind === "pond" ? "egg" : "quince";
        this.gain(id, plate.ready);
        this.say("gather", plate.ready, t, id);
        plate.ready = 0;
        this.stale = true;
        break;
      }
      case "trough":
        if (s.can > 0 && s.thirst > 4) this.pour(t);
        else this.say("open", 0, t, "trough");
        break;
      case "bell":
        this.sing();
        break;
      case "edge":
        this.cast();
        break;
      case "person":
        this.say("open", t.n, t, "person");
        break;
      default:
        this.say("open", t.n, t, t.kind);
    }
  }
  private tend(t: Thing): void {
    const { s } = this;
    const bed = this.bed(t.n);
    if (!bed.crop) {
      const { pick } = s;
      s.seeds[pick]--;
      bed.crop = pick;
      bed.grown = 0;
      // Rain does it by itself.
      bed.wet = s.weather === "rain";
      this.say("sow", t.n, t, pick);
      return;
    }
    const crop = CROPS[bed.crop];
    if (bed.grown >= crop.days) {
      const id = bed.crop;
      const mood = s.plates[Math.floor(t.n / 12)]!.kind === "glass" && this.mood(id) === "sulks" ? "fine" : this.mood(id); // prettier-ignore
      this.gain(id, YIELD[mood]);
      if (mood === "thrives" && !s.here.includes(id)) s.here.push(id);
      if (crop.again) bed.grown = crop.days - crop.again;
      else Object.assign(bed, { crop: null, grown: 0, wet: false });
      this.say("harvest", YIELD[mood], t, id);
      return;
    }
    if (s.can <= 0) {
      this.say("dry", 0, t);
      this.cool = 60;
      return;
    }
    this.soak(t.n);
    if (s.tools.can > 1) {
      const next = t.n % 12 === 11 ? -1 : t.n + 1;
      const other = next < 0 ? null : this.bed(next);
      if (other?.crop && !other.wet && other.grown < CROPS[other.crop].days && s.can > 0)
        this.soak(next);
    }
  }
  private soak(n: number): void {
    this.s.can--;
    this.bed(n).wet = true;
    this.say("water", n, bedAt(Math.floor(n / 12), n % 12));
  }
  private pour(t: Spot): void {
    const { s } = this;
    const used = Math.min(s.can, Math.ceil(s.thirst / THIRST.can));
    s.can -= used;
    s.thirst = clamp(s.thirst - used * THIRST.can);
    this.say("pour", used, t);
  }
  sing(): void {
    const { s } = this;
    if (s.sung) return this.say("open", 0, FIXED.bell, "sung");
    s.sung = true;
    this.say("sing", 0, FIXED.bell);
  }
  private cast(): void {
    const { s, chance } = this;
    const all = catchesOf(this.place);
    const luck = chance.next();
    const odd = s.tools.line ? 0.2 : 0.1;
    const id = all[luck < odd ? 2 : luck < 0.42 ? 1 : 0]!;
    const quick = (s.tools.line ? 0.6 : 1) * (this.home("ottoline") ? 0.75 : 1);
    this.line = {
      phase: "wait",
      ticks: Math.round((90 + chance.next() * 200) * quick),
      at: 0,
      from: 0,
      to: 0,
      id,
    };
    this.say("cast", 0, this.me);
  }
  private fish(pressed: boolean): void {
    const { line, chance } = this;
    if (!line) return;
    line.ticks--;
    if (line.phase === "wait") {
      // Pressed too early, one pulls the line in again.
      if (pressed) this.line = null;
      else if (line.ticks <= 0) {
        line.phase = "bite";
        line.ticks = 75;
        this.say("bite", 0, this.me);
      }
    } else if (line.phase === "bite") {
      if (pressed) {
        line.phase = "pull";
        line.ticks = 60 * 8;
        const wide = line.id === catchesOf(this.place)[2] ? 0.17 : 0.27;
        line.from = 0.15 + chance.next() * (0.7 - wide);
        line.to = line.from + wide;
      } else if (line.ticks <= 0) this.slip();
    } else {
      const t = ((60 * 8 - line.ticks) / 84) % 2;
      line.at = t < 1 ? t : 2 - t;
      if (pressed) {
        if (line.at >= line.from && line.at <= line.to) {
          this.gain(line.id);
          this.say("catch", 1, this.me, line.id);
          this.line = null;
        } else this.slip();
      } else if (line.ticks <= 0) this.slip();
    }
  }
  private slip(): void {
    this.line = null;
    this.say("slip", 0, this.me);
  }
  private gain(id: Item, n = 1): void {
    if (n <= 0) return;
    this.s.bag[id] = this.count(id) + n;
    if (!this.s.found.includes(id)) this.s.found.push(id);
  }
  private take(id: Item, n: number): boolean {
    const have = this.count(id);
    if (have < n) return false;
    if (have === n) delete this.s.bag[id];
    else this.s.bag[id] = have - n;
    return true;
  }
  private pay(buttons: number, boards = 0): boolean {
    const { s } = this;
    if (s.buttons < buttons || s.boards < boards) return false;
    s.buttons -= buttons;
    s.boards -= boards;
    return true;
  }
  private say(what: What, n = 0, at: Spot = this.me, id = ""): void {
    this.events.push({ what, n, x: at.x, z: at.z, id });
  }

  // ---- at the basket ----
  /** What one gets for one of them now. */
  priceOf(item: Item): number {
    const { s } = this;
    let k = s.market ? (this.onRoad.trait === "fair" ? 1.25 : 1) : ROADSIDE;
    if (s.market && this.has("teahouse")) k += 0.2;
    if (this.has("loft") && !(item in DISHES)) k += 0.33;
    if (this.home("rusk") && item in DISHES) k += 0.25;
    // Things from here are nothing special here.
    const from = (FINDS as Partial<Record<Item, { place: Place }>>)[item]?.place ?? (CATCHES as Partial<Record<Item, { place: Place }>>)[item]?.place; // prettier-ignore
    if (from) k *= from === this.place ? 0.8 : 1.3;
    return Math.max(1, Math.round(ITEMS[item].price * k));
  }
  sell(item: Item, n = 1): boolean {
    if (!this.near("basket")) return false;
    const price = this.priceOf(item) * n;
    if (!this.take(item, n)) return false;
    this.earn(price);
    this.say("sell", n, LANDING, item);
    return true;
  }
  private earn(n: number): void {
    this.s.buttons += n;
    this.s.earned += n;
  }
  seedPrice(crop: CropId): number {
    const { market } = this.s;
    return Math.ceil(CROPS[crop].seed * (market?.seeds.includes(crop) ? 1 : POST));
  }
  buySeeds(crop: CropId, n = 1): boolean {
    const { s } = this;
    if (!this.near("basket") || !s.seen.includes(crop)) return false;
    if (!this.pay(this.seedPrice(crop) * n)) return false;
    s.seeds[crop] += n;
    this.say("buy", n, LANDING, crop);
    return true;
  }
  get boardPrice(): number {
    return this.s.market ? BOARD : BOARD + 5;
  }
  buyBoards(n = 1): boolean {
    const { s } = this;
    if (!this.near("basket") || (s.market && s.market.boards < n)) return false;
    if (!this.pay(this.boardPrice * n)) return false;
    if (s.market) s.market.boards -= n;
    s.boards += n;
    this.say("buy", n, LANDING, "boards");
    return true;
  }
  deliver(): boolean {
    const order = this.s.market?.order;
    if (!order || !this.near("basket") || !this.take(order.item, order.count)) return false;
    this.earn(order.pays);
    this.s.boards += 3;
    this.s.trust += 1;
    this.s.market!.order = null;
    this.say("gift", order.pays, LANDING, order.item);
    return true;
  }

  // ---- at the hearth ----
  /** Which things a dish would use, null when some are missing. */
  uses(dish: DishId): [Item, number][] | null {
    const out: [Item, number][] = [];
    for (const [what, n] of DISHES[dish].from) {
      const item = what === "fish" ? FISH.find((f) => this.count(f) >= n) : what;
      if (!item || this.count(item) < n) return null;
      out.push([item, n]);
    }
    return out;
  }
  cook(dish: DishId): boolean {
    const uses = this.near("hearth") && this.uses(dish);
    if (!uses) return false;
    for (const [item, n] of uses) this.take(item, n);
    this.gain(dish);
    this.say("cook", 1, FIXED.hearth, dish);
    return true;
  }
  /** Something for Marrow: she takes one thing a day seriously. */
  feed(item: Item): boolean {
    if (!this.near("trough") || !this.take(item, 1)) return false;
    const treat = item in DISHES ? DISHES[item as DishId].treat : 2;
    this.s.treat = Math.max(this.s.treat, treat);
    this.s.eaten++;
    this.say("eat", treat, FIXED.trough, item);
    return true;
  }

  // ---- plans ----
  costOf(kind: BuildingId | "house"): { buttons: number; boards: number } {
    const { s } = this;
    const { buttons, boards } = kind === "house" ? HOUSE : BUILDINGS[kind];
    // One more field, one more house: a bit dearer each time.
    const more =
      kind === "field"
        ? 0.9 * (s.plates.filter((p) => p.kind === "field").length - 1)
        : kind === "house"
          ? 0.4 * s.berths.filter(Boolean).length
          : 0;
    return {
      buttons: Math.round((buttons * (1 + more)) / 5) * 5,
      boards: this.home("thistle") ? Math.ceil(boards / 2) : boards,
    };
  }
  canBuild(kind: BuildingId): boolean {
    return this.s.plates.filter((p) => p.kind === kind).length < BUILDINGS[kind].most;
  }
  build(plate: number, kind: BuildingId): boolean {
    const p = this.s.plates[plate];
    if (!p?.open || p.kind || plate === NAPE || plate === HEARTH || !this.canBuild(kind))
      return false;
    if (!this.near("plans") && !this.near("sign")) return false;
    const cost = this.costOf(kind);
    if (!this.pay(cost.buttons, cost.boards)) return false;
    Object.assign(p, { kind, beds: hasBeds(kind) ? emptyBeds() : [], wait: 2, ready: 0 });
    this.stale = true;
    this.say("build", plate, PLATES[plate]!, kind);
    return true;
  }
  /** Half of it comes back, and what grew there goes into the bag as seed. */
  clear(plate: number): boolean {
    const p = this.s.plates[plate];
    if (!p?.kind || plate <= FIRST) return false;
    const { buttons, boards } = BUILDINGS[p.kind];
    this.s.buttons += Math.round(buttons / 2);
    this.s.boards += Math.floor(boards / 2);
    for (const b of p.beds) if (b.crop) this.s.seeds[b.crop]++;
    Object.assign(p, { kind: null, beds: [], wait: 0, ready: 0 });
    this.stale = true;
    this.say("build", plate, PLATES[plate]!, "");
    return true;
  }
  house(id: PersonId, berth: number): boolean {
    const { s } = this;
    if (s.friends[id].bond !== Bond.guest || s.berths[berth] !== null) return false;
    const cost = this.costOf("house");
    if (!this.pay(cost.buttons, cost.boards)) return false;
    s.berths[berth] = id;
    Object.assign(s.friends[id], { bond: Bond.home, from: s.day + 1 });
    s.trust += 2;
    if (id === "marguerite") for (const f of s.forks) f.known = true;
    this.stale = true;
    this.say("build", berth, houseAt(berth), id);
    return true;
  }
  toolCost(tool: ToolId): { buttons: number; boards: number } | null {
    const next = TOOLS[tool].steps[this.s.tools[tool] + 1];
    if (!next) return null;
    const k = this.home("dorrit") ? 0.5 : 1;
    return { buttons: Math.round(next.buttons * k), boards: Math.ceil(next.boards * k) };
  }
  improve(tool: ToolId): boolean {
    const cost = this.toolCost(tool);
    if (!cost || !this.near("shed", 6) || !this.pay(cost.buttons, cost.boards)) return false;
    this.s.tools[tool]++;
    this.say("build", 0, this.me, tool);
    return true;
  }

  // ---- at the Nape ----
  choose(turn: number): boolean {
    if (!this.s.forks[turn] || !this.near("map") || this.leg >= LEGS - 2) return false;
    this.s.turn = turn;
    return true;
  }
  setPace(pace: number): boolean {
    if (!this.near("map") || !(pace in PACE)) return false;
    this.s.pace = pace;
    return true;
  }
  /** What could go into the chest now, for the place that she is in. */
  gives(): { crop: CropId[]; find: FindId[]; catch: CatchId[] } {
    const { s } = this;
    return {
      crop: s.here.filter((c) => this.count(c) > 0),
      find: findsOf(this.place).filter((f) => this.count(f) > 0),
      catch: catchesOf(this.place).filter((f) => this.count(f) > 0),
    };
  }
  keep(kind: keyof Gifts, item: Item): boolean {
    const { gifts } = this;
    const can = this.gives()[kind] as Item[];
    if (gifts[kind] || !this.near("chest") || !can.includes(item) || !this.take(item, 1))
      return false;
    Object.assign(gifts, { [kind]: item });
    this.s.trust += 1.5;
    this.say("gift", this.filled, FIXED.chest, item);
    return true;
  }

  // ---- people ----
  scene(id: PersonId): Scene | null {
    const { bond, scene, from } = this.s.friends[id];
    if (bond !== Bond.home || this.s.day < from) return null;
    return personOf(id).scenes[scene] ?? null;
  }
  /** Somebody has something to say that they have not said yet, or waits for something that is there. */
  hasNews(id: PersonId): boolean {
    const f = this.s.friends[id];
    if (f.bond === Bond.new) return true;
    const scene = this.scene(id);
    if (!scene) return false;
    return !f.asked || this.wanted(scene) !== null;
  }
  private wanted(scene: Scene): Item | null {
    const { want } = scene;
    // The cheapest that will do.
    const fit = want?.items.filter((i) => this.count(i) >= want.count) ?? [];
    return fit.toSorted((a, b) => ITEMS[a].price - ITEMS[b].price)[0] ?? null;
  }
  talk(id: PersonId): Talk {
    const { s } = this;
    const f = s.friends[id];
    const person = personOf(id);
    f.talked = s.day;
    if (f.bond === Bond.new) {
      f.bond = Bond.guest;
      return { who: id, lines: person.meet, house: true };
    }
    if (f.bond === Bond.guest) return { who: id, lines: [this.chat(id)], house: true };
    const scene = this.scene(id);
    if (!scene) return { who: id, lines: [this.chat(id)] };
    const { want, ask } = scene;
    if (want) {
      const talk: Talk = {
        who: id,
        lines: f.asked ? scene.say.slice(-1) : scene.say,
        want: {
          items: want.items,
          count: want.count,
          say: want.any ?? `${want.count} ${ITEMS[want.items[0]!].name}`,
          have: this.wanted(scene),
        },
      };
      f.asked = true;
      return talk;
    }
    if (ask) return { who: id, lines: scene.say, ask };
    this.advance(id);
    return { who: id, lines: scene.say };
  }
  /** Brings what was asked for. What is said to it, or null. */
  give(id: PersonId): readonly string[] | null {
    const scene = this.scene(id);
    const item = scene && this.wanted(scene);
    if (!scene?.want || !item || !this.take(item, scene.want.count)) return null;
    this.say("give", scene.want.count, this.walkers[id], item);
    this.advance(id);
    return scene.thanks ?? [];
  }
  answer(id: PersonId, n: number): string | null {
    const reply = this.scene(id)?.ask?.[n]?.[1];
    if (!reply) return null;
    this.advance(id);
    return reply;
  }
  private advance(id: PersonId): void {
    const { s } = this;
    const f = s.friends[id];
    f.scene++;
    f.asked = false;
    f.from = s.day + PAUSE;
    s.trust += 2;
    s.boards += 1;
  }
  /** Something for in between. Nobody speaks of somebody who is not there. */
  private chat(id: PersonId): string {
    const { s } = this;
    const f = s.friends[id];
    const { chat, there } = personOf(id);
    const here = there[this.place];
    const known = chat.filter((c) => this.known(c, id));
    if (here && f.said % 3 === 0 && this.known(here, id)) {
      f.said++;
      return here;
    }
    return known[f.said++ % known.length]!;
  }
  private known(line: string, by: PersonId): boolean {
    const names: readonly (readonly [RegExp, PersonId])[] = [
      [/Ottoline/, "ottoline"],
      [/Nettie/, "nettie"],
      [/Vole/, "casimir"],
      [/goat|mayor/i, "thistle"],
      [/Ismene/, "ismene"],
      [/Dorrit/, "dorrit"],
      [/Halloran/, "halloran"],
      [/Marguerite/, "marguerite"],
      [/Lucjan/, "lucjan"],
      [/Rusk/, "rusk"],
    ];
    if (/duck/i.test(line) && by !== "thistle" && !this.has("pond")) return false;
    return names.every(([name, id]) => id === by || !name.test(line) || this.home(id));
  }
  /** Stories that have come to their end. */
  get told(): number {
    return PERSON_IDS.filter((p) => this.s.friends[p].scene >= personOf(p).scenes.length).length;
  }

  // ---- the night ----
  /** To bed, whatever the hour. She walks on as long as there is day. */
  sleep(): void {
    const { s } = this;
    this.line = null;
    this.aim = null;
    for (; s.hour < 24; s.hour += 0.1) this.travel(0.1, s.hour);
    this.say("night");
    for (let h = 0; h < DAWN; h += 0.25) this.travel(0.25, h);
    this.news = [];
    this.feel();
    this.grow();
    s.day++;
    s.hour = DAWN;
    this.chance = new Chance(s.seed + s.day * 7919 + s.round);
    if (this.atFork && s.turn >= 0 && !s.arrived) this.turnOff();
    this.dawn();
    Object.assign(this.me, { x: 0, z: -4, px: 0, pz: -4, dx: 0, dz: -1, moving: false });
    s.x = 0;
    s.z = -4;
    this.phase = "morning";
    this.settle();
    this.say("morning");
  }
  /** What the day was to her. */
  private feel(): void {
    const { s } = this;
    const { trait } = this.onRoad;
    const lean = Math.abs(this.lean);
    const care = trait === "hard" ? 1.5 : 1;
    let song = s.sung ? 9 * (this.has("stage") ? 2 : 1) : 0;
    if (this.home("halloran")) song = Math.max(song, 5) + 3;
    const goal =
      36 +
      Math.min(3, s.scratched) * 7 * care -
      s.itches.length * 3 +
      song * care +
      s.treat +
      (this.has("moss") ? 11 : 0) +
      (trait === "soft" ? 6 : 0) +
      (lean < LEVEL ? 8 : lean < LOPSIDED ? 0 : -5 * Math.min(4, lean)) -
      (s.tired > 70 ? 14 : 0) -
      (s.thirst > 65 ? 14 : 0);
    s.comfort = clamp(s.comfort + (goal - s.comfort) * 0.45);
    s.trust += clamp((s.comfort - 28) / 13, 0, 5);
    const need = this.nextPlate;
    if (need !== null && s.trust >= need) {
      const k = s.plates.findIndex((p) => !p.open);
      s.plates[k]!.open = true;
      this.news.push(`She has opened another plate: ${PLATES[k]!.name}.`);
      this.say("plate", k, PLATES[k]!);
    }
    s.scratched = 0;
    s.sung = false;
    s.treat = 0;
  }
  private grow(): void {
    const { s } = this;
    const bees = this.has("hives") ? GROW.bees : 1;
    let ripe = 0;
    for (const p of s.plates) {
      for (const b of p.beds) {
        if (!b.crop) continue;
        const { days } = CROPS[b.crop];
        const mood = this.mood(b.crop);
        const speed = mood === "thrives" ? GROW.thrives : mood === "sulks" && p.kind !== "glass" ? GROW.sulks : 1; // prettier-ignore
        const before = b.grown;
        b.grown = Math.min(days, b.grown + speed * bees * (b.wet ? 1 : GROW.dry));
        if (days - b.grown < 0.02) b.grown = days;
        if (before < days && b.grown >= days) ripe++;
        b.wet = false;
      }
      if (p.kind === "hives" || p.kind === "tubs" || p.kind === "pond") {
        if (--p.wait <= 0) {
          p.ready = Math.min(12, p.ready + (p.kind === "tubs" ? 4 : p.kind === "hives" ? 2 : 2));
          p.wait = p.kind === "tubs" ? 4 : p.kind === "hives" ? 3 : 1;
        }
      }
    }
    if (ripe > 0) this.news.push(ripe === 1 ? "One bed is ripe." : `${ripe} beds are ripe.`);
  }
  private turnOff(): void {
    const { s } = this;
    s.roads.push(s.forks[s.turn]!);
    s.miles = 0;
    s.here = [];
    s.resting = false;
    this.fork();
  }
  /** Weather, water, what lies about, what people have done, and the letter. */
  private dawn(): void {
    const { s, chance } = this;
    const facts = PLACE[this.place];
    const { trait } = this.onRoad;
    const wet = Math.min(0.75, facts.rain * (trait === "dry" ? 0.3 : 1) + (trait === "wet" ? 0.35 : 0)); // prettier-ignore
    const luck = chance.next();
    // The first days are clear, so that one learns to water.
    s.weather =
      s.day < 4 ? "clear" : luck < wet ? "rain" : luck > 1 - facts.mist ? "mist" : "clear";
    let water = facts.spring * (trait === "dry" ? 0.5 : 1) + (this.has("cistern") ? 14 : 0);
    if (this.home("ismene")) water += 25;
    if (s.weather === "rain") {
      water += this.has("cistern") ? 70 : 30;
      for (const p of s.plates) for (const b of p.beds) if (b.crop) b.wet = true;
      this.news.push("It is raining. The beds see to themselves.");
    }
    s.barrel = Math.min(this.barrelSize, Math.round(s.barrel + water));
    if (this.has("pond")) s.thirst = clamp(s.thirst - 6);
    if (this.home("ottoline") && s.day % 2 === 0) {
      const c = catchesOf(this.place)[chance.next() < 0.7 ? 0 : 1]!;
      this.gain(c);
      this.news.push(`Ottoline has hung something in the pantry: ${ITEMS[c].name}.`);
    }
    if (this.home("rusk") && s.day % 2 === 1) {
      this.gain("hushbread");
      this.news.push("There is a loaf on the step. Rusk was up at three.");
    }
    if (this.home("dorrit")) {
      const dry: Bed[] = [];
      for (const p of s.plates) for (const b of p.beds) if (b.crop && !b.wet) dry.push(b);
      for (const b of chance.some(dry, 6)) b.wet = true;
    }
    this.litter();
    s.letter = this.post();
    if (s.letter && !s.read.includes(s.letter)) s.read.push(s.letter);
  }
  /** Itches and finds of a new morning. */
  private litter(): void {
    const { s, chance } = this;
    const somewhere = (): Spot => {
      const open = PLATES.filter((_, i) => s.plates[i]!.open && i !== HEARTH);
      const p =
        chance.next() < 0.45 ? open[chance.below(open.length)]! : rim(chance.below(24), 0.8);
      const a = chance.next() * Math.PI * 2;
      const [x, z] = [p.x + Math.cos(a) * 4.6, p.z + Math.sin(a) * 4.3];
      const e = outward(x, z) / 0.93;
      return e > 1 ? { x: x / e, z: z / e } : { x, z };
    };
    /** Not under a house or in a pond. */
    const free = (): Spot => {
      for (let i = 0; i < 30; i++) {
        const p = somewhere();
        if (this.walls.every((w) => Math.hypot(w.x - p.x, w.z - p.z) > w.r + 0.7)) return p;
      }
      return { x: 5.4, z: 0 };
    };
    this.settle();
    let itches = 1 + Number(chance.next() < 0.7) + Number(chance.next() < 0.4 && s.trust > 20);
    if (this.home("nettie")) {
      itches--;
      s.scratched++;
    }
    s.itches = Array.from({ length: itches }, free);
    const n = 2 + (this.onRoad.trait === "finds" ? 2 : 0) + (this.home("casimir") ? 2 : 0);
    const kinds = findsOf(this.place);
    s.finds = Array.from({ length: n }, () => {
      const luck = chance.next();
      return { ...free(), id: kinds[luck < 0.12 ? 2 : luck < 0.5 ? 1 : 0]! };
    });
    this.stale = true;
  }
  private post(): string {
    const { s, chance } = this;
    const fits = ({ when = {} }: Letter): boolean => {
      const { day, place, arrive, friend, after = 0, leg, round, plates, state } = when;
      if (day !== undefined && (s.day !== day || s.round > 0)) return false;
      if (place && place !== this.place) return false;
      if (arrive && s.miles > 0) return false;
      if (friend && (!this.home(friend) || s.friends[friend].scene < after)) return false;
      if (leg !== undefined && this.leg < leg) return false;
      if ((round ?? 0) > s.round) return false;
      if (plates && s.plates.filter((p) => p.open).length < plates) return false;
      if (state === "tired") return s.tired > 70;
      if (state === "thirsty") return s.thirst > 60;
      if (state === "leaning") return Math.abs(this.lean) > LOPSIDED;
      if (state === "happy") return s.comfort > 72;
      return true;
    };
    const open = LETTERS.filter((l) => !s.read.includes(l.id) && fits(l));
    // What belongs to this day goes first, then what belongs to the state of things.
    const most = Math.max(...open.map(rank));
    const best = open.filter((l) => rank(l) === most);
    return best.length ? best[chance.below(best.length)]!.id : "";
  }
  /** The letter has been read. */
  wake(): void {
    if (this.phase === "morning") this.phase = "day";
    this.cool = 0;
    this.held = true;
  }
  /** After the night beside Hob: the same farm, another road. */
  nextRound(): void {
    const { s } = this;
    if (!s.arrived) return;
    s.hob += this.filled;
    s.round++;
    s.arrived = false;
    s.roads = [];
    s.chest = [];
    s.here = [];
    s.miles = 0;
    s.tired = 0;
    s.thirst = 0;
    s.resting = false;
    s.market = null;
    s.pace = 2;
    s.roads.push(this.road("marsh"));
    this.fork();
    this.sleep();
  }

  // ---- what stands where ----
  /** Everything with which one can do something. Made anew after a change. */
  settle(): void {
    this.stale = false;
    const { s } = this;
    const things: Thing[] = [];
    const add = (kind: ThingKind, at: Spot, reach: number, n = 0): void => {
      things.push({ kind, n, x: at.x, z: at.z, reach });
    };
    const walls: { x: number; z: number; r: number }[] = [
      { ...HUT, r: 2.55 },
      { ...FIXED.hearth, r: 0.55 },
      { ...FIXED.barrel, r: 0.6 },
      { ...FIXED.map, r: 0.6 },
      { ...FIXED.chest, r: 0.6 },
      { ...FIXED.bell, r: 0.3 },
      { ...FIXED.trough, r: 0.7 },
      { x: LANDING.x + 0.9, z: LANDING.z, r: 0.9 },
    ];
    add("door", FIXED.door, 1.3);
    add("hearth", FIXED.hearth, 1.5);
    add("barrel", FIXED.barrel, 1.5);
    add("plans", FIXED.plans, 1.2);
    add("map", FIXED.map, 1.7);
    add("chest", FIXED.chest, 1.5);
    add("bell", FIXED.bell, 1.4);
    add("trough", FIXED.trough, 1.9);
    add("basket", { x: LANDING.x - 0.4, z: LANDING.z }, 2.2);
    add("edge", PERCH, 2);
    s.plates.forEach((p, i) => {
      const at = PLATES[i]!;
      if (!p.open) {
        walls.push({ ...at, r: 3.3 });
        return;
      }
      if (i > HEARTH && !p.kind) add("sign", at, 1.9, i);
      const r = p.kind && SOLID[p.kind];
      if (r) walls.push({ ...at, r });
      if (p.kind === "tubs")
        for (const a of [-1, 1]) for (const b of [-1, 1]) walls.push({ x: at.x + a * 1.9, z: at.z + b * 1.8, r: 0.75 }); // prettier-ignore
      if (p.kind === "hives") for (const a of [-1, 0, 1]) walls.push({ x: at.x + a * 1.7, z: at.z + 0.6, r: 0.55 }); // prettier-ignore
      if (p.kind === "shed") add("shed", { x: at.x, z: at.z - 2.9 }, 1.7, i);
      if (p.ready > 0) add("store", { x: at.x, z: at.z - (p.kind === "pond" ? 3.2 : 1) }, 2.4, i);
      p.beds.forEach((_, b) => add("bed", bedAt(i, b), 1.15, i * 12 + b));
    });
    s.berths.forEach((who, i) => {
      if (who) walls.push({ ...houseAt(i), r: 2.1 });
    });
    s.itches.forEach((t, i) => add("itch", t, 1.7, i));
    s.finds.forEach((t, i) => add("find", t, 1.5, i));
    this.things = things;
    this.walls = walls;
  }
  /** For whoever walks by itself: the way to a place around what stands between. */
  way(to: Spot): Spot {
    return steer(this.me, to, this.walls);
  }
}

/** One step's direction towards a place, around circles. */
export function steer(
  from: Spot,
  to: Spot,
  walls: readonly { x: number; z: number; r: number }[],
): Spot {
  let [dx, dz] = [to.x - from.x, to.z - from.z];
  const far = Math.hypot(dx, dz) || 1;
  dx /= far;
  dz /= far;
  let near = Infinity;
  let out: Spot = { x: dx, z: dz };
  for (const w of walls) {
    const [wx, wz] = [w.x - from.x, w.z - from.z];
    const along = wx * dx + wz * dz;
    const r = w.r + 0.6;
    if (along < 0 || along - r > far || along > near) continue;
    const side = wx * dz - wz * dx;
    if (Math.abs(side) >= r) continue;
    // Whoever wants to go into it is let up to it.
    if (Math.hypot(w.x - to.x, w.z - to.z) < w.r + 0.3) continue;
    near = along;
    const d = Math.hypot(wx, wz) || 1;
    const turn = Math.asin(Math.min(1, r / d)) + (d < r ? 0.35 : 0);
    // Past it on the nearer side.
    const base = Math.atan2(wx, wz);
    const a = base + (side > 0 ? -turn : turn);
    out = { x: Math.sin(a), z: Math.cos(a) };
  }
  return out;
}
