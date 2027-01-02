/** The rules: one step is a sixtieth of a second. No picture, no clock of the computer, no chance but its own. */
import { B, digTime, FULL, type Item, ITEMS, KINDS, LOOSE, MOST, PLACES, RECIPES, type Recipe, STOPS, T, TIGHT, type Tool, TOOLS } from "./blocks"; // prettier-ignore
import { Chance } from "./chance";
import { Foes } from "./foes";
import { COURT, type Land, towerWalls } from "./gen";
import { around, cellOf, columnAt, COLUMNS, disc, HIGH, inside, layerAt, outside, SEA, SIDE_X, SIDE_Z, STEP, xOf, yOf, zOf } from "./grid"; // prettier-ignore
import { CHAPTERS, DRY_STONES, LETTERS, MARKS, NIGHT } from "./story";
import { DAY, HZ, level, nextSpring, nightAt, type Tide, tideOf } from "./tide";
import { Water } from "./water";

export type Mode = "story" | "quiet" | "daily" | "free";
export type What =
  | "dig"
  | "dug"
  | "tool"
  | "place"
  | "gather"
  | "fell"
  | "splash"
  | "jump"
  | "land"
  | "step"
  | "hurt"
  | "faint"
  | "wake"
  | "made"
  | "broke"
  | "washed"
  | "out"
  | "lit"
  | "ring"
  | "pump"
  | "swing"
  | "hit"
  | "gone"
  | "sting"
  | "relic"
  | "letter"
  | "gave"
  | "chapter"
  | "won"
  | "lostnight"
  | "dusk"
  | "peak"
  | "ebb"
  | "dawn"
  | "eat"
  | "mark"
  | "no";
export interface Happening {
  what: What;
  x: number;
  y: number;
  z: number;
  n: number;
}
export interface Input {
  /** To the right and forward, -1..1. */
  x: number;
  y: number;
  /** 0 looks to -z and grows to the left. */
  yaw: number;
  pitch: number;
  jump: boolean;
  run: boolean;
  dig: boolean;
  use: boolean;
}
export interface Part {
  cell: number;
  kind: number;
  /** A lamp burns, a windmill has work, a sluice is open. */
  on: boolean;
  /** Steps until a bell can ring again, or a pump has been worked for. */
  rest: number;
  yaw: number;
}
export interface Aim {
  cell: number;
  /** The empty cell in front of it. */
  before: number;
  /** Something on a column instead, or -1. */
  thing: number;
  foe: number;
}
/** What one reads in the morning. */
export interface Morning {
  day: number;
  /** Metres. */
  high: number;
  held: number;
  best: number;
  washed: number;
  found: string[];
  marks: string[];
  /** Of the great night. */
  great: "won" | "lost" | null;
}

/** A way one column wide has to let one through: it narrows to a quarter of a metre on both sides. */
export const RADIUS = 0.235;
export const TALL = 1.72;
export const EYES = 1.58;
const WALK = 4.4;
const RUN = 6.4;
const SWIM = 2.9;
const GRAVITY = 21;
const JUMP = 7.1;
const REACH = 4.6;
/** A lamp keeps them this far away. */
export const GLOW = 6.5;
const BREATH = 16 * HZ;
const PLACE_REST = 13;
/** Kinds of things, by how one meets them. */
const TREES: ReadonlySet<number> = new Set([T.pine, T.oak]);
const SMALL: Partial<Record<number, readonly [Item, number][]>> = {
  [T.bush]: [["berry", 3]],
  [T.reed]: [["reed", 2]],
  [T.flax]: [["reed", 3]],
  [T.kelp]: [["reed", 1]],
  [T.shell]: [["shell", 1]],
  [T.drift]: [["timber", 1]],
  [T.amber]: [["amber", 1]],
  [T.mushroom]: [["berry", 1]],
  [T.coral]: [["shell", 1]],
  [T.stones]: [["palestone", 2]],
  [T.sapling]: [["sapling", 1]],
  [T.tuft]: [],
  [T.flower]: [],
  [T.bare]: [],
  [T.stump]: [["timber", 1]],
};

export class World {
  readonly blocks: Uint8Array;
  readonly thing: Uint8Array;
  readonly thingAt: Uint8Array;
  readonly water: Water;
  readonly chance: Chance;
  readonly foes: Foes;
  /** What a cell was in the beginning, for each that is different now. */
  readonly origin = new Map<number, number>();
  /** Columns whose thing is different now. */
  readonly touched = new Set<number>();
  /** Things that grow again: column, what, on which day. */
  growing: { column: number; kind: number; day: number }[] = [];
  readonly parts = new Map<number, Part>();
  /** What the sea can carry off. */
  readonly loose = new Set<number>();
  readonly held = new Uint8Array(COLUMNS);
  heldNow = 0;
  heldBest = 0;

  tick = 0;
  /** From 1 on. */
  day = 1;
  /** Steps since dawn. */
  hour = 0;
  tide: Tide;
  /** The day of the great spring tide, 0 while nobody knows. */
  great = 0;
  /** The daily round is over. */
  over = false;

  bag = new Map<Item, number>();
  readonly tools = new Set<Tool>();
  holding: Item | null = null;
  chapter = 0;
  /** What was brought to the tower for this chapter. */
  given = new Map<Item, number>();
  readonly relics = new Set<number>();
  readonly letters = new Set<number>();
  readonly marks = new Set<number>();
  morning: Morning | null = null;

  // The player.
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  onGround = false;
  /** Share of the body under water, and whether the eyes are. */
  wet = 0;
  under = false;
  breath = BREATH;
  hearts = 10;
  spared = 0;
  private calmFor = 0;
  asleep = false;
  fly = false;
  /** Steps left of a hot supper. */
  warm = 0;
  /** Bed: a cell, or -1. */
  bed = -1;
  readonly input: Input = { x: 0, y: 0, yaw: 0, pitch: 0, jump: false, run: false, dig: false, use: false }; // prettier-ignore
  readonly aim: Aim = { cell: -1, before: -1, thing: -1, foe: -1 };
  /** How much of the block in front is dug, 0..1. */
  digging = 0;
  private digCell = -1;
  private placing = 0;
  private used = false;
  private strode = 0;
  /** Steps until the hand can strike again. */
  swing = 0;
  private lost = new Map<Item, number>();
  private washedNow = 0;
  private foundNow: string[] = [];
  private flame = false;

  readonly events: Happening[] = Array.from({ length: 96 }, () => ({ what: "no", x: 0, y: 0, z: 0, n: 0 })); // prettier-ignore
  eventCount = 0;
  /** Hears of every changed cell, and of columns whose thing is another one. */
  onCell: (cell: number) => void = () => {};
  onWet: (cell: number) => void = () => {};
  onThing: (column: number) => void = () => {};

