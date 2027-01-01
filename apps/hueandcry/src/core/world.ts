/** Everything that goes on in Palmouth, one step after the other. No picture, no clock of the computer, one source of chance. */
import {
  ahead,
  collide,
  colour,
  drive,
  Driver,
  keepOut,
  newVehicle,
  speed,
  spec,
  type Vehicle,
} from "./car";
import { Chance, clamp, smooth, turnTo } from "./chance";
import { type City, type Edge, Ground, palmouth, type Place, WATER } from "./city";
import { heed, jumpWords, Mood, newWalker, PERSONAS, walk, type Walker } from "./folk";
import type { Job, Run } from "./job";
import {
  type Cop,
  eyesOf,
  follow,
  ME,
  muster,
  newCop,
  answer,
  patrol,
  pursue,
  watch,
} from "./police";
import { type Eyes, type Light, nothing, type Seen, seeCar, seeWalker } from "./sight";
import { ship, Side } from "./side";
import { Slip } from "./slip";
import { ringing } from "./story";
import { Trams } from "./tram";
import { addTraffic, lights, park, think, tidy } from "./traffic";
import { COATS, coat, DEEDS, type Deed, DT, ENGINE, HZ, KINDS, PAINT_FAR, paint, PAINTS, POLICE, PRICE, RUNS, SMALL, STAGES, TANK } from "./tuning"; // prettier-ignore

export interface Input {
  /** Driving by wheel: -1..1 each. On foot, or by compass: where to on the map, x east, z south. */
  turn: number;
  gas: number;
  x: number;
  z: number;
  /** Steer to where x, z point instead of by the wheel. */
  compass: boolean;
  hand: boolean;
  run: boolean;
  /** Held down, all of them: the world looks for the moment that they are pressed. */
  use: boolean;
  spray: boolean;
  next: boolean;
  horn: boolean;
  coat: boolean;
}
export const noInput = (): Input => ({ turn: 0, gas: 0, x: 0, z: 0, compass: false, hand: false, run: false, use: false, spray: false, next: false, horn: false, coat: false }); // prettier-ignore

export interface Me {
  x: number;
  z: number;
  y: number;
  px: number;
  pz: number;
  yaw: number;
  vx: number;
  vz: number;
  coat: number;
  car: Vehicle | null;
  /** The one that was driven last. */
  last: Vehicle | null;
  step: number;
  /** Colour in the atomiser, and what is left in it, in shots. */
  brush: number;
  tank: number;
  /** Seconds for which it has been held, or until it is ready again. */
  hold: number;
  ready: number;
  /** Seconds in the water. */
  wet: number;
  /** Seconds inside of a shop, standing. */
  inside: number;
  /** 0..1: how nearly caught. */
  grabbed: number;
}
export type EventKind = "statement" | "found" | "hunted" | "lost" | "clear" | "wrong" | "caught" | "splash" | "bump" | "spray" | "miss" | "sprayed" | "washed" | "coat" | "enter" | "leave" | "leap" | "land" | "jump" | "mural" | "money" | "ring" | "call" | "job" | "step" | "done" | "fail" | "vane" | "horn" | "stage" | "say" | "ran" | "poor" | "block" | "fare" | "wanted" | "unseen" | "scatter" | "answer"; // prettier-ignore
export interface Happened {
  n: number;
  kind: EventKind;
  x: number;
  z: number;
  value: number;
  text: string;
}
export interface Speech {
  x: number;
  z: number;
  text: string;
  until: number;
  /** Who says it, so that it goes along. */
  by: Walker | Vehicle | null;
}
interface Telling {
  due: number;
  by: Walker | null;
  who: string;
  from: "walker" | "police" | "owner" | "above" | "call";
  street: string;
  x: number;
  z: number;
  deed: Deed;
  seen: Seen;
  heat: number;
}
export interface Air {
  on: boolean;
  x: number;
  z: number;
  px: number;
  pz: number;
  vx: number;
  vz: number;
  /** Where its light falls. */
  lx: number;
  lz: number;
  sure: number;
  leave: number;
}
/** The ferry over to the Thumb. `t`: seconds of the crossing that are left, 0: it lies there and waits. */
export interface Ferry {
  x: number;
  z: number;
  yaw: number;
  t: number;
  back: boolean;
}
/** Where it lies on both sides, and how long it takes. */
export const BERTHS = [[262, 97], [302, 72]] as const; // prettier-ignore
export const CROSSING = 11;
/** What can be bought, and stays. */
export interface Owned {
  tank: boolean;
  suitcase: boolean;
  tyres: boolean;
  band: boolean;
  oil: boolean;
  friend: boolean;
}
export const SHUT = 250;
export const TRAFFIC = 24;
export const FOLK = 130;
/** Metres of a street, counted by how lively they are. */
const busy = (e: Edge): number => e.long * (e.cls === "avenue" ? 2.6 : e.cls === "street" ? 1.6 : 0.9) * (e.district === "lines" ? 1.5 : e.district === "mount" ? 0.5 : 1); // prettier-ignore
const NONE: readonly Job[] = [];

export class World {
  readonly city: City = palmouth();
  readonly chance: Chance;
  tick = 0;
  day = 0;
  hour = 9;
  /** An hour of the day takes a minute; a job can hold it. */
  pace = 1;
  rain = 0;
  rainTo = 0;
  private rainTill = 0;
  /** A job wants this weather. */
  holdRain = false;
  /** How wet the streets are. */
  wet = 0;
  readonly light: Light = { day: 1, air: 1 };
  readonly vehicles: Vehicle[] = [];
  readonly folk: Walker[] = [];
  readonly cops: Cop[] = [];
  readonly slip = new Slip();
  readonly me: Me;
  readonly air: Air = { on: false, x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, lx: 0, lz: 0, sure: 0, leave: 0 }; // prettier-ignore
  readonly owned: Owned = { tank: false, suitcase: false, tyres: false, band: false, oil: false, friend: false }; // prettier-ignore
  heat = 0;
  stage = 0;
  /** Steps without contact do not count before the first. */
  contactAt = -1e9;
  lastX = 0;
  lastZ = 0;
  /** I drive in a way that everybody looks round. */
  wild = false;
  money = 60;
  nextId = 1;
  bay = 0;
  readonly bays = new Map<number, number>();
  /** Everything may appear in sight, because one has only just arrived. */
  fresh = true;
  /** Why I was found last: for the player to read. */
  why: { text: string[]; who: string; tick: number } | null = null;
  readonly stats = { wrong: 0, seen: 0, chases: 0, escapes: 0, caught: 0, painted: 0, jumps: 0, leaps: 0, hits: 0 }; // prettier-ignore
  /** How often something was used, for the inspector. */
  readonly habits = new Map<string, number>();
  readonly posts: { place: string; cop: Cop }[] = [];
  callAt = -1e9;
  calls = 0;
  readonly events: Happened[] = [];
  private count = 0;
  readonly speech: Speech[] = [];
  readonly telling: Telling[] = [];
  /** Who remembers me, and in which coat. */
  readonly known = new Map<number, { coat: number; times: number }>();
  run: Run | null = null;
  /** The Town Hall has had its shower, and the lighthouse its lens. */
  painted = false;
  colours = false;
  readonly ferry: Ferry = { x: 0, z: 0, yaw: 0, t: 0, back: false };
  /** The Thumb can be driven to. */
  thumb = false;
  readonly jumped = new Set<number>();
  readonly restored = new Set<number>();
  /** Light things that lie scattered, and until when. */
  readonly scattered = new Map<number, number>();
  /** Jobs that are done, orders of the docks that are filled. */
  readonly done = new Set<string>();
  readonly shipped = new Set<number>();
  /** How often in a row a job has gone wrong, up to 5: officers get slower hands, pianos stronger strings. */
  mercy = 0;
  /** Telephones ring, and vehicles bring their own work. A test or a lesson can do without. */
  open = false;
  readonly side = new Side();
  readonly trams: Trams;
  /** The longest leap with a car, metres. */
  farthest = 0;
  private leaping: { x: number; z: number; ramp: number } | null = null;
  private junction = -1;
  private blockAt = 0;
  private readonly before = noInput();
  private readonly seen = nothing();
  private readonly eyes: Eyes = { x: 0, z: 0, yaw: 0, wide: Math.PI, lamp: false, above: false };
  /** Lamps, traffic lights and people can be left out by tests. */
  constructor(seed = 1) {
    this.chance = new Chance(seed);
    const home = this.city.place("studio");
    this.me = { x: home.doorX, z: home.doorZ, y: 0, px: home.doorX, pz: home.doorZ, yaw: home.yaw, vx: 0, vz: 0, coat: coat("green"), car: null, last: null, step: 0, brush: paint("red"), tank: TANK, hold: 0, ready: 0, wet: 0, inside: 0, grabbed: 0 }; // prettier-ignore
    this.trams = new Trams(this);
  }

