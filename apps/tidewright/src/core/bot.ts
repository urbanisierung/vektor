/**
 * A player that is a program. It only turns its head, walks and presses what a person presses, and sees what the rules let it see. Each
 * of its habits is a generator: it sets the input, yields, and the world makes one step.
 */
import { B, digTime, FULL, type Item, LOOSE, PLACES, RECIPES, STOPS, T, type Tool, TOOLS } from "./blocks"; // prettier-ignore
import { COURT, WALL } from "./gen";
import { around, cellOf, CELLS, columnAt, disc, HIGH, inside, ring, SEA, xOf, yOf, zOf } from "./grid"; // prettier-ignore
import { CHAPTERS, NIGHT } from "./story";
import { EYES, type World } from "./world";

export type Habit = Generator<void, boolean>;

/** Which things give an item, and which blocks. */
const FROM: Partial<Record<Item, { things: number[]; blocks: number[] }>> = {
  timber: { things: [T.pine, T.oak, T.drift], blocks: [] },
  reed: { things: [T.reed, T.flax, T.kelp], blocks: [] },
  shell: { things: [T.shell, T.coral], blocks: [] },
  amber: { things: [T.amber], blocks: [B.amberstone] },
  berry: { things: [T.bush], blocks: [] },
  clay: { things: [], blocks: [B.clay] },
  sand: { things: [], blocks: [B.sand] },
  soil: { things: [], blocks: [B.turf, B.soil] },
  palestone: { things: [T.stones], blocks: [B.palestone] },
  slate: { things: [], blocks: [B.slate] },
  copper: { things: [], blocks: [B.copperstone] },
};

export class Bot {
  /** Where bench and kiln stand. */
  private bench = -1;
  private kiln = -1;
  private readonly cost = new Float32Array(CELLS);
  private readonly seen = new Uint32Array(CELLS);
  private readonly from = new Int32Array(CELLS);
  private readonly done = new Uint32Array(CELLS);
  private stamp = 0;
  /** Cells that turned out badly. */
  private readonly avoid = new Map<number, number>();
  /** What it does, for whoever watches. */
  doing = "";
  log: (text: string) => void = () => {};

  constructor(readonly w: World) {}

  // ---- looking ----

  private face(x: number, y: number, z: number): void {
    const { w } = this;
    const [dx, dy, dz] = [x - w.x, y - (w.y + EYES), z - w.z];
    w.input.yaw = Math.atan2(-dx, -dz);
    w.input.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }
  private still(): void {
    const { input } = this.w;
    input.x = input.y = 0;
    input.jump = input.run = input.dig = input.use = false;
  }
  *wait(steps: number): Habit {
    for (let i = 0; i < steps; i++) {
      this.still();
      this.defend();
      yield;
    }
    return true;
  }
  /** Strikes at what comes too near. */
  private defend(): boolean {
    const { w } = this;
    if (w.night < 0.2) return false;
    for (const f of w.foes.all) {
      if (!f.alive || Math.hypot(f.x - w.x, f.z - w.z) > 2.6 || Math.abs(f.y - w.y) > 2.2) continue;
      this.face(f.x, f.y + 0.3, f.z);
      w.input.dig = true;
      return true;
    }
    return false;
  }

  // ---- ways ----

