/**
 * The rules, without a picture: whole numbers, fixed steps, the same everywhere. What changes lies in three arrays, so that the night
 * can be kept and wound back (`night.ts`).
 */
import { crowd, type Draught, type Level } from "./level";
import { AWAKE, BELL_REST, BODY, D, DEEP, DREAMS, EAR, isSoft, isSolid, M, PACE, PILLOWS, S, SAFE, SAFE_SNOW, SETTLE, SHOUT, SONG, STEP, TOUCH } from "./tuning"; // prettier-ignore

/** Numbers of one sleeper. */
export const F = {
  x: 0,
  y: 1,
  dir: 2,
  state: 3,
  dream: 4,
  /** Which one it is: nobody dreams the same one twice. */
  token: 5,
  /** Bit by bit, the ones that somebody has had. */
  had: 6,
  /** Steps until the next cell. */
  wait: 7,
  /** Cells fallen so far. */
  fell: 8,
  /** Steps left; the mason's dream, the line or the stork that somebody is with. */
  left: 9,
  /** The dream still has to begin: those that begin at once. */
  fresh: 10,
  /** Steps until the dream can go on. */
  settle: 11,
  /** For the picture: where from, since when, and for how many steps. */
  px: 12,
  py: 13,
  since: 14,
  long: 15,
  /** A statue looks this way. */
  face: 16,
  /** Until this step nothing wakes this one. */
  deep: 17,
  /** Column where a dream that begins at once does so: where the one before had it. */
  goal: 18,
} as const;
export const FIELDS = 19;
/** Numbers of the whole. */
const W = {
  tick: 0,
  used: 1,
  tokens: 2,
  home: 3,
  lost: 4,
  woken: 5,
  sliding: 6,
  stock: 7,
} as const;
/** Pillows that each dream still has; at most this many dreams are given in a night. */
const POOL = W.stock + DREAMS.length + 1;
export const MOST_DREAMS = 31;
const HEAD = POOL + MOST_DREAMS;

export type What =
  | "out"
  | "give"
  | "take"
  | "pass"
  | "turn"
  | "home"
  | "lost"
  | "land"
  | "thud"
  | "splash"
  | "wake"
  | "shout"
  | "nod"
  | "pillow"
  | "dig"
  | "spoon"
  | "through"
  | "float"
  | "climb"
  | "swim"
  | "hiss"
  | "purr"
  | "bell"
  | "cock"
  | "glass"
  | "board"
  | "saw"
  | "stork"
  | "strike"
  | "slide"
  | "line"
  | "refuse";
export interface Happening {
  what: What;
  who: number;
  x: number;
  y: number;
  /** A dream's number, or how far one hears it. */
  n: number;
}
const MOST_EVENTS = 128;
const PLACE = { beds: 1, cats: 1, bells: 1, storks: 2, saws: 2, lifts: 2 } as const;
const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

export interface Kept {
  s: Int32Array;
  g: Int32Array;
  cells: Uint8Array;
}

export class World {
  readonly count: number;
  /** All sleepers, `FIELDS` numbers each. */
  readonly s: Int32Array;
  /** Everything else that changes. */
  readonly g: Int32Array;
  readonly cells: Uint8Array;
  /** Solid because something that moves is there now. */
  private readonly moving: Uint8Array;
  /** Step at which each comes out, and through which door. */
  readonly comes: Int32Array;
  readonly doorOf: Int32Array;
  readonly events: Happening[] = Array.from({ length: MOST_EVENTS }, () => ({ what: "turn", who: 0, x: 0, y: 0, n: 0 })); // prettier-ignore
  eventCount = 0;
  /** Counts up when cells change, with the box of what changed. */
  revision = 0;
  readonly dirty = { x0: 0, y0: 0, x1: -1, y1: -1 };
  private readonly at: {
    beds: number;
    cats: number;
    bells: number;
    storks: number;
    saws: number;
    lifts: number;
  };
  private readonly noises: { x: number; y: number; r: number }[] = [];
  private noiseCount = 0;
  private singers = 0;
  private statues = 0;