  // ------------------------------------------------------------ what others need

  readonly closed = (e: Edge): boolean => !this.thumb && e.district === "thumb";
  addVehicle(kind: number, c: number, x: number, z: number, yaw: number): Vehicle {
    const v = newVehicle(this.nextId++, kind, c, x, z, yaw, this.city.high(x, z), this.chance);
    this.vehicles.push(v);
    return v;
  }
  happen(kind: EventKind, x: number, z: number, value = 0, text = ""): void {
    this.events.push({ n: ++this.count, kind, x, z, value, text });
    if (this.events.length > 60) this.events.shift();
  }
  say(x: number, z: number, text: string, seconds = 2.6, by: Walker | Vehicle | null = null): void {
    if (by) {
      const old = this.speech.findIndex((s) => s.by === by);
      if (old >= 0) this.speech.splice(old, 1);
    }
    this.speech.push({ x, z, text, until: this.tick + seconds * HZ, by });
    if (this.speech.length > 5) this.speech.shift();
  }
  get tankSize(): number {
    return this.owned.tank ? TANK + 2 : TANK;
  }
  get mx(): number {
    return this.me.car?.x ?? this.me.x;
  }
  /** Whether somebody is after me at this moment. */
  get chased(): boolean {
    return this.cops.some((c) => c.target === ME);
  }
  inContact(seconds: number): boolean {
    return this.tick - this.contactAt < seconds * HZ;
  }
  pay(sum: number, x = this.me.x, z = this.me.z): void {
    this.money = Math.max(0, Math.round(this.money + sum));
    this.happen("money", x, z, sum);
  }
  /** What the slip says fits me as I am now, whether or not anybody looks. */
  matches(why?: string[]): number {
    const { me, seen } = this;
    seen.foot = !me.car;
    seen.colour = me.car ? 1 << colour(me.car) : (1 << PAINTS.length) - 1;
    seen.kind = me.car ? 1 << me.car.kind : (1 << KINDS.length) - 1;
    seen.coat = me.car && spec(me.car).open < 0.25 ? (1 << COATS.length) - 1 : 1 << me.coat;
    seen.plate = me.car ? me.car.plate.padEnd(5, " ") : "?????";
    seen.way = -1;
    return this.slip.fits(seen, why);
  }

  // ------------------------------------------------------------ misdeeds and who saw them

  /** Fills `seen` with me as these eyes see me. */
  private seeMe(eyes: Eyes): boolean {
    const { me, seen, city, light } = this;
    return me.car ? seeCar(seen, city, light, eyes, me.car) : seeWalker(seen, city, light, eyes, me.x, me.z, me.vx, me.vz, me.coat); // prettier-ignore
  }
  /** I have done something. Only who truly saw it can tell of it. */
  deed(deed: Deed, officers = false): number {
    const { me } = this;
    const { far } = DEEDS[deed];
    const small = SMALL.has(deed);
    // The fire brigade is in a hurry: that is what the siren says.
    if (small && me.car?.siren) return 0;
    // The same small thing again is hardly news.
    const since = (this.tick - (this.lately.get(deed) ?? -1e9)) / HZ;
    const heat = DEEDS[deed].heat * (small && since < 20 ? 0.3 : 1);
    let n = 0;
    for (const cop of this.cops) {
      if (cop.target === ME || Math.hypot((cop.car ?? cop.walker!).x - me.x, (cop.car ?? cop.walker!).z - me.z) > far + 15) continue; // prettier-ignore
      eyesOf(cop, this.eyes);
      if (!this.seeMe(this.eyes)) continue;
      n++;
      this.tell({ due: this.tick + 20, by: cop.walker, who: cop.name, from: "police", deed, heat });
      if (heat >= 6 && deed !== "light") follow(this, cop, ME);
    }
    let onLine = 0;
    if (small) for (const t of this.telling) if (t.from === "walker") onLine++;
    if (!officers && onLine < 2) {
      this.eyes.wide = Math.PI;
      this.eyes.lamp = this.eyes.above = false;
      for (const w of this.folk) {
        if (
          n >= 3 ||
          w.constable ||
          w.telling > 0 ||
          (w.kept && w.kept !== "idle" && deed !== "escape")
        )
          continue;
        const d = Math.hypot(w.x - me.x, w.z - me.z);
        if (d > far) continue;
        this.eyes.x = w.x;
        this.eyes.z = w.z;
        if (!this.seeMe(this.eyes)) continue;
        // Not everybody finds it worth a call.
        if (
          deed !== "job" &&
          deed !== "borrow" &&
          (!w.kept || w.spot >= 0) &&
          this.chance.next() < 0.6
        )
          continue;
        const wait = this.chance.between(2.5, 4.8);
        w.telling = wait;
        if (w.mood === Mood.walk || w.spot >= 0) [w.mood, w.left, w.yaw] = [Mood.look, wait, Math.atan2(me.z - w.z, me.x - w.x)]; // prettier-ignore
        this.tell({ due: this.tick + Math.round(wait * HZ), by: w, who: w.name, from: "walker", deed, heat: n === 0 ? heat : heat * 0.15 }); // prettier-ignore
        n++;
      }
    }
    if (n > 0) this.lately.set(deed, this.tick);
    if (n === 0 && onLine === 0 && !officers && heat > 5) this.happen("unseen", me.x, me.z);
    return n;
  }
  private readonly lately = new Map<Deed, number>();
  private tell(t: Omit<Telling, "seen" | "x" | "z" | "street">, seen: Seen = this.seen): void {
    const { me, city } = this;
    this.telling.push({ ...t, seen: { ...seen }, x: me.x, z: me.z, street: city.nameAt(me.x, me.z) }); // prettier-ignore
  }
  /** Somebody has got through to the police. */
  private arrive(t: Telling): void {
    const from = t.from === "call" ? "walker" : t.from;
    this.slip.add({ tick: this.tick, who: t.who, from, street: t.street, x: t.x, z: t.z, deed: t.deed, seen: t.seen }); // prettier-ignore
    this.heat = clamp(this.heat + t.heat, 0, 130);
    this.lastX = t.x;
    this.lastZ = t.z;
    this.stats.seen++;
    this.happen("statement", t.x, t.z, t.heat, t.who);
    let n = Math.min(4, 1 + this.stage);
    const cars = this.cops.filter((c) => c.car && c.duty !== "chase" && c.duty !== "check" && !c.car.kept); // prettier-ignore
    cars.sort((a, b) => Math.hypot(a.car!.x - t.x, a.car!.z - t.z) - Math.hypot(b.car!.x - t.x, b.car!.z - t.z) || a.id - b.id); // prettier-ignore
    for (const c of cars) if (n-- > 0) answer(this, c, t.x, t.z);
  }
  radio(cop: Cop, seen: Seen): void {
    const { me } = this;
    this.slip.add({ tick: this.tick, who: cop.name, from: "police", street: this.city.nameAt(me.x, me.z), x: me.x, z: me.z, deed: "escape", seen: { ...seen } }); // prettier-ignore
    this.lastX = me.x;
    this.lastZ = me.z;
    // Whoever does not stop makes it worse, slowly.
    if (Math.hypot(me.car?.vx ?? me.vx, me.car?.vz ?? me.vz) > 4 && this.heat < STAGES[3] - 3) this.heat += 1; // prettier-ignore
    let n = this.stage;
    for (const c of this.cops) if (c.car && !c.car.kept && (c.duty === "patrol" || c.duty === "search") && n-- > 0) answer(this, c, me.x, me.z); // prettier-ignore
  }
  hunted(): void {
    this.heat = Math.max(this.heat, 9);
    this.stats.chases++;
    this.happen("hunted", this.me.x, this.me.z);
  }
  slipped(): void {
    if (this.chased) return;
    this.happen("lost", this.me.x, this.me.z);
  }
  found(cop: Cop, why: readonly string[]): void {
    this.why = { text: [...why], who: cop.name, tick: this.tick };
    this.happen(
      "found",
      (cop.car ?? cop.walker!).x,
      (cop.car ?? cop.walker!).z,
      0,
      why.join(" · "),
    );
  }
  /** The old owner misses the car: knows its colour, kind and plate, and saw nobody. */
  private missing(v: Vehicle, from: "owner"): void {
    const seen = nothing();
    seen.colour = 1 << v.base;
    seen.kind = 1 << v.kind;
    seen.plate = v.plate.padEnd(5, " ");
    this.telling.push({ due: this.tick + 1, by: null, who: "The owner", from, street: this.city.nameAt(v.x, v.z), x: v.x, z: v.z, deed: "take", seen, heat: DEEDS.take.heat }); // prettier-ignore
  }
  leapt(w: Walker): void {
    this.stats.leaps++;
    this.happen("leap", w.x, w.z, w.who);
    this.say(w.x, w.z, jumpWords(this, w), 2.4, w);
    if (w.who >= 0) {
      const old = this.known.get(w.who);
      this.known.set(w.who, { coat: this.me.coat, times: (old?.times ?? 0) + 1 });
      w.greeted = true;
    }
    if (this.wild) this.deed("close");
  }
  habit(what: string, name: string): void {
    const n = (this.habits.get(what) ?? 0) + 1;
    this.habits.set(what, n);
    if (n === 3 && this.city.places.has(what)) {
      this.happen("vane", this.me.x, this.me.z, 0, name);
      this.post(what);
    }
  }
  /** The inspector puts a constable where one goes too often. Everybody can see them stand there. */
  post(id: string): Cop {
    const p = this.city.place(id);
    const w = this.constable(p.doorX + 3 * Math.cos(p.yaw), p.doorZ - 3 * Math.sin(p.yaw));
    w.mood = Mood.stand;
    w.yaw = Math.PI / 2 - p.yaw;
    const cop = newCop(this, null, w);
    this.posts.push({ place: id, cop });
    return cop;
  }
  constable(x: number, z: number): Walker {
    const { edge, s } = this.city.streetAt(x, z);
    const w = newWalker(this, this.nextId++, edge, s);
    Object.assign(w, { who: -1, name: "A constable", constable: true, x, z, px: x, pz: z, coat: coat("black"), hat: 1, y: this.city.high(x, z), kept: "police" }); // prettier-ignore
    this.folk.push(w);
    return w;
  }