  /** The layer on which one's feet are in a column, coming from layer `y`; -1: no way. Counts what has to be dug. */
  private feet(column: number, y: number): number {
    const { w } = this;
    const o = cellOf(column, 0);
    let g = Math.min(HIGH - 6, y + 2);
    while (g > 3 && !STOPS[w.blocks[o + g - 1]!]) g--;
    const s = w.water.surface(column, g);
    // Where it is deep one floats.
    return s - g > 2.2 ? Math.max(g, Math.floor(s - 2.4)) : g;
  }
  private bodyCost(column: number, low: number, high: number): number {
    const { w } = this;
    const o = cellOf(column, 0);
    const kind = w.thing[column]!;
    let sum = 0;
    if ((kind === T.pine || kind === T.oak) && w.thingAt[column]! < high + 1 && w.thingAt[column]! + 6 > low) sum += 12; // prettier-ignore
    for (let l = low; l <= high; l++) {
      const b = w.blocks[o + l]!;
      if (!STOPS[b]) continue;
      if (!FULL[b] || this.keepOff.has(o + l)) return Infinity;
      const t = digTime(b, w.tools);
      if (t === Infinity || t > 3) return Infinity;
      sum += 2 + t * 5;
    }
    return sum;
  }
  /** Cells that it must not dig: its own walls. */
  readonly keepOff = new Set<number>();
  /**
   * The cheapest way from here to a place that `good` likes. Cells are where the feet are. Null: there is none within `most` steps.
   */
  private way(good: (column: number, layer: number) => boolean, most = 260): number[] | null {
    const { w, cost, seen, from, done } = this;
    const stamp = ++this.stamp;
    const buckets: number[][] = [];
    const start = cellOf(columnAt(w.x, w.z), Math.round((w.y + 0.02) * 2) + SEA);
    cost[start] = 0;
    seen[start] = stamp;
    from[start] = -1;
    buckets[0] = [start];
    for (let c = 0; c < buckets.length; c++) {
      const bucket = buckets[c];
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const cell = bucket[i]!;
        const at = cost[cell]!;
        // Already done from a cheaper side.
        if (Math.floor(at) !== c || done[cell] === stamp) continue;
        done[cell] = stamp;
        const column = Math.floor(cell / HIGH);
        const y = cell % HIGH;
        if (good(column, y)) {
          const path: number[] = [];
          for (let n = cell; n >= 0; n = from[n]!) path.push(n);
          return path.toReversed();
        }
        const swims = w.water.surface(column, y) - y > 2;
        const shore = w.water.surface(column, y);
        const by = around(column);
        for (let k = 0; k < 6; k++) {
          const n = column + by[k]!;
          if (!inside(n)) continue;
          let to = this.feet(n, y);
          let dig = 0;
          const up = to - y;
          const high = up > (swims ? Math.floor(shore) + 1 - y : 2);
          if (high || up === 2 || (up > 0 && STOPS[w.blocks[cellOf(n, to)]!])) {
            // Through the wall instead, level or one step up.
            to = swims && up > 0 ? Math.floor(shore) : y + (up > 0 && STOPS[w.blocks[cellOf(n, y)]!] ? 1 : 0); // prettier-ignore
            const over = this.bodyCost(column, y + 4, Math.max(y + 3, to + 3));
            const through = this.bodyCost(n, to, to + 3) + over;
            if (up === 2 && !high) {
              const jump = this.bodyCost(n, y + 2, y + 5) + this.bodyCost(column, y + 4, y + 5) + 1.5; // prettier-ignore
              if (jump <= through) {
                to = y + 2;
                dig = jump;
              } else dig = through;
            } else dig = through;
          } else dig = this.bodyCost(n, to, Math.max(to, y) + 3) + (up > 0 ? this.bodyCost(column, y + 4, y + 3 + up) : 0); // prettier-ignore
          if (dig === Infinity) continue;
          const drop = y - to;
          if (drop > 7 && w.water.surface(n, to) - to < 2) continue;
          const wet = w.water.surface(n, to) - to;
          const next = cellOf(n, to);
          const sum = Math.fround(at + 1 + dig + (drop > 5 ? 8 : 0) + (wet > 2 ? 1.4 : wet > 0.5 ? 0.6 : 0) + (this.avoid.get(next) ?? 0)); // prettier-ignore
          if (sum > most || (seen[next] === stamp && cost[next]! <= sum)) continue;
          seen[next] = stamp;
          cost[next] = sum;
          from[next] = cell;
          (buckets[Math.floor(sum)] ??= []).push(next);
        }
      }
    }
    return null;
  }
  /** Walks to where `good` is true. */
  *go(good: (column: number, layer: number) => boolean, most?: number): Habit {
    const { w } = this;
    for (let tries = 0; tries < 14; tries++) {
      const path = this.way(good, most);
      if (!path) return false;
      let fine = true;
      for (let i = 1; i < path.length && fine; i++) fine = yield* this.to(path[i]!, path[i - 1]!);
      if (fine) {
        this.still();
        const c = Math.floor(path.at(-1)! / HIGH);
        // To the middle, so that everything around can be reached.
        for (let i = 0; i < 40 && Math.hypot(xOf(c) - w.x, zOf(c) - w.z) > 0.12; i++) {
          this.face(xOf(c), w.y + EYES, zOf(c));
          w.input.y = Math.min(1, Math.hypot(xOf(c) - w.x, zOf(c) - w.z) * 2.5);
          yield;
        }
        this.still();
        yield;
        return true;
      }
    }
    return false;
  }
  private *to(cell: number, before: number): Habit {
    const { w } = this;
    const c = Math.floor(cell / HIGH);
    const [x, y, z] = [xOf(c), yOf(cell % HIGH), zOf(c)];
    const wasUp = (cell % HIGH) - (before % HIGH);
    for (let i = 0; i < 420; i++) {
      this.still();
      const { input } = w;
      if (this.defend()) {
        yield;
        continue;
      }
      const here = columnAt(w.x, w.z);
      if (here === c && Math.abs(w.y - y) < 0.62 && Math.hypot(x - w.x, z - w.z) < 0.4) return true;
      if (here === c && w.y > y + 0.62 && w.wet < 0.3) {
        // Still falling.
        yield;
        continue;
      }
      const block = this.inTheWay(c, Math.floor(before / HIGH), cell % HIGH, before % HIGH);
      if (block >= 0) {
        const b = Math.floor(block / HIGH);
        this.face(xOf(b), yOf(block % HIGH) + 0.25, zOf(b));
        input.dig = true;
        // Too far to hit it.
        if (w.aim.cell < 0 && w.aim.thing < 0 && i % 60 > 40) input.y = 0.5;
        yield;
        continue;
      }
      this.face(x, w.y + EYES, z);
      input.y = 1;
      input.run = true;
      const swims = w.wet > 0.5;
      if (swims) input.jump = y > w.y - 0.3 || w.under;
      else if (wasUp >= 2 && w.y < y - 0.55 && w.onGround) input.jump = true;
      else if (i > 90 && i % 40 < 4) input.jump = true;
      yield;
    }
    this.avoid.set(cell, (this.avoid.get(cell) ?? 0) + 25);
    return false;
  }
  /** What has to be dug before one can take this step. */
  private inTheWay(to: number, from: number, y: number, was: number): number {
    const { w } = this;
    const top = Math.max(y, was) + 3;
    const o = cellOf(from, 0);
    for (let l = Math.min(HIGH - 1, was + 4); l <= Math.min(HIGH - 1, y + 3); l++) if (STOPS[w.blocks[o + l]!]) return o + l; // prettier-ignore
    const n = cellOf(to, 0);
    for (let l = Math.min(HIGH - 1, y > was ? y + 3 : top); l >= y; l--) if (STOPS[w.blocks[n + l]!]) return n + l; // prettier-ignore
    const kind = w.thing[to]!;
    if ((kind === T.pine || kind === T.oak) && w.thingAt[to]! >= y - 1 && w.thingAt[to]! < y + 4) return cellOf(to, w.thingAt[to]! + 1); // prettier-ignore
    return -1;
  }

  // ---- hands ----

  /** Digs or gathers at a cell within reach until `done`. */
  private *hit(x: number, y: number, z: number, done: () => boolean, steps = 500): Habit {
    for (let i = 0; i < steps; i++) {
      if (done()) {
        this.still();
        yield;
        return true;
      }
      this.still();
      if (!this.defend()) {
        this.face(x, y, z);
        this.w.input.dig = true;
      }
      yield;
    }
    this.still();
    return done();
  }
  private *press(x: number, y: number, z: number): Habit {
    this.still();
    this.face(x, y, z);
    yield;
    yield;
    this.w.input.use = true;
    yield;
    yield;
    this.still();
    yield;
    return true;
  }
  /** Puts a block onto the top of a neighbouring column, or of any within reach. */
  *lay(column: number, item: Item): Habit {
    const { w } = this;
    const layer = w.topOf(column, Math.min(HIGH - 1, Math.round(w.y * 2) + SEA + 4));
    const cell = cellOf(column, layer);
    const n = w.count(item);
    w.holding = item;
    for (let i = 0; i < 90; i++) {
      this.still();
      this.face(xOf(column), yOf(layer) - 0.02, zOf(column));
      w.input.use = i > 1;
      yield;
      if (w.blocks[cell] !== B.air) {
        this.still();
        yield;
        return w.count(item) < n || w.blocks[cell] === PLACES[item];
      }
    }
    this.still();
    return false;
  }

  // ---- goods ----

  *fetch(item: Item, n: number): Habit {
    const { w } = this;
    const source = FROM[item];
    if (!source) return false;
    let misses = 0;
    while (w.count(item) < n && misses < 5) {
      yield* this.safe();
      this.doing = `${item} ${w.count(item)}/${n}`;
      let [target, thing] = [-1, -1];
      const wants = (column: number, y: number): boolean => {
        // Whatever is dug shall not let the sea in, nor be one's own wall.
        const by = around(column);
        const swims = w.water.surface(column, y) - y > 1.5;
        if (swims) return false;
        for (let k = -1; k < 6; k++) {
          const c = k < 0 ? column : column + by[k]!;
          if (!inside(c) || this.near(c, 8)) continue;
          const at = w.thingAt[c]!;
          if (
            source.things.includes(w.thing[c]!) &&
            at >= y - 2 &&
            at <= y + 2 &&
            !this.avoid.has(-c)
          ) {
            // prettier-ignore
            [target, thing] = [-1, c];
            return true;
          }
          if (k < 0) continue;
          for (let l = y + 3; l >= y - 1; l--) {
            const cell = cellOf(c, l);
            const b = w.blocks[cell]!;
            if (!source.blocks.includes(b) || this.avoid.has(cell)) continue;
            if (l === y - 1 && w.blocks[cell + 1]) continue;
            if (digTime(b, w.tools) > 4) continue;
            [target, thing] = [cell, -1];
            return true;
          }
        }
        return false;
      };
      if (!(yield* this.go(wants, 320))) {
        this.log(`no way to ${item}`);
        return false;
      }
      const have = w.count(item);
      if (thing >= 0) {
        const c = thing;
        const kind = w.thing[c]!;
        yield* this.hit(xOf(c), yOf(w.thingAt[c]!) + 0.25, zOf(c), () => w.thing[c] !== kind);
      } else {
        const b = w.blocks[target]!;
        const c = Math.floor(target / HIGH);
        const high = yOf(target % HIGH) + (w.y > yOf(target % HIGH) ? 0.44 : 0.25);
        yield* this.hit(xOf(c), high, zOf(c), () => w.blocks[target] !== b);
      }
      if (w.count(item) > have) misses = 0;
      else {
        misses++;
        this.avoid.set(thing >= 0 ? -thing : target, 30);
      }
    }
    return w.count(item) >= n;
  }
  /** Close to the tower: there it leaves the ground alone. */
  private near(column: number, d: number): boolean {
    const { tower } = this.w.land;
    return Math.hypot(xOf(column) - xOf(tower), zOf(column) - zOf(tower)) < d;
  }
  *get(what: Item | Tool, n = 1): Habit {
    const { w } = this;
    if (what in TOOLS && w.tools.has(what as Tool)) return true;
    const recipe = RECIPES.find((r) => r.makes === what);
    if (!recipe) return yield* this.fetch(what as Item, n);
    if (recipe.at === "bench" && this.bench < 0 && !(yield* this.settle("bench"))) return false;
    if (recipe.at === "kiln" && this.kiln < 0 && !(yield* this.settle("kiln"))) return false;
    for (let round = 0; round < 60; round++) {
      if (what in TOOLS ? w.tools.has(what as Tool) : w.count(what as Item) >= n) return true;
      const times = what in TOOLS ? 1 : Math.ceil((n - w.count(what as Item)) / recipe.count);
      // Everything together first; an ingredient may eat up another one.
      let fine = true;
      for (const [item, one] of Object.entries(recipe.of) as [Item, number][]) fine &&= yield* this.get(item, one * times); // prettier-ignore
      if (!fine) return false;
      if (recipe.at) {
        const cell = recipe.at === "bench" ? this.bench : this.kiln;
        const b = Math.floor(cell / HIGH);
        yield* this.safe();
        this.doing = `to the ${recipe.at}`;
        if (!(yield* this.go((c, y) => Math.hypot(xOf(c) - xOf(b), zOf(c) - zOf(b)) < 4 && Math.abs(y - (cell % HIGH)) < 4))) return false; // prettier-ignore
      }
      for (let i = 0; i < times && w.canMake(recipe); i++) w.make(recipe);
      yield;
    }
    return false;
  }
  /** Bench and kiln stand beside the tower, behind it. */
  private *settle(kind: "bench" | "kiln"): Habit {
    const { w } = this;
    if (!(yield* this.get(kind))) return false;
    const { tower, door } = w.land;
    const side = (door + (kind === "bench" ? 1 : 5)) % 6;
    let place = tower;
    for (let i = 0; i < WALL + 2; i++) place += around(place)[side]!;
    if (!(yield* this.go((c) => around(place).some((o) => c === place + o)))) return false;
    if (!(yield* this.lay(place, kind))) return false;
    const cell = cellOf(place, w.topOf(place) - 1);
    if (w.blocks[cell] !== PLACES[kind]) return false;
    this.keepOff.add(cell);
    if (kind === "bench") this.bench = cell;
    else this.kiln = cell;
    this.log(`${kind} stands`);
    return true;
  }

  // ---- days and nights ----

  private *home(): Habit {
    const { tower, door } = this.w.land;
    const inside2 = tower + around(tower)[door]!;
    return yield* this.go((c, y) => c === inside2 && y < COURT + 3, 900);
  }
  /** Goes home before the dark, and stays until it is light. */
  private *safe(): Habit {
    const { w } = this;
    if (w.part < 0.6) return true;
    this.doing = "home";
    if (!(yield* this.home())) this.log(`day ${w.day}: no way home`);
    // Drifters carry the jelly that the tower wants: those one meets at the shore.
    const day = w.day;
    if (w.chapter >= 4 && w.count("jelly") < 2) yield* this.hunt(day);
    while (w.day === day) yield* this.wait(20);
    this.log(`dawn of day ${w.day}, chapter ${w.chapter}, hearts ${w.hearts}`);
    return true;
  }
  private *hunt(day: number): Habit {
    const { w } = this;
    while (w.day === day && w.count("jelly") < 2 && w.part < 0.95 && w.hearts > 5) {
      const f = w.foes.all.find(
        (g) => g.alive && g.kind === 1 && this.near(columnAt(g.x, g.z), 26),
      );
      this.doing = "hunting";
      if (!f || w.part < 0.7) {
        yield* this.wait(30);
        continue;
      }
      // Beside it, on dry ground.
      yield* this.go((c, y) => Math.hypot(xOf(c) - f.x, zOf(c) - f.z) < 2.4 && w.water.surface(c, y) - y < 1.5, 60); // prettier-ignore
      for (let i = 0; i < 400 && f.alive && Math.hypot(f.x - w.x, f.z - w.z) < 7; i++) {
        this.still();
        this.face(f.x, f.y + 0.4, f.z);
        w.input.dig = Math.hypot(f.x - w.x, f.z - w.z) < 4;
        yield;
      }
      yield;
    }
    if (w.day === day) yield* this.home();
    return true;
  }

  private *relic(i: number): Habit {
    const { w } = this;
    const c = w.land.ruins[i]!;
    const cell = cellOf(c, w.land.thingAt[c]!);
    for (let tries = 0; tries < 60 && !w.relics.has(i); tries++) {
      yield* this.safe();
      this.doing = `waiting for ruin ${i}`;
      // As soon as the ebb has gone out so far.
      if (w.water.level > (cell % HIGH) + 0.5 || w.part > 0.5) {
        yield* this.wait(200);
        continue;
      }
      this.doing = `ruin ${i}`;
      if (
        !(yield* this.go(
          (n, y) => around(c).some((o) => n === c + o) && Math.abs(y - (cell % HIGH)) < 3,
          900,
        ))
      ) {
        // prettier-ignore
        yield* this.wait(300);
        continue;
      }
      yield* this.hit(xOf(c), yOf(cell % HIGH) + 0.3, zOf(c), () => w.relics.has(i), 60);
    }
    return w.relics.has(i);
  }
  private *bring(): Habit {
    const { w } = this;
    yield* this.safe();
    if (!(yield* this.home())) return false;
    const { tower } = w.land;
    return yield* this.press(xOf(tower), yOf(COURT) + 0.3, zOf(tower));
  }

  /** A wall around a column, up to a layer, laid while walking on it, always a turn higher. */
  private *enclose(middle: number, to: number): Habit {
    const { w } = this;
    const wall = ring(middle, 1);
    const top = (k: number): number => w.topOf(wall[k % 6]!, HIGH - 1);
    if (wall.every((_, n) => top(n) >= to)) return true;
    let k = 0;
    if (!(yield* this.go((c) => c === wall[0], 900))) return false;
    for (let i = 0; i < 90 && wall.some((_, n) => top(n) < to); i++) {
      const next = (k + 1) % 6;
      yield* this.stock(1);
      if (top(next) < to && top(next) <= top(k)) {
        const item = this.stone();
        if (!item || !(yield* this.lay(wall[next]!, item))) {
          // Fallen off: once more from the ground.
          if (!(yield* this.go((c) => wall.includes(c), 900))) return false;
          k = Math.max(0, wall.indexOf(columnAt(w.x, w.z)));
          continue;
        }
        this.keepOff.add(cellOf(wall[next]!, top(next) - 1));
      }
      if (!(yield* this.to(cellOf(wall[next]!, top(next)), cellOf(wall[k]!, top(k))))) {
        if (!(yield* this.go((c) => wall.includes(c), 900))) return false;
        k = Math.max(0, wall.indexOf(columnAt(w.x, w.z)));
        continue;
      }
      k = next;
    }
    const low = wall.map((_, n) => top(n) - to);
    if (low.some((l) => l < 0)) this.log(`a wall with gaps: ${low.join(" ")}`);
    return low.every((l) => l >= 0);
  }
  private stone(): Item | null {
    return (["palestone", "slate", "clay", "dike", "brick"] as const).find((i) => this.w.count(i) > 0 && !LOOSE[PLACES[i]!]) ?? null; // prettier-ignore
  }
  private *stock(least: number): Habit {
    if (this.stone()) return true;
    return yield* this.fetch("palestone", least + 60);
  }

  /** The whole story, from the first step to the morning after the great tide. */
  *story(): Habit {
    const { w } = this;
    const must = function* (this: Bot, what: string, habit: Habit): Habit {
      const fine = yield* habit;
      if (!fine) this.log(`day ${w.day}: failed at ${what}`);
      return fine;
    }.bind(this);
    while (w.chapter < NIGHT) {
      const chapter = CHAPTERS[w.chapter]!;
      const was = w.chapter;
      // Whoever failed at a tool tries again.
      yield* must("spade", this.get("spade"));
      yield* must("pick", this.get("pick"));
      // Relics first, whenever the ebb is far enough; goods meanwhile.
      let all = true;
      for (const [item, n] of Object.entries(chapter.needs) as [Item, number][]) {
        if (item === "jelly") {
          while (w.wants("jelly") > w.count("jelly") && w.day < 60) {
            yield* this.wait(100);
            yield* this.safe();
          }
        } else if (w.wants(item) > 0) all = (yield* must(item, this.get(item, Math.min(n, w.wants(item))))) && all; // prettier-ignore
      }
      for (const r of chapter.relics) all = (yield* must(`relic ${r}`, this.relic(r))) && all;
      yield* must("the hearth", this.bring());
      if (w.chapter > was) this.log(`day ${w.day}: chapter ${w.chapter} done, hearts ${w.hearts}`);
      else yield* this.wait(60);
      if (w.day > 60) return false;
    }
    // The great night comes again when it is lost.
    while (!(yield* this.great(must))) if (w.day > 60) return false;
    return true;
  }
  private *great(must: (what: string, habit: Habit) => Habit): Habit {
    const { w } = this;
    const { stones, tower, door } = w.land;
    const high = stones.toSorted((a, b) => w.thingAt[b]! - w.thingAt[a]!);
    yield* must("stones", this.fetch("palestone", 200));
    const best: number[] = [];
    const wet = (s: number): boolean => w.water.isWet(cellOf(s, w.thingAt[s]!));
    const spare = [...high];
    const more = function* (this: Bot): Habit {
      const s = spare.shift()!;
      yield* must("a wall", this.enclose(s, SEA + 12));
      if (!wet(s)) best.push(s);
      return true;
    }.bind(this);
    while (best.length < 4 && spare.length > 0) {
      // Half a wall that the night floods is a pond in the morning.
      while (w.part > 0.35) yield* this.wait(60);
      yield* more();
    }
    this.log(`day ${w.day}: walls stand, the great tide is on day ${w.great}`);
    while (w.day < w.great) {
      yield* this.wait(60);
      yield* this.safe();
    }
    // A stone that has become wet meanwhile is given up for another one.
    for (let i = best.length - 1; i >= 0; i--) if (wet(best[i]!)) best.splice(i, 1);
    while (best.length < 4 && spare.length > 0 && w.part < 0.35) yield* more();
    while (w.part < 0.5) yield* this.wait(60);
    yield* must("home", this.home());
    // The door is walled up from inside.
    let gate = tower;
    for (let i = 0; i < WALL; i++) gate += around(gate)[door]!;
    let hall = tower;
    for (let i = 0; i < WALL - 1; i++) hall += around(hall)[door]!;
    yield* this.go(
      (c, y) =>
        y < COURT + 3 && around(gate).some((o) => c === gate + o) && disc(tower, 2).includes(c),
    );
    for (let l = 0; l < 5; l++) {
      const item = this.stone();
      if (!item) break;
      if (l < 3) yield* this.lay(gate, item);
      else {
        // The last ones from a block that one stands on.
        const step = columnAt(w.x, w.z);
        const cell = cellOf(gate, COURT + l);
        w.holding = item;
        for (let i = 0; i < 200 && w.blocks[cell] === B.air; i++) {
          this.still();
          this.face(xOf(gate), yOf(COURT + l) - 0.02, zOf(gate));
          w.input.jump = w.onGround;
          w.input.use = w.y + EYES > yOf(COURT + l) + 0.2 && w.aim.before === cell;
          yield;
        }
        if (columnAt(w.x, w.z) !== step) yield* this.go((c) => c === step);
      }
    }
    let gateHigh = 0;
    while (w.blocks[cellOf(gate, COURT + gateHigh)] !== B.air) gateHigh++;
    this.log(`the door is walled up ${gateHigh} of 5`);
    while (w.day <= w.great && w.part > 0.3) {
      yield* this.wait(60);
      if (!w.flameBurns && w.night > 0.5 && !w.under) yield* this.press(xOf(tower), yOf(COURT) + 0.3, zOf(tower)); // prettier-ignore
    }
    this.log(
      `the great night: ${w.morning?.great}, ${w.greatDry} stones dry of ${best.map((b) => Number(w.stoneDry(b))).join("")}, flame ${w.flameBurns}`,
    );
    if (w.morning?.great === "won") return true;
    // Out through the door again, so that the water runs off, and a new fire.
    for (let l = 4; l >= 0; l--) {
      const cell = cellOf(gate, COURT + l);
      yield* this.hit(
        xOf(gate),
        yOf(COURT + l) + 0.25,
        zOf(gate),
        () => w.blocks[cell] === B.air,
        400,
      );
    }
    yield* this.wait(120);
    yield* must("the hearth", this.bring());
    return false;
  }
}
/** Runs a habit in the world for at most so many steps. Null: it did not come to an end. */
export function run(w: World, habit: Habit, steps: number): boolean | null {
  for (let i = 0; i < steps; i++) {
    const s = habit.next();
    if (s.done) return s.value;
    w.step();
    w.eventCount = 0;
  }
  return null;
}
