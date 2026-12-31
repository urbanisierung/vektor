/** The whole night: loops that come again, all selves at once, the foes, the flame. No picture, no sound, the same in every browser. */
import { Chance, hourX, hourY, wave } from "./chance";
import { parties, type Party } from "./parties";
import {
  ARENA,
  ARMS,
  CHILL,
  DASH,
  EDGE,
  FLAME,
  FOES,
  type Gear,
  GEAR_NAMES,
  GLARE,
  HAND,
  KEEPERS,
  type KeeperName,
  KINDS,
  LOOP,
  LOOPS,
  RESCUE,
  type Rules,
  rulesOf,
  SPARED,
  STAND,
  TRAP_LIFE,
  TRAPS,
  TUNE,
  WALK,
  type Weapon,
} from "./tuning";

export const MAX_FOES = 256;
export const MAX_SHOTS = 384;
export const MAX_SELVES = 16;
export const MAX_EVENTS = 128;

/** Of a shot. `spit` is the foes'. */
export const Shot = { needle: 0, note: 1, weight: 2, trap: 3, splinter: 4, spit: 5 } as const;

export type Phase =
  /** Waits for a weapon. */
  | "arm"
  | "loop"
  /** Time runs back. */
  | "back"
  /** Waits for a gear. */
  | "gear"
  | "won"
  | "lost";
export type What =
  | "shot"
  | "swing"
  | "ring"
  | "spark"
  | "throw"
  | "blast"
  | "breath"
  | "trap"
  | "ray"
  | "cut"
  | "note"
  | "fall"
  | "burst"
  | "bite"
  | "hurt"
  | "dash"
  | "wound"
  | "down"
  | "rescue"
  | "gate"
  | "out"
  | "held"
  | "stomp"
  | "spit"
  | "charge";
/** Something to see or to hear. They are used again and again: read them at once. */
export interface Happening {
  what: What;
  x: number;
  y: number;
  /** Where to, for what goes from one place to another. */
  tx: number;
  ty: number;
  /** Radius, kind of foe, index of the self: as `what` needs it. */
  n: number;
  self: number;
}

export interface Self {
  weapon: Weapon;
  /** x and y after each tick. */
  path: Float32Array<ArrayBuffer>;
  /** Ticks in `path`. */
  length: number;
  fell: boolean;
  /** Of a friend, by a link. */
  name: string;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Where it looks: unit. */
  dx: number;
  dy: number;
  moving: boolean;
  /** Ticks until the next blow, ticks still wound up, shots made, ticks without a step. */
  cool: number;
  wound: number;
  shots: number;
  stood: number;
  /** Lens: on whom, and for how long. */
  target: number;
  heat: number;
  /** Lies on the ground, after its recording ended in a fall. */
  lies: boolean;
  /** Follows the living one, who has helped it up. */
  follows: boolean;
  /** Harm done, for the end. */
  done: number;
}

export interface Night {
  seed: number;
  /** 1 to 12. */
  hour: number;
  keeper: KeeperName;
  /** To choose from. */
  weapons: readonly Weapon[];
  friend?: { name: string; weapon: Weapon; path: Float32Array<ArrayBuffer> } | undefined;
}

export class World {
  readonly rules: Rules;
  readonly parties: Party[];
  phase: Phase = "arm";
  /** The loop one plays, from 0. */
  loop = 0;
  tick = 0;
  springs: number;
  flame = 0;
  mostFlame = 0;
  hearts = 0;
  mostHearts = 0;
  spared = 0;
  /** Ticks left of the dash, and until the next one. */
  dash = 0;
  rest = 0;
  score = 0;
  fallen = 0;
  /** Loops held without a scratch on the flame. */
  clean = 0;
  rescues = 0;
  /** In the lesson: the clock waits, and nobody comes. */
  still = false;
  readonly gears = new Set<Gear>();
  /** What one may choose from now, by phase. */
  arms: Weapon[] = [];
  offers: Gear[] = [];
  readonly input = { x: 0, y: 0, dash: false };
  /** The last one is the living one. */
  readonly selves: Self[] = [];
  /** Which party's gates have opened in this loop. */
  readonly events: Happening[] = Array.from({ length: MAX_EVENTS }, () => ({
    what: "shot",
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    n: 0,
    self: 0,
  }));
  eventCount = 0;

  foes = 0;
  readonly fx = new Float32Array(MAX_FOES);
  readonly fy = new Float32Array(MAX_FOES);
  readonly fpx = new Float32Array(MAX_FOES);
  readonly fpy = new Float32Array(MAX_FOES);
  readonly fdx = new Float32Array(MAX_FOES);
  readonly fdy = new Float32Array(MAX_FOES);
  readonly fkind = new Uint8Array(MAX_FOES);
  readonly flife = new Float32Array(MAX_FOES);
  /** Ticks still chilled, ticks since it was hit, its own clock, a number that stays its own. */
  readonly fcold = new Int16Array(MAX_FOES);
  readonly fhit = new Uint8Array(MAX_FOES);
  readonly fage = new Int32Array(MAX_FOES);
  readonly fid = new Int32Array(MAX_FOES);
  /** Pushed: metres a tick, fading. */
  private readonly fvx = new Float32Array(MAX_FOES);
  private readonly fvy = new Float32Array(MAX_FOES);