  constructor(readonly level: Level) {
    const { w, h, cells, beds, cats, bells, storks, saws, lifts } = level;
    this.count = crowd(level);
    this.s = new Int32Array(this.count * FIELDS);
    let n = HEAD;
    const room = (many: number, each: number): number => {
      const first = n;
      n += many * each;
      return first;
    };
    this.at = {
      beds: room(beds.length, PLACE.beds),
      cats: room(cats.length, PLACE.cats),
      bells: room(bells.length, PLACE.bells),
      storks: room(storks.length, PLACE.storks),
      saws: room(saws.length, PLACE.saws),
      lifts: room(lifts.length, PLACE.lifts),
    };
    this.g = new Int32Array(n);
    this.cells = cells.slice();
    this.moving = new Uint8Array(w * h);
    this.comes = new Int32Array(this.count);
    this.doorOf = new Int32Array(this.count);
    // Numbered in the order in which they come out.
    const list = level.doors.flatMap((d, k) => Array.from({ length: d.count }, (_, i) => ({ at: d.from + i * d.every, k }))); // prettier-ignore
    list.sort((a, b) => a.at - b.at || a.k - b.k);
    list.forEach(({ at, k }, i) => {
      this.comes[i] = at;
      this.doorOf[i] = k;
      const d = level.doors[k]!;
      const o = i * FIELDS;
      this.s[o + F.x] = this.s[o + F.px] = d.x;
      this.s[o + F.y] = this.s[o + F.py] = d.y;
      this.s[o + F.dir] = d.dir;
      this.s[o + F.long] = 1;
    });
    for (const d of DREAMS) this.g[W.stock + D[d]] = level.stock[d] ?? 0;
    saws.forEach((saw, i) => (this.g[this.at.saws + i * 2] = saw.tilt));
    this.place(1);
  }
  get tick(): number {
    return this.g[W.tick]!;
  }
  /** Pillows that somebody's dream still has. */
  pillows(who: number): number {
    return this.get(who, F.dream) === D.mason ? this.g[POOL + this.get(who, F.token)]! : 0;
  }
  /** Dreams given so far. */
  get used(): number {
    return this.g[W.used]!;
  }
  get home(): number {
    return this.g[W.home]!;
  }
  get lost(): number {
    return this.g[W.lost]!;
  }
  /** How often somebody woke up, those who are lost included. */
  get woken(): number {
    return this.g[W.woken]!;
  }
  get won(): boolean {
    return this.home >= this.level.need;
  }
  /** Nobody is on the way any more, or too few are left. */
  get over(): boolean {
    return this.home + this.lost >= this.count || this.count - this.lost < this.level.need;
  }
  stock(dream: number): number {
    return this.g[W.stock + dream]!;
  }
  get(who: number, field: number): number {
    return this.s[who * FIELDS + field]!;
  }
  /** On the way: neither indoors nor gone. */
  active(who: number): boolean {
    const st = this.s[who * FIELDS + F.state]!;
    return st !== S.waiting && st !== S.home && st !== S.lost;
  }
  /** How many sleep in this house, and whether it has no bed left. */
  slept(bed: number): number {
    return this.g[this.at.beds + bed]!;
  }
  full(bed: number): boolean {
    return this.slept(bed) >= (this.level.beds[bed]!.room ?? 1e9);
  }
  catThere(i: number): boolean {
    return this.g[this.at.cats + i] === 0;
  }
  /** Step at which this cat ran away, 0: never. */
  fled(i: number): number {
    return this.g[this.at.cats + i]!;
  }
  /** Step at which this bell rang last, 0: never. */
  rang(i: number): number {
    return this.g[this.at.bells + i]!;
  }
  /** Whom the stork carries, -1 for nobody, and since when. */
  stork(i: number): { who: number; since: number } {
    return {
      who: this.g[this.at.storks + i * 2]! - 1,
      since: this.g[this.at.storks + i * 2 + 1]!,
    };
  }
  tilt(i: number): number {
    return this.g[this.at.saws + i * 2]!;
  }
  tilted(i: number): number {
    return this.g[this.at.saws + i * 2 + 1]!;
  }
  /** How far the lift is on its way, whole cells, and which way it goes. */
  liftAt(i: number, tick = this.tick): { x: number; y: number; p: number } {
    const l = this.level.lifts[i]!;
    const n = Math.max(Math.abs(l.x2 - l.x1), Math.abs(l.y2 - l.y1));
    const way = n * l.pace;
    const t = tick % (2 * (way + l.rest));
    const p =
      t < l.rest
        ? 0
        : t < l.rest + way
          ? Math.floor((t - l.rest) / l.pace)
          : t < 2 * l.rest + way
            ? n
            : n - Math.floor((t - 2 * l.rest - way) / l.pace);
    const share = (a: number, b: number): number => a + sign(b - a) * Math.round((Math.abs(b - a) * p) / n); // prettier-ignore
    return { x: share(l.x1, l.x2), y: share(l.y1, l.y2), p };
  }
  /** 0 up, 1 right, 2 down, 3 left. */
  quarter(i: number, tick = this.tick): number {
    const h = this.level.hands[i]!;
    return (h.at + Math.floor(tick / h.every)) % 4;
  }

  private say(what: What, who: number, x: number, y: number, n = 0): void {
    if (this.eventCount >= MOST_EVENTS) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.who = who;
    e.x = x;
    e.y = y;
    e.n = n;
  }
  cell(x: number, y: number): number {
    const { w, h } = this.level;
    return x < 0 || x >= w || y < 0 || y >= h ? M.air : this.cells[y * w + x]!;
  }
  solid(x: number, y: number): boolean {
    const { w, h } = this.level;
    // Left and right are the wings of the stage.
    if (x < 0 || x >= w) return true;
    if (y < 0 || y >= h) return false;
    const i = y * w + x;
    return isSolid(this.cells[i]!) || this.moving[i]! > 0;
  }
  private put(x: number, y: number, m: number): void {
    const { w, h } = this.level;
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    this.cells[y * w + x] = m;
    this.touched(x, y, x, y);
  }
  private touched(x0: number, y0: number, x1: number, y1: number): void {
    const { dirty } = this;
    this.revision++;
    if (dirty.x1 < 0) Object.assign(dirty, { x0, y0, x1, y1 });
    else {
      dirty.x0 = Math.min(dirty.x0, x0);
      dirty.y0 = Math.min(dirty.y0, y0);
      dirty.x1 = Math.max(dirty.x1, x1);
      dirty.y1 = Math.max(dirty.y1, y1);
    }
  }
  private noise(x: number, y: number, r: number): void {
    const n = (this.noises[this.noiseCount] ??= { x: 0, y: 0, r: 0 });
    n.x = x;
    n.y = y;
    n.r = r;
    this.noiseCount++;
  }

  /** Writes down (1) or takes away (0) what the things that move cover at the current step. */
  private place(v: 0 | 1, tick = this.tick): void {
    const { lifts, hands, saws, w, h } = this.level;
    const set = (x: number, y: number): void => {
      if (x >= 0 && x < w && y >= 0 && y < h) this.moving[y * w + x] = v;
    };
    for (let i = 0; i < lifts.length; i++) {
      const { x, y } = this.liftAt(i, tick);
      for (let k = 0; k < lifts[i]!.w; k++) set(x + k, y);
    }
    for (let i = 0; i < hands.length; i++) {
      const { x, y, len, both } = hands[i]!;
      const q = this.quarter(i, tick);
      if (q % 2 === 0) continue;
      const way = q === 1 ? 1 : -1;
      for (let k = 0; k <= len; k++) {
        set(x + way * k, y);
        if (both) set(x - way * k, y);
      }
    }
    for (let i = 0; i < saws.length; i++)
      for (let k = -saws[i]!.len; k <= saws[i]!.len; k++) set(saws[i]!.x + k, this.plank(i, k));
  }
  /** Height of the plank so many cells right of its pivot. */
  plank(i: number, k: number): number {
    return this.level.saws[i]!.y - sign(k) * this.tilt(i) * Math.floor(Math.abs(k) / 2);
  }

