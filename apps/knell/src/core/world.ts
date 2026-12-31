/** The rules, 60 steps a second. The same steps give the same fight. No picture, no sound, no Math.random. */
import { Chance } from "./chance";
import { Foe } from "./foe";
import { createGround, Field, type Ground } from "./ground";
import { ARENAS, type Arena, BOARDS, CRADLES, DOORS, type Door, type Gift, inside, LIFTS, MOULDS, NAMES, POSTS, type Post, regionOf, type Region, VISITS } from "./map"; // prettier-ignore
import { type Ending, mostBreath, mostDraughts, mostLife, mostNotes, type Progress, strength } from "./progress"; // prettier-ignore
import { type Blow, CHARGE, DEEPER, FOES, FOUNDER, HEADS, HUSH, HZ, type Move, STILL, SWINGS, type Swing, type Tone, TONES, VOICES } from "./tuning"; // prettier-ignore

export const Button = { light: 1, heavy: 2, tap: 4, dodge: 8, run: 16, use: 32, drink: 64, tone1: 128, tone2: 256, lock: 512, next: 1024 } as const; // prettier-ignore

export type What =
  | "beat" // a foe's bell: n is the beat, 1 the last one (the toll)
  | "swing" | "hit" | "clang" | "still" | "hush" | "knell" | "bell" // the founder
  | "hurt" | "dodge" | "slip" | "ward" | "fall" | "wake" | "drink" | "empty" | "tone" | "charged"
  | "foedown" | "bossup" | "bossdown" | "phase" | "wave" | "shot" | "back" | "splash" | "mark" | "boom" | "call"
  | "door" | "shut" | "lift" | "lit" | "rest" | "take" | "name" | "read" | "talk" | "bronze" | "choose" | "alert" | "step" | "surface"; // prettier-ignore
export interface Happening {
  what: What;
  x: number;
  y: number;
  z: number;
  n: number;
  foe: Foe | null;
  id: string;
}
export interface Input {
  /** Where to, in the world, at most 1 long. */
  x: number;
  z: number;
  buttons: number;
  /** Where the camera looks, radians as `yaw`: for who is locked on. */
  view: number;
}
export type Act =
  | "free"
  | "swing"
  | "dodge"
  | "drink"
  | "tone"
  | "hurt"
  | "fallen"
  | "rest"
  | "use";

export interface Wave { x: number; y: number; z: number; r: number; speed: number; most: number; hurt: number; met: boolean; on: boolean } // prettier-ignore
export interface Shot { x: number; y: number; z: number; vx: number; vz: number; life: number; hurt: number; owner: Foe | null; back: boolean; on: boolean } // prettier-ignore
export interface Mark { x: number; y: number; z: number; r: number; hx: number; hz: number; t: number; toll: number; hurt: number; on: boolean; foe: Foe | null } // prettier-ignore

export type Mode = "story" | "rush" | "day" | "lesson";
export interface Near {
  kind:
    | "cradle"
    | "door"
    | "lift"
    | "lever"
    | "mould"
    | "name"
    | "board"
    | "visit"
    | "knell"
    | "end";
  id: string;
  x: number;
  z: number;
  /** Something is in the way of it: what the display says instead. */
  no?: string;
}
export interface Setup {
  mode: Mode;
  progress: Progress;
  seed: number;
  /** Of a rush or a day: rounds one after the other. */
  rounds?: readonly Round[];
  /** Who is there instead of the city's own. */
  posts?: readonly Post[];
  start?: readonly [x: number, z: number, yaw: number];
}
export interface Round {
  arena: Arena;
  posts: readonly Post[];
  title: string;
  /** Times the pace of their tolls, their life, their blows. */
  tempo?: number;
  life?: number;
  hurt?: number;
}

const TAU = Math.PI * 2;
const { sin, cos, min, max, hypot, abs, atan2 } = Math;
export const turnBetween = (from: number, to: number): number => {
  const d = (((to - from) % TAU) + TAU * 1.5) % TAU;
  return d - Math.PI;
};
/** How long a stroke of a foe can still meet somebody, after the two ticks that a late answer has. */
const MEETS = 4;
/** Foes farther away rest. */
const AWAKE = 46;
const HOLD = 13;
const BLOWS: Readonly<Record<string, Region>> = Object.fromEntries(ARENAS.map((a) => [a.boss, regionOf(a.region)])); // prettier-ignore
export const RING = 15;

export class World {
  readonly mode: Mode;
  readonly p: Progress;
  readonly ground: Ground = createGround();
  readonly field = new Field(this.ground, 0.5);
  private readonly chance: Chance;
  readonly input: Input = { x: 0, z: 0, buttons: 0, view: 0 };
  private was = 0;
  /** What was pressed a moment ago and could not be done yet. */
  private held = 0;
  private heldFor = 0;
  tick = 0;
  /** Everything stands still for so many ticks: the weight of a blow. */
  freeze = 0;

  // The founder.
  x = 0;
  y = 0;
  z = 0;
  px = 0;
  py = 0;
  pz = 0;
  yaw = Math.PI;
  pyaw = Math.PI;
  vx = 0;
  vz = 0;
  act: Act = "free";
  t = 0;
  move: Move = "light";
  /** 0 to 1: how long a heavy blow was held. */
  charge = 0;
  /** Lengths of the blow that is under way, with the head's own pace. */
  readonly swing: Swing = { ...SWINGS.light };
  private readonly struck = new Set<Foe>();
  /** Ticks to the last tap: who taps on and on hears worse. */
  private tapped = 999;
  private stilled = false;
  life = 100;
  breath = 100;
  calm = 0;
  draughts = 3;
  notes = 0;
  spared = 0;
  ward = 0;
  echo = 0;
  warm = 0;
  lull = 0;
  /** Kept in the crown: stilled tolls. */
  crown = 0;
  tone: Tone | null = null;
  lock: Foe | null = null;
  running = false;
  speed = 0;
  /** A place that a blow comes from, for the lean of the body. */
  fromX = 0;
  fromZ = 0;