  shots = 0;
  readonly sx = new Float32Array(MAX_SHOTS);
  readonly sy = new Float32Array(MAX_SHOTS);
  readonly spx = new Float32Array(MAX_SHOTS);
  readonly spy = new Float32Array(MAX_SHOTS);
  readonly svx = new Float32Array(MAX_SHOTS);
  readonly svy = new Float32Array(MAX_SHOTS);
  readonly skind = new Uint8Array(MAX_SHOTS);
  readonly slife = new Int16Array(MAX_SHOTS);
  private readonly sharm = new Float32Array(MAX_SHOTS);
  private readonly sself = new Uint8Array(MAX_SHOTS);
  private readonly slast = new Int32Array(MAX_SHOTS);

  /** Where the big hand points, and how far time has run back, 0..1. */
  handX = 0;
  handY = -1;
  back = 0;
  private chance: Chance;
  private ids = 0;
  private bitten = false;
  private held = false;
  private thorns = 0;
  /** Steps of the rewinding. */
  private from = 0;
  private readonly keeper;

  constructor(readonly night: Night) {
    this.rules = rulesOf(night.hour);
    this.springs = this.rules.springs;
    this.keeper = KEEPERS[night.keeper];
    // The same foes for the same seed, whatever one does.
    this.parties = parties(new Chance(night.seed), this.rules);
    this.chance = new Chance(night.seed ^ 0x5eed);
    if (night.friend) {
      const { name, weapon, path } = night.friend;
      this.selves.push(this.make(weapon, path, name));
    }
    this.offerArms();
    this.reset();
  }

  get living(): Self | undefined {
    return this.phase === "arm" ? undefined : this.selves.at(-1);
  }
  private make(
    weapon: Weapon,
    path: Float32Array<ArrayBuffer> = new Float32Array(LOOP * 2),
    name = "",
  ): Self {
    return {
      weapon,
      path,
      length: name ? path.length / 2 : 0,
      fell: false,
      name,
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      dx: 0,
      dy: 1,
      moving: false,
      cool: 0,
      wound: 0,
      shots: 0,
      stood: 0,
      target: -1,
      heat: 0,
      lies: false,
      follows: false,
      done: 0,
    };
  }
  private offerArms(): void {
    // Three different ones each time, by the seed and the loop and not by what was played: the daily night offers all the same.
    const tries = this.rules.springs - this.springs;
    this.chance = new Chance(this.night.seed + this.loop * 7919 + tries * 104729 + 1);
    this.arms = this.chance.some(this.night.weapons, 3);
  }
  private offerGears(): void {
    this.offers = this.chance.some(
      GEAR_NAMES.filter((g) => !this.gears.has(g)),
      3,
    );
  }

  /** A new self takes one of `arms`, and the half minute begins. */
  arm(weapon: Weapon): void {
    if (this.phase !== "arm" || !this.arms.includes(weapon)) return;
    this.selves.push(this.make(weapon));
    this.phase = "loop";
    this.reset();
  }
  /** One of `offers` for everybody, and on to the next loop. */
  gear(gear: Gear): void {
    if (this.phase !== "gear" || !this.offers.includes(gear)) return;
    this.gears.add(gear);
    this.phase = "arm";
    this.reset();
    this.offerArms();
  }

  /** Everything as it stands when the half minute begins. */
  private reset(): void {
    this.tick = 0;
    this.foes = 0;
    this.shots = 0;
    this.dash = this.rest = this.spared = this.thorns = 0;
    this.bitten = false;
    this.back = 0;
    this.mostFlame = Math.round(
      (FLAME + (this.gears.has("wick") ? 40 : 0)) * this.rules.flame * this.keeper.flame,
    );
    this.flame = this.mostFlame;
    this.mostHearts = this.keeper.hearts + (this.gears.has("ruby") ? 1 : 0);
    this.hearts = this.mostHearts;
    this.aimHand();
    const n = this.selves.length;
    for (let i = 0; i < n; i++) {
      const s = this.selves[i]!;
      if (s.length > 0) {
        s.x = s.path[0]!;
        s.y = s.path[1]!;
      } else {
        // Everybody begins beside the flame, on a side of their own.
        s.x = hourX(6 + i * 2.6) * 2.1;
        s.y = hourY(6 + i * 2.6) * 2.1;
      }
      s.px = s.x;
      s.py = s.y;
      s.dx = 0;
      s.dy = 1;
      s.cool = 10 + i * 3;
      s.wound = s.shots = s.stood = s.heat = 0;
      s.target = -1;
      s.lies = s.follows = s.moving = false;
    }
  }
  private aimHand(): void {
    const turn = (this.tick / LOOP) * 12;
    this.handX = hourX(turn);
    this.handY = hourY(turn);
  }
  private tell(what: What, x: number, y: number, n = 0, tx = x, ty = y, self = -1): void {
    if (this.eventCount >= MAX_EVENTS) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.x = x;
    e.y = y;
    e.tx = tx;
    e.ty = ty;
    e.n = n;
    e.self = self;
  }

  step(): void {
    if (this.phase === "back") this.rewind();
    else if (this.phase === "loop") this.play();
  }

  /** Seconds are run back in a moment: everybody walks their way backwards. */
  private rewind(): void {
    this.back = Math.min(1, this.back + 1 / 96);
    const e = this.back;
    // Slow at both ends.
    this.tick = Math.round(this.from * (1 - e * e * (3 - 2 * e)));
    this.aimHand();
    this.foes = this.shots = 0;
    for (const s of this.selves) {
      s.px = s.x;
      s.py = s.y;
      if (s.length > 0) {
        const at = Math.min(this.tick, s.length - 1) * 2;
        s.x = s.path[at]!;
        s.y = s.path[at + 1]!;
      }
      s.moving = true;
      s.lies = s.follows = false;
    }
    if (this.back < 1) return;
    if (this.held) {
      this.loop++;
      this.phase = "gear";
      this.offerGears();
    } else {
      this.phase = "arm";
      this.offerArms();
    }
    this.reset();
  }