  // ------------------------------------------------------------ me

  private inHand(input: Input): void {
    const { me, before } = this;
    const pressed = (k: "use" | "spray" | "next" | "coat"): boolean => input[k] && !before[k];
    if (me.wet > 0) {
      me.wet -= DT;
      if (me.wet <= 0) this.ashore();
      Object.assign(before, input);
      return;
    }
    if (pressed("next")) me.brush = (me.brush + 1) % PAINTS.length;
    if (me.ready > 0) me.ready -= DT;
    // Hold for one's own car, a short press for what is in front.
    if (input.spray) {
      me.hold += DT;
      if (me.hold >= 0.55 && me.car && me.ready <= 0) this.shoot(true);
    } else {
      if (me.hold > 0 && me.hold < 0.55 && me.ready <= 0) this.shoot(false);
      me.hold = 0;
    }
    if (me.tank < this.tankSize && !input.spray) me.tank = Math.min(this.tankSize, me.tank + DT / 26); // prettier-ignore
    if (pressed("coat") && this.owned.suitcase) this.changeCoat(0);
    if (pressed("use")) this.use();
    if (input.horn && me.car && !before.horn) this.happen("horn", me.x, me.z, me.car.kind);
    if (input.horn && me.car) {
      me.car.horn = 0.15;
      // Where there is a siren the horn turns it on and off.
      if (!before.horn && (me.car.kind === POLICE || me.car.kind === ENGINE)) me.car.siren = !me.car.siren; // prettier-ignore
      // A horn moves people on, and lets cars go.
      for (const v of this.vehicles) if (v.driver === Driver.traffic && Math.hypot(v.x - me.x, v.z - me.z) < 16 && v.wait > 1) v.wait = 8.5; // prettier-ignore
    }
    Object.assign(before, input);
    if (me.car) this.wheel(input, me.car);
    else this.feet(input);
  }
  private wheel(input: Input, v: Vehicle): void {
    const { me } = this;
    if (input.compass) {
      const l = Math.min(1, Math.hypot(input.x, input.z));
      if (l < 0.18) {
        v.gas = ahead(v) > 2 ? -0.35 : 0;
        v.turn = 0;
      } else {
        const off = turnTo(v.yaw, Math.atan2(input.z, input.x));
        const now = ahead(v);
        // Behind it and slow: back up instead of a wide turn.
        const back = Math.abs(off) > 2.1 && now < 3.5;
        v.gas = back ? -0.9 : Math.abs(off) > 1.2 && now > 11 ? -0.5 : l * (Math.abs(off) > 0.9 && now > 9 ? 0.35 : 1); // prettier-ignore
        v.turn = back ? -Math.sign(off) * clamp((Math.PI - Math.abs(off)) * 1.6 + 0.35, 0, 1) : clamp(off * 2.1, -1, 1); // prettier-ignore
        if (now < -0.5 && !back) v.turn = -v.turn;
      }
      if (input.gas) v.gas = input.gas;
    } else {
      v.gas = clamp(input.gas, -1, 1);
      v.turn = clamp(input.turn, -1, 1);
    }
    v.hand = input.hand;
    v.coat = me.coat;
  }
  private feet(input: Input): void {
    const { me, city } = this;
    const l = Math.min(1, Math.hypot(input.x, input.z));
    const fast = (input.run ? 5.6 : 2.7) * l;
    const n = Math.max(1e-6, Math.hypot(input.x, input.z));
    me.vx += ((input.x / n) * fast - me.vx) * 0.24;
    me.vz += ((input.z / n) * fast - me.vz) * 0.24;
    const [x, z] = [me.x, me.z];
    me.x += me.vx * DT;
    me.z += me.vz * DT;
    keepOut(city, me, 0.35);
    // Cars are solid, too.
    for (const v of this.vehicles) {
      const k = spec(v);
      const [dx, dz] = [me.x - v.x, me.z - v.z];
      if (Math.abs(dx) > k.long || Math.abs(dz) > k.long || v.sunk > 0) continue;
      const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
      const [a, b] = [dx * c + dz * s, -dx * s + dz * c];
      const [ea, eb] = [k.long / 2 + 0.3 - Math.abs(a), k.wide / 2 + 0.3 - Math.abs(b)];
      if (ea <= 0 || eb <= 0) continue;
      if (eb < ea) {
        me.x -= s * Math.sign(b) * eb;
        me.z += c * Math.sign(b) * eb;
      } else {
        me.x += c * Math.sign(a) * ea;
        me.z += s * Math.sign(a) * ea;
      }
    }
    if (!this.thumb && me.x > SHUT + 1 && me.z < 40 && me.x < 285) me.x = SHUT + 1;
    // Nobody walks off a quay.
    if (city.high(me.x, me.z) <= WATER + 0.01) [me.x, me.z] = city.high(me.x, z) > WATER + 0.01 ? [me.x, z] : city.high(x, me.z) > WATER + 0.01 ? [x, me.z] : [x, z]; // prettier-ignore
    const went = Math.hypot(me.x - x, me.z - z);
    me.step += went * 2.1;
    if (l > 0.1) me.yaw += turnTo(me.yaw, Math.atan2(input.z, input.x)) * 0.25;
    me.y = city.high(me.x, me.z);
  }
  /** The vehicle that one would get into. */
  nearest(): Vehicle | null {
    const { me } = this;
    let best = 1.75;
    let who: Vehicle | null = null;
    for (const v of this.vehicles) {
      if (v.sunk > 0 || v.kind === KINDS.length - 1) continue;
      const k = spec(v);
      const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
      const [dx, dz] = [me.x - v.x, me.z - v.z];
      if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
      const a = Math.max(0, Math.abs(dx * c + dz * s) - k.long / 2);
      const b = Math.max(0, Math.abs(-dx * s + dz * c) - k.wide / 2);
      const d = Math.hypot(a, b);
      if (d >= best || speed(v) > 5.5 || v.driver === Driver.script || (v.driver === Driver.police && v.halt < this.tick)) continue; // prettier-ignore
      [best, who] = [d, v];
    }
    return who;
  }
  /** The place before whose door I stand, or in which I am. */
  here(): Place | null {
    const { me } = this;
    for (const p of this.city.places.values())
      if (Math.hypot(p.doorX - me.x, p.doorZ - me.z) < (p.kind === "phone" ? 2.6 : 3.2)) return p;
    return null;
  }
  /** What rings now. */
  rings(): readonly Job[] {
    if (!this.open || (this.run && !this.run.job.side)) return NONE;
    if (this.ringsFor !== this.done.size) [this.ringsFor, this.ringing] = [this.done.size, ringing(this.done)]; // prettier-ignore
    return this.ringing;
  }
  private ringsFor = -1;
  private ringing: readonly Job[] = NONE;
  /** The job whose telephone I stand at. */
  ringsHere(): Job | null {
    const p = this.me.car ? null : this.here();
    return (p?.kind === "phone" && this.rings().find((j) => j.phone === p.id)) || null;
  }
  use(): void {
    const { me } = this;
    if (this.run?.use(this)) return;
    const job = this.ringsHere();
    if (job) {
      this.happen("answer", me.x, me.z, 0, job.id);
      return;
    }
    if (this.board()) return;
    if (me.car) {
      if (this.open && speed(me.car) < 3 && ship(this)) return;
      if (speed(me.car) < 6 && !me.car.flying) this.leave();
      return;
    }
    const v = this.nearest();
    const p = this.here();
    if (p && !(v && p.kind !== "phone")) {
      if (p.kind === "coat" || p.kind === "home") {
        this.changeCoat(p.kind === "home" ? 0 : PRICE.coat, p);
        return;
      }
      if (p.kind === "phone" && this.falseCall(p)) return;
    }
    const mural = this.mural();
    if (mural >= 0) {
      this.restored.add(mural);
      this.pay(40);
      this.happen("mural", me.x, me.z, mural, this.city.murals[mural]!.name);
      return;
    }
    if (v) this.enter(v);
  }
  /** Onto the ferry, with or without a car. */
  aboard(): "wharf" | "pier" | null {
    const { me, city, ferry } = this;
    if (ferry.t > 0 || (me.car && speed(me.car) > 2.5)) return null;
    for (const id of ["wharf", "pier"] as const) {
      const p = city.place(id);
      if (Math.hypot(p.roadX - me.x, p.roadZ - me.z) < 8 || Math.hypot(p.doorX - me.x, p.doorZ - me.z) < 4) return id; // prettier-ignore
    }
    return null;
  }
  private board(): boolean {
    const from = this.aboard();
    if (!from || (!this.thumb && this.run?.job.id !== "tide")) return false;
    // Nobody embarks with the police at the bumper.
    if (this.inContact(1.4)) return false;
    this.ferry.back = from === "pier";
    this.ferry.t = CROSSING;
    this.happen("call", this.me.x, this.me.z, -1);
    return true;
  }
  /** Carries me over; while it lasts nothing else can be done. */
  private sail(): boolean {
    const { ferry, me, city } = this;
    const [a, b] = ferry.back ? [BERTHS[1], BERTHS[0]] : BERTHS;
    if (ferry.t <= 0) {
      const near = Math.hypot(me.x - BERTHS[1][0], me.z - BERTHS[1][1]) < Math.hypot(me.x - BERTHS[0][0], me.z - BERTHS[0][1]); // prettier-ignore
      [ferry.x, ferry.z] = near ? BERTHS[1] : BERTHS[0];
      ferry.yaw = Math.atan2(BERTHS[1][1] - BERTHS[0][1], BERTHS[1][0] - BERTHS[0][0]);
      return false;
    }
    ferry.t -= DT;
    const t = smooth(0.08, 0.92, 1 - ferry.t / CROSSING);
    ferry.x = a[0] + (b[0] - a[0]) * t;
    ferry.z = a[1] + (b[1] - a[1]) * t;
    const v = me.car;
    const o = v ?? me;
    o.x = ferry.x;
    o.z = ferry.z;
    o.y = -0.5;
    o.vx = o.vz = 0;
    o.yaw = ferry.yaw;
    if (v) Object.assign(v, { spin: 0, vy: 0, px: v.x, py: v.y, pz: v.z, pyaw: v.yaw });
    if (ferry.t <= 0) {
      const p = city.place(ferry.back ? "wharf" : "pier");
      [o.x, o.z] = v ? [p.roadX, p.roadZ] : [p.doorX, p.doorZ];
      o.y = city.high(o.x, o.z);
      if (v) {
        const e = city.edges[p.edge]!;
        const side = (p.roadX - city.nodes[e.a]!.x) * -e.dz + (p.roadZ - city.nodes[e.a]!.z) * e.dx;
        v.yaw = Math.atan2(e.dz, e.dx) + (side > 0 ? 0 : Math.PI);
        for (const w of this.vehicles) if (w !== v && !w.kept && Math.hypot(w.x - v.x, w.z - v.z) < 8) w.gone = true; // prettier-ignore
        this.sweep();
      }
      ferry.t = 0;
    }
    return true;
  }
  /** Which faded picture lies here, -1 none. */
  mural(): number {
    const { me } = this;
    return this.city.murals.findIndex((m, i) => !this.restored.has(i) && Math.hypot(m.x - me.x, m.z - me.z) < 5.5); // prettier-ignore
  }
  changeCoat(price: number, p: Place | null = null): void {
    const { me } = this;
    if (price > this.money) {
      this.happen("poor", me.x, me.z, price);
      return;
    }
    if (price) this.pay(-price);
    me.coat = (me.coat + 1) % COATS.length;
    if (p && p.kind === "coat") this.habit(p.id, p.name);
    this.happen("coat", me.x, me.z, me.coat);
    // Behind a door nobody sees it. In the open they do.
    if (!p && !me.car) this.again();
  }
  /** Whoever is on the telephone with the police, or has me in sight, sees a change that is made in the open. */
  private again(): void {
    if (this.slip.empty) return;
    this.deed("escape");
  }
  enter(v: Vehicle): void {
    const { me } = this;
    const taxed = v.mine || v.kept !== null || v === me.last || v.report === -2;
    if (v.driver === Driver.traffic) {
      // Its driver gets out on the other side and is not pleased.
      const s = -spec(v).wide / 2 - 1.1;
      const { edge, s: along } = this.city.streetAt(v.x, v.z);
      const w = newWalker(this, this.nextId++, edge, along);
      Object.assign(w, { who: -1, x: v.x + Math.sin(v.yaw) * s, z: v.z - Math.cos(v.yaw) * s, coat: v.coat, mood: Mood.scold, left: 4, telling: 3 }); // prettier-ignore
      [w.px, w.pz] = [w.x, w.z];
      this.folk.push(w);
      this.say(w.x, w.z, this.chance.of(["That is MY car!", "I had only just parked in it!", "There's a cake on that seat!", "Bring it back! Washed!", "Officer! OFFICER!", "Third gear sticks!"]), 3, w); // prettier-ignore
      this.sit(v);
      v.report = -2;
      this.eyes.x = w.x;
      this.eyes.z = w.z;
      this.eyes.wide = Math.PI;
      this.eyes.lamp = this.eyes.above = false;
      this.seeMe(this.eyes);
      // One's own car one knows without looking.
      this.seen.colour = 1 << colour(v);
      this.seen.kind = 1 << v.kind;
      this.seen.plate = v.plate.padEnd(5, " ");
      this.tell({ due: this.tick + 3 * HZ, by: w, who: "The driver", from: "owner", deed: "borrow", heat: DEEDS.borrow.heat }); // prettier-ignore
      return;
    }
    this.sit(v);
    if (!taxed) {
      v.report = v.kind === POLICE ? this.tick + 12 * HZ : this.tick + Math.round(this.chance.between(60, 95) * HZ); // prettier-ignore
      this.deed("take");
    }
  }
  sit(v: Vehicle): void {
    const { me } = this;
    if (me.last && me.last !== v) me.last = null;
    v.driver = Driver.me;
    v.coat = me.coat;
    v.halt = v.wait = 0;
    v.way = null;
    v.siren = false;
    v.hand = false;
    v.vx *= 0.3;
    v.vz *= 0.3;
    for (const [bay, id] of this.bays) if (id === v.id) this.bays.delete(bay);
    me.car = v;
    me.vx = me.vz = 0;
    this.happen("enter", v.x, v.z, v.kind);
  }
  leave(): void {
    const { me, city } = this;
    const v = me.car!;
    const k = spec(v);
    v.driver = Driver.none;
    v.coat = -1;
    v.gas = v.turn = 0;
    v.hand = true;
    v.siren = false;
    me.car = null;
    me.last = v;
    const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
    // To the side that is free, the kerb first.
    for (const side of [k.wide / 2 + 0.75, -k.wide / 2 - 0.75, 0]) {
      me.x = v.x - s * side - (side ? 0 : c * (k.long / 2 + 0.8));
      me.z = v.z + c * side - (side ? 0 : s * (k.long / 2 + 0.8));
      const [x, z] = [me.x, me.z];
      const stuck = keepOut(city, me, 0.35);
      if (city.high(me.x, me.z) > WATER + 0.01 && (!stuck || Math.hypot(me.x - x, me.z - z) < 0.5)) break; // prettier-ignore
    }
    me.px = me.x;
    me.pz = me.z;
    me.y = city.high(me.x, me.z);
    me.yaw = v.yaw;
    me.vx = me.vz = 0;
    this.happen("leave", v.x, v.z, v.kind);
  }
  /** Out of the harbour at the nearest steps, without the car. */
  private ashore(): void {
    const { me, city } = this;
    const { edge, s } = city.streetAt(me.x, me.z);
    const e = city.edges[edge]!;
    const a = city.nodes[e.a]!;
    const t = clamp(s, 3, e.long - 3);
    const off = e.half + e.pave * 0.5;
    me.x = me.px = a.x + e.dx * t - e.dz * off;
    me.z = me.pz = a.z + e.dz * t + e.dx * off;
    me.y = city.high(me.x, me.z);
    me.car = null;
    me.last = null;
    me.vx = me.vz = 0;
    me.wet = 0;
    this.happen("leave", me.x, me.z, -1);
  }
  private shoot(own: boolean): void {
    const { me, city } = this;
    if (me.tank < 1) {
      me.ready = 0.4;
      this.happen("poor", me.x, me.z, -1);
      return;
    }
    if (own) {
      const v = me.car!;
      if (speed(v) > 9) return;
      me.tank -= 1;
      me.ready = 1.1;
      me.hold = 0.6;
      if (this.owned.oil) {
        v.base = me.brush;
        v.over = -1;
      } else {
        v.over = me.brush === v.base ? -1 : me.brush;
        v.wet = 1;
      }
      this.stats.painted++;
      this.happen("spray", v.x, v.z, me.brush);
      this.habit(`own-${me.brush}`, "");
      this.again();
      return;
    }
    const yaw = me.car ? me.car.yaw : me.yaw;
    const [ox, oz] = [me.x, me.z];
    let best = PAINT_FAR;
    let who: Vehicle | null = null;
    for (const v of this.vehicles) {
      if (v === me.car || v.sunk > 0) continue;
      const [dx, dz] = [v.x - ox, v.z - oz];
      const d = Math.hypot(dx, dz) - spec(v).long / 3;
      if (d > PAINT_FAR) continue;
      const off = Math.abs(turnTo(yaw, Math.atan2(dz, dx)));
      if (off > (d < 7 ? 1 : 0.42)) continue;
      const cost = d + off * 14;
      if (cost < best + 6 && cost < (who ? best : PAINT_FAR + 6) && city.clear(ox, oz, v.x, v.z)) [best, who] = [cost, v]; // prettier-ignore
    }
    // Nobody ahead: whoever is at my bumper gets it over the shoulder.
    if (!who) {
      best = 15;
      for (const c of this.cops) {
        if (c.target !== ME || !c.car || c.car.sunk > 0) continue;
        const d = Math.hypot(c.car.x - ox, c.car.z - oz);
        if (d < best && city.clear(ox, oz, c.car.x, c.car.z)) [best, who] = [d, c.car];
      }
    }
    me.tank -= 1;
    me.ready = 0.45;
    if (!who) {
      this.happen("miss", ox + Math.cos(yaw) * 9, oz + Math.sin(yaw) * 9, me.brush);
      return;
    }
    who.over = me.brush === who.base ? -1 : me.brush;
    who.wet = 1;
    who.cleared = 0;
    this.stats.hits++;
    this.happen("spray", who.x, who.z, me.brush);
    if (who.driver === Driver.traffic) this.say(who.x, who.z, this.chance.of(["My car! It was beige!", "Is it raining paint?", "Actually... rather nice.", "I only washed it on Sunday!"]), 2.6, who); // prettier-ignore
    if (who.driver === Driver.police) {
      // One does not drive well behind a painted windscreen.
      who.halt = Math.max(who.halt, this.tick + 5 * HZ);
      this.say(who.x, who.z, this.chance.of(["My windscreen!", "Wipers! WIPERS!", "It has gone all... festive.", "Dobbs, is it night?"]), 2.6, who); // prettier-ignore
      return;
    }
    if (!who.kept) this.deed("paint");
  }
  /** A call from a box: the police look where I say. */
  private falseCall(p: Place): boolean {
    const { me, slip } = this;
    if (slip.empty || this.tick - this.callAt < 100 * HZ) return false;
    this.callAt = this.tick;
    this.calls++;
    // As far away as the town is wide.
    let [bx, bz, far] = [0, 0, 0];
    for (const o of this.city.places.values()) {
      if (o.kind !== "phone" || (!this.thumb && o.x > 275)) continue;
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      if (d > far) [bx, bz, far] = [o.x, o.z, d];
    }
    const seen = nothing();
    seen.foot = slip.foot;
    seen.colour = slip.colour;
    seen.kind = slip.kind;
    seen.coat = slip.coat;
    seen.way = 6;
    this.telling.push({ due: this.tick + HZ, by: null, who: "A concerned citizen", from: "call", street: this.city.nameAt(bx, bz), x: bx, z: bz, deed: "escape", seen, heat: 0 }); // prettier-ignore
    this.happen("call", me.x, me.z, this.calls);
    if (this.calls % 4 === 3) {
      // The third call in a row is traced.
      this.happen("vane", me.x, me.z, 0, "the telephone");
      const near = this.cops.find((c) => c.car && c.duty !== "chase");
      if (near) this.telling.push({ due: this.tick + 4 * HZ, by: null, who: "The exchange", from: "call", street: this.city.nameAt(p.x, p.z), x: p.x, z: p.z, deed: "escape", seen, heat: 4 }); // prettier-ignore
    }
    return true;
  }
  /** Inside of a spray shop or a car wash, or a place that takes cars. */
  private shops(): void {
    const { me, city } = this;
    const v = me.car;
    const under = v ? city.coverAt(v.x, v.z) : 0;
    if (!v || under === 0 || speed(v) > 1.2) {
      me.inside = 0;
      return;
    }
    const p = [...city.places.values()].find((o) => o.cover === under);
    if (!p || (p.kind !== "spray" && p.kind !== "wash")) return;
    if (me.inside < 0) return;
    if (this.inContact(1.4)) {
      me.inside = 0;
      return;
    }
    me.inside += DT;
    if (me.inside < 1.7) return;
    me.inside = -1;
    const price = p.kind === "spray" ? (this.owned.friend ? PRICE.spray / 2 : PRICE.spray) : PRICE.wash; // prettier-ignore
    if (this.money < price && this.run === null) {
      this.happen("poor", v.x, v.z, price);
      return;
    }
    if (this.money >= price) this.pay(-price);
    if (p.kind === "wash") {
      v.over = -1;
      v.wet = 0;
      this.happen("washed", v.x, v.z, v.base);
      return;
    }
    v.base = me.brush;
    v.over = -1;
    v.wet = 0;
    v.wear = 0;
    v.plate = newVehicle(0, v.kind === POLICE ? 2 : v.kind, 0, 0, 0, 0, 0, this.chance).plate;
    v.report = -2;
    this.happen("sprayed", v.x, v.z, me.brush, p.name);
    this.habit(p.id, p.name);
  }