  // What the player does.

  /** Whether somebody can be given this dream now. */
  can(who: number, dream: number): boolean {
    if (who < 0 || who >= this.count || dream < 1 || dream > DREAMS.length) return false;
    const st = this.get(who, F.state);
    return (
      this.stock(dream) > 0 &&
      this.g[W.tokens]! < MOST_DREAMS &&
      this.active(who) &&
      st !== S.awake &&
      st !== S.fly &&
      this.get(who, F.dream) !== dream
    );
  }
  give(who: number, dream: number): boolean {
    const [x, y] = who >= 0 && who < this.count ? [this.get(who, F.x), this.get(who, F.y)] : [0, 0];
    if (!this.can(who, dream)) {
      this.say("refuse", who, x, y, dream);
      return false;
    }
    this.g[W.stock + dream]!--;
    this.g[W.used]!++;
    if (dream === D.mason) this.g[POOL + this.g[W.tokens]!] = PILLOWS;
    this.dream(who, dream, this.g[W.tokens]!++, x);
    this.say("give", who, x, y, dream);
    return true;
  }
  /** Calls a dream back. It is spent, but the dreamer is free. */
  take(who: number): boolean {
    if (who < 0 || who >= this.count || !this.active(who)) return false;
    const dream = this.get(who, F.dream);
    if (dream === 0) return false;
    this.drop(who);
    this.say("take", who, this.get(who, F.x), this.get(who, F.y), dream);
    return true;
  }
  private dream(who: number, dream: number, token: number, goal: number): void {
    const { s } = this;
    const o = who * FIELDS;
    this.drop(who);
    s[o + F.dream] = dream;
    s[o + F.token] = token;
    s[o + F.had]! |= 1 << token;
    s[o + F.settle] = SETTLE;
    s[o + F.goal] = goal;
    s[o + F.fresh] = dream === D.statue || dream === D.mason || dream === D.pudding ? 1 : 0;
  }
  /** Loses its dream and walks on, a statue the way it looks; what somebody is at goes on to its end. */
  private drop(who: number): void {
    const { s } = this;
    const o = who * FIELDS;
    s[o + F.dream] = s[o + F.fresh] = 0;
    if (s[o + F.state] === S.stand) {
      s[o + F.state] = S.walk;
      s[o + F.dir] = s[o + F.face]!;
      s[o + F.wait] = 1;
    }
  }

  // One step.