  private play(): void {
    const { selves } = this;
    this.aimHand();
    if (!this.still) this.invite();
    this.walk(selves.at(-1)!);
    for (let i = 0; i < selves.length - 1; i++) this.replay(selves[i]!);
    this.brush();
    for (let i = 0; i < selves.length; i++) if (!selves[i]!.lies) this.work(selves[i]!, i);
    this.moveFoes();
    if (this.phase !== "loop") return;
    this.moveShots();
    if (this.phase !== "loop") return;
    if (!this.still && ++this.tick >= LOOP) this.hold();
  }

  /** Who comes now, of this loop and of all before it. */
  private invite(): void {
    // The last party may be two at once.
    const upTo = this.loop === LOOPS - 1 ? this.parties.length : this.loop + 1;
    for (let p = 0; p < upTo; p++) {
      const { hour, guests } = this.parties[p]!;
      let first = true;
      for (const g of guests) {
        if (g.tick > this.tick) break;
        if (g.tick < this.tick) {
          first = false;
          continue;
        }
        const [hx, hy] = [hourX(hour), hourY(hour)];
        const kind = KINDS.indexOf(g.kind);
        this.spawn(kind, hx * EDGE - hy * g.aside, hy * EDGE + hx * g.aside);
        if (first) this.tell("gate", hx * ARENA, hy * ARENA, hour);
        first = false;
      }
    }
  }
  private spawn(kind: number, x: number, y: number): void {
    if (this.foes >= MAX_FOES) return;
    const i = this.foes++;
    this.fx[i] = this.fpx[i] = x;
    this.fy[i] = this.fpy[i] = y;
    const d = Math.sqrt(x * x + y * y) || 1;
    this.fdx[i] = -x / d;
    this.fdy[i] = -y / d;
    this.fkind[i] = kind;
    this.flife[i] = FOES[KINDS[kind]!].life * this.rules.life;
    this.fcold[i] = 0;
    this.fhit[i] = 0;
    this.fage[i] = 0;
    this.fvx[i] = this.fvy[i] = 0;
    this.fid[i] = ++this.ids;
  }