  foes: Foe[] = [];
  readonly waves: Wave[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, r: 0, speed: 0, most: 0, hurt: 0, met: false, on: false })); // prettier-ignore
  readonly shots: Shot[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, hurt: 0, owner: null, back: false, on: false })); // prettier-ignore
  readonly marks: Mark[] = Array.from({ length: 40 }, () => ({ x: 0, y: 0, z: 0, r: 0, hx: 0, hz: 0, t: 0, toll: 0, hurt: 0, on: false, foe: null })); // prettier-ignore
  /** 0 shut to 1 open, by door. */
  readonly open = new Float32Array(DOORS.length);
  /** Heights of the lifts, where each goes to, and whether it was ever set going. */
  readonly lifts = LIFTS.map((l) => ({
    y: l.ends[l.at],
    to: l.at as 0 | 1,
    woken: false,
    py: l.ends[l.at],
  }));
  boss: string | null = null;
  near: Near | null = null;
  /** The cradle one sits at. */
  resting: string | null = null;
  /** The last bell is still, and one has to choose. */
  choosing = false;
  ending: Ending | null = null;
  round = -1;
  readonly rounds: readonly Round[];
  /** Ticks until the next round. */
  private pause = 0;
  over = false;
  won = false;
  /** Of a rush or a day: ticks that count. */
  clock = 0;
  readonly events: Happening[] = Array.from({ length: 96 }, () => ({ what: "beat", x: 0, y: 0, z: 0, n: 0, foe: null, id: "" })); // prettier-ignore
  eventCount = 0;
  private readonly way: [number, number] = [0, 0];
  private posts: readonly Post[];
  private rule = { tempo: 1, life: 1, hurt: 1 };

  constructor(readonly setup: Setup) {
    this.mode = setup.mode;
    this.p = setup.progress;
    this.chance = new Chance(setup.seed);
    this.rounds = setup.rounds ?? [];
    this.posts = setup.posts ?? POSTS;
    DOORS.forEach((d, i) => {
      if (d.kind === "veil" || this.p.opened.includes(d.id)) this.open[i] = 1;
    });
    LIFTS.forEach((l, i) => {
      if (this.p.opened.includes(l.id)) this.lifts[i]!.woken = true;
    });
    if (this.rounds.length > 0) this.nextRound();
    else {
      this.wake();
      if (setup.start) this.put(...setup.start);
      this.people();
    }
    this.refill();
    this.view();
  }

  // ---------------------------------------------------------------- places

  private put(x: number, z: number, yaw: number): void {
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.y = this.py = this.floor(x, z);
    this.vx = this.vz = this.speed = 0;
  }
  floor(x: number, z: number): number {
    const r = this.ground.regionAt(x, z);
    if (!r) return this.y;
    const i = LIFTS.findIndex((l) => l.id === r.id);
    return i >= 0 ? this.lifts[i]!.y : this.ground.floor(x, z);
  }
  private refill(): void {
    this.life = mostLife(this.p);
    this.breath = mostBreath(this.p);
    this.draughts =
      this.mode === "story" || this.mode === "lesson" ? mostDraughts(this.p) : this.draughts;
    this.notes = this.mode === "story" ? 0 : 2;
    this.ward = this.echo = this.warm = this.lull = this.crown = 0;
  }
  /** Opens one's eyes at the last cradle. */
  private wake(): void {
    const c = CRADLES.find((k) => k.id === this.p.cradle) ?? CRADLES[0]!;
    const { ground } = this;
    // Beside the fire, where there is room.
    let [bx, bz, best] = [c.x, c.z, -1];
    for (let i = 0; i < 12; i++) {
      const a = c.yaw + (i / 12) * TAU;
      const [x, z] = [c.x + sin(a) * 1.7, c.z + cos(a) * 1.7];
      const free = min(1.2, ground.clear(x, z)) - i * 0.01;
      if (free > best) [bx, bz, best] = [x, z, free];
    }
    this.put(bx, bz, atan2(bx - c.x, bz - c.z) + 2.4);
    this.act = "free";
    this.t = 0;
  }
  private get deeper(): number {
    return this.p.descent - 1;
  }
  private people(): void {
    const { p } = this;
    const deep = DEEPER.life ** min(3, this.deeper);
    this.foes = [];
    this.posts.forEach((post, id) => {
      if (post.boss ? p.stilled.includes(post.boss) : p.gone.includes(id)) return;
      if (this.mode === "story" && post.once && p.gone.includes(id)) return;
      const life = FOES[post.kind].life * (this.mode === "story" ? deep : 1) * this.rule.life;
      const foe = new Foe(id, post.kind, post.x, post.z, post.yaw ?? 0, life, post.boss ?? null);
      foe.y = this.floor(foe.x, foe.z);
      foe.region = this.ground.regionAt(foe.x, foe.z);
      foe.around = id % 2 ? 1 : -1;
      if (post.kind === "merrow") foe.under = 1;
      this.foes.push(foe);
    });
    this.lock = null;
    this.boss = null;
    for (const list of [this.waves, this.shots, this.marks]) for (const one of list) one.on = false;
  }
  private nextRound(): void {
    this.round++;
    const round = this.rounds[this.round];
    if (!round) {
      this.over = this.won = true;
      return;
    }
    this.rule = { tempo: round.tempo ?? 1, life: round.life ?? 1, hurt: round.hurt ?? 1 };
    this.put(...round.arena.from);
    const posts = round.posts;
    this.posts = posts;
    // Rounds have no progress of their own: everybody is there.
    const { stilled, gone } = this.p;
    this.p.stilled = [];
    this.p.gone = [];
    this.people();
    this.p.stilled = stilled;
    this.p.gone = gone;
    const veil = DOORS.findIndex((d) => d.boss === round.arena.boss);
    this.open[veil] = 0;
    for (const f of this.foes) this.stir(f);
    this.boss = this.foes.find((f) => f.boss)?.boss ?? null;
    if (this.boss) this.say("bossup", this.x, this.y, this.z, 0, null, this.boss);
    this.spared = 60;
  }

  // ---------------------------------------------------------------- what happens

  say(what: What, x: number, y: number, z: number, n = 0, foe: Foe | null = null, id = ""): void {
    const e = this.events[this.eventCount];
    if (!e) return;
    this.eventCount++;
    e.what = what;
    e.x = x;
    e.y = y;
    e.z = z;
    e.n = n;
    e.foe = foe;
    e.id = id;
  }

  step(): void {
    this.tick++;
    const { input } = this;
    const pressed = input.buttons & ~this.was;
    this.was = input.buttons;
    if (pressed) {
      this.held = pressed;
      this.heldFor = HOLD;
    } else if (this.heldFor > 0 && --this.heldFor === 0) this.held = 0;
    if (this.freeze > 0) {
      this.freeze--;
      return;
    }
    if (this.over || this.resting || this.choosing || this.ending) {
      this.view();
      return;
    }
    if (this.mode === "story") this.p.time++;
    else if (this.pause === 0) this.clock++;
    this.view();
    if (this.act !== "fallen") this.founder();
    else this.lying();
    // Falling and waking may have put everybody elsewhere.
    this.crowd();
    this.flying();
    this.machines();
    this.places();
    if (this.pause > 0) {
      if (--this.pause === 0) this.nextRound();
    } else if (this.rounds.length > 0 && !this.over && this.act !== "fallen" && this.foes.every((f) => !f.up)) this.pause = 150; // prettier-ignore
  }
  private view(): void {
    this.px = this.x;
    this.py = this.y;
    this.pz = this.z;
    this.pyaw = this.yaw;
    for (const f of this.foes) {
      f.px = f.x;
      f.pz = f.z;
      f.pyaw = f.yaw;
    }
    for (const l of this.lifts) l.py = l.y;
  }

  // ---------------------------------------------------------------- the founder

  private want(button: number): boolean {
    if (!(this.held & button)) return false;
    this.held &= ~button;
    return true;
  }
  private spend(breath: number): boolean {
    // The last blow may cost more than there is; with nothing left there is none.
    if (this.breath <= 1) {
      this.say("empty", this.x, this.y, this.z);
      return false;
    }
    this.breath = max(0, this.breath - breath);
    this.calm = -FOUNDER.gasp;
    return true;
  }
  /** Moves by so much, along walls and never through them. */
  private slide(
    who: { x: number; z: number },
    dx: number,
    dz: number,
    size: number,
    founder: boolean,
  ): void {
    const { ground } = this;
    const far = hypot(dx, dz);
    const n = max(1, Math.ceil(far / 0.15));
    for (let i = 0; i < n; i++) {
      let x = who.x + dx / n;
      let z = who.z + dz / n;
      for (let k = 0; k < 3; k++) {
        const free = ground.clear(x, z);
        if (free >= size) break;
        // Uphill in the distance to the walls.
        const e = 0.2;
        const gx = ground.clear(x + e, z) - ground.clear(x - e, z);
        const gz = ground.clear(x, z + e) - ground.clear(x, z - e);
        const g = hypot(gx, gz);
        if (g < 1e-5) break;
        x += (gx / g) * (size - free);
        z += (gz / g) * (size - free);
      }
      if (ground.clear(x, z) < size * 0.6) return;
      for (let d = 0; d < DOORS.length; d++) {
        const { box, y, kind, boss } = DOORS[d]!;
        if (founder || kind !== "veil") if (this.open[d]! > 0.75) continue;
        // Foes stay on their side of a veil.
        if (!founder && kind === "veil" && boss && this.open[d]! > 0.75 && who instanceof Foe && who.boss) continue; // prettier-ignore
        if (x < box[0] - size || x > box[2] + size || z < box[1] - size || z > box[3] + size)
          continue;
        if (abs(y - this.y) > 5 && founder) continue;
        const [ox, oz] = [min(x - box[0] + size, box[2] + size - x), min(z - box[1] + size, box[3] + size - z)]; // prettier-ignore
        if (box[2] - box[0] < box[3] - box[1]) x += who.x < (box[0] + box[2]) / 2 ? -ox : ox;
        else z += who.z < (box[1] + box[3]) / 2 ? -oz : oz;
      }
      if (ground.clear(x, z) < size * 0.6) return;
      who.x = x;
      who.z = z;
    }
  }
  /** Turns towards an angle by at most so much. */
  private face(to: number, most: number): void {
    const d = turnBetween(this.yaw, to);
    this.yaw += max(-most, min(most, d));
  }
  /** Whom a blow is meant for: the one held in view, or one that is near and roughly ahead. */
  private aim(reach: number): Foe | null {
    const { lock } = this;
    if (lock?.up && hypot(lock.x - this.x, lock.z - this.z) < reach + 4) return lock;
    const { x, z } = this.input;
    const ahead = hypot(x, z) > 0.3 ? atan2(x, z) : this.yaw;
    let best: Foe | null = null;
    let least = Infinity;
    for (const f of this.foes) {
      if (!f.up || f.under > 0.5) continue;
      const far = hypot(f.x - this.x, f.z - this.z) - f.row.size;
      if (far > reach + 1.2 || abs(f.y - this.y) > 2) continue;
      const off = abs(turnBetween(ahead, atan2(f.x - this.x, f.z - this.z)));
      // A foe that is about to strike draws the eye.
      const worth = far + off * 1.6 - (f.left < 40 ? 2 : 0);
      if (off < 1.5 && worth < least) [best, least] = [f, worth];
    }
    return best;
  }
  private begin(move: Move): void {
    const s = SWINGS[move];
    const head = HEADS[this.p.head];
    if (!this.spend(s.breath * head.breath)) return;
    const w = this.swing;
    const pace = move === "tap" ? min(1, head.pace) : head.pace;
    w.wind = Math.round(s.wind * pace);
    w.hits = s.hits;
    w.rest = Math.round(s.rest * pace);
    w.free = Math.round(s.free * pace);
    w.hurt = s.hurt * head.hurt * strength(this.p);
    w.weight = s.weight * head.weight;
    w.breath = s.breath;
    w.reach = s.reach + head.reach;
    w.wide = s.wide;
    w.step = s.step;
    this.act = "swing";
    this.move = move;
    this.t = 0;
    this.charge = 0;
    this.stilled = false;
    this.struck.clear();
    const to = this.aim(w.reach);
    if (to) this.yaw += turnBetween(this.yaw, atan2(to.x - this.x, to.z - this.z)) * 0.6;
    else if (hypot(this.input.x, this.input.z) > 0.3) this.yaw += turnBetween(this.yaw, atan2(this.input.x, this.input.z)) * 0.7; // prettier-ignore
    if (move === "tap") this.say("swing", this.x, this.y, this.z, 0);
  }
  private dodge(): void {
    if (!this.spend(FOUNDER.dodge.breath)) return;
    const { x, z } = this.input;
    const far = hypot(x, z);
    const { metres, ticks } = FOUNDER.dodge;
    // Without a direction one steps back.
    const [dx, dz] = far > 0.3 ? [x / far, z / far] : [-sin(this.yaw), -cos(this.yaw)];
    this.vx = (dx * metres) / ticks;
    this.vz = (dz * metres) / ticks;
    this.act = "dodge";
    this.t = 0;
    if (far > 0.3 && !this.lock) this.yaw = atan2(dx, dz);
    this.say("dodge", this.x, this.y, this.z);
  }
  /** What the buttons ask for, when one is free for it. */
  private decide(only = 0): boolean {
    const may = (b: number): boolean => (only === 0 || (only & b) !== 0) && this.want(b);
    if (may(Button.dodge)) this.dodge();
    else if (may(Button.tap)) this.begin("tap");
    else if (may(Button.light)) {
      const next: Move = this.act === "swing" ? (this.move === "light" ? "light2" : this.move === "light2" ? "light3" : "light") : "light"; // prettier-ignore
      this.begin(next);
    } else if (may(Button.heavy)) this.begin("heavy");
    else if (may(Button.tone1)) this.sing(0);
    else if (may(Button.tone2)) this.sing(1);
    else if (may(Button.drink)) {
      if (this.draughts <= 0 || this.life >= mostLife(this.p))
        this.say("empty", this.x, this.y, this.z);
      else {
        this.act = "drink";
        this.t = 0;
      }
    } else if (may(Button.use)) return this.use();
    else return false;
    return true;
  }
  private sing(place: number): void {
    const tone = this.p.hung[place];
    if (!tone || this.notes < TONES[tone].notes) {
      this.say("empty", this.x, this.y, this.z, 1);
      return;
    }
    this.notes -= TONES[tone].notes;
    this.tone = tone;
    this.act = "tone";
    this.t = 0;
  }

  private founder(): void {
    const { p, input } = this;
    this.t++;
    this.tapped++;
    if (this.spared > 0) this.spared--;
    if (this.echo > 0) this.echo--;
    if (this.lull > 0) this.lull--;
    if (this.warm > 0) {
      this.warm--;
      if (this.speed > 1) this.life = min(mostLife(p), this.life + 0.09);
    }
    // Breath comes back faster the longer one is calm.
    const quiet = this.act === "free" || this.act === "use" || (this.act === "swing" && this.t > this.swing.wind + this.swing.hits); // prettier-ignore
    if (quiet && !this.running) {
      this.calm++;
      if (this.calm > 0) {
        const [slow, fast] = FOUNDER.regain;
        const lungs = 1 + p.stats.lungs * 0.045;
        this.breath = min(mostBreath(p), this.breath + (slow + (fast - slow) * min(1, this.calm / FOUNDER.calm)) * lungs); // prettier-ignore
      }
    }
    if (this.want(Button.lock)) this.lock = this.lock ? null : this.look(0);
    if (this.want(Button.next) && this.lock) this.lock = this.look(1) ?? this.lock;
    if (this.lock && (!this.lock.up || hypot(this.lock.x - this.x, this.lock.z - this.z) > 26)) {
      // The next one that is near takes its place.
      const down = !this.lock.up;
      this.lock = null;
      if (down) this.lock = this.look(0, 11);
    }
    const { lock } = this;
    const far = min(1, hypot(input.x, input.z));
    this.running = false;
    let speed = 0;
    if (this.act === "free") {
      if (!this.decide() && far > 0.1) {
        const run = (input.buttons & Button.run) !== 0 && this.breath > 2 && far > 0.6;
        if (run) {
          this.running = true;
          this.calm = 0;
          this.breath = max(0, this.breath - FOUNDER.runs * (this.quietAround() ? 0 : 1));
        }
        speed = (run ? FOUNDER.run : lock ? FOUNDER.strafe : FOUNDER.walk) * far;
      }
      if (this.act === "free") {
        if (lock && !this.running) this.face(atan2(lock.x - this.x, lock.z - this.z), 0.16);
        else if (far > 0.1) this.face(atan2(input.x, input.z), 0.17);
      }
    } else if (this.act === "swing") this.swinging();
    else if (this.act === "dodge") {
      const k = this.t / FOUNDER.dodge.ticks;
      // Fast off, and one lands on both feet.
      const share = k < 0.65 ? 1.38 : 0.3;
      this.slide(this, this.vx * share, this.vz * share, FOUNDER.size, true);
      if (
        this.t >= FOUNDER.dodge.ticks ||
        (this.t > 21 &&
          this.decide(Button.light | Button.heavy | Button.tap | Button.dodge) &&
          this.act !== "dodge")
      ) {
        // prettier-ignore
        if (this.act === "dodge") this.act = "free";
      }
    } else if (this.act === "drink") {
      const { ticks, at, share } = FOUNDER.drink;
      if (this.t === at) {
        this.draughts--;
        this.life = min(mostLife(p), this.life + mostLife(p) * share);
        this.say("drink", this.x, this.y, this.z);
      }
      speed = 1.2 * far;
      if (this.t >= ticks) this.act = "free";
      else if (this.t < at && this.held & Button.dodge) this.decide(Button.dodge);
    } else if (this.act === "tone") {
      if (this.t === 16) this.sound(this.tone!);
      if (this.t >= 34) this.act = "free";
    } else if (this.act === "hurt") {
      this.slide(this, this.vx, this.vz, FOUNDER.size, true);
      this.vx *= 0.86;
      this.vz *= 0.86;
      if (this.t >= FOUNDER.hurt) this.act = "free";
    } else if (this.act === "use" && this.t >= 26) this.act = "free";
    this.speed += (speed - this.speed) * (speed > this.speed ? 0.2 : 0.28);
    if (this.speed > 0.05 && (this.act === "free" || this.act === "drink")) {
      const k = this.speed / HZ;
      if (far > 0.1) {
        this.vx = (input.x / far) * k;
        this.vz = (input.z / far) * k;
      } else {
        const v = hypot(this.vx, this.vz) || 1;
        this.vx = (this.vx / v) * k;
        this.vz = (this.vz / v) * k;
      }
      this.slide(this, this.vx, this.vz, FOUNDER.size, true);
    }
    // Nobody stands inside of anybody.
    if (this.act !== "dodge")
      for (const f of this.foes) {
        if (!f.up || f.under > 0.5 || abs(f.y - this.y) > 2) continue;
        const [dx, dz] = [this.x - f.x, this.z - f.z];
        const d = hypot(dx, dz) || 0.01;
        const gap = f.row.size + FOUNDER.size - d;
        if (gap > 0) this.slide(this, (dx / d) * gap, (dz / d) * gap, FOUNDER.size, true);
      }
    this.y += (this.floor(this.x, this.z) - this.y) * 0.5;
  }
  private quietAround(): boolean {
    if (this.boss) return false;
    for (const f of this.foes) if (f.awake && hypot(f.x - this.x, f.z - this.z) < 16) return false;
    return true;
  }
  /** Who is best held in view: 1 takes the next one to the side. */
  private look(other: 0 | 1, most = 22): Foe | null {
    let best: Foe | null = null;
    let least = Infinity;
    for (const f of this.foes) {
      if (!f.up || f === (other ? this.lock : null) || abs(f.y - this.y) > 5) continue;
      if (f.kind === "stray" && f.doing === "sleep") continue;
      const [dx, dz] = [f.x - this.x, f.z - this.z];
      const far = hypot(dx, dz);
      if (far > most || !this.clearTo(f.x, f.z, f.row.boss ? 0 : 0.05)) continue;
      const off = turnBetween(this.input.view, atan2(dx, dz));
      if (abs(off) > 1.3 && far > 5) continue;
      const worth = other ? ((off - turnBetween(this.input.view, atan2(this.lock!.x - this.x, this.lock!.z - this.z)) + TAU) % TAU) * 10 : far + abs(off) * 6; // prettier-ignore
      if (worth < least) [best, least] = [f, worth];
    }
    return best;
  }
  /** Nothing solid between here and there. */
  clearTo(x: number, z: number, wide = 0.05, fromX = this.x, fromZ = this.z): boolean {
    const far = hypot(x - fromX, z - fromZ);
    const n = Math.ceil(far / 0.4);
    for (let i = 1; i < n; i++) {
      const [a, b] = [fromX + ((x - fromX) * i) / n, fromZ + ((z - fromZ) * i) / n];
      if (this.ground.sees(a, b) <= wide) return false;
      for (let d = 0; d < DOORS.length; d++) {
        const { box, kind } = DOORS[d]!;
        if (this.open[d]! < 0.5 && kind !== "gate" && a > box[0] && a < box[2] && b > box[1] - 0.2 && b < box[3] + 0.2) return false; // prettier-ignore
      }
    }
    return true;
  }

  private swinging(): void {
    const w = this.swing;
    const { input } = this;
    if (
      this.move === "heavy" &&
      this.t === w.wind - 6 &&
      input.buttons & Button.heavy &&
      this.charge < 1
    ) {
      // Held at the highest point.
      this.t--;
      const before = this.charge;
      this.charge = min(1, this.charge + 1 / CHARGE.ticks);
      if (before < 1 && this.charge >= 1) this.say("charged", this.x, this.y, this.z);
      const to = this.aim(w.reach + 1);
      if (to) this.face(atan2(to.x - this.x, to.z - this.z), 0.06);
      else if (hypot(input.x, input.z) > 0.3) this.face(atan2(input.x, input.z), 0.05);
      return;
    }
    if (this.t < w.wind) {
      const to = this.aim(w.reach + 0.6);
      if (to && this.t < w.wind - 3) this.face(atan2(to.x - this.x, to.z - this.z), 0.09);
      // Forward with the blow, but not into anybody.
      if (this.t > w.wind * 0.45) {
        const room = to
          ? hypot(to.x - this.x, to.z - this.z) - to.row.size - FOUNDER.size - 0.45
          : 9;
        const go = min(max(0, room), ((w.step + this.charge * 0.8) / (w.wind * 0.55)) * 1);
        this.slide(this, sin(this.yaw) * go, cos(this.yaw) * go, FOUNDER.size, true);
      }
      if (this.t === w.wind - 4 && this.move !== "tap") this.say("swing", this.x, this.y, this.z, this.move === "heavy" ? 2 + this.charge : 1); // prettier-ignore
      return;
    }
    if (this.t < w.wind + w.hits) {
      this.strike(this.t === w.wind);
      return;
    }
    if (this.t === w.wind + w.hits && this.move === "tap" && !this.stilled) this.tapped = 0;
    if (this.t >= w.wind + w.hits + w.free) {
      this.decide();
      if (this.act !== "swing" || this.t === 0) return;
    }
    if (this.t >= w.wind + w.hits + w.rest) this.act = "free";
  }
  /** Ticks before a toll in which a blow stills it. */
  get ear(): number {
    const { p } = this;
    const more = VOICES[p.voice].still + HEADS[p.head].still + p.stats.ear * 0.6;
    const before = STILL.before + more;
    return this.move === "tap" && this.tapped < STILL.again ? before * 0.5 : before;
  }
  /** One tick in which the hammer meets what is there. */
  private strike(first: boolean): void {
    const w = this.swing;
    if (first) this.breakWalls();
    for (const s of this.shots) {
      if (!s.on || s.back) continue;
      const [dx, dz] = [s.x - this.x, s.z - this.z];
      if (hypot(dx, dz) > w.reach + 0.2 || abs(turnBetween(this.yaw, atan2(dx, dz))) > 1.5)
        continue;
      s.back = true;
      this.stilled = true;
      this.gain(1);
      const { owner } = s;
      if (owner?.up) {
        const [ox, oz] = [owner.x - s.x, owner.z - s.z];
        const far = hypot(ox, oz) || 1;
        s.vx = (ox / far) * 0.34;
        s.vz = (oz / far) * 0.34;
      } else {
        s.vx *= -1.6;
        s.vz *= -1.6;
      }
      s.life = 240;
      this.freeze = 5;
      this.say("back", s.x, s.y, s.z);
    }
    for (const f of this.foes) {
      if (!f.up || f.under > 0.5 || this.struck.has(f) || abs(f.y - this.y) > 2.4) continue;
      const [dx, dz] = [f.x - this.x, f.z - this.z];
      const real = hypot(dx, dz) - f.row.size;
      const off = abs(turnBetween(this.yaw, atan2(dx, dz)));
      const { now, left } = f;
      if (
        now &&
        !now.cracked &&
        now.shape !== "guard" &&
        left <= this.ear &&
        left >= -STILL.after &&
        !f.met
      ) {
        // Where it will be at the toll counts, not where it is.
        const there = real - (f.doing === "wind" ? min(now.dash ?? 0, max(0, real - 0.6)) : 0);
        const meant =
          now.shape === "arc" ? now.reach : now.shape === "slam" ? now.reach + now.wide : 0;
        if (there <= max(w.reach + 0.3, meant) && off < w.wide + 0.55) {
          this.struck.add(f);
          this.still(f);
          continue;
        }
      }
      if (real > w.reach || off > w.wide + min(0.5, 0.3 / max(0.3, real))) continue;
      this.struck.add(f);
      this.wound(f);
    }
  }
  private gain(n: number): void {
    this.notes = min(mostNotes(this.p), this.notes + n);
  }
  /** The toll does not come: the heart of it all. */
  private still(f: Foe): void {
    const { p, move } = this;
    this.stilled = true;
    this.tapped = 999;
    p.stills++;
    this.gain(1);
    this.breath = min(mostBreath(p), this.breath + 14);
    this.crown = min(3, this.crown + 1);
    this.spared = max(this.spared, 16);
    const weight = move === "tap" ? 1 : move === "heavy" ? 2 : 1.4;
    f.stills += weight;
    f.faded = 0;
    this.freeze = f.row.boss ? 11 : 8;
    this.say("still", f.x, f.y + f.row.bell, f.z, weight, f);
    if (move !== "tap")
      this.harm(f, this.swing.hurt * (1 + this.charge * (CHARGE.times - 1)) * 1.4);
    if (!f.up) return;
    if (f.stills >= f.row.stills - 0.01) this.hush(f);
    else {
      f.doing = "reel";
      f.t = 0;
      f.long = f.row.boss ? 44 : 60;
      f.blow = -1;
      this.push(f, 0.09);
    }
  }
  hush(f: Foe): void {
    f.doing = "hushed";
    f.t = 0;
    f.long = f.row.boss ? HUSH.boss : HUSH.small;
    f.stills = f.poise = 0;
    f.blow = -1;
    f.answer = 0;
    this.push(f, 0.07);
    this.say("hush", f.x, f.y + f.row.bell, f.z, 0, f);
  }
  private push(f: Foe, by: number): void {
    const [dx, dz] = [f.x - this.x, f.z - this.z];
    const far = hypot(dx, dz) || 1;
    const k = (by * 0.5) / max(0.35, f.row.size);
    f.vx += (dx / far) * k;
    f.vz += (dz / far) * k;
  }
  /** A blow that lands. */
  private wound(f: Foe): void {
    const w = this.swing;
    const { move } = this;
    const [dx, dz] = [this.x - f.x, this.z - f.z];
    const grown = 1 + this.charge * (CHARGE.times - 1);
    if (f.now?.shape === "guard" && f.doing === "wind") {
      // Ashlar stills, too.
      this.say("clang", f.x, f.y + 1.2, f.z, 1, f);
      this.freeze = 9;
      this.spared = 0;
      this.ache(f.now.hurt * this.harder, f.x, f.z, 0.14);
      if (this.act === "hurt") this.t = -14;
      f.blow = 1;
      f.doing = "wind";
      f.t = f.beat = 0;
      f.met = false;
      return;
    }
    const shield = f.kind === "canon" && (f.doing === "come" || (f.doing === "wind" && f.left > 12)) && abs(turnBetween(f.yaw, atan2(dx, dz))) < 1.1; // prettier-ignore
    if (shield) {
      f.poise += w.weight * 0.7 * grown;
      this.say("clang", (f.x + this.x) / 2, f.y + 1.1, (f.z + this.z) / 2, 0, f);
      this.freeze = 4;
      if (f.poise < f.row.poise) {
        if (move !== "tap") this.t = w.wind + w.hits;
        return;
      }
    }
    let hurt = w.hurt * grown;
    const hushed = f.doing === "hushed";
    const knell = hushed && move === "heavy";
    if (knell) hurt *= HUSH.knell;
    else if (hushed) hurt *= HUSH.more;
    if (f.doing === "sleep") hurt *= 1.6;
    if (move === "heavy" && this.p.head === "crown" && this.crown > 0) {
      hurt *= 1 + this.crown * 0.35;
      this.crown = 0;
      this.say("tone", this.x, this.y + 1, this.z, 3, null, "peal");
    }
    if (this.echo > 0) hurt *= 1.7;
    if (move !== "tap") this.gain(0.18);
    this.freeze = knell ? 13 : move === "heavy" ? 7 + Math.round(this.charge * 3) : move === "light3" ? 5 : move === "tap" ? 1 : 3; // prettier-ignore
    this.say(knell ? "knell" : "hit", f.x + dx * 0.3, f.y + min(1.6, f.row.bell * 0.7), f.z + dz * 0.3, move === "tap" ? 0 : move === "heavy" ? 2 + this.charge : 1, f); // prettier-ignore
    if (knell) f.long = min(f.long, f.t + 26);
    this.push(
      f,
      (move === "heavy" ? 0.13 * grown : move === "tap" ? 0.02 : 0.06) * (f.row.boss ? 0.35 : 1),
    );
    this.harm(f, hurt);
    if (!f.up || hushed) return;
    this.stir(f);
    // Enough weight breaks off what it does.
    f.poise += w.weight * grown;
    if (f.poise >= f.row.poise) {
      f.poise = 0;
      f.doing = "reel";
      f.t = 0;
      f.long = f.row.boss ? 70 : 46;
      f.blow = -1;
      this.say("boom", f.x, f.y + 1, f.z, 0.4, f);
    }
  }
  /** Takes life; at the end it falls. */
  harm(f: Foe, hurt: number): void {
    if (!f.up) return;
    f.life -= hurt;
    f.hit = 8;
    if (f.life > 0) return;
    f.life = 0;
    f.doing = "fall";
    f.t = 0;
    f.blow = -1;
    f.stills = 0;
    const { p } = this;
    const bronze = Math.round(
      f.row.bronze * (this.mode === "story" ? DEEPER.bronze ** min(3, this.deeper) : 1),
    );
    if (this.mode === "story") p.bronze += bronze;
    this.say("foedown", f.x, f.y + 1, f.z, bronze, f);
    if (this.mode === "story" && POSTS[f.id]?.once && !p.gone.includes(f.id)) p.gone.push(f.id);
    if (!f.boss) return;
    const other = this.foes.find((o) => o.boss === f.boss && o.up);
    if (other) {
      // The one who is left rings for both.
      other.phase = 1;
      other.life = min(other.most, other.life + other.most * 0.3);
      other.doing = "reel";
      other.long = 90;
      other.t = 0;
      other.blow = -1;
      this.say("phase", other.x, other.y + 1, other.z, 1, other);
      return;
    }
    this.freeze = 22;
    this.say("bossdown", f.x, f.y + 1, f.z, 0, f, f.boss);
    this.boss = null;
    this.spared = 240;
    for (const list of [this.waves, this.shots, this.marks]) for (const one of list) one.on = false;
    if (this.mode === "story") {
      p.stilled.push(f.boss);
      if (f.boss === "osmund" && !p.lit.includes("yard")) p.lit.push("yard");
    }
  }
  /** The founder's own bell. */
  private sound(tone: Tone): void {
    this.say("tone", this.x, this.y + 1, this.z, 6, null, tone);
    if (tone === "drone") this.ward = 60 * HZ;
    else if (tone === "echo") this.echo = 8 * HZ;
    else if (tone === "warmth") this.warm = 9 * HZ;
    else if (tone === "lull") {
      this.lull = 5 * HZ;
      for (const f of this.foes)
        if (f.awake && hypot(f.x - this.x, f.z - this.z) < 12) f.slow = 5 * HZ;
    } else if (tone === "peal") {
      for (const f of this.foes) {
        const [dx, dz] = [f.x - this.x, f.z - this.z];
        if (!f.up || f.under > 0.5 || hypot(dx, dz) > 6.5 || abs(turnBetween(this.yaw, atan2(dx, dz))) > 0.95) continue; // prettier-ignore
        this.harm(f, 26 * strength(this.p));
        this.push(f, f.row.boss ? 0.03 : 0.2);
        if (!f.up || f.row.boss) continue;
        f.doing = "reel";
        f.t = 0;
        f.long = 70;
        f.blow = -1;
      }
    } else {
      const f = this.aim(5);
      if (f?.up && f.under < 0.5 && f.doing === "wind" && hypot(f.x - this.x, f.z - this.z) < 9)
        this.hush(f);
      else this.gain(TONES.call.notes - 1);
    }
  }
  get harder(): number {
    const { p } = this;
    const deep = this.mode === "story" ? DEEPER.hurt ** min(3, this.deeper) : 1;
    return VOICES[p.voice].hurt * deep * this.rule.hurt;
  }
  private get safe(): boolean {
    if (this.spared > 0) return true;
    return this.act === "dodge" && this.t >= FOUNDER.dodge.from && this.t <= FOUNDER.dodge.to;
  }
  /** A stroke meets the founder. True when it did something, or was slipped. */
  private meet(hurt: number, x: number, z: number, push: number): boolean {
    if (this.act === "fallen" || this.resting) return false;
    if (this.safe) {
      if (this.act === "dodge" && this.spared === 0) {
        this.spared = 8;
        this.breath = min(mostBreath(this.p), this.breath + 7);
        this.say("slip", this.x, this.y + 1, this.z);
      }
      return true;
    }
    this.ache(hurt * this.harder, x, z, push);
    return true;
  }
  private ache(hurt: number, x: number, z: number, push: number): void {
    this.fromX = x;
    this.fromZ = z;
    if (this.ward > 0) {
      this.ward = 0;
      this.spared = 24;
      this.freeze = 6;
      this.say("ward", this.x, this.y + 1, this.z);
      return;
    }
    this.life -= hurt;
    this.freeze = max(this.freeze, hurt > 30 ? 8 : 5);
    const [dx, dz] = [this.x - x, this.z - z];
    const far = hypot(dx, dz) || 1;
    this.vx = (dx / far) * push;
    this.vz = (dz / far) * push;
    this.act = "hurt";
    this.t = 0;
    this.speed = 0;
    this.spared = FOUNDER.spared;
    this.calm = -10;
    this.say("hurt", this.x, this.y + 1.1, this.z, hurt);
    if (this.life > 0) return;
    if (this.mode === "lesson") {
      this.life = mostLife(this.p);
      return;
    }
    this.life = 0;
    this.act = "fallen";
    this.lock = null;
    this.say("fall", this.x, this.y, this.z);
    if (this.mode !== "story") return;
    this.p.falls++;
  }
  private lying(): void {
    this.t++;
    this.slide(this, this.vx, this.vz, FOUNDER.size, true);
    this.vx *= 0.9;
    this.vz *= 0.9;
    if (this.t < 190) return;
    if (this.mode !== "story") {
      this.over = true;
      return;
    }
    const { p } = this;
    if (p.voice === "true") {
      // What an older bell still held goes down with it.
      p.knell = { x: this.x, y: this.y, z: this.z, bronze: p.bronze };
      p.bronze = 0;
    } else p.knell = { x: this.x, y: this.y, z: this.z, bronze: 0 };
    this.wake();
    this.refill();
    this.people();
    DOORS.forEach((d, i) => {
      if (d.kind === "veil") this.open[i] = 1;
    });
    this.say("wake", this.x, this.y, this.z);
  }

  // ---------------------------------------------------------------- foes

  /** It has noticed, and so have those beside it. */
  stir(f: Foe): void {
    if (f.doing !== "sleep") return;
    f.doing = f.kind === "merrow" ? "dive" : "come";
    f.t = 0;
    f.cool = 30 + this.chance.below(40);
    this.say("alert", f.x, f.y + f.row.bell, f.z, 0, f);
    if (f.boss) return;
    for (const o of this.foes)
      if (o.doing === "sleep" && !o.boss && o.kind !== "stray" && o.region === f.region && hypot(o.x - f.x, o.z - f.z) < 4.5) this.stir(o); // prettier-ignore
  }
  private notices(f: Foe): boolean {
    const [dx, dz] = [this.x - f.x, this.z - f.z];
    const far = hypot(dx, dz);
    if (far > f.row.sees || abs(this.y - f.y) > 3.4) return false;
    const off = abs(turnBetween(f.yaw, atan2(dx, dz)));
    // From behind one has to be close, unless one runs.
    if (off > 1.4 && far > (this.running ? f.row.sees * 0.7 : f.row.sees * 0.32)) return false;
    return this.clearTo(f.x, f.z);
  }
  private crowd(): void {
    if (this.act !== "fallen" && this.tick % 14 === 0) this.field.aim(this.x, this.z, (d) => this.open[d]! < 0.75, 60); // prettier-ignore
    let striking = 0;
    for (const f of this.foes) if (f.doing === "wind" && !f.boss) striking++;
    for (const f of this.foes) {
      if (f.doing === "gone") continue;
      const far = hypot(f.x - this.x, f.z - this.z);
      if (far > AWAKE && !f.boss) continue;
      if (f.hit > 0) f.hit--;
      if (f.quick > 0) f.quick--;
      if (f.slow > 0) f.slow--;
      if (++f.faded > 420 && f.stills > 0) f.stills = max(0, f.stills - 0.01);
      f.poise = max(0, f.poise - 0.06);
      f.t += f.doing === "wind" ? (f.pace = this.paceOf(f)) : 1;
      if (abs(f.vx) + abs(f.vz) > 0.002 && f.row.speed > 0 && f.kind !== "merrow") {
        this.slide(f, f.vx, f.vz, min(0.5, f.row.size), false);
        f.vx *= 0.84;
        f.vz *= 0.84;
      }
      switch (f.doing) {
        case "sleep":
          if (!f.boss && this.act !== "fallen" && this.tick % 6 === f.id % 6 && this.notices(f))
            this.stir(f);
          break;
        case "come":
          if (this.come(f, far, striking)) striking++;
          break;
        case "dive":
          this.dive(f);
          break;
        case "wind":
          this.wind(f, far);
          break;
        case "strike":
          this.striking(f);
          break;
        case "rest": {
          const { now } = f;
          const rest = now?.rest ?? 30;
          if (
            now?.follow &&
            f.t >= rest &&
            this.act !== "fallen" &&
            this.chance.next() < now.follow[1]
          )
            this.strikeWith(f, now.follow[0]); // prettier-ignore
          else if (f.t >= rest) this.calmDown(f);
          break;
        }
        case "hushed":
        case "reel":
          if (f.t >= f.long) this.calmDown(f, f.doing === "reel" ? 14 : 24);
          break;
        case "fall":
          if (f.t > 170) f.doing = "gone";
      }
      f.y += (this.floor(f.x, f.z) - f.y) * 0.4;
    }
    // They keep apart.
    for (const f of this.foes) {
      if (!f.awake || f.row.speed === 0 || f.kind === "merrow") continue;
      for (const o of this.foes) {
        if (o === f || !o.up || o.under > 0.5) continue;
        const [dx, dz] = [f.x - o.x, f.z - o.z];
        const d = dx * dx + dz * dz;
        const gap = f.row.size + o.row.size + 0.25;
        if (d < gap * gap && d > 1e-6) {
          const k = ((gap - Math.sqrt(d)) * 0.12) / Math.sqrt(d);
          this.slide(f, dx * k, dz * k, min(0.5, f.row.size), false);
        }
      }
    }
  }
  private paceOf(f: Foe): number {
    const deep = this.mode === "story" ? DEEPER.tempo ** min(2, this.deeper) : 1;
    const phase = f.row.boss ? this.phaseOf(f).tempo : 1;
    const tempo = VOICES[this.p.voice].tempo * deep * phase * this.rule.tempo;
    return (1 / tempo) * (f.quick > 0 ? 1.18 : 1) * (f.slow > 0 ? 0.6 : 1);
  }
  phaseOf(f: Foe): NonNullable<Foe["row"]["boss"]>["phases"][number] {
    const { phases } = f.row.boss!;
    return phases[min(f.phase, phases.length - 1)]!;
  }
  private calmDown(f: Foe, cool?: number): void {
    f.blow = -1;
    f.t = 0;
    f.doing = f.kind === "merrow" ? "dive" : "come";
    if (f.kind === "merrow") this.say("splash", f.x, f.y, f.z, 1, f);
    const hurry = f.boss ? 0.45 : 1;
    f.cool = cool ?? (26 + this.chance.below(56)) * hurry * (f.quick > 0 ? 0.5 : 1);
    // A great bell that has lost enough goes on differently.
    const boss = f.row.boss;
    if (!boss || (f.boss === "prime" && f.phase === 0)) return;
    const next = boss.phases[f.phase + 1];
    if (!next || f.life > f.most * next.below) return;
    f.phase++;
    f.doing = "reel";
    f.long = 80;
    f.t = 0;
    this.say("phase", f.x, f.y + 1, f.z, f.phase, f);
    if (f.kind === "merrow") f.under = 0;
  }
  /** Begins a blow. */
  strikeWith(f: Foe, blow: number): void {
    f.doing = "wind";
    f.blow = blow;
    f.t = 0;
    f.beat = 0;
    f.met = false;
    f.pace = this.paceOf(f);
    this.beats(f);
    if (f.boss !== "prime" || f.phase > 0) return;
    // She calls, she answers: the other one strikes half a bar later.
    const other = this.foes.find((o) => o.boss === "prime" && o !== f && o.up);
    if (other && other.doing === "come" && other.answer === 0 && f.answer === 0) other.answer = 34 + this.chance.below(3) * 6; // prettier-ignore
  }
  private beats(f: Foe): void {
    const { beats } = f.now!;
    while (f.beat < beats.length && f.t >= beats[f.beat]!) {
      f.beat++;
      this.say("beat", f.x, f.y + f.row.bell, f.z, f.beat / beats.length, f);
    }
  }
  /** Any toll that would come too close to this one, for blows that take so long. */
  private crowded(f: Foe, blow: Blow): boolean {
    const mine = blow.beats[blow.beats.length - 1]! / this.paceOf(f);
    for (const o of this.foes)
      if (o !== f && o.doing === "wind" && abs(o.left - mine) < 24) return true;
    return false;
  }
  private choose(f: Foe, far: number): number {
    const { blows } = f.row;
    const own = f.row.boss ? this.phaseOf(f).blows : null;
    const both = f.boss === "prime" && f.phase > 0 ? [3, 3, 6, 1] : own;
    let sum = 0;
    let pick = -1;
    const n = both ? both.length : blows.length;
    for (let i = 0; i < n; i++) {
      const b = both ? both[i]! : i;
      const blow = blows[b]!;
      if (far < blow.from[0] || far > blow.from[1]) continue;
      if (blow.shape === "call" && !this.foes.some((o) => o !== f && o.awake && o.quick === 0 && hypot(o.x - f.x, o.z - f.z) < blow.reach)) continue; // prettier-ignore
      const g = blow.gladly ?? 1;
      sum += g;
      if (this.chance.next() * sum < g) pick = b;
    }
    return pick;
  }
  /** Walks up, keeps its distance, waits for its turn. True when it begins to strike. */
  private come(f: Foe, far: number, striking: number): boolean {
    const [dx, dz] = [this.x - f.x, this.z - f.z];
    if (this.act === "fallen") return false;
    const sees = far < 1.5 || this.clearTo(f.x, f.z, 0.02);
    if (sees) f.lost = 0;
    else if (++f.lost > 420 && !f.boss) {
      // Goes home, and has forgotten.
      f.doing = "sleep";
      f.x = f.homeX;
      f.z = f.homeZ;
      f.yaw = f.homeYaw;
      f.life = f.most;
      return false;
    }
    const to = atan2(dx, dz);
    const turn = f.row.boss ? 0.05 : 0.075;
    f.yaw += max(-turn, min(turn, turnBetween(f.yaw, to)));
    if (f.cool > 0) f.cool--;
    if (f.answer > 0) {
      if (--f.answer === 0) {
        const pick = this.choose(f, far);
        if (pick >= 0) {
          this.strikeWith(f, pick);
          return true;
        }
      }
    } else if (f.cool <= 0 && sees && striking < (f.boss ? 9 : 2) && abs(this.y - f.y) < 2.2) {
      const other = f.boss === "prime" && this.foes.some((o) => o !== f && o.boss && (o.doing === "wind" || o.answer > 0)); // prettier-ignore
      const pick = other ? -1 : this.choose(f, far);
      if (
        pick >= 0 &&
        (f.boss || !this.crowded(f, f.row.blows[pick]!)) &&
        abs(turnBetween(f.yaw, to)) < 0.7
      ) {
        this.strikeWith(f, pick);
        return true;
      }
    }
    if (f.row.speed === 0) return false;
    // Where to: closer, away, or around.
    const { keeps } = f.row;
    let speed = f.row.speed * (f.quick > 0 ? 1.2 : 1) * (f.slow > 0 ? 0.6 : 1);
    let [wx, wz] = [0, 0];
    const wants =
      f.cool < 20 ? min(keeps, 2.6 + f.row.size) : keeps + (striking > 0 && !f.boss ? 1.1 : 0);
    if (!sees || far > wants + 0.5) {
      const straight = sees && far < 14 && this.clearOnFoot(f);
      if (straight) [wx, wz] = [dx / far, dz / far];
      else if (this.field.way(f.x, f.z, this.way)) [wx, wz] = this.way;
      if (f.boss && far > 9) speed *= 1.7;
    } else {
      const back = far < wants - 0.8 ? -0.7 : 0;
      speed *= 0.42;
      if ((this.tick + f.id * 37) % 190 === 0) f.around = -f.around;
      wx = (dx / far) * back + (dz / far) * f.around;
      wz = (dz / far) * back - (dx / far) * f.around;
    }
    const k = speed / HZ;
    // It gathers way: `crowd` moves it, and lets it lose some again.
    f.vx += wx * k * 0.16;
    f.vz += wz * k * 0.16;
    if (this.ground.clear(f.x, f.z) < f.row.size) f.around = -f.around;
    return false;
  }
  private clearOnFoot(f: Foe): boolean {
    const far = hypot(this.x - f.x, this.z - f.z);
    const n = Math.ceil(far / 0.6);
    for (let i = 1; i < n; i++)
      if (this.ground.clear(f.x + ((this.x - f.x) * i) / n, f.z + ((this.z - f.z) * i) / n) < 0.4)
        return false;
    return true;
  }
  /** Merrow, between two blows: round and round, under water. */
  private dive(f: Foe): void {
    const { x, z } = ARENAS[1]!;
    const a = atan2(f.x - x, f.z - z);
    const r = hypot(f.x - x, f.z - z);
    if (r < RING - 0.3) {
      // Slides back into the water.
      const k = min(0.24, 0.05 + f.t * 0.006);
      f.x += sin(a) * k;
      f.z += cos(a) * k;
      f.under = max(0, (r - 11.5) / 3.5);
      f.turn = a;
      f.yaw += max(-0.05, min(0.05, turnBetween(f.yaw, a + Math.PI)));
      if (f.t > 1) f.cool = max(f.cool, 40);
      return;
    }
    f.under = min(1, f.under + 0.05);
    f.turn += 0.019 * f.around * (f.phase > 0 ? 1.25 : 1);
    f.x = x + sin(f.turn) * RING;
    f.z = z + cos(f.turn) * RING;
    f.yaw = f.turn + (Math.PI / 2) * f.around;
    if (this.tick % 23 === 0) this.say("splash", f.x, f.y + 1, f.z, 0, f);
    if (this.act === "fallen" || --f.cool > 0) return;
    if (this.chance.next() < 0.5) f.around = -f.around;
    f.under = 0;
    f.yaw = atan2(this.x - f.x, this.z - f.z);
    this.say("surface", f.x, f.y + 1, f.z, 0, f);
    this.strikeWith(f, this.choose(f, hypot(this.x - f.x, this.z - f.z)));
  }
  private wind(f: Foe, far: number): void {
    const now = f.now!;
    this.beats(f);
    const { left } = f;
    const to = atan2(this.x - f.x, this.z - f.z);
    // Follows with its body until shortly before the toll; then it has decided.
    if (left > 7 && f.row.speed > 0) {
      const turn = left > 20 ? 0.09 : 0.045;
      f.yaw += max(-turn, min(turn, turnBetween(f.yaw, to)));
    } else if (left > 7)
      f.yaw += max(-0.02, min(0.02, turnBetween(f.yaw, max(-0.7, min(0.7, to)))));
    if (now.dash && left <= 15 && left > 0) {
      const room = far - f.row.size - 0.75;
      const go = min(max(0, room), now.dash) / left;
      const most = now.dash / 12;
      const k = min(go, most);
      if (f.kind === "merrow") {
        f.x += sin(f.yaw) * k;
        f.z += cos(f.yaw) * k;
      } else this.slide(f, sin(f.yaw) * k, cos(f.yaw) * k, min(0.5, f.row.size), false);
    }
    if (f.t < f.toll) return;
    f.doing = "strike";
    f.t = 0;
    this.say(now.shape === "slam" ? "boom" : "mark", f.x + sin(f.yaw) * now.reach, f.y, f.z + cos(f.yaw) * now.reach, now.shape === "slam" ? now.wide : 0, f); // prettier-ignore
    const hurt = now.hurt;
    if (now.shape === "wave") {
      const w = this.waves.find((o) => !o.on);
      if (w) Object.assign(w, { x: f.x, y: f.y, z: f.z, r: f.row.size, speed: 0.135, most: now.reach, hurt, met: false, on: true }); // prettier-ignore
      this.say("wave", f.x, f.y, f.z, 0, f);
    } else if (now.shape === "shot") this.throwAt(f, now);
    else if (now.shape === "marks") this.markFloor(f, now);
    else if (now.shape === "call") {
      for (const o of this.foes)
        if (o !== f && o.awake && hypot(o.x - f.x, o.z - f.z) < now.reach) o.quick = 8 * HZ;
      this.say("call", f.x, f.y + f.row.bell, f.z, now.reach, f);
    }
  }
  private throwAt(f: Foe, now: Blow): void {
    const n = now.kind === "fan" ? 3 : 1;
    const to = atan2(this.x - f.x, this.z - f.z);
    for (let i = 0; i < n; i++) {
      const s = this.shots.find((o) => !o.on);
      if (!s) return;
      const a = to + (i - (n - 1) / 2) * 0.3;
      const size = min(1.4, f.row.size);
      Object.assign(s, { x: f.x + sin(a) * size, y: this.y + 1.05, z: f.z + cos(a) * size, vx: sin(a) * 0.155, vz: cos(a) * 0.155, life: 150, hurt: now.hurt, owner: f, back: false, on: true }); // prettier-ignore
    }
    this.say("shot", f.x, f.y + f.row.bell, f.z, n, f);
  }
  private mark(foe: Foe, x: number, z: number, toll: number, r: number, hx = 0, hz = 0): void {
    const m = this.marks.find((o) => !o.on);
    if (!m || (r > 0 && this.ground.regionAt(x, z) === null)) return;
    Object.assign(m, {
      x,
      y: this.floor(x, z),
      z,
      r,
      hx,
      hz,
      t: 0,
      toll,
      hurt: foe.now!.hurt,
      on: true,
      foe,
    });
  }
  private markFloor(f: Foe, now: Blow): void {
    const slow = VOICES[this.p.voice].tempo;
    const r = now.wide;
    const arena = ARENAS.find((a) => a.boss === f.boss) ?? null;
    if (now.kind === "feet") {
      // Where one is, and where one is about to be.
      this.mark(f, this.x, this.z, 44 * slow, r);
      this.mark(f, this.x + this.vx * 48, this.z + this.vz * 48, 74 * slow, r);
      if (f.row.boss) this.mark(f, this.x - this.vx * 48 + 1, this.z - this.vz * 48, 100 * slow, r);
    } else if (now.kind === "circle") {
      const from = this.chance.next() * TAU;
      const free = this.chance.below(7);
      for (let i = 0; i < 7; i++) {
        if (i === free) continue;
        const a = from + (i / 7) * TAU;
        this.mark(f, this.x + sin(a) * 3.5, this.z + cos(a) * 3.5, (46 + i * 5) * slow, r);
      }
      this.mark(f, this.x, this.z, 62 * slow, r * 1.1);
    } else if (arena) {
      const odd = this.chance.below(2);
      const step = r * 2;
      const n = Math.ceil(17 / step);
      if (now.kind !== "rows")
        for (let i = -n; i <= n; i++)
          if ((i + 100) % 2 === odd)
            this.mark(f, arena.x + i * step, arena.z, 58 * slow, 0, r * 0.94, 17);
      if (now.kind !== "lanes")
        for (let i = -n; i <= n; i++)
          if ((i + 100) % 2 === odd) this.mark(f, arena.x, arena.z + i * step, (now.kind === "cross" ? 104 : 58) * slow, 0, 17.5, r * 0.94); // prettier-ignore
    }
  }
  private striking(f: Foe): void {
    const now = f.now!;
    if (
      f.t >= STILL.after &&
      !f.met &&
      f.t < STILL.after + MEETS &&
      (now.shape === "arc" || now.shape === "slam")
    ) {
      const [dx, dz] = [this.x - f.x, this.z - f.z];
      let meets: boolean;
      if (now.shape === "arc") {
        const far = hypot(dx, dz) - f.row.size;
        meets = far < now.reach && abs(turnBetween(f.yaw, atan2(dx, dz))) < now.wide + 0.12;
      } else {
        const ahead = now.reach;
        meets = hypot(dx - sin(f.yaw) * ahead, dz - cos(f.yaw) * ahead) < now.wide + FOUNDER.size;
      }
      if (meets && abs(this.y - f.y) < 2)
        f.met = this.meet(now.hurt, f.x, f.z, now.hurt > 30 ? 0.2 : 0.13);
    }
    if (f.t >= STILL.after + MEETS) {
      f.doing = "rest";
      f.t = 0;
    }
  }

  // ---------------------------------------------------------------- what flies, spreads and falls

  private flying(): void {
    const { ground } = this;
    for (const w of this.waves) {
      if (!w.on) continue;
      w.r += w.speed;
      if (w.r > w.most) w.on = false;
      const far = hypot(this.x - w.x, this.z - w.z);
      if (!w.met && abs(far - w.r) < 0.5 && abs(this.y - w.y) < 1.6)
        w.met = this.meet(w.hurt, w.x, w.z, 0.12);
    }
    for (const s of this.shots) {
      if (!s.on) continue;
      s.x += s.vx;
      s.z += s.vz;
      if (--s.life <= 0 || ground.sees(s.x, s.z) < 0.15) {
        s.on = false;
        this.say("splash", s.x, s.y, s.z, 0);
        continue;
      }
      if (!s.back) {
        if (hypot(s.x - this.x, s.z - this.z) < 0.55 && this.meet(s.hurt, s.x - s.vx * 9, s.z - s.vz * 9, 0.1)) s.on = false; // prettier-ignore
        continue;
      }
      for (const f of this.foes)
        if (f.up && f.under < 0.5 && hypot(s.x - f.x, s.z - f.z) < f.row.size + 0.5) {
          s.on = false;
          this.harm(f, 24 * strength(this.p));
          if (f.up) {
            this.stir(f);
            f.stills++;
            f.faded = 0;
            if (f.stills >= f.row.stills) this.hush(f);
          }
          this.say("boom", s.x, s.y, s.z, 0.6, f);
          break;
        }
    }
    for (const m of this.marks) {
      if (!m.on) continue;
      if (++m.t < m.toll) continue;
      m.on = false;
      this.say("boom", m.x, m.y, m.z, m.r || -1, m.foe);
      const [dx, dz] = [this.x - m.x, this.z - m.z];
      const meets = m.r > 0 ? hypot(dx, dz) < m.r + 0.15 : abs(dx) < m.hx && abs(dz) < m.hz;
      if (meets && abs(this.y - m.y) < 2)
        this.meet(m.hurt, this.x - sin(this.yaw), this.z - cos(this.yaw), 0.05);
    }
  }

  // ---------------------------------------------------------------- doors, lifts, places

  isOpen(door: Door): boolean {
    if (door.kind === "note") return this.mode === "story" && door.needs!.every((b) => this.p.stilled.includes(b)) && this.p.opened.includes(door.id); // prettier-ignore
    if (door.kind === "veil") return this.boss !== door.boss && this.rounds.length === 0;
    if (door.kind === "gate") {
      const l = this.lifts[LIFTS.findIndex((o) => o.id === door.lift)]!;
      const { ends } = LIFTS.find((o) => o.id === door.lift)!;
      return abs(l.y - ends[door.end!]) < 0.05;
    }
    return this.p.opened.includes(door.id);
  }
  private machines(): void {
    DOORS.forEach((d, i) => {
      const [open, to] = [this.open[i]!, Number(this.isOpen(d))];
      if (open === to) return;
      const k =
        d.kind === "note" ? 0.008 : d.kind === "gate" ? 0.06 : d.kind === "hollow" ? 0.12 : 0.025;
      this.open[i] = to > open ? min(1, open + k) : max(0, open - (d.kind === "veil" ? 0.2 : k));
    });
    LIFTS.forEach((l, i) => {
      const s = this.lifts[i]!;
      const to = l.ends[s.to];
      if (s.y === to) return;
      const k = 3.4 / HZ;
      s.y = to > s.y ? min(to, s.y + k) : max(to, s.y - k);
      if (s.y === to) this.say("lift", this.x, s.y, this.z, 1, null, l.id);
    });
  }
  private breakWalls(): void {
    if (this.move !== "heavy" || this.mode !== "story") return;
    DOORS.forEach((d) => {
      if (d.kind !== "hollow" || this.p.opened.includes(d.id) || abs(d.y - this.y) > 1.5) return;
      const [x, z] = [(d.box[0] + d.box[2]) / 2, (d.box[1] + d.box[3]) / 2];
      if (hypot(this.x - x, this.z - z) > 3.4) return;
      this.p.opened.push(d.id);
      this.freeze = 9;
      this.say("door", x, d.y + 1.4, z, 2, null, d.id);
    });
  }
  private places(): void {
    this.near = null;
    if (this.mode !== "story" || this.act === "fallen") return;
    const { p } = this;
    // Into an arena: the water closes behind one.
    if (!this.boss)
      for (const a of ARENAS) {
        if (p.stilled.includes(a.boss)) continue;
        const region = BLOWS[a.boss]!;
        const veil = DOORS.find((d) => d.boss === a.boss)!;
        const [vx, vz] = [(veil.box[0] + veil.box[2]) / 2, (veil.box[1] + veil.box[3]) / 2];
        if (!inside(region, this.x, this.z, -0.6) || hypot(this.x - vx, this.z - vz) < 2.4)
          continue;
        this.boss = a.boss;
        this.say("bossup", this.x, this.y, this.z, 0, null, a.boss);
        for (const f of this.foes)
          if (f.boss === a.boss) {
            f.doing = f.kind === "merrow" ? "dive" : "come";
            f.t = 0;
            f.cool = 90 + (f.kind === "compline" ? 40 : 0);
            f.turn = atan2(f.x - a.x, f.z - a.z);
          }
      }
    let least = 2.1;
    const offer = (
      kind: Near["kind"],
      id: string,
      x: number,
      z: number,
      reach = 2,
      no = "",
    ): void => {
      const far = hypot(x - this.x, z - this.z);
      if (far > reach || far >= least) return;
      least = far;
      this.near = no ? { kind, id, x, z, no } : { kind, id, x, z };
    };
    if (p.knell && abs(p.knell.y - this.y) < 2) offer("knell", "", p.knell.x, p.knell.z, 2);
    if (this.boss) return;
    if (p.stilled.includes("ashlar") && inside(BLOWS["ashlar"]!, this.x, this.z))
      offer("end", "", 36, -256, 3);
    for (const c of CRADLES)
      if (!c.after || p.stilled.includes(c.after)) offer("cradle", c.id, c.x, c.z, 2);
    for (const m of MOULDS) if (!p.taken.includes(m.id)) offer("mould", m.id, m.x, m.z, 1.7);
    for (const n of NAMES) if (!p.names.includes(n.id)) offer("name", n.id, n.x, n.z, 1.7);
    for (const b of BOARDS) offer("board", b.id, b.x, b.z, 1.8);
    VISITS.forEach((v, i) => {
      if (this.isHere(i)) offer("visit", String(i), v.x, v.z, 2);
    });
    LIFTS.forEach((l, i) => {
      const s = this.lifts[i]!;
      if (s.y !== l.ends[s.to]) return;
      const here = this.ground.regionAt(this.x, this.z)?.id === l.id;
      const [low, high] = l.levers;
      const end = abs(this.y - l.ends[0]) < 1 ? 0 : 1;
      const asleep = !s.woken && l.at !== end;
      if (here && this.act === "free") {
        const r = regionOf(l.id).box!;
        offer("lift", l.id, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 2.1);
      } else if (s.to !== end) {
        const [x, z] = end === 0 ? low : high;
        offer(
          "lever",
          l.id,
          x,
          z,
          2,
          asleep ? "The rope hangs slack. It has to be set going from the other end." : "",
        );
      }
    });
    DOORS.forEach((d) => {
      if (p.opened.includes(d.id) || (d.kind !== "latch" && d.kind !== "note")) return;
      if (abs(d.y - this.y) > 1.5) return;
      // The nearest point of it.
      const [x, z] = [max(d.box[0], min(d.box[2], this.x)), max(d.box[1], min(d.box[3], this.z))];
      let no = "";
      if (d.kind === "note") {
        const have = d.needs!.filter((b) => p.stilled.includes(b)).length;
        if (have < d.needs!.length) no = d.needs!.length > 1 ? `Hums on two notes. You carry ${["neither", "one"][have]}.` : "Hums a note that you do not carry yet."; // prettier-ignore
      } else {
        const side = { n: this.z < z - 0.01 || this.z < d.box[1], s: this.z > d.box[3], e: this.x > d.box[2], w: this.x < d.box[0] }[d.side!]; // prettier-ignore
        if (!side) no = "Barred from the other side.";
      }
      offer("door", d.id, x, z, 1.6, no);
    });
  }
  isHere(visit: number): boolean {
    const v = VISITS[visit]!;
    const { stilled } = this.p;
    return this.mode === "story" && (!v.from || stilled.includes(v.from)) && (!v.until || !stilled.includes(v.until)); // prettier-ignore
  }
  private give(gift: Gift): string {
    const { p } = this;
    if ("bronze" in gift)
      p.bronze += Math.round(gift.bronze * DEEPER.bronze ** min(3, this.deeper));
    else if ("head" in gift) p.taken.push(`head-${gift.head}`);
    else if ("tone" in gift) {
      if (!p.moulds.includes(gift.tone)) p.moulds.push(gift.tone);
    } else {
      p.phials = min(8, p.phials + 1);
      this.draughts++;
    }
    return Object.keys(gift)[0]!;
  }
  private use(): boolean {
    const { near, p } = this;
    if (!near) return false;
    const { kind, id, x, z } = near;
    this.yaw = kind === "lift" ? this.yaw : atan2(x - this.x, z - this.z);
    this.act = "use";
    this.t = 0;
    if (near.no) {
      this.say("shut", x, this.y, z);
      return true;
    }
    if (kind === "cradle") {
      if (!p.lit.includes(id)) {
        p.lit.push(id);
        this.say("lit", x, this.y, z, 0, null, id);
      }
      this.rest(id);
    } else if (kind === "knell") {
      const { knell } = p;
      p.bronze += knell!.bronze;
      p.knell = null;
      this.life = min(mostLife(p), this.life + mostLife(p) * 0.3);
      this.say("bell", x, this.y, z, knell!.bronze);
      this.freeze = 8;
      this.spared = 40;
      for (const f of this.foes)
        if (f.awake && f.under < 0.5 && f.doing !== "hushed" && hypot(f.x - x, f.z - z) < 10) {
          if (!f.row.boss) this.hush(f);
          else {
            f.stills += 2;
            f.faded = 0;
            if (f.stills >= f.row.stills) this.hush(f);
          }
        }
    } else if (kind === "door") {
      p.opened.push(id);
      this.say(
        "door",
        x,
        this.y + 1.5,
        z,
        DOORS.find((d) => d.id === id)!.kind === "note" ? 1 : 0,
        null,
        id,
      );
    } else if (kind === "lift" || kind === "lever") {
      const i = LIFTS.findIndex((l) => l.id === id);
      const s = this.lifts[i]!;
      s.to = s.to === 0 ? 1 : 0;
      s.woken = true;
      if (!p.opened.includes(id)) p.opened.push(id);
      this.say("lift", x, this.y, z, 0, null, id);
    } else if (kind === "mould") {
      const m = MOULDS.find((o) => o.id === id)!;
      p.taken.push(id);
      this.say("take", x, this.y + 0.5, z, 0, null, `${this.give(m.gives)}:${id}`);
    } else if (kind === "name") {
      p.names.push(id);
      this.say("name", x, this.y + 0.5, z, 0, null, id);
    } else if (kind === "board") this.say("read", x, this.y + 1, z, 0, null, id);
    else if (kind === "visit") this.say("talk", x, this.y + 1, z, 0, null, id);
    else if (kind === "end") {
      this.choosing = true;
      this.say("choose", x, this.y + 1, z);
    }
    return true;
  }
  /** Sits down at a fire: all is well again, for everybody. */
  rest(id: string): void {
    this.p.cradle = id;
    this.resting = id;
    this.refill();
    this.people();
    this.say("rest", this.x, this.y, this.z, 0, null, id);
  }
  /** Gets up again, here or at another fire. */
  rise(to?: string): void {
    this.resting = null;
    this.act = "free";
    if (to && to !== this.p.cradle && this.p.lit.includes(to)) {
      this.p.cradle = to;
      this.wake();
      this.people();
      this.say("wake", this.x, this.y, this.z, 1);
    }
    // What was cast counts at once.
    this.refill();
  }
  endWith(ending: Ending): boolean {
    if (!this.choosing || (ending === "peal" && this.p.names.length < NAMES.length)) return false;
    this.choosing = false;
    this.ending = ending;
    this.p.ended = ending;
    return true;
  }
  /** Back from the choice: there is time. */
  waitWithIt(): void {
    this.choosing = false;
    this.act = "free";
  }
}