  constructor(
    readonly land: Land,
    readonly mode: Mode = "story",
  ) {
    this.blocks = land.blocks;
    this.thing = land.thing;
    this.thingAt = land.thingAt;
    this.water = new Water(this.blocks);
    this.water.changed = (cell) => this.onWet(cell);
    this.water.broke = (cell) => this.drown(cell);
    this.chance = new Chance(land.seed ^ 0x7a11);
    this.foes = new Foes(this);
    this.tide = this.tideFor(1);
    if (mode === "daily") {
      this.hour = Math.round(DAY * 0.2);
      this.tools.add("spade").add("pick");
      for (const [item, n] of [["dike", 24], ["lamp", 2], ["bridge", 4], ["ladder", 4]] as const) this.give(item, n); // prettier-ignore
    }
    if (mode === "free") {
      for (const t of Object.keys(TOOLS) as Tool[]) this.tools.add(t);
      for (const i of ITEMS) this.bag.set(i, MOST);
    }
    this.water.settle(this.seaLevel());
    this.stand(land.spawn);
    // The way to the tower lies ahead.
    this.input.yaw = Math.atan2(this.x - xOf(land.tower), this.z - zOf(land.tower));
  }

  // ---- time and tide ----

  /** 0 dawn, 1 the next one. */
  get part(): number {
    return this.hour / DAY;
  }
  get night(): number {
    return nightAt(this.part);
  }
  tideFor(day: number): Tide {
    if (this.mode === "daily") return { high: 6, low: 4, spring: true, weather: "clear" };
    return tideOf(day, this.great);
  }
  /** Layers from the ground up. */
  seaLevel(): number {
    return SEA - 0.04 + level(this.tide, this.part);
  }
  get isGreat(): boolean {
    return this.great > 0 && this.day === this.great;
  }

  // ---- small helpers ----

  say(what: What, x = this.x, y = this.y, z = this.z, n = 0): void {
    if (this.eventCount >= this.events.length) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.x = x;
    e.y = y;
    e.z = z;
    e.n = n;
  }
  private sayAt(what: What, cell: number, n = 0): void {
    const c = Math.floor(cell / HIGH);
    this.say(what, xOf(c), yOf(cell % HIGH) + STEP / 2, zOf(c), n);
  }
  count(item: Item): number {
    return this.mode === "free" ? MOST : (this.bag.get(item) ?? 0);
  }
  give(item: Item, n = 1): void {
    this.bag.set(item, Math.min(MOST, (this.bag.get(item) ?? 0) + n));
  }
  take(item: Item, n = 1): boolean {
    if (this.mode === "free") return true;
    const have = this.bag.get(item) ?? 0;
    if (have < n) return false;
    if (have === n) this.bag.delete(item);
    else this.bag.set(item, have - n);
    return true;
  }
  /** The first layer above the topmost block of a column that one can stand on. */
  topOf(column: number, from = HIGH - 1): number {
    const o = cellOf(column, 0);
    let y = from;
    while (y >= 0 && !STOPS[this.blocks[o + y]!]) y--;
    return y + 1;
  }
  set(cell: number, block: number, yaw = 0): void {
    const was = this.blocks[cell]!;
    if (was === block) return;
    if (!this.origin.has(cell)) this.origin.set(cell, was);
    else if (this.origin.get(cell) === block) this.origin.delete(cell);
    this.blocks[cell] = block;
    this.parts.delete(cell);
    this.loose.delete(cell);
    if (this.bed === cell) this.bed = -1;
    if (LOOSE[block] && this.origin.has(cell)) this.loose.add(cell);
    if (block >= B.lamp) this.parts.set(cell, { cell, kind: block, on: block === B.lamp && this.water.at(cell) < 0.2, rest: 0, yaw }); // prettier-ignore
    if (TIGHT[was] !== TIGHT[block]) this.water.edited(cell);
    this.onCell(cell);
  }
  setThing(column: number, kind: number, at = this.topOf(column)): void {
    this.thing[column] = kind;
    this.thingAt[column] = at;
    this.touched.add(column);
    this.onThing(column);
  }
  /** Whether nothing solid is above a cell. */
  openSky(cell: number): boolean {
    for (let c = cell + 1; c % HIGH !== 0; c++) if (STOPS[this.blocks[c]!]) return false;
    return true;
  }
  /** A burning lamp or the hearth is near. */
  isLit(x: number, y: number, z: number, more = 0): boolean {
    for (const p of this.parts.values()) {
      if (p.kind !== B.lamp || !p.on) continue;
      const c = Math.floor(p.cell / HIGH);
      const d = (xOf(c) - x) ** 2 + (zOf(c) - z) ** 2 + (yOf(p.cell % HIGH) - y) ** 2;
      if (d < (GLOW + more) ** 2) return true;
    }
    if (!this.flame) return false;
    const { tower } = this.land;
    return (xOf(tower) - x) ** 2 + (zOf(tower) - z) ** 2 < (9 + more) ** 2;
  }
  get flameBurns(): boolean {
    return this.flame;
  }
  /** Something from the pack for a recipe: jelly burns as well as amber. */
  has(recipe: Recipe): boolean {
    for (const [item, n] of Object.entries(recipe.of) as [Item, number][])
      if (this.count(item) + (item === "amber" ? this.count("jelly") : 0) < n) return false;
    return true;
  }
  /** Benches and kilns within reach. */
  near(kind: "bench" | "kiln"): boolean {
    if (this.mode === "free") return true;
    for (const p of this.parts.values()) {
      if (p.kind !== B[kind]) continue;
      const c = Math.floor(p.cell / HIGH);
      if ((xOf(c) - this.x) ** 2 + (zOf(c) - this.z) ** 2 < 36 && Math.abs(yOf(p.cell % HIGH) - this.y) < 4) return true; // prettier-ignore
    }
    return false;
  }
  canMake(recipe: Recipe): boolean {
    return this.has(recipe) && (!recipe.at || this.near(recipe.at)) && !(recipe.makes in TOOLS && this.tools.has(recipe.makes as Tool)); // prettier-ignore
  }
  make(recipe: Recipe): boolean {
    if (!this.canMake(recipe)) return false;
    for (const [item, n] of Object.entries(recipe.of) as [Item, number][]) {
      const own = Math.min(n, this.count(item));
      this.take(item, own);
      if (own < n) this.take("jelly", n - own);
    }
    if (recipe.makes in TOOLS) this.tools.add(recipe.makes as Tool);
    else this.give(recipe.makes as Item, recipe.count);
    this.say("made", this.x, this.y, this.z, RECIPES.indexOf(recipe));
    return true;
  }

  // ---- the step ----