  private walk(s: Self): void {
    const { input } = this;
    let { x, y } = input;
    const long = Math.sqrt(x * x + y * y);
    if (long > 1) {
      x /= long;
      y /= long;
    }
    s.px = s.x;
    s.py = s.y;
    const oil = this.gears.has("oil");
    if (this.rest > 0) this.rest--;
    if (this.spared > 0) this.spared--;
    if (input.dash && this.rest === 0 && this.dash === 0) {
      if (long > 0.1) {
        s.dx = x / Math.sqrt(x * x + y * y);
        s.dy = y / Math.sqrt(x * x + y * y);
      }
      this.dash = DASH.ticks;
      this.rest = Math.round(DASH.rest * this.keeper.rest * (oil ? 0.8 : 1));
      this.spared = Math.max(this.spared, DASH.safe);
      this.tell("dash", s.x, s.y, 0, s.dx, s.dy, this.selves.length - 1);
    }
    if (this.dash > 0) {
      this.dash--;
      s.x += s.dx * DASH.speed;
      s.y += s.dy * DASH.speed;
      s.moving = true;
      if (this.gears.has("blade")) this.slash(s, this.selves.length - 1);
    } else {
      const speed = WALK * this.keeper.walk * (oil ? 1.12 : 1);
      s.x += x * speed;
      s.y += y * speed;
      s.moving = long > 0.1;
      if (s.moving) {
        s.dx = x / Math.sqrt(x * x + y * y);
        s.dy = y / Math.sqrt(x * x + y * y);
      }
    }
    const d = Math.sqrt(s.x * s.x + s.y * s.y);
    const most = ARENA - 0.35;
    const least = STAND + 0.3;
    if (d > most) {
      s.x *= most / d;
      s.y *= most / d;
    } else if (d < least) {
      const [nx, ny] = d > 0.001 ? [s.x / d, s.y / d] : [0, 1];
      s.x = nx * least;
      s.y = ny * least;
    }
    s.stood = s.moving ? 0 : s.stood + 1;
    s.path[this.tick * 2] = s.x;
    s.path[this.tick * 2 + 1] = s.y;
    s.length = this.tick + 1;
  }
  /** An earlier self: its feet do what they did, its weapon sees what is there now. */
  private replay(s: Self): void {
    s.px = s.x;
    s.py = s.y;
    const live = this.selves.at(-1)!;
    if (this.tick < s.length) {
      s.x = s.path[this.tick * 2]!;
      s.y = s.path[this.tick * 2 + 1]!;
    } else if (s.follows) {
      const [dx, dy] = [live.x - s.x, live.y - s.y];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1.3) {
        const go = Math.min(WALK * 1.05, d - 1.3) / d;
        s.x += dx * go;
        s.y += dy * go;
      }
    } else if (s.fell) {
      s.lies = true;
      const [dx, dy] = [live.x - s.x, live.y - s.y];
      if (dx * dx + dy * dy < RESCUE * RESCUE) {
        s.lies = false;
        s.follows = true;
        this.rescues++;
        this.tell("rescue", s.x, s.y, 0, live.x, live.y, this.selves.indexOf(s));
      }
    }
    const [mx, my] = [s.x - s.px, s.y - s.py];
    const m = Math.sqrt(mx * mx + my * my);
    s.moving = m > 0.012;
    if (s.moving) {
      s.dx = mx / m;
      s.dy = my / m;
      s.stood = 0;
      if (m > DASH.speed * 0.8 && this.gears.has("blade")) this.slash(s, this.selves.indexOf(s));
    } else s.stood++;
  }
  /** The big hand winds up whom it goes over. */
  private brush(): void {
    for (let i = 0; i < this.selves.length; i++) {
      const s = this.selves[i]!;
      if (s.wound > 0) s.wound--;
      if (s.lies) continue;
      const along = s.x * this.handX + s.y * this.handY;
      const beside = s.x * this.handY - s.y * this.handX;
      if (along < 0 || along > HAND.reach || beside * beside > HAND.width * HAND.width) continue;
      if (s.wound === 0) this.tell("wound", s.x, s.y, 0, s.x, s.y, i);
      s.wound = HAND.wound * (this.gears.has("handshake") ? 2 : 1);
    }
  }

  /** How hard a self hits now, times the weapon's own. */
  private force(s: Self, i: number): number {
    const g = this.gears;
    const live = i === this.selves.length - 1;
    let f = live ? this.keeper.living : this.keeper.shades;
    if (s.x * s.x + s.y * s.y < GLARE.radius * GLARE.radius) f *= GLARE.force;
    if (g.has("whetstone")) f *= 1.2;
    if (live ? g.has("lonehand") : g.has("echo")) f *= live ? 1.8 : 1.25;
    if (g.has("patience") && s.stood > 60) f *= 1.45;
    const w = s.weapon;
    if (
      (g.has("copper") && (w === "spark" || w === "thread" || w === "lantern")) ||
      (g.has("brass") && (w === "bell" || w === "pendulum" || w === "music")) ||
      (g.has("powder") && (w === "mortar" || w === "trap")) ||
      (g.has("steel") && (w === "needle" || w === "winter"))
    )
      f *= 1.45;
    if (g.has("company")) {
      let near = 0;
      for (const o of this.selves)
        if (o !== s && !o.lies && (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < 9) near++;
      f *= 1 + 0.08 * near;
    }
    return f;
  }
  private pace(s: Self): number {
    const g = this.gears;
    let p = g.has("mainspring") ? 1.15 : 1;
    if (s.wound > 0) p *= HAND.faster;
    if ((g.has("dusk") && this.tick < 480) || (g.has("dawn") && this.tick >= LOOP - 480)) p *= 2;
    const wide = ARMS.music.area * (g.has("brass") ? 1.25 : 1);
    for (const o of this.selves)
      if (
        o !== s &&
        !o.lies &&
        o.weapon === "music" &&
        (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < wide * wide
      ) {
        p *= TUNE;
        break;
      }
    return p;
  }
  /** The nearest foe within reach, -1 for none. */
  private nearest(x: number, y: number, reach: number, not = -1): number {
    let best = reach * reach;
    let at = -1;
    for (let i = 0; i < this.foes; i++) {
      if (this.fid[i] === not) continue;
      const [dx, dy] = [this.fx[i]! - x, this.fy[i]! - y];
      const d = dx * dx + dy * dy;
      if (d < best && this.flife[i]! > 0) {
        best = d;
        at = i;
      }
    }
    return at;
  }

  private work(s: Self, i: number): void {
    s.cool -= this.pace(s);
    if (s.cool > 0) return;
    const arm = ARMS[s.weapon];
    const far = this.gears.has("longhand") ? 1.2 : 1;
    const reach = arm.reach * far;
    const wide =
      arm.area *
      far *
      ((this.gears.has("brass") && (s.weapon === "bell" || s.weapon === "pendulum")) ||
      (this.gears.has("powder") && (s.weapon === "mortar" || s.weapon === "trap"))
        ? 1.25
        : 1);
    const harm = arm.harm * this.force(s, i);
    let at = -1;
    const look = (k: number): void => {
      const [dx, dy] = [this.fx[k]! - s.x, this.fy[k]! - s.y];
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      s.dx = dx / d;
      s.dy = dy / d;
    };
    switch (s.weapon) {
      case "needle":
        if ((at = this.nearest(s.x, s.y, reach)) < 0) break;
        this.shoot(s, i, Shot.needle, at, 15 / 60, harm, 40);
        this.tell("shot", s.x, s.y, 0, this.fx[at]!, this.fy[at]!, i);
        look(at);
        break;
      case "music":
        if ((at = this.nearest(s.x, s.y, reach)) < 0) break;
        this.shoot(s, i, Shot.note, at, 6.5 / 60, harm, 130);
        this.tell("note", s.x, s.y, s.shots, this.fx[at]!, this.fy[at]!, i);
        break;
      case "pendulum":
      case "bell": {
        const swing = s.weapon === "pendulum";
        if ((at = this.nearest(s.x, s.y, wide)) < 0) break;
        this.tell(swing ? "swing" : "ring", s.x, s.y, wide, s.x, s.y, i);
        this.blast(s.x, s.y, wide, harm, i, swing ? 0.17 : 0.03, !swing);
        break;
      }
      case "spark": {
        if ((at = this.nearest(s.x, s.y, reach)) < 0) break;
        look(at);
        let [x, y, not] = [s.x, s.y, -1];
        for (let jump = 0; jump < 4 && at >= 0; jump++) {
          const [nx, ny] = [this.fx[at]!, this.fy[at]!];
          this.tell("spark", x, y, jump, nx, ny, i);
          not = this.fid[at]!;
          this.hit(at, harm, i, 0, 0);
          [x, y] = [nx, ny];
          at = this.nearest(x, y, wide, not);
        }
        at = 0;
        break;
      }
      case "mortar": {
        at = this.thickest(s.x, s.y, reach);
        if (at < 0) break;
        look(at);
        const flight = 46;
        // Where it will be when the weight comes down.
        const speed = this.speedOf(at) * flight * 0.8;
        const k = this.push(s.x, s.y, Shot.weight, harm, i, flight);
        if (k >= 0) {
          this.svx[k] = (this.fx[at]! + this.fdx[at]! * speed - s.x) / flight;
          this.svy[k] = (this.fy[at]! + this.fdy[at]! * speed - s.y) / flight;
        }
        this.tell("throw", s.x, s.y, 0, this.fx[at]!, this.fy[at]!, i);
        break;
      }
      case "winter": {
        if ((at = this.nearest(s.x, s.y, reach)) < 0) break;
        look(at);
        if (s.shots % 3 === 0) this.tell("breath", s.x, s.y, reach, s.dx, s.dy, i);
        for (let k = 0; k < this.foes; k++) {
          const [dx, dy] = [this.fx[k]! - s.x, this.fy[k]! - s.y];
          const along = dx * s.dx + dy * s.dy;
          const beside = Math.abs(dx * s.dy - dy * s.dx);
          if (along < 0 || along > reach || beside > 0.35 + along * 0.5) continue;
          this.fcold[k] = Math.max(this.fcold[k]!, CHILL);
          this.hit(k, harm, i, s.x, s.y);
        }
        break;
      }
      case "trap": {
        let [mine, oldest] = [0, -1];
        for (let k = 0; k < this.shots; k++)
          if (this.skind[k] === Shot.trap && this.sself[k] === i) {
            mine++;
            if (oldest < 0 || this.slife[k]! < this.slife[oldest]!) oldest = k;
          }
        // Not on top of one that lies there already.
        if (mine >= TRAPS) this.slife[oldest] = 0;
        const turn = s.shots * 0.38;
        const off = s.moving ? 0 : 0.5 + (s.shots % 3) * 0.55;
        this.push(
          s.x + wave(turn) * off,
          s.y + wave(turn + 0.25) * off,
          Shot.trap,
          harm,
          i,
          TRAP_LIFE,
        );
        this.tell("trap", s.x, s.y, 0, s.x, s.y, i);
        at = 0;
        break;
      }
      case "thread": {
        // To the nearest other self, or to the flame.
        let [tx, ty, best] = [0, 0, reach * reach];
        for (const o of this.selves) {
          const d = (o.x - s.x) ** 2 + (o.y - s.y) ** 2;
          if (o === s || o.lies || d > best || d < 0.8) continue;
          [tx, ty, best] = [o.x, o.y, d];
        }
        const [dx, dy] = [tx - s.x, ty - s.y];
        const long = Math.sqrt(dx * dx + dy * dy) || 1;
        this.tell("cut", s.x, s.y, 0, tx, ty, i);
        for (let k = 0; k < this.foes; k++) {
          const [ex, ey] = [this.fx[k]! - s.x, this.fy[k]! - s.y];
          const along = (ex * dx + ey * dy) / long;
          const beside = Math.abs(ex * dy - ey * dx) / long;
          if (along < 0 || along > long || beside > wide + FOES[KINDS[this.fkind[k]!]!].size * 0.5)
            continue;
          this.hit(k, harm, i, s.x, s.y);
        }
        at = 0;
        break;
      }
      case "lantern": {
        for (let k = 0; k < this.foes; k++) if (this.fid[k] === s.target) at = k;
        if (at >= 0) {
          const d = (this.fx[at]! - s.x) ** 2 + (this.fy[at]! - s.y) ** 2;
          if (d > reach * reach) at = -1;
        }
        if (at < 0) {
          at = this.nearest(s.x, s.y, reach);
          s.heat = 0;
          s.target = at < 0 ? -1 : this.fid[at]!;
          if (at < 0) break;
        }
        look(at);
        s.heat = Math.min(30, s.heat + 1);
        this.tell("ray", s.x, s.y, s.heat / 30, this.fx[at]!, this.fy[at]!, i);
        this.hit(at, harm * (1 + s.heat / 14), i, s.x, s.y);
      }
    }
    s.shots++;
    // Whoever has nobody to aim at looks again soon.
    s.cool = at < 0 ? 4 : s.cool + arm.every;
  }
  /** The foe within reach with the most others around it. */
  private thickest(x: number, y: number, reach: number): number {
    let [best, at] = [0, -1];
    for (let i = 0; i < this.foes; i++) {
      if ((this.fx[i]! - x) ** 2 + (this.fy[i]! - y) ** 2 > reach * reach) continue;
      let around = this.flife[i]! / 60;
      for (let k = 0; k < this.foes; k++)
        if ((this.fx[k]! - this.fx[i]!) ** 2 + (this.fy[k]! - this.fy[i]!) ** 2 < 3) around++;
      if (around > best) [best, at] = [around, i];
    }
    return at;
  }
  private speedOf(i: number): number {
    const cold = this.fcold[i]! > 0 ? 0.45 : 1;
    return FOES[KINDS[this.fkind[i]!]!].speed * this.rules.speed * cold;
  }
  private push(
    x: number,
    y: number,
    kind: number,
    harm: number,
    self: number,
    life: number,
  ): number {
    if (this.shots >= MAX_SHOTS) return -1;
    const k = this.shots++;
    this.sx[k] = this.spx[k] = x;
    this.sy[k] = this.spy[k] = y;
    this.svx[k] = this.svy[k] = 0;
    this.skind[k] = kind;
    this.sharm[k] = harm;
    this.sself[k] = self;
    this.slife[k] = life;
    this.slast[k] = -1;
    return k;
  }
  private shoot(
    s: Self,
    i: number,
    kind: number,
    at: number,
    speed: number,
    harm: number,
    life: number,
  ): void {
    const k = this.push(s.x, s.y, kind, harm, i, life);
    if (k < 0) return;
    const [dx, dy] = [this.fx[at]! - s.x, this.fy[at]! - s.y];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // Ahead of it, by the time the shot takes.
    const lead = (this.speedOf(at) * d) / speed;
    const [ax, ay] = [dx + this.fdx[at]! * lead, dy + this.fdy[at]! * lead];
    const a = Math.sqrt(ax * ax + ay * ay) || 1;
    this.svx[k] = (ax / a) * speed;
    this.svy[k] = (ay / a) * speed;
    this.slast[k] = kind === Shot.note ? this.fid[at]! : -1;
  }
  private slash(s: Self, i: number): void {
    for (let k = 0; k < this.foes; k++)
      if ((this.fx[k]! - s.x) ** 2 + (this.fy[k]! - s.y) ** 2 < 1.3)
        this.hit(k, 6 * this.force(s, i), i, s.px, s.py);
  }
  private blast(
    x: number,
    y: number,
    radius: number,
    harm: number,
    self: number,
    shove: number,
    chill: boolean,
  ): void {
    for (let k = 0; k < this.foes; k++) {
      const [dx, dy] = [this.fx[k]! - x, this.fy[k]! - y];
      const r = radius + FOES[KINDS[this.fkind[k]!]!].size * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      if (chill) this.fcold[k] = Math.max(this.fcold[k]!, CHILL);
      this.hit(k, harm, self, 0, 0);
      const d = Math.sqrt(d2) || 1;
      const size = FOES[KINDS[this.fkind[k]!]!].size;
      const give = (shove * 0.12) / (size * size);
      this.fvx[k] = this.fvx[k]! + (dx / d) * Math.min(shove, give);
      this.fvy[k] = this.fvy[k]! + (dy / d) * Math.min(shove, give);
    }
  }
  /** From a place, when it matters from which side; 0, 0 is from everywhere. Who has no life left is taken away in `moveFoes`. */
  private hit(k: number, harm: number, self: number, x: number, y: number): void {
    if (this.flife[k]! <= 0) return;
    let h = harm;
    if (this.fcold[k]! > 0 && this.gears.has("coldsteel")) h *= 1.5;
    if (KINDS[this.fkind[k]!] === "louse" && (x !== 0 || y !== 0)) {
      const [dx, dy] = [x - this.fx[k]!, y - this.fy[k]!];
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if ((dx * this.fdx[k]! + dy * this.fdy[k]!) / d > 0.6) h *= 0.25;
    }
    const s = this.selves[self];
    if (s) s.done += Math.min(h, this.flife[k]!);
    this.flife[k] = this.flife[k]! - h;
    this.fhit[k] = 7;
  }

  private moveFoes(): void {
    const live = this.selves.at(-1)!;
    if (this.thorns > 0) this.thorns--;
    for (let i = 0; i < this.foes; i++) {
      if (this.flife[i]! <= 0) {
        this.fall(i);
        this.drop(i--);
        continue;
      }
      const kind = KINDS[this.fkind[i]!]!;
      const foe = FOES[kind];
      const [x, y] = [this.fx[i]!, this.fy[i]!];
      this.fpx[i] = x;
      this.fpy[i] = y;
      const age = (this.fage[i] = this.fage[i]! + 1);
      if (this.fcold[i]! > 0) this.fcold[i] = this.fcold[i]! - 1;
      if (this.fhit[i]! > 0) this.fhit[i] = this.fhit[i]! - 1;
      const home = Math.sqrt(x * x + y * y) || 1;
      const [lx, ly] = [live.x - x, live.y - y];
      const near = Math.sqrt(lx * lx + ly * ly) || 1;
      let speed = this.speedOf(i);
      // Where it wants to go: unit.
      let [wx, wy] = [-x / home, -y / home];
      if (kind === "moth" || kind === "mother") {
        // In a wavering line, each its own.
        const sway = wave(age / 97 + (this.fid[i]! % 16) / 16) * (home > 2.5 ? 0.55 : 0.1);
        [wx, wy] = [wx - wy * sway, wy + wx * sway];
      } else if (kind === "wasp") {
        [wx, wy] = [lx / near, ly / near];
        const sway = wave(age / 61 + (this.fid[i]! % 8) / 8) * 0.5;
        [wx, wy] = [wx - wy * sway, wy + wx * sway];
      } else if (kind === "spider" && home < 6.2) {
        speed = 0;
        [this.fdx[i], this.fdy[i]] = [-x / home, -y / home];
        if (age % 110 === 0) {
          const k = this.push(x, y, Shot.spit, foe.bite * 0.75, 0, 200);
          if (k >= 0) {
            this.svx[k] = (-x / home) * 0.075;
            this.svy[k] = (-y / home) * 0.075;
          }
          this.tell("spit", x, y);
        }
      } else if (kind === "stag") {
        // Walks for the flame, takes aim at the living one, and runs.
        const t = age % 230;
        if (t > 120 && t < 165) {
          speed = 0;
          if (t === 121) this.tell("charge", x, y, 0, live.x, live.y);
          [wx, wy] = [lx / near, ly / near];
        } else if (t >= 165) {
          speed *= 5.2;
          // Straight on, wherever that leads.
          [wx, wy] = [this.fdx[i]!, this.fdy[i]!];
        }
      } else if (kind === "queen") {
        // Around the clock, nearer each time.
        if (home < 7.4) {
          const lean = home > 3.2 ? 0.22 : 0.9;
          [wx, wy] = [wx * lean - wy, wy * lean + wx];
          const w = Math.sqrt(wx * wx + wy * wy);
          [wx, wy] = [wx / w, wy / w];
          speed *= 2.1;
        }
        if (age % 150 === 0) {
          for (let k = 0; k < 3; k++) this.spawn(0, x + (k - 1) * 0.7, y + 0.4);
          this.tell("burst", x, y, this.fkind[i]!);
        }
      } else if (kind === "midnight") {
        // Strikes every five seconds: who is near and does not dash is hurt.
        const t = age % 300;
        if (t > 240) speed = 0;
        if (t === 241) this.tell("charge", x, y, 3.6);
        if (t === 299) {
          this.tell("stomp", x, y, 3.6);
          if (near < 3.6) this.hurt(live);
        }
      }
      const turn = kind === "stag" || kind === "midnight" ? 0.09 : 0.2;
      let [fdx, fdy] = [
        this.fdx[i]! + (wx - this.fdx[i]!) * turn,
        this.fdy[i]! + (wy - this.fdy[i]!) * turn,
      ];
      const fd = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
      fdx /= fd;
      fdy /= fd;
      this.fdx[i] = fdx;
      this.fdy[i] = fdy;
      let nx = x + fdx * speed + this.fvx[i]!;
      let ny = y + fdy * speed + this.fvy[i]!;
      this.fvx[i] = this.fvx[i]! * 0.86;
      this.fvy[i] = this.fvy[i]! * 0.86;
      // They do not stand in each other.
      for (let k = 0; k < i; k++) {
        const [dx, dy] = [nx - this.fx[k]!, ny - this.fy[k]!];
        const r = (foe.size + FOES[KINDS[this.fkind[k]!]!].size) * 0.42;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r || d2 === 0) continue;
        const d = Math.sqrt(d2);
        nx += (dx / d) * (r - d) * 0.2;
        ny += (dy / d) * (r - d) * 0.2;
      }
      const out = Math.sqrt(nx * nx + ny * ny);
      if (out > EDGE + 1) {
        nx *= (EDGE + 1) / out;
        ny *= (EDGE + 1) / out;
      }
      this.fx[i] = nx;
      this.fy[i] = ny;
      const touch = foe.size * 0.5 + 0.3;
      if (near < touch && this.dash === 0) {
        this.hurt(live);
        if (kind === "wasp" || kind === "moth") this.flife[i] = 0;
      }
      if (this.phase !== "loop") return;
      if (out < STAND + foe.size * 0.4) {
        if (kind === "wasp") {
          // Around it, not through it.
          this.fx[i] = (nx / out) * (STAND + foe.size * 0.4);
          this.fy[i] = (ny / out) * (STAND + foe.size * 0.4);
          continue;
        }
        this.bite(nx, ny, foe.bite);
        if (this.phase !== "loop") return;
        if (kind === "queen" || kind === "midnight") {
          // Back to the edge, and once more.
          this.fvx[i] = (nx / out) * 0.9;
          this.fvy[i] = (ny / out) * 0.9;
        } else this.drop(i--);
      }
    }
  }
  private fall(i: number): void {
    const [x, y, k] = [this.fx[i]!, this.fy[i]!, this.fkind[i]!];
    const kind = KINDS[k]!;
    this.fallen++;
    this.score += Math.ceil(FOES[kind].life / 7);
    this.tell("fall", x, y, k);
    if (kind === "mother") {
      for (let a = 0; a < 4; a++)
        this.spawn(0, x + wave(a / 4) * 0.5, y + wave(a / 4 + 0.25) * 0.5);
      this.tell("burst", x, y, k);
    }
    if (this.gears.has("shatter") && this.fcold[i]! > 0) {
      this.tell("blast", x, y, 1.5);
      this.blast(x, y, 1.5, 10, -1, 0.02, true);
    }
    if (this.gears.has("splinter"))
      for (let a = 0; a < 3; a++) {
        const turn = a / 3 + (this.fid[i]! % 7) / 7;
        const s = this.push(x, y, Shot.splinter, 7, 255, 22);
        if (s < 0) break;
        this.svx[s] = wave(turn) * 0.2;
        this.svy[s] = wave(turn + 0.25) * 0.2;
      }
  }
  /** The last one takes its place. */
  private drop(i: number): void {
    const l = --this.foes;
    if (i === l) return;
    for (const a of [
      this.fx,
      this.fy,
      this.fpx,
      this.fpy,
      this.fdx,
      this.fdy,
      this.fkind,
      this.flife,
      this.fcold,
      this.fhit,
      this.fage,
      this.fid,
      this.fvx,
      this.fvy,
    ])
      // prettier-ignore
      a[i] = a[l]!;
  }
  private dropShot(i: number): void {
    const l = --this.shots;
    if (i === l) return;
    for (const a of [
      this.sx,
      this.sy,
      this.spx,
      this.spy,
      this.svx,
      this.svy,
      this.skind,
      this.slife,
      this.sharm,
      this.sself,
      this.slast,
    ])
      // prettier-ignore
      a[i] = a[l]!;
  }

  private moveShots(): void {
    for (let i = 0; i < this.shots; i++) {
      const kind = this.skind[i]!;
      this.spx[i] = this.sx[i]!;
      this.spy[i] = this.sy[i]!;
      const life = (this.slife[i] = this.slife[i]! - 1);
      if (kind === Shot.note) this.seek(i);
      const x = (this.sx[i] = this.sx[i]! + this.svx[i]!);
      const y = (this.sy[i] = this.sy[i]! + this.svy[i]!);
      const self = this.sself[i]!;
      if (kind === Shot.weight) {
        if (life > 0) continue;
        const wide = this.widthOf("mortar");
        this.tell("blast", x, y, wide);
        this.blast(x, y, wide, this.sharm[i]!, self, 0.06, false);
        this.dropShot(i--);
        continue;
      }
      if (kind === Shot.spit) {
        const live = this.selves.at(-1)!;
        if (x * x + y * y < STAND * STAND) {
          this.bite(x, y, this.sharm[i]!);
          if (this.phase !== "loop") return;
          this.dropShot(i--);
          continue;
        }
        // One can throw oneself in between: a dash puts it out, else it hurts.
        if ((x - live.x) ** 2 + (y - live.y) ** 2 < 0.25) {
          if (this.dash === 0) this.hurt(live);
          if (this.phase !== "loop") return;
          this.dropShot(i--);
          continue;
        }
      } else {
        const reach = kind === Shot.trap ? ARMS.trap.reach : 0.16;
        let hit = false;
        for (let k = 0; k < this.foes; k++) {
          if (this.flife[k]! <= 0) continue;
          const r = reach + FOES[KINDS[this.fkind[k]!]!].size * 0.5;
          if ((this.fx[k]! - x) ** 2 + (this.fy[k]! - y) ** 2 > r * r) continue;
          hit = true;
          if (kind === Shot.trap) {
            const wide = this.widthOf("trap");
            this.tell("blast", x, y, wide);
            this.blast(x, y, wide, this.sharm[i]!, self, 0.05, false);
          } else this.hit(k, this.sharm[i]!, self, x - this.svx[i]! * 4, y - this.svy[i]! * 4);
          break;
        }
        if (hit) {
          this.dropShot(i--);
          continue;
        }
      }
      if (life <= 0 || x * x + y * y > 15 * 15) this.dropShot(i--);
    }
  }
  private widthOf(weapon: "mortar" | "trap"): number {
    return (
      ARMS[weapon].area *
      (this.gears.has("longhand") ? 1.2 : 1) *
      (this.gears.has("powder") ? 1.25 : 1)
    );
  }
  /** A note bends towards its foe, or towards another one when that is gone. */
  private seek(i: number): void {
    let at = -1;
    for (let k = 0; k < this.foes; k++) if (this.fid[k] === this.slast[i]) at = k;
    if (at < 0) {
      at = this.nearest(this.sx[i]!, this.sy[i]!, 5);
      if (at < 0) return;
      this.slast[i] = this.fid[at]!;
    }
    const [dx, dy] = [this.fx[at]! - this.sx[i]!, this.fy[at]! - this.sy[i]!];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const speed = 6.5 / 60;
    const vx = this.svx[i]! + ((dx / d) * speed - this.svx[i]!) * 0.12;
    const vy = this.svy[i]! + ((dy / d) * speed - this.svy[i]!) * 0.12;
    this.svx[i] = vx;
    this.svy[i] = vy;
  }

  private hurt(live: Self): void {
    if (this.spared > 0 || this.phase !== "loop") return;
    this.hearts--;
    this.spared = SPARED;
    this.tell("hurt", live.x, live.y, this.hearts);
    if (this.hearts > 0) return;
    live.fell = true;
    this.tell("down", live.x, live.y);
    this.fail();
  }
  private bite(x: number, y: number, harm: number): void {
    this.bitten = true;
    this.flame = Math.max(0, this.flame - harm);
    this.tell("bite", x, y, harm);
    if (this.gears.has("thorns") && this.thorns === 0) {
      this.thorns = 40;
      this.tell("blast", 0, 0, 3.4);
      this.blast(0, 0, 3.4, 22, -1, 0.12, false);
    }
    if (this.flame > 0) return;
    this.tell("out", 0, 0);
    this.fail();
  }
  /** The loop is lost. Who lost it stays, and helps in the next try. */
  private fail(): void {
    this.from = this.tick;
    if (this.springs <= 0) {
      this.phase = "lost";
      return;
    }
    this.springs--;
    this.held = false;
    this.phase = "back";
  }
  private hold(): void {
    this.held = true;
    this.score += 100 * (this.loop + 1) + Math.round((this.flame / this.mostFlame) * 100);
    if (!this.bitten) {
      this.clean++;
      this.score += 100;
    }
    this.tell("held", 0, 0);
    this.from = LOOP - 1;
    if (this.loop === LOOPS - 1) {
      this.score += 500 + 250 * this.springs;
      this.score = Math.round(this.score * (1 + 0.1 * (this.night.hour - 1)));
      this.phase = "won";
      return;
    }
    this.phase = "back";
  }
}