  // ------------------------------------------------------------ the step

  step(input: Input): void {
    const { me, vehicles, folk, cops } = this;
    this.tick++;
    this.time();
    me.px = me.x;
    me.pz = me.z;
    if (!this.sail()) this.inHand(input);
    const { tick } = this;
    // Whoever drives thinks ten times a second, not all at the same step.
    for (const v of vehicles) {
      if (v.driver !== Driver.traffic || (tick + v.id) % 6) continue;
      think(this, v, 0.1);
    }
    for (const c of cops) if (c.car && (tick + c.id) % 5 === 0) pursue(this, c, 5 * DT);
    this.run?.drivers(this);
    this.trams.step(this);
    this.roll();
    if (me.car) {
      me.x = me.car.x;
      me.z = me.car.z;
      me.y = me.car.y;
      me.vx = me.car.vx;
      me.vz = me.car.vz;
      me.yaw = me.car.yaw;
    }
    this.heave(input);
    this.shops();
    for (const w of folk) {
      heed(this, w);
      walk(this, w);
      if (w.who >= 0 && !w.greeted) this.greet(w);
    }
    for (const c of cops) {
      if (c.walker) patrol(this, c);
      if ((tick + c.id * 3) % 10 === 0) watch(this, c);
    }
    for (let i = this.telling.length - 1; i >= 0; i--) {
      const t = this.telling[i]!;
      if (t.due > tick) continue;
      this.telling.splice(i, 1);
      this.arrive(t);
    }
    this.alarm();
    this.catching();
    this.fly();
    this.run?.step(this);
    if (this.open) this.side.step(this);
    if (tick % 10 === 0) this.fill();
    for (let i = this.speech.length - 1; i >= 0; i--) {
      const s = this.speech[i]!;
      if (s.until < tick) this.speech.splice(i, 1);
      else if (s.by) [s.x, s.z] = [s.by.x, s.by.z];
    }
  }
  private wedgedX = 0;
  private wedgedZ = 0;
  private wedged = 0;
  /** Seven seconds of pedal and no way out: some passers-by carry the car to the nearest street. Not while the police are at it. */
  private heave(input: Input): void {
    const { me, city } = this;
    const v = me.car;
    if (
      !v ||
      Math.hypot(v.x - this.wedgedX, v.z - this.wedgedZ) > 2.5 ||
      v.sunk > 0 ||
      this.inContact(2)
    ) {
      // prettier-ignore
      [this.wedgedX, this.wedgedZ, this.wedged] = [v?.x ?? 0, v?.z ?? 0, 0];
      return;
    }
    if (Math.abs(input.gas) > 0.4) this.wedged++;
    if (this.wedged < 7 * HZ) return;
    const { edge, s, side, away } = city.streetAt(v.x, v.z);
    const e = city.edges[edge]!;
    // On a street it is only a jam, and jams have more patience.
    if (e.bridge || (away < e.half && this.wedged < 15 * HZ)) return;
    this.wedged = 0;
    const a = city.nodes[e.a]!;
    const way = Math.cos(v.yaw) * e.dx + Math.sin(v.yaw) * e.dz >= 0 ? 1 : -1;
    // On the lane on the right of the way it looks.
    const at = clamp(s, Math.min(e.long / 2, 9), Math.max(e.long / 2, e.long - 9));
    const off = (e.half / 2) * way;
    const [x, z] = [a.x + e.dx * at - e.dz * off, a.z + e.dz * at + e.dx * off];
    for (const o of this.vehicles) if (o !== v && !o.kept && Math.hypot(o.x - x, o.z - z) < 11) o.gone = true; // prettier-ignore
    const yaw = Math.atan2(e.dz * way, e.dx * way);
    Object.assign(v, { x, z, px: x, pz: z, y: city.high(x, z), yaw, pyaw: yaw, vx: 0, vz: 0, spin: 0 }); // prettier-ignore
    this.say(x, z, side < 0 ? "Heave! There you go." : "And... heave! Mind the paint.");
  }
  private time(): void {
    this.hour += (DT / 60) * this.pace;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
    const { hour, light } = this;
    light.day = smooth(5.2, 7.2, hour) * (1 - smooth(18.6, 20.6, hour)) * (1 - 0.22 * this.rain);
    light.air = 1 - 0.3 * this.rain;
    if (!this.holdRain && this.tick >= this.rainTill) {
      this.rainTill = this.tick + Math.round(this.chance.between(120, 330) * HZ);
      this.rainTo = this.rainTo > 0 ? 0 : this.chance.next() < 0.38 ? this.chance.between(0.5, 1) : 0; // prettier-ignore
    }
    this.rain += clamp(this.rainTo - this.rain, -DT / 9, DT / 9);
    this.wet += clamp((this.rain > 0.1 ? 1 : 0) - this.wet, -DT / 90, (DT / 14) * this.rain);
  }
  private greet(w: Walker): void {
    const { me } = this;
    const d = Math.hypot(w.x - me.x, w.z - me.z);
    if (d > 7 || w.mood !== Mood.walk) return;
    const k = this.known.get(w.who);
    // They know the coat, not the soul in it.
    if (!k || k.coat !== me.coat || (me.car && spec(me.car).open < 0.3) || !this.city.clear(w.x, w.z, me.x, me.z)) return; // prettier-ignore
    w.greeted = true;
    w.mood = Mood.look;
    w.left = 2;
    w.yaw = Math.atan2(me.z - w.z, me.x - w.x);
    this.say(w.x, w.z, PERSONAS[w.who]!.again, 3.2, w);
    if (!this.slip.empty && w.telling <= 0) {
      Object.assign(this.eyes, {
        x: w.x,
        z: w.z,
        yaw: 0,
        wide: Math.PI,
        lamp: false,
        above: false,
      });
      if (this.seeMe(this.eyes)) this.tell({ due: this.tick + 3 * HZ, by: w, who: w.name, from: "walker", deed: "close", heat: 2 }); // prettier-ignore
      w.telling = 3;
    }
  }
  private roll(): void {
    const { vehicles, me, city } = this;
    const grip = this.owned.tyres;
    for (const v of vehicles) {
      const mine = v === me.car;
      if (mine && this.ferry.t > 0) continue;
      const hard = drive(v, city, mine && grip ? this.wet * 0.25 : this.wet);
      // The bridge to the Thumb is shut at first.
      if (!this.thumb && v.x > SHUT && v.z < 40 && v.z > -40) {
        v.x = SHUT;
        v.vx = Math.min(0, -v.vx * 0.3);
      }
      if (hard > 4 && v.driver !== Driver.none) {
        v.wear = Math.min(1, v.wear + (hard - 3) * (mine ? 0.007 : 0.006));
        if (mine) this.happen("bump", v.x, v.z, hard);
      }
      if (v.over >= 0 && this.rain > 0.15 && city.coverAt(v.x, v.z) === 0) {
        v.wet -= (DT / RUNS) * (0.4 + this.rain);
        if (v.wet <= 0) {
          v.over = -1;
          if (mine) this.happen("ran", v.x, v.z, v.base);
        }
      }
      if (mine && v.report > 0 && v.report <= this.tick) {
        v.report = -2;
        this.missing(v, "owner");
      }
    }
    for (let i = 0; i < vehicles.length; i++) {
      const a = vehicles[i]!;
      if (a.sunk > 0) continue;
      for (let j = i + 1; j < vehicles.length; j++) {
        const b = vehicles[j]!;
        if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14 || b.sunk > 0) continue;
        const mine = a === me.car ? b : b === me.car ? a : null;
        const v = me.car!;
        // Whoever comes on faster has done it.
        let fault = false;
        if (mine) {
          const [dx, dz] = [mine.x - v.x, mine.z - v.z];
          fault = v.vx * dx + v.vz * dz > -(mine.vx * dx + mine.vz * dz);
        }
        const hard = collide(a, b);
        if (hard < 2.5 || !mine) continue;
        v.wear = Math.min(1, v.wear + (hard - 2) * 0.0055);
        mine.wear = Math.min(1, mine.wear + (hard - 2) * 0.02);
        this.happen("bump", (a.x + b.x) / 2, (a.z + b.z) / 2, hard);
        // Whoever was hit sits still for a moment.
        if (mine.driver === Driver.traffic) {
          mine.halt = Math.max(mine.halt, this.tick + 70);
          if (hard > 4) this.say(mine.x, mine.z, this.chance.of(["My bumper!", "Do you mind?", "That was chrome!", "Insurance! INSURANCE!"]), 2.4, mine); // prettier-ignore
        }
        if (mine.driver === Driver.police) {
          mine.halt = Math.max(mine.halt, this.tick + Math.min(150, hard * 12));
          if (fault && hard > 5 && !this.chased) this.deed("ram");
        } else if (fault && hard > 3.6 && this.tick % 3 === 0 && !mine.kept) this.deed("bump");
      }
    }
    const v = me.car;
    this.wild = false;
    if (!v) return;
    if (v.sunk > 1.5 && me.wet <= 0) {
      me.wet = 1.2;
      this.happen("splash", v.x, v.z, v.kind);
    }
    const now = speed(v);
    const ground = city.groundAt(v.x, v.z);
    this.wild = now > 14.5 || (now > 4 && ground !== Ground.road && !v.siren);
    this.leaps(v);
    if (now > 2.5 && !v.flying) this.scatter(v);
    if (this.tick % 6 === 0) this.reds(v, now);
  }
  private readonly hitting = (i: number): void => {
    const v = this.me.car;
    const b = this.city.bits[i]!;
    if (!v || (this.scattered.get(i) ?? 0) > this.tick) return;
    const k = spec(v);
    const [dx, dz] = [b.x - v.x, b.z - v.z];
    const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
    if (Math.abs(dx * c + dz * s) > k.long / 2 + 0.5 || Math.abs(-dx * s + dz * c) > k.wide / 2 + 0.5) return; // prettier-ignore
    this.scattered.set(i, this.tick + 90 * HZ);
    this.happen("scatter", b.x, b.z, b.kind);
  };
  private scatter(v: Vehicle): void {
    this.city.bitsNear(v.x, v.z, spec(v).long / 2 + 1.6, this.hitting);
  }
  /** Jumps from the boards. */
  private leaps(v: Vehicle): void {
    const { city } = this;
    if (v.flying && !this.leaping && v.y > city.land(v.x, v.z) + 0.8) {
      const ramp = city.ramps.findIndex((r) => Math.hypot(r.x - v.x, r.z - v.z) < 9);
      this.leaping = { x: v.x, z: v.z, ramp };
      if (ramp >= 0) this.happen("jump", v.x, v.z, ramp);
    }
    if (!this.leaping || v.flying) return;
    const { x, z, ramp } = this.leaping;
    this.leaping = null;
    if (v.sunk > 0) return;
    const far = Math.hypot(v.x - x, v.z - z);
    if (ramp < 0 || far < 8) return;
    this.farthest = Math.max(this.farthest, far);
    this.stats.jumps++;
    const first = !this.jumped.has(ramp);
    this.jumped.add(ramp);
    this.happen("land", v.x, v.z, far, first ? city.ramps[ramp]!.name : "");
    if (first) this.pay(50);
  }
  private reds(v: Vehicle, now: number): void {
    const { city } = this;
    let inside = -1;
    for (const n of city.nodes) if (n.lit && Math.hypot(n.x - v.x, n.z - v.z) < n.size - 1) inside = n.id; // prettier-ignore
    if (inside >= 0 && this.junction < 0 && now > 4) {
      const n = city.nodes[inside]!;
      // By which street did I come?
      let best = -2;
      let phase = 0;
      for (const i of n.edges) {
        const e = city.edges[i]!;
        const out = e.a === n.id ? 1 : -1;
        const c = -(v.vx * e.dx + v.vz * e.dz) * out;
        if (c > best) [best, phase] = [c, e.a === n.id ? e.phaseA : e.phaseB];
      }
      if (lights(city, this.tick, inside, phase) === 0 && !v.siren && v.kind !== POLICE) this.deed("light", true); // prettier-ignore
    }
    this.junction = inside;
  }
  private alarm(): void {
    if (!this.inContact(3) && this.heat > 0 && !(this.run?.holds ?? false)) {
      // Who no longer looks like the slip is forgotten sooner.
      const like = this.matches() >= 1.8;
      this.heat -= DT * (like ? 0.55 : 1.35);
      if (this.heat <= 0) {
        this.heat = 0;
        if (this.telling.length === 0) {
          if (!this.slip.empty) {
            this.stats.escapes++;
            this.happen("clear", this.me.x, this.me.z);
          }
          this.slip.clear();
          this.why = null;
          for (const c of this.cops) if (c.duty !== "post" && c.duty !== "chase") c.duty = "patrol";
        }
      }
    }
    this.slip.tick = this.tick;
    let stage = 0;
    while (stage < 4 && this.heat > STAGES[stage]!) stage++;
    // Not back at every breath.
    if (stage < this.stage && this.heat > STAGES[this.stage - 1]! - 4 && this.heat > 0) stage = this.stage; // prettier-ignore
    if (stage !== this.stage) {
      if (stage > this.stage) this.happen("stage", this.me.x, this.me.z, stage);
      this.stage = stage;
    }
    this.blocks();
    if (this.stage >= 3 && this.tick % 90 === 0 && !this.inContact(5)) this.everybody();
  }
  /** Hue and cry: now the people in the street look out, too, and whoever sees somebody who fits calls. */
  private everybody(): void {
    const { me } = this;
    if (this.matches() < 3) return;
    for (const w of this.folk) {
      if ((w.kept && w.spot < 0) || w.telling > 0 || Math.hypot(w.x - me.x, w.z - me.z) > 38)
        continue;
      Object.assign(this.eyes, {
        x: w.x,
        z: w.z,
        yaw: 0,
        wide: Math.PI,
        lamp: false,
        above: false,
      });
      if (!this.seeMe(this.eyes) || this.slip.fits(this.seen) < 3) continue;
      w.telling = 2.5;
      [w.mood, w.left, w.yaw] = [Mood.look, 2.5, Math.atan2(me.z - w.z, me.x - w.x)];
      this.tell({ due: this.tick + 150, by: w, who: w.name, from: "walker", deed: "escape", heat: 2 }); // prettier-ignore
      return;
    }
  }
  /** Two cars across the street, some way ahead, where one does not see them being put there. */
  private blocks(): void {
    if (this.stage < 3 || this.tick < this.blockAt || !this.inContact(4)) return;
    const { me, city } = this;
    if (Math.hypot(me.vx, me.vz) < 6) return;
    this.blockAt = this.tick + 60;
    const way = Math.atan2(me.vz, me.vx);
    let best: Edge | null = null;
    let least = 0.7;
    for (const e of city.edges) {
      if (e.long < 24 || e.tunnel || e.bridge || this.closed(e)) continue;
      const a = city.nodes[e.a]!;
      const [x, z] = [a.x + e.dx * e.long * 0.5, a.z + e.dz * e.long * 0.5];
      const d = Math.hypot(x - me.x, z - me.z);
      if (d < 95 || d > 150) continue;
      const off = Math.abs(turnTo(way, Math.atan2(z - me.z, x - me.x)));
      if (off < least) [best, least] = [e, off];
    }
    if (!best) return;
    const e = best;
    const a = city.nodes[e.a]!;
    const [x, z] = [a.x + e.dx * e.long * 0.5, a.z + e.dz * e.long * 0.5];
    if (this.vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 11)) return;
    this.blockAt = this.tick + 24 * HZ;
    const yaw = Math.atan2(e.dz, e.dx) + Math.PI / 2;
    // Never quite the whole street: one side of the pavement is left, as wide as a small car.
    const free = this.chance.next() < 0.5 ? 1 : -1;
    for (const k of e.half > 5 ? [-1, 0.25] : [-0.55]) {
      const off = free * k * (e.half > 5 ? 3.9 : 3);
      const v = this.addVehicle(POLICE, paint("black"), x - e.dz * off, z + e.dx * off, yaw + 0.16 * free); // prettier-ignore
      v.kept = "block";
      v.siren = true;
    }
    const w = this.constable(x + e.dx * 4 - e.dz * free * (e.half + 1), z + e.dz * 4 + e.dx * free * (e.half + 1)); // prettier-ignore
    w.mood = Mood.stand;
    w.yaw = way + Math.PI;
    newCop(this, null, w);
    this.happen("block", x, z);
  }
  private catching(): void {
    const { me, tick } = this;
    if (me.wet > 0) {
      me.grabbed = 0;
      return;
    }
    let grip = 0;
    for (const c of this.cops) {
      // Whoever has paint on the windscreen gets hold of nobody.
      if (c.target !== ME || tick - c.seen > 40 || (c.car && c.car.halt > tick)) continue;
      const o = c.car ?? c.walker!;
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      if (me.car) {
        if (speed(me.car) < 2.2 && d < (c.car ? 6.4 : 3.4)) grip = Math.max(grip, 1 / 4);
      } else if (c.walker && d < 1.7) grip = 1 / 0.75;
      else if (c.car && d < 17 && speed(c.car) < 9 && c.car.halt < tick) {
        // One gets out and runs.
        const [s, cs] = [Math.sin(c.car.yaw), Math.cos(c.car.yaw)];
        const w = this.constable(c.car.x + s * 1.7, c.car.z - cs * 1.7);
        const foot = newCop(this, null, w);
        foot.told = tick;
        follow(this, foot, ME);
        c.car.halt = tick + 25 * HZ;
        c.car.siren = false;
      }
    }
    // In the first act they are still a little sleepy.
    const early = this.done.size < 7 ? 0.9 : this.done.size < 16 ? 0.4 : 0;
    me.grabbed = clamp(
      me.grabbed + (grip > 0 ? grip / (1 + 0.45 * this.mercy + early) : -1.2) * DT,
      0,
      1,
    );
    if (me.grabbed >= 1) this.caught();
  }
  /** It costs an afternoon and a little money, never more. */
  caught(): void {
    const { me } = this;
    this.stats.caught++;
    const fine = Math.min(this.money, PRICE.fine);
    this.money -= fine;
    this.happen("caught", me.x, me.z, fine, this.why?.text.join(" · ") ?? "");
    this.calm();
    if (me.car) {
      const v = me.car;
      this.leave();
      if (!v.kept) v.gone = true;
    }
    const p = this.city.place("station");
    this.put(p.doorX, p.doorZ, p.yaw);
    if (this.run?.job.stubborn)
      this.say(p.doorX, p.doorZ, "Out by the back door, quick. I can't stand grey either.", 4); // prettier-ignore
    else this.run?.fail(this, "The police have you. They were polite about it.");
  }
  /** All is forgotten. */
  calm(): void {
    this.heat = 0;
    this.stage = 0;
    this.telling.length = 0;
    this.slip.clear();
    this.why = null;
    this.contactAt = -1e9;
    this.me.grabbed = 0;
    this.air.on = false;
    for (const c of this.cops) {
      c.target = c.eyeing = -1;
      c.sure = 0;
      if (c.car) {
        c.duty = "patrol";
        c.car.way = null;
        c.car.siren = false;
        c.car.halt = 0;
      } else if (!this.posts.some((p) => p.cop === c)) c.walker!.gone = true;
    }
    for (const v of this.vehicles) if (v.kept === "block") v.gone = true;
  }
  /** Sets me down somewhere, with everything around me newly there. */
  put(x: number, z: number, yaw = 0): void {
    const { me } = this;
    if (me.car) this.leave();
    Object.assign(me, { x, z, px: x, pz: z, y: this.city.high(x, z), yaw, vx: 0, vz: 0, wet: 0 });
    me.last = null;
    for (const v of this.vehicles) if (!v.kept && Math.hypot(v.x - x, v.z - z) > 60) v.gone = true;
    for (const c of this.cops) if (c.car) c.car.gone = true;
    for (const w of this.folk) if (!w.kept) w.gone = true;
    this.sweep();
    this.fresh = true;
    this.around();
  }
  /** Fills the streets around me at once. */
  around(): void {
    for (let i = 0; i < 30; i++) park(this);
    for (let i = 0; i < 400 && this.moving() < TRAFFIC; i++) addTraffic(this, 14, 150);
    const most = this.people();
    for (let i = 0, n = this.strolling(); i < 9000 && n < most; i++) if (this.addFolk(0, 84)) n++;
    this.idle(0);
    for (let i = 0; i < 3; i++) muster(this);
    this.fresh = false;
  }
  private moving(): number {
    let n = 0;
    for (const v of this.vehicles) if (v.driver === Driver.traffic) n++;
    return n;
  }
  /** Who stays at the spots of the city: the same people for some hours, fewer at night and in the rain. */
  private idle(near: number): void {
    const { me, folk, city, chance, held } = this;
    const share = 0.82 * this.awake();
    const turn = this.day * 12 + Math.floor(this.hour / 2);
    const wants = (i: number): boolean => ((Math.imul(i + 11, 2654435761) + turn * 40503) >>> 8) % 1000 < share * 1000; // prettier-ignore
    held.clear();
    for (const w of folk) {
      if (w.spot < 0 || w.gone) continue;
      const d = Math.hypot(w.x - me.x, w.z - me.z);
      if (d > 88 || (d > 58 && !wants(w.spot))) w.gone = true;
      else held.add(w.spot);
    }
    for (let i = 0; i < city.spots.length; i++) {
      const p = city.spots[i]!;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < near || d > 84 || held.has(i) || !wants(i)) continue;
      const { edge, s } = city.streetAt(p.x, p.z);
      const w = newWalker(this, this.nextId++, edge, s);
      w.coat = chance.below(COATS.length);
      folk.push(Object.assign(w, { who: -1, name: p.name, x: p.x, z: p.z, px: p.x, pz: p.z, y: city.high(p.x, p.z), yaw: p.yaw, mood: Mood.stand, kept: "idle", spot: i, sits: p.sit })); // prettier-ignore
    }
  }
  private readonly held = new Set<number>();
  /** 0..1: how many are out at this hour and in this weather. */
  private awake(): number {
    const { hour } = this;
    return (0.16 + 0.84 * smooth(5, 8.5, hour) * (1 - 0.62 * smooth(20, 24, hour))) * (1 - 0.35 * this.rain); // prettier-ignore
  }
  /** How many go about near me: by the metres of pavement there, more where the shops are. */
  private people(): number {
    const { me, city } = this;
    if (this.fresh || this.tick % 30 === 0) {
      let room = 0;
      for (const e of city.edges) {
        const a = city.nodes[e.a]!;
        const half = e.long / 2;
        if (Math.hypot(a.x + e.dx * half - me.x, a.z + e.dz * half - me.z) < 74) room += busy(e);
      }
      this.crowd = Math.min(FOLK, room * 0.085);
    }
    return Math.round(this.crowd * this.awake());
  }
  private crowd = 0;
  private strolling(): number {
    let n = 0;
    for (const w of this.folk) if (!w.kept) n++;
    return n;
  }
  private addFolk(near: number, far: number): boolean {
    const { city, chance, me } = this;
    const e = chance.of(city.edges);
    const a = city.nodes[e.a]!;
    const s = chance.between(0.1, 0.9) * e.long;
    const d = Math.hypot(a.x + e.dx * s - me.x, a.z + e.dz * s - me.z);
    // Long and lively streets have more of them.
    if (d < near || d > far || this.closed(e) || chance.next() * 170 > busy(e)) return false;
    this.folk.push(newWalker(this, this.nextId++, e.id, s));
    return true;
  }
  private sweep(): void {
    const { vehicles, folk, cops, posts } = this;
    for (let i = vehicles.length - 1; i >= 0; i--)
      if (vehicles[i]!.gone) {
        const { id } = vehicles[i]!;
        vehicles.splice(i, 1);
        for (const [bay, v] of this.bays) if (v === id) this.bays.delete(bay);
      }
    for (let i = folk.length - 1; i >= 0; i--) if (folk[i]!.gone) folk.splice(i, 1);
    for (let i = cops.length - 1; i >= 0; i--)
      if (cops[i]!.car?.gone || cops[i]!.walker?.gone) cops.splice(i, 1);
    for (let i = posts.length - 1; i >= 0; i--)
      if (!cops.includes(posts[i]!.cop)) posts.splice(i, 1);
  }
  private fill(): void {
    const { me, folk, cops, tick } = this;
    if (this.fresh) this.around();
    tidy(this);
    for (const v of this.vehicles) if (v.kept === "block" && Math.hypot(v.x - me.x, v.z - me.z) > 165) v.gone = true; // prettier-ignore
    for (const w of folk) if (!w.kept && Math.hypot(w.x - me.x, w.z - me.z) > 86) w.gone = true;
    for (const c of cops) {
      if (!c.walker || this.posts.some((p) => p.cop === c)) continue;
      // Out of breath: back into the car.
      const d = Math.hypot(c.walker.x - me.x, c.walker.z - me.z);
      if (d > 75 || (c.duty !== "chase" && tick - c.seen > 9 * HZ && c.seen > 0)) {
        c.walker.gone = true;
        for (const o of cops) if (o.car && o.car.halt > tick && Math.hypot(o.car.x - c.walker.x, o.car.z - c.walker.z) < 60) o.car.halt = 0; // prettier-ignore
      }
    }
    this.sweep();
    if (this.moving() < (this.hour < 5 || this.hour > 23 ? TRAFFIC * 0.55 : TRAFFIC)) for (let i = 0; i < 6; i++) if (addTraffic(this, 88, 150)) break; // prettier-ignore
    park(this);
    if (tick % 4 === 0) {
      const most = this.people();
      if (this.strolling() < most) for (let i = 0; i < 24; i++) if (this.addFolk(58, 84)) break;
    }
    if (tick % 20 === 0) this.idle(58);
    if (tick % 60 === 0) muster(this);
  }
  private fly(): void {
    const { air, me } = this;
    if (!air.on) {
      if (this.stage < 4) return;
      const a = this.chance.between(0, 6.28);
      Object.assign(air, { on: true, x: me.x + Math.cos(a) * 190, z: me.z + Math.sin(a) * 190, vx: 0, vz: 0, sure: 0, leave: 0 }); // prettier-ignore
      air.lx = air.x;
      air.lz = air.z;
      this.happen("stage", air.x, air.z, 5);
    }
    air.px = air.x;
    air.pz = air.z;
    if (this.stage < 3) air.leave += DT;
    const contact = this.inContact(1);
    const swing = this.tick * 0.011;
    // Knows no more than the others: where it was seen last.
    const [tx, tz] = air.leave > 0 ? [air.x + 300, air.z - 300] : contact ? [me.x + me.vx * 0.6, me.z + me.vz * 0.6] : [this.lastX + Math.cos(swing) * 46, this.lastZ + Math.sin(swing * 1.3) * 46]; // prettier-ignore
    const [dx, dz] = [tx - air.x, tz - air.z];
    const d = Math.max(1, Math.hypot(dx, dz));
    const want = Math.min(24, d * 0.7);
    air.vx += ((dx / d) * want - air.vx) * DT * 1.1;
    air.vz += ((dz / d) * want - air.vz) * DT * 1.1;
    air.x += air.vx * DT;
    air.z += air.vz * DT;
    air.lx += (tx - air.lx) * DT * 1.8;
    air.lz += (tz - air.lz) * DT * 1.8;
    // The light cannot reach far from below its machine.
    const l = Math.hypot(air.lx - air.x, air.lz - air.z);
    if (l > 26) [air.lx, air.lz] = [air.x + ((air.lx - air.x) / l) * 26, air.z + ((air.lz - air.z) / l) * 26]; // prettier-ignore
    if (air.leave > 14) air.on = false;
    if (this.tick % 10 || air.leave > 0) return;
    const reach = this.light.day > 0.4 ? 30 : 9;
    if (Math.hypot(me.x - air.lx, me.z - air.lz) > reach) {
      air.sure = Math.max(0, air.sure - 0.05);
      return;
    }
    Object.assign(this.eyes, {
      x: air.lx,
      z: air.lz,
      yaw: 0,
      wide: Math.PI,
      lamp: true,
      above: true,
    });
    if (!this.seeMe(this.eyes)) return;
    const fit = this.slip.fits(this.seen);
    if (fit < 1.8 && !contact) return;
    air.sure += 0.14;
    if (air.sure < 1) return;
    air.sure = 1;
    this.contactAt = this.tick;
    this.lastX = me.x;
    this.lastZ = me.z;
    if (this.tick % (3 * HZ) < 10) {
      this.telling.push({ due: this.tick + 1, by: null, who: "The helicopter", from: "above", street: this.city.nameAt(me.x, me.z), x: me.x, z: me.z, deed: "escape", seen: { ...this.seen }, heat: 1 }); // prettier-ignore
    }
  }
}