  step(): void {
    const { g, s, level } = this;
    this.noiseCount = 0;
    if (level.lifts.length + level.hands.length > 0) this.carry();
    g[W.tick]!++;
    const { tick } = this;
    this.singers = this.statues = 0;
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS;
      if (s[o + F.state] === S.waiting && tick >= this.comes[i]!) {
        s[o + F.state] = S.walk;
        s[o + F.wait] = PACE.walk;
        s[o + F.since] = tick;
        this.say("out", i, s[o + F.x]!, s[o + F.y]!, this.doorOf[i]);
      }
      if (!this.active(i)) continue;
      if (s[o + F.dream] === D.song) this.singers++;
      if (s[o + F.state] === S.stand) this.statues++;
    }
    for (const c of level.cocks)
      if (tick >= c.at && (tick - c.at) % c.every === 0) {
        this.noise(c.x, c.y, c.r);
        this.say("cock", -1, c.x, c.y, c.r);
      }
    if (g[W.sliding]! > 0 && tick % 2 === 0) this.slide();
    if (this.singers > 0) this.follow();
    for (let i = 0; i < this.count; i++) if (this.active(i)) this.act(i);
    this.touch();
    this.hear();
  }

  /** Things that move, and who stands on them. */
  private carry(): void {
    const { level, tick } = this;
    let moves = false;
    for (let i = 0; i < level.lifts.length && !moves; i++) {
      const [a, b] = [this.liftAt(i, tick), this.liftAt(i, tick + 1)];
      moves = a.x !== b.x || a.y !== b.y;
    }
    for (let i = 0; i < level.hands.length; i++) {
      if (this.quarter(i, tick) === this.quarter(i, tick + 1)) continue;
      moves = true;
      this.say("strike", -1, level.hands[i]!.x, level.hands[i]!.y, this.quarter(i, tick + 1));
    }
    if (!moves) return;
    this.place(0);
    this.place(1, tick + 1);
    for (let i = 0; i < level.lifts.length; i++) {
      const [a, b] = [this.liftAt(i, tick), this.liftAt(i, tick + 1)];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      if (dx === 0 && dy === 0) continue;
      const { pace, w } = level.lifts[i]!;
      for (let k = 0; k < this.count; k++) {
        const o = k * FIELDS;
        const st = this.s[o + F.state]!;
        if (st !== S.walk && st !== S.stand && st !== S.lay && st !== S.awake) continue;
        const [x, y] = [this.s[o + F.x]!, this.s[o + F.y]!];
        if (y !== a.y + 1 || x < a.x || x >= a.x + w) continue;
        if (this.solid(x + dx, y + dy) || this.solid(x + dx, y + dy + BODY - 1)) continue;
        this.shift(o, x + dx, y + dy, pace);
      }
    }
    // Whoever stood where a platform comes to rest is on it now.
    for (let k = 0; k < this.count; k++) {
      const o = k * FIELDS;
      const [x, y] = [this.s[o + F.x]!, this.s[o + F.y]!];
      if (!this.active(k) || y < 0 || y >= level.h || x < 0 || x >= level.w) continue;
      if (this.moving[y * level.w + x] && this.s[o + F.state] !== S.fly && !this.solid(x, y + 1))
        this.shift(o, x, y + 1, 4);
    }
  }
  /** Moves the origin of the picture's way, too, so that nobody seems to jump. */
  private shift(o: number, x: number, y: number, long: number): void {
    const { s, tick } = this;
    const t = Math.min(1, (tick - s[o + F.since]!) / Math.max(1, s[o + F.long]!));
    const sx = s[o + F.px]! + (s[o + F.x]! - s[o + F.px]!) * t;
    s[o + F.px] = Math.round(sx);
    s[o + F.py] = s[o + F.y]!;
    s[o + F.x] = x;
    s[o + F.y] = y;
    s[o + F.since] = tick;
    s[o + F.long] = long;
  }

  /** Snow that comes down: grain by grain, from the bottom up. */
  private slide(): void {
    const { cells, level, tick } = this;
    const { w, h } = level;
    let [some, x0, y0, x1, y1] = [0, w, h, -1, -1];
    const move = (from: number, to: number): void => {
      cells[from] = M.air;
      cells[to] = M.slide;
    };
    for (let y = 0; y < h; y++)
      for (let k = 0; k < w; k++) {
        const x = tick % 4 === 0 ? k : w - 1 - k;
        const i = y * w + x;
        if (cells[i] !== M.slide) continue;
        some++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (y === 0) {
          cells[i] = M.air;
          continue;
        }
        const free = (xx: number, yy: number): boolean => {
          const j = yy * w + xx;
          return xx >= 0 && xx < w && !isSolid(cells[j]!) && this.moving[j] === 0;
        };
        // Nothing on this side that may still make room.
        const stuck = (xx: number, yy: number): boolean => {
          if (xx < 0 || xx >= w) return true;
          const [a, b] = [yy * w + xx, (yy - 1) * w + xx];
          return (!free(xx, yy) && cells[a] !== M.slide) || (!free(xx, yy - 1) && cells[b] !== M.slide); // prettier-ignore
        };
        const side = (x + y + tick / 2) % 2 === 0 ? 1 : -1;
        if (free(x, y - 1)) move(i, i - w);
        else if (free(x + side, y - 1) && free(x + side, y)) move(i, i - w + side);
        else if (free(x - side, y - 1) && free(x - side, y)) move(i, i - w - side);
        else if (cells[i - w] !== M.slide && stuck(x - 1, y) && stuck(x + 1, y)) cells[i] = M.snow;
      }
    this.g[W.sliding] = some;
    if (some === 0) return;
    this.touched(Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(w - 1, x1 + 1), y1);
    // Whoever stands there comes to lie on top.
    for (let i = 0; i < this.count; i++) {
      if (!this.active(i)) continue;
      const o = i * FIELDS;
      let up = 0;
      while (up < 40 && this.solid(this.s[o + F.x]!, this.s[o + F.y]! + up)) up++;
      if (up > 0) this.shift(o, this.s[o + F.x]!, this.s[o + F.y]! + up, 3);
    }
  }
  /** All loose snow that hangs together with a cell in earshot begins to slide. */
  private loosen(x: number, y: number, r: number): void {
    const { cells, level } = this;
    const { w, h } = level;
    const stack: number[] = [];
    for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++)
      for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++)
        if (cells[yy * w + xx] === M.loose && (xx - x) ** 2 + (yy - y) ** 2 <= r * r)
          stack.push(yy * w + xx);
    if (stack.length === 0) return;
    this.say("slide", -1, stack[0]! % w, Math.floor(stack[0]! / w));
    for (let i; (i = stack.pop()) !== undefined;) {
      if (cells[i] !== M.loose) continue;
      cells[i] = M.slide;
      this.g[W.sliding]!++;
      const xx = i % w;
      if (xx > 0) stack.push(i - 1);
      if (xx < w - 1) stack.push(i + 1);
      if (i >= w) stack.push(i - w);
      if (i < w * (h - 1)) stack.push(i + w);
    }
    this.touched(0, 0, w - 1, h - 1);
  }

  /** Whoever hears a song goes the way the singer goes. */
  private follow(): void {
    const { s } = this;
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS;
      if (s[o + F.state] !== S.walk || s[o + F.dream] === D.song) continue;
      const k = this.singer(s[o + F.x]!, s[o + F.y]!);
      if (k < 0) continue;
      const st = s[k * FIELDS + F.state];
      if (st === S.walk || st === S.climb || st === S.swim) s[o + F.dir] = s[k * FIELDS + F.dir]!;
    }
  }
  /** The nearest that can be heard here, -1 for none. */
  private singer(x: number, y: number): number {
    if (this.singers === 0) return -1;
    let [best, near] = [-1, 1e9];
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS;
      if (this.s[o + F.dream] !== D.song || !this.active(i)) continue;
      const dx = Math.abs(this.s[o + F.x]! - x);
      const dy = Math.abs(this.s[o + F.y]! - y);
      if (dx <= SONG.x && dy <= SONG.y && dx + dy < near) [best, near] = [i, dx + dy];
    }
    return best;
  }

  private go(o: number, x: number, y: number, long: number): void {
    const { s } = this;
    s[o + F.px] = s[o + F.x]!;
    s[o + F.py] = s[o + F.y]!;
    s[o + F.x] = x;
    s[o + F.y] = y;
    s[o + F.since] = this.tick;
    s[o + F.long] = s[o + F.wait] = long;
  }
  private free(x: number, y: number, high = BODY): boolean {
    for (let k = 0; k < high; k++) if (this.solid(x, y + k)) return false;
    return true;
  }
  /** Cells up (or 0) that the next cell lies higher; -1 for a wall. */
  private front(x: number, y: number, dir: number): number {
    const a = x + dir;
    let up = 0;
    while (up <= STEP && this.solid(a, y + up)) up++;
    if (up > STEP || !this.free(a, y + up)) return -1;
    // Shoulders: nobody walks into a wall up to the middle.
    if (this.solid(x + 2 * dir, y + up + 3) || this.solid(x + 2 * dir, y + up + 4)) return -1;
    return up;
  }

  private act(i: number): void {
    const { s } = this;
    const o = i * FIELDS;
    if (s[o + F.settle]! > 0) s[o + F.settle]!--;
    if (s[o + F.state] === S.awake) return this.sit(i, o);
    if (s[o + F.state] === S.stand) {
      // The ground can go, the statue does not walk.
      if (!this.solid(s[o + F.x]!, s[o + F.y]! - 1)) this.drops(o, s[o + F.x]!);
      return;
    }
    if (--s[o + F.wait]! > 0) return;
    switch (s[o + F.state]) {
      case S.walk:
        return this.walk(i, o);
      case S.fall:
        return this.fall(i, o);
      case S.float:
        return this.float(i, o);
      case S.climb:
        return this.climb(i, o);
      case S.swim:
        return this.swim(i, o);
      case S.lay:
        return this.lay(i, o);
      case S.dig:
        return this.dig(i, o);
      case S.spoon:
        return this.spoon(i, o);
      case S.ride:
        return this.ride(i, o);
      case S.fly: {
        const k = this.level.storks[s[o + F.left]!]!;
        s[o + F.state] = S.walk;
        s[o + F.dir] = k.dir;
        s[o + F.fell] = 0;
        this.go(o, k.tx, k.ty, 1);
      }
    }
  }
  /** Over the edge, into column `x`. */
  private drops(o: number, x: number): void {
    const { s } = this;
    s[o + F.state] = s[o + F.dream] === D.feather ? S.float : S.fall;
    s[o + F.fell] = 0;
    s[o + F.px] = s[o + F.x]!;
    s[o + F.py] = s[o + F.y]!;
    s[o + F.x] = x;
    s[o + F.since] = this.tick;
    s[o + F.long] = s[o + F.wait] = 4;
  }
  private walk(i: number, o: number): void {
    const { s, level } = this;
    let [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    s[o + F.wait] = 1;
    for (let k = 0; k < level.beds.length; k++) {
      const b = level.beds[k]!;
      if (Math.abs(x - b.x) <= 1 && Math.abs(y - b.y) <= 2 && !this.full(k)) {
        this.g[this.at.beds + k]!++;
        s[o + F.state] = S.home;
        s[o + F.since] = this.tick;
        s[o + F.long] = 1;
        this.g[W.home]!++;
        this.say("home", i, b.x, b.y, k);
        return;
      }
    }
    if (this.cell(x, y - 1) === M.water && !this.solid(x, y - 1)) return this.wet(i, o);
    if (!this.solid(x, y - 1)) return this.drops(o, x);
    if (s[o + F.dream] === D.giant && this.heavy(i, x, y)) return;
    if (s[o + F.dream] === D.feather && this.warm(x, y)) {
      s[o + F.state] = S.float;
      this.say("float", i, x, y);
      return;
    }
    for (let k = 0; k < level.storks.length; k++) {
      const { x: nx, y: ny, tx, ty } = level.storks[k]!;
      const at = this.at.storks + k * 2;
      if (Math.abs(x - nx) > 1 || Math.abs(y - ny) > 2) continue;
      const long = Math.round(Math.sqrt((tx - nx) ** 2 + (ty - ny) ** 2) * 4) + 30;
      if (this.g[at]! > 0 && this.tick < this.g[at + 1]! + 2 * long) continue;
      this.g[at] = i + 1;
      this.g[at + 1] = this.tick;
      s[o + F.state] = S.fly;
      s[o + F.left] = k;
      this.go(o, nx, ny, long);
      this.say("stork", i, nx, ny, long);
      return;
    }
    if (s[o + F.fresh] && (x - s[o + F.goal]!) * dir >= 0) {
      const d = s[o + F.dream];
      s[o + F.fresh] = 0;
      if (d === D.statue) {
        s[o + F.state] = S.stand;
        s[o + F.face] = -dir;
        return;
      }
      if (d === D.mason) {
        s[o + F.state] = S.lay;
        s[o + F.left] = s[o + F.token]!;
        return;
      }
      if (d === D.pudding && isSoft(this.cell(x, y - 1))) {
        s[o + F.state] = S.spoon;
        s[o + F.wait] = PACE.spoon;
        return;
      }
    }
    if (this.statues > 0)
      for (let k = 0; k < this.count; k++) {
        const p = k * FIELDS;
        if (k === i || s[p + F.state] !== S.stand || s[p + F.face] !== -dir) continue;
        const ahead = (x - s[p + F.x]!) * s[p + F.face]!;
        if (ahead < 0 || ahead > 3 || Math.abs(s[p + F.y]! - y) > 4) continue;
        return this.turn(i, o);
      }
    const up = this.front(x, y, dir);
    if (up < 0) {
      if (
        s[o + F.dream] === D.goat &&
        x + dir > 0 &&
        x + dir < level.w - 1 &&
        x + 2 * dir >= 0 &&
        x + 2 * dir < level.w &&
        this.free(x, y + 1)
      ) {
        // prettier-ignore
        s[o + F.state] = S.climb;
        s[o + F.wait] = PACE.climb;
        this.say("climb", i, x, y);
        return;
      }
      if (s[o + F.dream] === D.mole && this.softFront(x, y, dir)) {
        s[o + F.state] = S.dig;
        s[o + F.wait] = PACE.dig;
        return;
      }
      return this.turn(i, o);
    }
    x += dir;
    y += up;
    if (up === 0) {
      let down = 0;
      while (down <= STEP && !this.solid(x, y - down - 1) && this.cell(x, y - down - 1) !== M.water) down++; // prettier-ignore
      if (down > STEP) {
        // A lift has a rail wherever nothing is beyond.
        if (this.aboard(x - dir, y)) return this.turn(i, o);
        return this.drops(o, x);
      }
      y -= down;
    }
    this.go(o, x, y, PACE.walk);
    this.meet(i, x, y);
  }
  private aboard(x: number, y: number): boolean {
    for (let i = 0; i < this.level.lifts.length; i++) {
      const l = this.liftAt(i);
      if (y === l.y + 1 && x >= l.x && x < l.x + this.level.lifts[i]!.w) return true;
    }
    return false;
  }
  private turn(i: number, o: number): void {
    const { s } = this;
    s[o + F.dir] = -s[o + F.dir]!;
    s[o + F.px] = s[o + F.x]!;
    s[o + F.py] = s[o + F.y]!;
    s[o + F.wait] = 6;
    this.say("turn", i, s[o + F.x]!, s[o + F.y]!);
  }
  /** Cats and bells in the way. */
  private meet(i: number, x: number, y: number): void {
    const { level, g } = this;
    for (let k = 0; k < level.cats.length; k++) {
      const c = level.cats[k]!;
      if (g[this.at.cats + k] || Math.abs(c.x - x) > 1 || Math.abs(c.y - y) > 3) continue;
      // Who hears a song purrs.
      if (this.singer(c.x, c.y) >= 0) continue;
      g[this.at.cats + k] = this.tick;
      this.noise(c.x, c.y, EAR.cat);
      this.say("hiss", i, c.x, c.y, EAR.cat);
    }
    for (let k = 0; k < level.bells.length; k++) {
      const b = level.bells[k]!;
      const last = g[this.at.bells + k]!;
      if (x !== b.x || y > b.y + 1 || y + BODY < b.y || (last > 0 && this.tick < last + BELL_REST))
        continue;
      g[this.at.bells + k] = this.tick;
      this.noise(b.x, b.y, b.r);
      this.say("bell", i, b.x, b.y, b.r);
    }
  }
  /** A giant on glass, boards, a plank. True: the ground has gone. */
  private heavy(i: number, x: number, y: number): boolean {
    const { saws, w } = this.level;
    for (let k = 0; k < saws.length; k++) {
      const dx = x - saws[k]!.x;
      if (Math.abs(dx) > saws[k]!.len || y - 1 !== this.plank(k, dx)) continue;
      if (dx * this.tilt(k) > -3) continue;
      this.tip(k);
      this.say("saw", i, saws[k]!.x, saws[k]!.y);
      return true;
    }
    const m = this.cell(x, y - 1);
    if (m !== M.glass && m !== M.board) return false;
    let [a, b] = [x, x];
    while (a > 0 && this.cell(a - 1, y - 1) === m) a--;
    while (b < w - 1 && this.cell(b + 1, y - 1) === m) b++;
    // Thick ones break as a whole.
    for (let yy = y - 1; yy >= 0 && this.cell(x, yy) === m; yy--)
      for (let xx = a; xx <= b; xx++) if (this.cell(xx, yy) === m) this.put(xx, yy, M.air);
    const r = m === M.glass ? EAR.glass : EAR.giant;
    // Giants sleep like stones.
    this.s[i * FIELDS + F.deep] = this.tick + 30;
    this.noise(x, y, r);
    this.say(m === M.glass ? "glass" : "board", i, (a + b) >> 1, y - 1, r);
    this.drops(i * FIELDS, x);
    return true;
  }
  private tip(k: number): void {
    const { s, g } = this;
    const saw = this.level.saws[k]!;
    const on: number[] = [];
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS;
      const dx = s[o + F.x]! - saw.x;
      if (this.active(i) && Math.abs(dx) <= saw.len && s[o + F.y]! - 1 === this.plank(k, dx))
        on.push(i);
    }
    this.place(0);
    g[this.at.saws + k * 2]! *= -1;
    g[this.at.saws + k * 2 + 1] = this.tick;
    this.place(1);
    for (const i of on) {
      const o = i * FIELDS;
      this.shift(o, s[o + F.x]!, this.plank(k, s[o + F.x]! - saw.x) + 1, 14);
    }
  }

  private fall(i: number, o: number): void {
    const { s, level } = this;
    const [x, y] = [s[o + F.x]!, s[o + F.y]!];
    if (this.cell(x, y - 1) === M.water && !this.solid(x, y - 1)) return this.wet(i, o);
    if (this.solid(x, y - 1)) {
      const m = this.cell(x, y - 1);
      const safe = m === M.pillow || m === M.thatch ? 1e9 : m === M.snow || m === M.loose || m === M.slide ? SAFE_SNOW : SAFE; // prettier-ignore
      if (s[o + F.fell]! > safe) return this.lose(i, o, "thud", EAR.thud);
      s[o + F.state] = S.walk;
      s[o + F.wait] = s[o + F.fell]! > 4 ? 12 : 4;
      s[o + F.py] = y;
      s[o + F.px] = x;
      if (s[o + F.fell]! > 4) this.say("land", i, x, y, s[o + F.fell]!);
      s[o + F.fell] = 0;
      return;
    }
    if (y <= 0) return this.lose(i, o, "lost", 0);
    if (s[o + F.dream] === D.feather) {
      s[o + F.state] = S.float;
      this.say("float", i, x, y);
      return this.go(o, x, y, 2);
    }
    for (let k = 0; k < level.lines.length; k++) {
      const { x1, y1, x2, y2 } = level.lines[k]!;
      if (x < Math.min(x1, x2) || x > Math.max(x1, x2)) continue;
      if (y !== Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1))) continue;
      s[o + F.state] = S.ride;
      s[o + F.left] = k;
      s[o + F.fell] = 0;
      s[o + F.dir] = sign(y2 < y1 ? x2 - x1 : x1 - x2);
      this.say("line", i, x, y);
      return this.go(o, x, y, PACE.ride * 3);
    }
    s[o + F.fell]!++;
    this.go(o, x, y - 1, PACE.fall);
    // Beds are caught through the skylight, too.
    for (const b of level.beds)
      if (Math.abs(x - b.x) <= 1 && y - 1 === b.y && s[o + F.fell]! <= SAFE) s[o + F.wait] = 1;
  }
  private warm(x: number, y: number): Draught | undefined {
    for (const d of this.level.draughts)
      if (x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1) return d;
    return undefined;
  }
  private float(i: number, o: number): void {
    const { s } = this;
    const [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    const warm = this.warm(x, y);
    if (warm) {
      if (y < warm.y1 && !this.solid(x, y + BODY)) return this.go(o, x, y + 1, PACE.rise);
      // At the top one drifts on, out of the warm air.
      if (this.free(x + dir, y)) return this.go(o, x + dir, y, PACE.rise);
      s[o + F.dir] = -dir;
      s[o + F.wait] = 8;
      return;
    }
    if (this.cell(x, y - 1) === M.water && !this.solid(x, y - 1)) return this.wet(i, o);
    if (this.solid(x, y - 1)) {
      s[o + F.state] = S.walk;
      s[o + F.fell] = 0;
      s[o + F.wait] = 6;
      s[o + F.py] = y;
      return;
    }
    if (y <= 0) return this.lose(i, o, "lost", 0);
    this.go(o, x, y - 1, PACE.float);
  }
  private climb(i: number, o: number): void {
    const { s } = this;
    const [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    const up = this.front(x, y, dir);
    if (up >= 0) {
      s[o + F.state] = S.walk;
      // Up to the ledge itself, which may begin a cell further on.
      if (this.solid(x + dir, y + up - 1)) return this.go(o, x + dir, y + up, PACE.walk);
      let high = 0;
      while (this.solid(x + 2 * dir, y + high)) high++;
      return this.go(o, x + 2 * dir, y + high, 2 * PACE.walk);
    }
    if (this.solid(x, y + BODY)) {
      // An overhang: down again, the other way.
      s[o + F.dir] = -dir;
      this.say("turn", i, x, y);
      return this.drops(o, x);
    }
    this.go(o, x, y + 1, PACE.climb);
  }
  private wet(i: number, o: number): void {
    const { s } = this;
    if (s[o + F.dream] !== D.swimmer) return this.lose(i, o, "splash", EAR.splash);
    s[o + F.state] = S.swim;
    s[o + F.fell] = 0;
    s[o + F.wait] = PACE.toe;
    s[o + F.px] = s[o + F.x]!;
    s[o + F.py] = s[o + F.y]!;
    this.say("swim", i, s[o + F.x]!, s[o + F.y]!);
  }
  private swim(i: number, o: number): void {
    const { s } = this;
    const [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    // The canal may be full of snow by now.
    if (this.solid(x, y - 1) || this.cell(x, y - 1) !== M.water) {
      s[o + F.state] = S.walk;
      s[o + F.wait] = 1;
      return;
    }
    if (this.cell(x + dir, y - 1) === M.water && this.free(x + dir, y)) return this.go(o, x + dir, y, PACE.swim); // prettier-ignore
    for (let up = 0; up <= 4; up++)
      if (this.solid(x + dir, y + up - 1) && this.free(x + dir, y + up)) {
        s[o + F.state] = S.walk;
        return this.go(o, x + dir, y + up, PACE.walk + up * 4);
      }
    this.turn(i, o);
  }
  private lay(i: number, o: number): void {
    const { s } = this;
    const [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    const [a, b] = [x + dir, x + 2 * dir];
    if (!this.solid(x, y - 1)) return this.drops(o, x);
    const pool = POOL + s[o + F.left]!;
    const done = (): void => {
      s[o + F.state] = S.walk;
      s[o + F.wait] = 1;
      // The stair is there: the dream is over, whoever has it by now.
      const token = pool - POOL;
      this.g[pool] = 0;
      for (let k = 0; k < this.count; k++)
        if (this.get(k, F.dream) === D.mason && this.get(k, F.token) === token) this.drop(k);
    };
    // The next step is there already: another mason's stair is climbed for nothing. Anything else is where the stair leads to.
    const built = (at: number): boolean => this.solid(at, y) && this.cell(at, y) !== M.pillow;
    if (built(a) || (this.cell(x, y - 1) === M.pillow && this.solid(a, y - 1) && this.cell(a, y - 1) !== M.pillow)) return done(); // prettier-ignore
    const there = this.solid(a, y) && this.solid(b, y);
    if (!this.free(a, y + 1) || !this.free(b, y + 1) || this.solid(x, y + BODY)) {
      done();
      return this.turn(i, o);
    }
    if (there) return this.go(o, b, y + 1, 2 * PACE.walk);
    if (this.g[pool]! <= 0) return done();
    const last = built(b);
    for (const at of [a, b]) if (!this.solid(at, y)) this.put(at, y, M.pillow);
    this.g[pool]!--;
    this.say("pillow", i, a, y, this.g[pool]!);
    this.go(o, b, y + 1, PACE.lay);
    if (last) done();
  }
  /** What a mole would have to get through: soft, and really there. */
  private softFront(x: number, y: number, dir: number): boolean {
    let some = false;
    for (let k = 1; k <= 2; k++)
      for (let up = 0; up < BODY; up++) {
        if (!this.solid(x + k * dir, y + up)) continue;
        if (!isSoft(this.cell(x + k * dir, y + up))) return false;
        some = true;
      }
    return some;
  }
  private dig(i: number, o: number): void {
    const { s } = this;
    const [x, y, dir] = [s[o + F.x]!, s[o + F.y]!, s[o + F.dir]!];
    if (!this.softFront(x, y, dir)) {
      s[o + F.state] = S.walk;
      s[o + F.wait] = 1;
      this.say("through", i, x, y);
      return;
    }
    for (let k = 1; k <= 2; k++)
      for (let up = 0; up <= BODY; up++)
        if (isSoft(this.cell(x + k * dir, y + up))) this.put(x + k * dir, y + up, M.air);
    this.say("dig", i, x + dir, y);
    if (!this.solid(x + dir, y - 1)) return this.drops(o, x + dir);
    this.go(o, x + dir, y, PACE.dig);
  }
  private spoon(i: number, o: number): void {
    const { s } = this;
    const [x, y] = [s[o + F.x]!, s[o + F.y]!];
    const m = this.cell(x, y - 1);
    if (!isSoft(m) || y <= 1) {
      s[o + F.state] = S.walk;
      s[o + F.wait] = 1;
      if (s[o + F.dream] === D.pudding) this.drop(i);
      if (!this.solid(x, y - 1)) this.say("through", i, x, y);
      return;
    }
    for (let k = -2; k <= 2; k++)
      if (isSoft(this.cell(x + k, y - 1))) this.put(x + k, y - 1, M.air);
    this.say("spoon", i, x, y - 1);
    this.go(o, x, y - 1, PACE.spoon);
  }
  private ride(_: number, o: number): void {
    const { s } = this;
    const { x1, y1, x2, y2 } = this.level.lines[s[o + F.left]!]!;
    const x = s[o + F.x]! + s[o + F.dir]!;
    if (x < Math.min(x1, x2) || x > Math.max(x1, x2) || !this.free(x, s[o + F.y]!)) {
      s[o + F.fell] = 0;
      s[o + F.state] = S.fall;
      // Off its end, or the line would have one again.
      return this.go(o, this.free(x, s[o + F.y]!) ? x : s[o + F.x]!, s[o + F.y]!, 3);
    }
    this.go(o, x, Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)), PACE.ride);
  }

  private sit(i: number, o: number): void {
    const { s } = this;
    const [x, y] = [s[o + F.x]!, s[o + F.y]!];
    s[o + F.left]!--;
    if (!this.solid(x, y - 1)) {
      if (this.cell(x, y - 1) === M.water) return this.lose(i, o, "splash", EAR.splash);
      if (y <= 0) return this.lose(i, o, "lost", 0);
      if (this.tick % PACE.fall === 0) {
        s[o + F.fell]!++;
        this.go(o, x, y - 1, PACE.fall);
      }
      return;
    }
    if (s[o + F.fell]! > SAFE) return this.lose(i, o, "thud", EAR.thud);
    s[o + F.fell] = 0;
    if (s[o + F.left] === AWAKE - SHOUT) {
      this.noise(x, y, EAR.shout);
      this.say("shout", i, x, y, EAR.shout);
    }
    // A song sends them back to sleep. Without one they take their slippers and go home awake.
    if (s[o + F.left]! < AWAKE - SHOUT && this.singer(x, y) >= 0) {
      s[o + F.state] = S.walk;
      s[o + F.wait] = 1;
      s[o + F.deep] = this.tick + DEEP;
      this.say("nod", i, x, y);
    } else if (s[o + F.left]! <= 0) this.lose(i, o, "lost", 0, false);
  }
  private lose(i: number, o: number, what: What, r: number, wakes = true): void {
    const { s, g } = this;
    s[o + F.state] = S.lost;
    s[o + F.dream] = 0;
    g[W.lost]!++;
    if (wakes) g[W.woken]!++;
    s[o + F.since] = this.tick;
    this.say(what, i, s[o + F.x]!, s[o + F.y]!, r);
    if (r > 0) this.noise(s[o + F.x]!, s[o + F.y]!, r);
  }

  /** Dreams pass on to who touches the dreamer. */
  private touch(): void {
    const { s } = this;
    for (let i = 0; i < this.count; i++) {
      const o = i * FIELDS;
      const d = s[o + F.dream]!;
      if (d === 0 || s[o + F.settle]! > 0 || !this.active(i)) continue;
      const st = s[o + F.state]!;
      if (st === S.fly || st === S.awake) continue;
      const bit = 1 << s[o + F.token]!;
      let [best, near] = [-1, 99];
      for (let k = 0; k < this.count; k++) {
        const p = k * FIELDS;
        if (k === i || s[p + F.dream] !== 0 || s[p + F.had]! & bit) continue;
        const sk = s[p + F.state]!;
        if (sk === S.waiting || sk >= S.fly) continue;
        const dx = s[p + F.x]! - s[o + F.x]!;
        const far = Math.abs(dx);
        if (far > TOUCH.x || Math.abs(s[p + F.y]! - s[o + F.y]!) > TOUCH.y || far >= near) continue;
        // Two who walk behind each other do not bump.
        if (st === S.walk && sk === S.walk && s[p + F.dir] === s[o + F.dir]) continue;
        // A statue turns whoever comes face to face. Only who comes up from behind relieves it.
        if (st === S.stand && (sk !== S.walk || s[p + F.dir] !== s[o + F.face] || dx * s[o + F.face]! > 0)) continue; // prettier-ignore
        best = k;
        near = far;
      }
      if (best < 0) continue;
      const token = s[o + F.token]!;
      this.drop(i);
      this.dream(best, d, token, s[o + F.x]!);
      // The tune knows where it is going.
      if (d === D.song && s[best * FIELDS + F.state] === S.walk)
        s[best * FIELDS + F.dir] = s[o + F.dir]!;
      this.say("pass", best, s[best * FIELDS + F.x]!, s[best * FIELDS + F.y]!, d);
    }
  }
  private hear(): void {
    const { s } = this;
    for (let n = 0; n < this.noiseCount; n++) {
      const { x, y, r } = this.noises[n]!;
      this.loosen(x, y, r);
      for (let i = 0; i < this.count; i++) {
        const o = i * FIELDS;
        const st = s[o + F.state]!;
        if (st === S.waiting || st >= S.fly || s[o + F.deep]! > this.tick) continue;
        const [dx, dy] = [s[o + F.x]! - x, s[o + F.y]! - y];
        if (dx * dx + dy * dy > r * r || this.singer(s[o + F.x]!, s[o + F.y]!) >= 0) continue;
        this.drop(i);
        s[o + F.state] = S.awake;
        s[o + F.left] = AWAKE;
        if (st !== S.fall) s[o + F.fell] = 0;
        s[o + F.px] = s[o + F.x]!;
        s[o + F.py] = s[o + F.y]!;
        this.g[W.woken]!++;
        this.say("wake", i, s[o + F.x]!, s[o + F.y]!);
      }
    }
  }

  // Keeping and going back.

  keep(): Kept {
    return { s: this.s.slice(), g: this.g.slice(), cells: this.cells.slice() };
  }
  restore(kept: Kept): void {
    this.s.set(kept.s);
    this.g.set(kept.g);
    this.cells.set(kept.cells);
    this.moving.fill(0);
    this.place(1);
    this.eventCount = 0;
    this.touched(0, 0, this.level.w - 1, this.level.h - 1);
  }
  /** For tests: all that counts, as one number. */
  hash(): number {
    let h = 2166136261;
    for (const list of [this.s, this.g, this.cells])
      for (let i = 0; i < list.length; i++) h = Math.imul(h ^ list[i]!, 16777619);
    return h >>> 0;
  }
}