  step(): void {
    this.tick++;
    if (this.over) return;
    this.pass();
    this.water.step();
    this.move();
    this.look();
    this.work();
    this.foes.step();
    this.live();
  }

  /** The clock, and what belongs to an hour. */
  private pass(): void {
    const was = this.part;
    this.hour++;
    const now = this.part;
    const at = (part: number): boolean => was < part && now >= part;
    if (this.hour % 3 === 0) this.water.move(this.seaLevel());
    if (at(0.06)) this.strand(true);
    if (at(0.27)) this.say("ebb");
    if (at(0.645)) this.say("dusk", this.x, this.y, this.z, Number(this.isGreat));
    if (at(0.84)) this.judge();
    if (now > 0.68 && now < 0.93 && this.hour % 150 === 0) this.wash();
    if (this.hour % 20 === 0) this.watch();
    if (this.hour >= DAY) this.dawn();
  }
  /** Lamps, the hearth, sluices and pumps. */
  private watch(): void {
    const { water } = this;
    for (const p of this.parts.values()) {
      if (p.kind === B.lamp && p.on && water.at(p.cell) > 0.3) {
        p.on = false;
        this.sayAt("out", p.cell);
      } else if (p.kind === B.sluice) {
        const y = p.cell % HIGH;
        p.on = this.water.level < y + 0.1 && water.lift(p.cell, 160, y) > 0;
      } else if (p.kind === B.pump) {
        const driven = p.rest > 0 || this.windNear(p.cell);
        p.on = driven && water.lift(p.cell, p.rest > 0 ? 170 : 60) > 0;
        if (p.rest > 0) p.rest = Math.max(0, p.rest - 20);
      } else if (p.rest > 0) p.rest = Math.max(0, p.rest - 20);
    }
    if (this.night < 0.1) this.dryUp();
    const hearth = cellOf(this.land.tower, COURT);
    if (this.flame && water.at(hearth) > 0.3) {
      this.flame = false;
      this.sayAt("out", hearth);
    }
  }
  /** By day the sun dries puddles that lie open and are no deeper than a layer: within two minutes. */
  private dryUp(): void {
    const { pool } = this.water;
    for (let i = 0; i < 736; i++) {
      const c = (this.scanned = (this.scanned + 1) % COLUMNS);
      const cell = cellOf(c, Math.min(HIGH - 2, this.topOf(c)));
      if (pool[cell] && !pool[cell + 1]) this.water.sip(cell, 13);
    }
  }
  private scanned = 0;
  private windNear(cell: number): boolean {
    const c = Math.floor(cell / HIGH);
    for (const p of this.parts.values()) {
      if (p.kind !== B.windmill) continue;
      const m = Math.floor(p.cell / HIGH);
      if ((xOf(m) - xOf(c)) ** 2 + (zOf(m) - zOf(c)) ** 2 < 100) return true;
    }
    return false;
  }
  /** The sea gnaws at what is loose and was put there by hand. */
  private wash(): void {
    if (this.loose.size === 0) return;
    const { chance, water } = this;
    const strength = this.tide.weather === "storm" ? 4 : this.tide.spring ? 3 : 2;
    const cells = [...this.loose];
    for (let i = 0; i < strength * 4; i++) {
      const cell = cells[chance.below(cells.length)]!;
      if (!this.loose.has(cell)) continue;
      let wet = water.sea[cell + 1] !== 0;
      const c = Math.floor(cell / HIGH);
      for (const o of around(c)) wet ||= water.sea[cell + o * HIGH] !== 0;
      if (!wet || (this.blocks[cell] !== B.sand && chance.next() < 0.5)) continue;
      this.washAway(cell);
    }
  }
  washAway(cell: number): void {
    this.sayAt("washed", cell, this.blocks[cell]);
    this.washedNow++;
    this.set(cell, B.air);
  }
  /** Water has come into a dry cell. */
  private drown(cell: number): void {
    const column = Math.floor(cell / HIGH);
    if (this.tick % 7 === 0) this.sayAt("broke", cell);
    const kind = this.thing[column]!;
    if (!kind || this.thingAt[column] !== cell % HIGH) return;
    // Loose things float off, and lie on a shore in the morning.
    if (
      kind === T.shell ||
      kind === T.drift ||
      kind === T.sapling ||
      kind === T.mushroom ||
      kind === T.flower ||
      kind === T.flax
    ) {
      // prettier-ignore
      if (kind === T.drift || kind === T.flax) this.lost.set(kind === T.drift ? "timber" : "reed", (this.lost.get(kind === T.drift ? "timber" : "reed") ?? 0) + 1); // prettier-ignore
      this.setThing(column, T.none);
    }
  }
  /** At the height of the tide: what of the land that the sea would have is dry? */
  private judge(): void {
    this.say("peak");
    const { ground } = this.land;
    const wet = this.natural();
    this.heldNow = 0;
    for (let c = 0; c < COLUMNS; c++) {
      this.held[c] = 0;
      if (!wet[c] || !inside(c)) continue;
      // A floor counts under its roof, a wall on its top.
      const o = cellOf(c, 0);
      let y = Math.min(HIGH - 1, Math.max(ground[c]!, 1));
      while (y > 1 && !FULL[this.blocks[o + y - 1]!]) y--;
      while (y < HIGH - 1 && FULL[this.blocks[o + y]!]) y++;
      if (this.water.isWet(o + y)) continue;
      this.held[c] = 1;
      this.heldNow++;
    }
    if (this.isGreat) {
      let dry = 0;
      for (const s of this.land.stones) if (this.stoneDry(s)) dry++;
      this.greatDry = dry;
      this.greatFlame = this.flame;
    }
  }
  greatDry = 0;
  greatFlame = false;
  /** Which columns the sea would cover at this height if nobody had built anything. */
  private natural(): Uint8Array {
    const { ground } = this.land;
    const wet = new Uint8Array(COLUMNS);
    const queue = [0];
    wet[0] = 1;
    const high = this.water.level;
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i]!;
      for (const o of around(c)) {
        const n = c + o;
        if (n < 0 || n >= COLUMNS || wet[n] || ground[n]! >= high) continue;
        wet[n] = 1;
        queue.push(n);
      }
    }
    return wet;
  }
  stoneDry(column: number): boolean {
    const cell = cellOf(column, this.thingAt[column]!);
    return !this.water.isWet(cell) && this.openSky(cell - 1);
  }

  private dawn(): void {
    const night = this.tide;
    const great = this.isGreat;
    this.heldBest = Math.max(this.heldBest, this.heldNow);
    const morning: Morning = { day: this.day, high: night.high * STEP, held: this.heldNow, best: this.heldBest, washed: this.washedNow, found: [], marks: [], great: null }; // prettier-ignore
    if (great && this.chapter === NIGHT) {
      const won = this.greatFlame && this.greatDry >= DRY_STONES;
      morning.great = won ? "won" : "lost";
      if (won) {
        this.chapter++;
        this.say("won");
      } else {
        this.great = nextSpring(this.day + 1);
        this.say("lostnight");
      }
    }
    this.asleep = false;
    if (this.mode === "daily") {
      this.morning = morning;
      this.over = true;
      this.say("dawn");
      return;
    }
    this.day++;
    this.hour = 0;
    this.tide = this.tideFor(this.day);
    // The ground that was held turns green.
    for (let c = 0; c < COLUMNS; c++) {
      if (!this.held[c]) continue;
      const y = this.topOf(c);
      const cell = cellOf(c, y - 1);
      const b = this.blocks[cell]!;
      if (
        (b === B.turf || b === B.soil || b === B.sand || b === B.clay || b === B.shingle) &&
        this.openSky(cell)
      ) {
        // prettier-ignore
        // The colour of the ground is no work of one's own that the sea could take.
        this.set(cell, B.polder);
      }
      if (this.blocks[cell] === B.polder && !this.thing[c] && !this.water.isWet(cell + 1)) {
        const luck = this.chance.next();
        if (luck < 0.16) this.setThing(c, T.flower, y);
        else if (luck < 0.23) this.setThing(c, T.flax, y);
        else if (luck < 0.26) this.setThing(c, T.bush, y);
      }
    }
    for (const [i, m] of MARKS.entries())
      if (!this.marks.has(i) && this.heldNow >= m.held) {
        this.marks.add(i);
        morning.marks.push(m.says);
        this.say("mark", this.x, this.y, this.z, i);
      }
    const ripe = this.growing.filter((g) => g.day <= this.day);
    this.growing = this.growing.filter((g) => g.day > this.day);
    for (const { column, kind } of ripe) {
      const is = this.thing[column]!;
      if (is === T.stump || is === T.bare || is === T.sapling || is === T.none) {
        const y = this.topOf(column);
        const on = this.blocks[cellOf(column, y - 1)];
        if (!this.water.isWet(cellOf(column, y)) && (kind === T.reed || on === B.turf || on === B.soil || on === B.polder)) this.setThing(column, kind, y); // prettier-ignore
      }
    }
    this.strand(false);
    morning.found = this.foundNow;
    this.foundNow = [];
    this.washedNow = 0;
    this.morning = morning;
    this.hearts = this.mostHearts;
    this.say("dawn");
  }
  /** What the sea leaves behind: in the morning on the shore, with the ebb further out. */
  private strand(ebb: boolean): void {
    if (this.mode === "daily" && !ebb) return;
    const { chance } = this;
    const from = ebb ? SEA - this.tide.low : SEA;
    const to = ebb ? SEA - 1 : SEA + 3;
    const wanted = ebb ? 10 + this.tide.low * 2 : 26;
    let left = wanted;
    let bundle = ebb ? Math.floor(this.tide.low / 2) : 0;
    for (let i = 0; i < 9000 && left > 0; i++) {
      const c = chance.below(COLUMNS);
      if (!inside(c) || this.thing[c]) continue;
      const y = this.topOf(c);
      if (y < from || y > to) continue;
      const on = this.blocks[cellOf(c, y - 1)]!;
      if (on !== B.sand && on !== B.shingle && on !== B.clay && on !== B.reef) continue;
      if (!ebb && this.water.isWet(cellOf(c, y))) continue;
      left--;
      const luck = chance.next();
      if (bundle > 0 && y < SEA - 1) {
        bundle--;
        this.setThing(c, T.bundle, y);
      } else if (luck < 0.42) this.setThing(c, T.shell, y);
      else if (luck < 0.68) this.setThing(c, T.drift, y);
      else if (luck < 0.86) this.setThing(c, T.amber, y);
      else if (!ebb) this.setThing(c, T.reed, y);
      else this.setThing(c, T.shell, y);
    }
    if (ebb || this.lost.size === 0) return;
    // What was lost lies in one bundle, not far from where one starts.
    for (const c of disc(this.home(), 14)) {
      const y = this.topOf(c);
      if (this.thing[c] || y > SEA + 4 || this.water.isWet(cellOf(c, y)) || !inside(c)) continue;
      this.setThing(c, T.bundle, y);
      this.lostAt = c;
      this.foundNow.push("A bundle of your things lies on the shore");
      return;
    }
  }
  /** The bundle with what was lost; every other one holds something of the sea's. */
  lostAt = -1;

  // ---- the player ----

  get mostHearts(): number {
    let most = 10;
    for (const i of this.marks) if (MARKS[i]!.gives === "heart") most += 2;
    return most;
  }
  get mostBreath(): number {
    let most = BREATH;
    for (const i of this.marks) if (MARKS[i]!.gives === "breath") most *= 1.8;
    return most;
  }
  columnHere(): number {
    return columnAt(this.x, this.z);
  }
  layerHere(): number {
    return Math.min(HIGH - 1, Math.max(0, layerAt(this.y + 0.02)));
  }
  stand(column: number): void {
    this.x = xOf(column);
    this.z = zOf(column);
    this.y = yOf(this.topOf(column));
    this.vx = this.vy = this.vz = 0;
  }
  /** Where one wakes up: beside the bed, or the first dry place around the landing. */
  home(): number {
    if (this.bed >= 0) return Math.floor(this.bed / HIGH);
    return this.land.spawn;
  }
  private wake(): void {
    const from = this.home();
    let best = from;
    for (const c of disc(from, 24)) {
      if (!inside(c)) continue;
      const y = this.topOf(c);
      const o = cellOf(c, y);
      if (y >= HIGH - 5 || this.water.isWet(o)) continue;
      // Not into a hole that will fill.
      if (this.bed < 0 && y < this.water.level + 2 && this.part > 0.6) continue;
      best = c;
      break;
    }
    this.stand(best);
  }
  hurt(n: number): boolean {
    if (this.spared > 0 || this.mode === "quiet" || this.mode === "free") return false;
    this.hearts -= n;
    this.spared = 70;
    this.calmFor = 0;
    this.asleep = false;
    this.say("hurt", this.x, this.y, this.z, n);
    if (this.hearts <= 0) this.faint();
    return true;
  }
  private faint(): void {
    this.say("faint");
    // Half of what was gathered goes to the sea, and comes back on some shore.
    for (const item of [
      "timber",
      "reed",
      "shell",
      "clay",
      "sand",
      "soil",
      "palestone",
      "copper",
      "amber",
      "berry",
    ] as const) {
      // prettier-ignore
      const n = Math.floor((this.bag.get(item) ?? 0) / 2);
      if (n > 0 && this.take(item, n)) this.lost.set(item, (this.lost.get(item) ?? 0) + n);
    }
    this.hearts = this.mostHearts;
    this.breath = this.mostBreath;
    this.spared = 240;
    this.wake();
  }

  /** Whether something in a column stands in the way between two heights. */
  private blocked(column: number, low: number, high: number): boolean {
    const o = cellOf(column, 0);
    const from = Math.max(0, layerAt(low + 0.02));
    const to = Math.min(HIGH - 1, layerAt(high - 0.02));
    for (let y = from; y <= to; y++) if (STOPS[this.blocks[o + y]!]) return true;
    return TREES.has(this.thing[column]!) && low < yOf(this.thingAt[column]!) + 3 && high > yOf(this.thingAt[column]!); // prettier-ignore
  }
  private readonly out = { x: 0, z: 0 };
  /** Pushes the player out of walls. Steps of a layer do not count. */
  private slide(): void {
    for (let round = 0; round < 3; round++) {
      const here = columnAt(this.x, this.z);
      let pushed = false;
      const by = around(here);
      for (let k = -1; k < 6; k++) {
        const c = k < 0 ? here : here + by[k]!;
        if (c < 0 || c >= COLUMNS) continue;
        const tree = TREES.has(this.thing[c]!);
        if (tree && !this.solidIn(c)) {
          const dx = this.x - xOf(c);
          const dz = this.z - zOf(c);
          const d = Math.sqrt(dx * dx + dz * dz);
          const base = yOf(this.thingAt[c]!);
          if (d < 0.5 && d > 0.001 && this.y < base + 3 && this.y + TALL > base) {
            this.x += (dx / d) * (0.5 - d);
            this.z += (dz / d) * (0.5 - d);
            pushed = true;
          }
          continue;
        }
        const step = this.onGround || this.wet > 0.2 ? STEP + 0.03 : 0.08;
        if (!this.solidAbove(c, this.y + step)) continue;
        const d = outside(c, this.x, this.z, this.out);
        if (d >= RADIUS) continue;
        this.x += this.out.x * (RADIUS - d + 0.0005);
        this.z += this.out.z * (RADIUS - d + 0.0005);
        const into = this.vx * this.out.x + this.vz * this.out.z;
        if (into < 0) {
          this.vx -= into * this.out.x;
          this.vz -= into * this.out.z;
        }
        pushed = true;
      }
      if (!pushed) return;
    }
  }
  private solidIn(column: number): boolean {
    return this.blockedByBlocks(column, this.y + STEP, this.y + TALL);
  }
  private blockedByBlocks(column: number, low: number, high: number): boolean {
    const o = cellOf(column, 0);
    const from = Math.max(0, layerAt(low + 0.02));
    const to = Math.min(HIGH - 1, layerAt(high - 0.02));
    for (let y = from; y <= to; y++) if (STOPS[this.blocks[o + y]!]) return true;
    return false;
  }
  /** A wall for somebody whose feet can climb to `foot`; a step without room for the head is one, too. */
  private solidAbove(column: number, foot: number): boolean {
    if (this.blockedByBlocks(column, foot, this.y + TALL)) return true;
    const top = this.support(column, foot);
    return top > this.y + 0.03 && this.blockedByBlocks(column, top, top + TALL);
  }
  /** Highest floor in a column at or below a height. */
  private support(column: number, below: number): number {
    const o = cellOf(column, 0);
    let y = Math.min(HIGH - 1, layerAt(below + 0.01) - 1);
    while (y >= 0 && !STOPS[this.blocks[o + y]!]) y--;
    return yOf(y + 1);
  }
  /** Floor under the player's feet: the highest of what is under the soles. */
  private floor(reach: number): number {
    const here = columnAt(this.x, this.z);
    let best = this.support(here, this.y + reach);
    const by = around(here);
    for (let k = 0; k < 6; k++) {
      const c = here + by[k]!;
      if (c < 0 || c >= COLUMNS || outside(c, this.x, this.z, this.out) > RADIUS * 0.62) continue;
      const top = this.support(c, this.y + reach);
      if (top > best && !this.blockedByBlocks(c, top, top + TALL)) best = top;
    }
    return best;
  }

  /** How deep one stands in water, for somebody who has just been put somewhere. */
  sense(): void {
    const surface = yOf(this.water.surface(this.columnHere(), this.layerHere()));
    this.wet = Math.min(1, Math.max(0, (surface - this.y) / TALL));
    this.under = surface > this.y + EYES + 0.04;
  }
  private move(): void {
    const { input, water } = this;
    const dt = 1 / HZ;
    if (this.asleep) {
      this.vx = this.vz = 0;
      return;
    }
    const here = columnAt(this.x, this.z);
    const feet = Math.min(HIGH - 1, Math.max(0, layerAt(this.y + 0.02)));
    const surface = yOf(water.surface(here, feet));
    const sunk = Math.min(1, Math.max(0, (surface - this.y) / TALL));
    if (this.wet < 0.15 && sunk >= 0.15 && this.vy < -3) this.say("splash", this.x, surface, this.z, -this.vy); // prettier-ignore
    this.wet = sunk;
    this.under = surface > this.y + EYES + 0.04;
    const swims = sunk > 0.62;
    const ladder = this.blocks[cellOf(here, feet)] === B.ladder || this.blocks[cellOf(here, Math.min(HIGH - 1, feet + 1))] === B.ladder; // prettier-ignore
    const more = (this.warm > 0 ? 1.18 : 1) * (this.stride ? 1.1 : 1);
    const fastest = (this.fly ? 12 : swims ? SWIM : (input.run ? RUN : WALK) * (1 - 0.45 * sunk)) * more; // prettier-ignore
    let [mx, my] = [input.x, input.y];
    const size = Math.hypot(mx, my);
    if (size > 1) [mx, my] = [mx / size, my / size];
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    const wx = (mx * cos - my * sin) * fastest;
    const wz = (-mx * sin - my * cos) * fastest;
    const grip = this.onGround ? 12 : swims || this.fly ? 5 : 3.2;
    const pull = 1 - Math.exp(-grip * dt);
    this.vx += (wx - this.vx) * pull;
    this.vz += (wz - this.vz) * pull;
    if (this.fly) {
      const up = (input.jump ? 1 : 0) - (input.run ? 1 : 0);
      this.vy += (up * 9 - this.vy) * 0.15;
    } else if (ladder) {
      const up = input.jump || (my > 0.2 && input.pitch > -0.5) ? 3 : my > 0.2 ? -3 : input.y < -0.2 ? -3 : 0; // prettier-ignore
      this.vy += (up - this.vy) * 0.3;
    } else if (swims) {
      // Up with the jump, down with the look; at rest one floats with the eyes over the water.
      const look = my > 0.3 ? Math.sin(input.pitch) * my * SWIM * more : 0;
      const float = (sunk - 0.84) * 9;
      const wanted = input.jump ? 3.4 : look < -0.9 ? look : this.under && look > 0.4 ? look + 1 : this.under && !input.jump ? 0.35 : float; // prettier-ignore
      this.vy += (wanted - this.vy) * (1 - Math.exp(-6 * dt));
      // Out of the water onto a shore.
      if (input.jump && sunk < 0.9 && size > 0.3) this.vy = Math.max(this.vy, 5.6);
    } else {
      this.vy -= GRAVITY * (1 - 0.5 * sunk) * dt;
      if (input.jump && this.onGround) {
        this.vy = JUMP;
        this.onGround = false;
        this.say("jump");
      }
      if (this.vy < -30) this.vy = -30;
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.slide();
    const fell = this.vy;
    const climbs = this.onGround || swims || sunk > 0.2;
    this.y += this.vy * dt;
    const floor = this.floor(climbs ? STEP + 0.03 : 0.08);
    const sticks = this.onGround && fell <= 0 && this.y > floor && this.y - floor < STEP + 0.06;
    if (this.y <= floor || (sticks && !this.fly && !swims && !ladder)) {
      const drop = floor - this.y;
      this.y = floor;
      if (!this.onGround && fell < -4) {
        this.say("land", this.x, this.y, this.z, -fell);
        if (fell < -12.5 && sunk < 0.3) this.hurt(Math.min(6, Math.round((-fell - 11) * 0.8)));
      }
      if (fell <= 0 || drop > 0) this.vy = Math.max(0, fell > 0 && drop < 0.01 ? fell : 0);
      this.onGround = this.vy <= 0;
    } else this.onGround = false;
    // The head under a roof.
    const head = layerAt(this.y + TALL);
    if (this.vy > 0 && head < HIGH && STOPS[this.blocks[cellOf(columnAt(this.x, this.z), head)]!]) {
      this.vy = 0;
      this.y = Math.min(this.y, yOf(head) - TALL - 0.001);
    }
    const edge = 74;
    this.x = Math.min(edge, Math.max(-edge, this.x));
    this.z = Math.min(edge, Math.max(-edge, this.z));
    if (this.onGround || swims) {
      this.strode += Math.hypot(this.vx, this.vz) * dt;
      if (this.strode > (swims ? 1.6 : 1.9)) {
        this.strode = 0;
        this.say("step", this.x, this.y, this.z, swims ? -1 : this.wet > 0.05 ? -2 : this.blocks[cellOf(columnAt(this.x, this.z), Math.max(0, layerAt(this.y + 0.02) - 1))]); // prettier-ignore
      }
    }
  }
  private get stride(): boolean {
    for (const i of this.marks) if (MARKS[i]!.gives === "stride") return true;
    return false;
  }

  /** Breath, hearts, sleep. */
  private live(): void {
    if (this.spared > 0) this.spared--;
    if (this.warm > 0) this.warm--;
    this.calmFor++;
    if (this.under && this.mode !== "free") {
      this.breath--;
      if (this.breath <= 0 && this.tick % 60 === 0) {
        this.spared = 0;
        if (this.mode === "quiet") this.breath = this.mostBreath;
        else this.hurt(2);
      }
    } else this.breath = Math.min(this.mostBreath, this.breath + 6);
    if (this.calmFor > 8 * HZ && this.calmFor % (6 * HZ) === 0 && this.hearts < this.mostHearts)
      this.hearts++;
    if (this.asleep && this.bed >= 0 && this.water.at(this.bed) > 0.1) {
      this.asleep = false;
      this.say("wake");
    }
  }

  // ---- hands ----

  /** What is in the middle of the picture. */
  private look(): void {
    if (this.asleep) return;
    const { input, aim } = this;
    const flat = Math.cos(input.pitch);
    const dx = -Math.sin(input.yaw) * flat;
    const dy = Math.sin(input.pitch);
    const dz = -Math.cos(input.yaw) * flat;
    const eye = this.y + EYES;
    aim.cell = aim.before = aim.thing = aim.foe = -1;
    let last = -1;
    for (let d = 0.1; d < REACH; d += 0.045) {
      const y = eye + dy * d;
      const layer = layerAt(y);
      if (layer < 0 || layer >= HIGH) break;
      const x = this.x + dx * d;
      const z = this.z + dz * d;
      const c = columnAt(x, z);
      const cell = cellOf(c, layer);
      const foe = this.foes.at(x, y, z);
      if (foe >= 0) {
        aim.foe = foe;
        return;
      }
      const kind = this.thing[c]!;
      if (kind && y >= yOf(this.thingAt[c]!)) {
        const wide = TREES.has(kind)
          ? 0.3
          : kind === T.hearth || kind === T.tidestone
            ? 0.45
            : 0.36;
        const high = TREES.has(kind) ? 3.6 : kind === T.kelp ? 1.6 : kind === T.reed ? 1.2 : kind === T.tidestone ? 1.2 : 0.6; // prettier-ignore
        const off = (x - xOf(c)) ** 2 + (z - zOf(c)) ** 2;
        // Grass and flowers are only in the way of a hand that is empty.
        const minor = kind === T.tuft || kind === T.flower;
        if (off < wide * wide && y < yOf(this.thingAt[c]!) + high && !minor) {
          aim.thing = c;
          aim.before = cell;
          return;
        }
      }
      if (this.blocks[cell]) {
        aim.cell = cell;
        aim.before = last;
        return;
      }
      last = cell;
    }
  }
  private work(): void {
    if (this.swing > 0) this.swing--;
    if (this.placing > 0) this.placing--;
    const { input, aim } = this;
    if (this.asleep) {
      if (input.jump) this.asleep = false;
      return;
    }
    if (input.dig) this.dig();
    else {
      this.digging = 0;
      this.digCell = -1;
    }
    if (input.use) {
      if (!this.used) {
        this.used = true;
        if (this.touch()) {
          this.placing = 24;
          return;
        }
      }
      if (this.placing === 0) this.place(aim.before);
    } else this.used = false;
  }
  private dig(): void {
    const { aim } = this;
    if (aim.foe >= 0) {
      if (this.swing > 0) return;
      this.swing = 24;
      this.say("swing");
      this.foes.strike(aim.foe, this.tools.has("gaff") ? 2 : 1);
      return;
    }
    const target = aim.thing >= 0 ? -2 - aim.thing : aim.cell;
    if (target !== this.digCell) {
      this.digCell = target;
      this.digging = 0;
    }
    if (target === -1) {
      if (this.swing === 0) {
        this.swing = 24;
        this.say("swing");
      }
      return;
    }
    const time = this.mode === "free" ? 0.12 : aim.thing >= 0 ? this.gatherTime(aim.thing) : digTime(this.blocks[aim.cell]!, this.tools); // prettier-ignore
    if (time === Infinity) {
      if (this.swing === 0) {
        this.swing = 30;
        this.sayAim("no");
      }
      return;
    }
    const slow = this.under ? 0.55 : 1;
    this.digging += slow / (time * HZ);
    if (this.swing === 0) {
      this.swing = 16;
      this.sayAim("dig");
    }
    if (this.digging < 1) return;
    this.digging = 0;
    this.digCell = -1;
    if (aim.thing >= 0) this.gather(aim.thing);
    else this.remove(aim.cell);
  }
  /** The cell in which the thing stands that one looks at. */
  aimCell(): number {
    return cellOf(this.aim.thing, this.thingAt[this.aim.thing]!);
  }
  private sayAim(what: What): void {
    const { aim } = this;
    if (aim.thing >= 0)
      this.say(what, xOf(aim.thing), yOf(this.thingAt[aim.thing]!) + 0.6, zOf(aim.thing), 100 + this.thing[aim.thing]!); // prettier-ignore
    else if (aim.cell >= 0) this.sayAt(what, aim.cell, this.blocks[aim.cell]);
  }
  private gatherTime(column: number): number {
    const kind = this.thing[column]!;
    if (kind === T.tidestone || kind === T.hearth) return Infinity;
    if (kind === T.relic && this.water.at(cellOf(column, this.thingAt[column]!)) > 0.05) return Infinity; // prettier-ignore
    if (!TREES.has(kind)) return 0.16;
    return this.tools.has("copperpick") ? 0.8 : this.tools.has("pick") ? 1.3 : 2.4;
  }
  private remove(cell: number): void {
    const block = this.blocks[cell]!;
    const kind = KINDS[block]!;
    const column = Math.floor(cell / HIGH);
    this.sayAt("dug", cell, block);
    if (kind.gives) this.give(kind.gives, block === B.copperstone ? 2 : 1);
    this.set(cell, B.air);
    // What stood on it comes along.
    const on = this.thing[column]!;
    if (on && this.thingAt[column] === (cell % HIGH) + 1 && on !== T.hearth && on !== T.tidestone && on !== T.relic) this.gather(column); // prettier-ignore
  }
  private gather(column: number): void {
    const kind = this.thing[column]!;
    const [x, y, z] = [xOf(column), yOf(this.thingAt[column]!), zOf(column)];
    const { chance } = this;
    if (TREES.has(kind)) {
      this.give("timber", 4);
      if (chance.next() < 0.6) this.give("sapling");
      this.say("fell", x, y, z, kind);
      this.setThing(column, T.stump, this.thingAt[column]);
      this.growing.push({ column, kind, day: this.day + 3 });
      return;
    }
    if (kind === T.relic) {
      const i = this.land.ruins.indexOf(column);
      this.relics.add(i);
      this.setThing(column, T.none);
      this.say("relic", x, y, z, i);
      return;
    }
    if (kind === T.bottle) {
      // They are read in their order, wherever they were found.
      const i = this.letters.size;
      if (i < LETTERS.length) this.letters.add(i);
      this.setThing(column, T.none);
      this.say("letter", x, y, z, i);
      return;
    }
    if (kind === T.bundle) {
      if (column === this.lostAt) {
        for (const [item, n] of this.lost) this.give(item, n);
        this.lost.clear();
        this.lostAt = -1;
      } else {
        this.give("copper", 1 + chance.below(3));
        this.give(chance.next() < 0.5 ? "amber" : "oldtile", 2);
        this.give("timber", 1 + chance.below(3));
        if (chance.next() < 0.3) this.give("jelly");
      }
      this.setThing(column, T.none);
      this.say("gather", x, y, z, kind);
      return;
    }
    for (const [item, n] of SMALL[kind] ?? []) this.give(item, n);
    this.say("gather", x, y, z, kind);
    this.setThing(column, kind === T.bush ? T.bare : T.none, this.thingAt[column]);
    if (kind === T.bush) this.growing.push({ column, kind, day: this.day + 2 });
    if (kind === T.reed) this.growing.push({ column, kind, day: this.day + 2 });
  }

  /** Uses what one looks at. */
  private touch(): boolean {
    const { aim } = this;
    if (aim.foe >= 0) return false;
    if (aim.thing >= 0) {
      const kind = this.thing[aim.thing]!;
      if (kind === T.hearth) return this.bring();
      if (kind === T.tidestone || TREES.has(kind)) return false;
      if (this.gatherTime(aim.thing) === Infinity) {
        this.sayAim("no");
        return true;
      }
      this.gather(aim.thing);
      return true;
    }
    if ((this.holding === "supper" || this.holding === "berry") && this.count(this.holding) > 0) {
      if (this.holding === "berry" && this.hearts >= this.mostHearts) return false;
      this.take(this.holding);
      if (this.holding === "supper") this.warm = 180 * HZ;
      this.hearts = Math.min(this.mostHearts, this.hearts + (this.holding === "supper" ? 20 : 2));
      this.say("eat");
      return true;
    }
    if (aim.cell < 0) return false;
    const block = this.blocks[aim.cell]!;
    const p = this.parts.get(aim.cell);
    switch (block) {
      case B.door:
      case B.opened: {
        const yaw = p?.yaw ?? 0;
        // Both halves of a high door.
        for (const c of [aim.cell - 1, aim.cell, aim.cell + 1, aim.cell - 2, aim.cell + 2, aim.cell + 3, aim.cell - 3]) // prettier-ignore
          if (this.blocks[c] === block && Math.floor(c / HIGH) === Math.floor(aim.cell / HIGH)) this.set(c, block === B.door ? B.opened : B.door, yaw); // prettier-ignore
        this.sayAt("place", aim.cell, B.door);
        return true;
      }
      case B.lamp:
        if (!p || p.on || this.water.at(aim.cell) > 0.2) return false;
        p.on = true;
        this.sayAt("lit", aim.cell);
        this.onCell(aim.cell);
        return true;
      case B.bell:
        if (!p || p.rest > 0) return true;
        p.rest = 15 * HZ;
        this.sayAt("ring", aim.cell);
        this.foes.scare(xOf(Math.floor(aim.cell / HIGH)), zOf(Math.floor(aim.cell / HIGH)), 18);
        return true;
      case B.pump:
        if (p) p.rest = Math.min(6 * HZ, p.rest + 1.2 * HZ);
        this.sayAt("pump", aim.cell);
        return true;
      case B.bed:
        this.bed = aim.cell;
        if (this.canSleep() === null) {
          this.asleep = true;
          this.stand(Math.floor(aim.cell / HIGH));
          this.say("wake", this.x, this.y, this.z, 1);
        } else this.sayAt("no", aim.cell, B.bed);
        return true;
      default:
        return false;
    }
  }
  /** Why one cannot sleep in one's bed now; null: one can. */
  canSleep(): string | null {
    if (this.bed < 0) return "There is no bed.";
    const c = Math.floor(this.bed / HIGH);
    const [x, y, z] = [xOf(c), yOf(this.bed % HIGH), zOf(c)];
    if (this.part < 0.58) return "It is not evening yet.";
    if (this.isGreat && this.chapter === NIGHT) return "Nobody sleeps in this night.";
    if (this.mode === "daily") return "There is only this one night.";
    if (this.water.isWet(this.bed)) return "The bed is wet.";
    if (this.mode === "story" && !this.isLit(x, y, z)) return "A lamp has to burn beside the bed.";
    if (this.foes.near(x, z, 7)) return "Something is near.";
    return null;
  }
  place(cell: number): boolean {
    const { holding } = this;
    if (!holding || cell < 0 || this.count(holding) < 1) return false;
    const column = Math.floor(cell / HIGH);
    const layer = cell % HIGH;
    if (holding === "sapling") {
      const on = this.blocks[cell - 1];
      if ((on !== B.turf && on !== B.soil && on !== B.polder) || this.thing[column] || this.water.isWet(cell)) return false; // prettier-ignore
      this.take(holding);
      this.setThing(column, T.sapling, layer);
      this.growing.push({ column, kind: this.chance.next() < 0.5 ? T.pine : T.oak, day: this.day + 2 }); // prettier-ignore
      this.sayAt("place", cell, B.soil);
      this.placing = 24;
      return true;
    }
    const block = PLACES[holding];
    if (!block || !this.mayPlace(cell, block)) return false;
    this.take(holding);
    const kind = this.thing[column]!;
    if (kind && layer >= this.thingAt[column]! && layer < this.thingAt[column]! + 2) this.setThing(column, T.none); // prettier-ignore
    // Turned to the player, in steps of a sixth.
    const yaw = ((Math.round(Math.atan2(this.z - zOf(column), this.x - xOf(column)) / (Math.PI / 3)) % 6) + 6) % 6; // prettier-ignore
    this.set(cell, block, yaw);
    if (block === B.bed) this.bed = cell;
    this.sayAt("place", cell, block);
    this.placing = PLACE_REST;
    return true;
  }
  mayPlace(cell: number, block: number): boolean {
    const column = Math.floor(cell / HIGH);
    const layer = cell % HIGH;
    if (this.blocks[cell] || !inside(column) || layer < 3 || layer > HIGH - 4) return false;
    const kind = this.thing[column]!;
    // Nothing goes over a tree, a relic, a stone or the hearth.
    if ((TREES.has(kind) || kind === T.relic || kind === T.tidestone || kind === T.hearth || kind === T.bottle || kind === T.bundle) && layer >= this.thingAt[column]! && layer < this.thingAt[column]! + (TREES.has(kind) ? 7 : 2)) return false; // prettier-ignore
    if (!STOPS[block]) return true;
    if (this.y + TALL <= yOf(layer) + 0.02 || this.y >= yOf(layer + 1) - 0.02) return true;
    return outside(column, this.x, this.z, this.out) >= RADIUS - 0.03;
  }

  // ---- the tower ----

  /** How much of something the tower still needs. */
  wants(item: Item): number {
    const need = CHAPTERS[this.chapter]?.needs[item] ?? 0;
    return Math.max(0, need - (this.given.get(item) ?? 0));
  }
  /** Gives the hearth whatever it still needs and one has. */
  private bring(): boolean {
    const chapter = CHAPTERS[this.chapter];
    if (!this.flame && this.chapter > 0 && this.water.at(cellOf(this.land.tower, COURT)) < 0.05) {
      this.flame = true;
      this.sayAt("lit", cellOf(this.land.tower, COURT));
      return true;
    }
    if (!chapter || this.chapter === NIGHT || this.mode === "daily") return true;
    let some = 0;
    for (const item of Object.keys(chapter.needs) as Item[]) {
      const n = Math.min(this.wants(item), this.count(item));
      if (n > 0 && this.take(item, n)) {
        this.given.set(item, (this.given.get(item) ?? 0) + n);
        some += n;
      }
    }
    if (some > 0) this.sayAt("gave", cellOf(this.land.tower, COURT), some);
    if (!this.chapterDone()) {
      if (some === 0) this.sayAt("no", cellOf(this.land.tower, COURT), 0);
      return true;
    }
    this.chapter++;
    this.given.clear();
    this.raise();
    if (this.chapter === 1) this.flame = true;
    if (this.chapter === NIGHT) this.great = nextSpring(this.day + 1);
    this.sayAt("chapter", cellOf(this.land.tower, COURT + 2), this.chapter);
    return true;
  }
  chapterDone(): boolean {
    const chapter = CHAPTERS[this.chapter];
    if (!chapter || this.chapter === NIGHT) return false;
    return (Object.keys(chapter.needs) as Item[]).every((i) => this.wants(i) === 0) && chapter.relics.every((r) => this.relics.has(r)); // prettier-ignore
  }
  /** The tower's walls as they are after so many chapters. They are not one's own work: `origin` does not hold them. */
  private raise(): void {
    const { land, blocks } = this;
    towerWalls(blocks, land.tower, land.door, this.chapter, (cell, was) => {
      // What stood in the way goes back into the pack.
      const back = this.origin.has(cell) ? KINDS[was]?.gives : null;
      if (back) this.give(back);
      this.parts.delete(cell);
      this.origin.delete(cell);
      this.loose.delete(cell);
      this.water.edited(cell);
      this.onCell(cell);
    });
    // Nobody is walled in.
    if (this.blockedByBlocks(columnAt(this.x, this.z), this.y + 0.1, this.y + TALL)) this.y = Math.max(this.y, this.support(columnAt(this.x, this.z), this.y + 8)); // prettier-ignore
  }
  /** After loading: the tower, the flame and the parts as they were. */
  restore(chapter: number, flame: boolean): void {
    this.chapter = chapter;
    this.flame = flame;
    if (chapter > 0) this.raise();
  }
  readonly lostThings = (): ReadonlyMap<Item, number> => this.lost;
  setLost(items: Iterable<[Item, number]>): void {
    this.lost = new Map(items);
  }
}
/** Which way a side looks, for parts that lean on a wall. */
export const sideOf = (k: number): readonly [number, number] => [SIDE_X[k]!, SIDE_Z[k]!];
