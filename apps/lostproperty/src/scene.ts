/** Everything one sees of a scene: the stage, who is on it, and the clerk who walks about. It looks at the rules and never changes them. */
import type { Engine } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import { PLACES, type Place } from "./core/places";
import type { Game } from "./core/rules";
import type { SceneId } from "./core/story";
import { Floor } from "./core/walk";
import { MARBLES } from "./core/marbles";
import { type Gesture, Figure, type Pose, poseOf } from "./look/figures";
import { Kit, Model } from "./look/kit";
import { BUILD } from "./look/sets";
import { DRESS } from "./look/dress";
import { type Now, Stage } from "./look/stage";

const TAU = Math.PI * 2;
/** People are a little larger than their furniture: one looks at them, not at it. */
const SIZE = 1.13;
/** Before the counter, turned to the clerk. */
const GUEST = [-3.6, 0.3, 0.35] as const;
export interface Actor {
  figure: Figure;
  pose: Pose;
  /** Where the body wants to turn. */
  want: number;
  there: boolean;
}
const turnTo = (from: number, to: number, share: number): number => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return from + d * share;
};
export type Vec = [number, number, number];

export class World {
  readonly kit: Kit;
  readonly stage: Stage;
  scene: SceneId = "office";
  place: Place = PLACES.office;
  floor = new Floor(PLACES.office);
  readonly actors = new Map<string, Actor>();
  /** The clerk. */
  me!: Actor;
  /** Where the clerk is walking, point by point. */
  way: [number, number][] = [];
  /** What the clerk turns to when there. */
  facing: [number, number] | null = null;
  /** Twice as fast. */
  hurry = false;
  speaking = "";
  /** Everybody looks at whoever speaks, or at the clerk who speaks to them. */
  partner = "";
  private readonly fired = new Map<string, number>();
  private time = 0;
  private readonly glow: { slot: number };
  steps: (() => void) | null = null;
  /** The camera, eased. */
  private readonly cam = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, f: 0.6 };
  /** 0 the whole scene, 1 closer to the ones who talk. */
  close = 0;

  constructor(
    readonly engine: Engine,
    /** What the picture shows: may be a little behind the rules, while something is being said. */
    public game: Game,
    texels?: number,
  ) {
    this.kit = new Kit(engine, texels);
    this.stage = new Stage(this.kit, engine);
    this.glow = { slot: -1 };
  }
  /**
   * Pictures for which the camera is far up in the air: haze remembers the light of the last ones, also that of another scene, unless it was
   * never seen from here. There is a sheet of paper over the picture meanwhile.
   */
  elsewhere = 0;
  /** A scene is being built: nothing moves yet. */
  loading = false;
  async enter(scene: SceneId, from = ""): Promise<void> {
    this.loading = true;
    this.scene = scene;
    this.place = PLACES[scene];
    this.floor = new Floor(this.place);
    this.actors.clear();
    this.fired.clear();
    this.way = [];
    this.facing = null;
    this.speaking = "";
    await this.stage.show(scene, this.place, BUILD[scene]);
    const { kit } = this;
    const who = [...this.game.story.all.values()].filter((e) => e.sort === "person" && e.blocks.some((b) => b.verb === "at" && b.what === scene)); // prettier-ignore
    let seed = 1;
    for (const e of who) {
      await breathe();
      this.actors.set(e.id, this.actor(e.id, seed++));
    }
    if (this.guest) this.actors.set(this.guest, this.actor(this.guest, 3));
    if (scene === "tomorrow") {
      for (const id of Object.keys(this.place.spots)) {
        if (this.actors.has(id)) continue;
        await breathe();
        this.actors.set(id, this.actor(id, seed++));
      }
    }
    await breathe();
    this.me = this.actor("me", 0);
    this.marbles.clear();
    for (const m of MARBLES) {
      if (m.scene !== scene || this.game.state.marbles.has(m.n)) continue;
      const tint = [0x7ad8f0, 0xff7a9a, 0xb0e070, 0xffc850, 0xb08aff][m.n % 5]!;
      this.marbles.set(m.n, kit.mover(new Model().ball(kit.plain(tint, 0.08), 0, 0, 0, 0.055, [1, 1, 1], 12).ball(kit.glow(tint, 1.6), 0, 0, 0, 0.034, [1, 0.5, 1], 8))); // prettier-ignore
    }
    // The jam jar on the belt.
    const jam = await inTurn(() => {
      const m = new Model();
      m.turned(kit.glass(0xd8ecf0, 0.3), 0, 0, 0, [[0, 0.01], [0, 0.05], [0.09, 0.05], [0.1, 0.04], [0.115, 0.04]], 12); // prettier-ignore
      m.turned(kit.of("metal", 0xc8433a), 0, 0.105, 0, [[0, 0.01], [0, 0.046], [0.02, 0.046], [0.02, 0.01]], 12).ball(kit.glow(0x9af0d8, 5), 0, 0.05, 0, 0.026, [1, 1, 1], 8); // prettier-ignore
      return kit.mover(m, false);
    });
    this.glow.slot = jam;
    const door = Object.keys(this.place.things).find((id) => this.game.story.all.get(id)?.to === from && from !== ""); // prettier-ignore
    const [x, z] = door ? this.floor.reach(this.place.things[door]!) : this.place.start;
    const p = this.me.pose;
    p.size = SIZE;
    p.x = x;
    p.z = z;
    p.yaw = this.me.want = Math.atan2(-x, 3 - z);
    this.hurry = false;
    this.partner = "";
    this.close = 0;
    this.loading = false;
    this.snap();
    this.elsewhere = 2;
  }
  /** Somebody who comes to the counter without being in the story now: a customer of the day. */
  guest = "";
  /** The marbles that lie here, by number. */
  private readonly marbles = new Map<number, number>();
  private quake = 0;
  shake(): void {
    this.quake = 1;
  }
  /** Where the marbles lie that are still to be found here. */
  *lost(): Generator<{ n: number; at: Vec }> {
    for (const m of MARBLES) if (m.scene === this.scene && !this.game.state.marbles.has(m.n)) yield { n: m.n, at: [m.at[0], m.at[1], m.at[2]] }; // prettier-ignore
  }
  /** Walks by hand: a direction on the screen. */
  steer(x: number, y: number, dt: number): boolean {
    const n = Math.hypot(x, y);
    if (n < 0.15 || !this.me) return false;
    const p = this.me.pose;
    const far = dt * 2.9 * Math.min(1, n);
    const [dx, dz] = [(x / n) * far, (-y / n) * far];
    this.facing = null;
    this.way = [];
    this.me.want = Math.atan2(dx, dz);
    this.steering = true;
    if (this.floor.open(p.x + dx, p.z + dz)) [p.x, p.z] = [p.x + dx, p.z + dz];
    else if (this.floor.open(p.x + dx, p.z)) p.x += dx;
    else if (this.floor.open(p.x, p.z + dz)) p.z += dz;
    else return false;
    return true;
  }
  private steering = false;
  /** Only for pictures: these people in a row. */
  parade: string[] = [];
  line(ids: string[]): void {
    this.parade = ids;
    this.actors.clear();
    ids.forEach((id, i) => this.actors.set(id, this.actor(id, i)));
  }
  private actor(id: string, seed: number): Actor {
    const figure = new Figure(this.kit, id);
    DRESS[id]?.(figure, this.kit);
    return { figure, pose: poseOf(seed), want: 0, there: false };
  }
  now(dt: number): Now {
    return {
      dt,
      time: this.time,
      fact: (f) => this.game.state.facts.has(f),
      since: (fx) => this.time - (this.fired.get(fx) ?? -99),
    };
  }
  fx(name: string): void {
    this.fired.set(name, this.time);
  }
  gesture(who: string, gesture: Gesture): void {
    const a = who === "me" ? this.me : this.actors.get(who);
    if (!a) return;
    a.pose.gesture = gesture;
    a.pose.since = 0;
  }
  /** Sends the clerk somewhere. False when already there. */
  walk(x: number, z: number, face: [number, number] | null = null): boolean {
    const p = this.me.pose;
    this.facing = face;
    this.way = this.floor.way(p.x, p.z, x, z);
    const end = this.way.at(-1);
    if (!end || Math.hypot(end[0] - p.x, end[1] - p.z) < 0.12) {
      this.way = [];
      return false;
    }
    return true;
  }
  /** Where one stands to talk to somebody or to use something, and what one looks at then. */
  reach(id: string): { x: number; z: number; face: [number, number] } | null {
    const thing = this.place.things[id];
    if (thing) {
      const [x, z] = this.floor.reach(thing);
      return { x, z, face: [thing[0], thing[2]] };
    }
    const a = this.actors.get(id);
    if (!a) return null;
    const { x, z } = a.pose;
    // From the side one comes from, a step before them.
    let best: [number, number] | null = null;
    let least = Infinity;
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * TAU;
      const [px, pz] = this.floor.nearest(x + Math.sin(t) * 1.25, z + Math.cos(t) * 1.25);
      const near = Math.hypot(px - x, pz - z);
      const cost = Math.hypot(px - this.me.pose.x, pz - this.me.pose.z) + Math.abs(near - 1.25) * 3 + (pz < z ? 1.5 : 0) + Math.max(0, pz - z - 0.9) * 0.8; // prettier-ignore
      if (cost < least) [least, best] = [cost, [px, pz]];
    }
    return best && { x: best[0], z: best[1], face: [x, z] };
  }
  /** Where something is for the hand and for words: of a person the head. */
  anchor(id: string, out: Vec, head = false): number {
    if (id === "me" || this.actors.has(id)) {
      const a = id === "me" ? this.me : this.actors.get(id)!;
      const { x, y, z, size, lie } = a.pose;
      const tall = lie > 0 ? 0.7 : a.figure.look.tall * size - a.pose.sit * 0.3;
      out[0] = x;
      out[1] = y + (head ? tall + 0.12 : tall * 0.55);
      out[2] = z;
      return tall * 0.5;
    }
    if (id === "second" && this.me) {
      const { x, z, yaw } = this.me.pose;
      out[0] = x + Math.cos(yaw) * 0.27;
      out[1] = head ? 0.95 : 0.7;
      out[2] = z - Math.sin(yaw) * 0.27;
      return 0.1;
    }
    const spot = this.place.things[id];
    if (!spot) return 0;
    const at = this.stage.now?.moved.get(id) ?? spot;
    out[0] = at[0]!;
    out[1] = at[1]! + (head ? spot[3] : 0);
    out[2] = at[2]!;
    return spot[3];
  }
  /** The camera at once where it belongs. */
  snap(): void {
    this.aim(1);
    this.engine.lens.cut = true;
  }
  private aim(share: number): void {
    const { eye, at, fov } = this.place;
    const { cam, engine } = this;
    const canvas = document.getElementById("view")!;
    const wide = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    // Narrow windows see the same width from the same place, and follow the clerk when that would be too much.
    const base = (fov * Math.PI) / 180;
    const narrow = Math.max(1, 1.6 / wide);
    let [ex, ey, ez] = eye;
    let [tx, ty, tz] = at;
    const k = this.close * 0.34;
    const p = this.me.pose;
    let [cx, cy, cz] = [p.x, 1.35, p.z];
    const other = this.actors.get(this.partner);
    if (other) [cx, cy, cz] = [(p.x + other.pose.x) / 2, 1.3 + other.pose.y * 0.5, (p.z + other.pose.z) / 2]; // prettier-ignore
    const follow = Math.min(0.75, (narrow - 1) * 0.9);
    tx += (p.x - tx) * Math.max(0.05, follow);
    ex += (p.x - ex) * Math.max(0.03, follow);
    tx += (cx - tx) * k;
    // Lower than the heads: the questions cover the foot of the picture.
    ty += (cy - ty) * k - 1.05 * this.close;
    tz += (cz - tz) * k;
    ex += (cx * 0.8 - ex) * k;
    ey += (cy + 1.4 - ey) * k;
    ez += (cz + 7.6 - ez) * k;
    const f = 2 * Math.atan(Math.tan(base / 2) * Math.min(1.35, narrow)); // prettier-ignore
    const e = share;
    cam.x += (ex - cam.x) * e;
    cam.y += (ey - cam.y) * e;
    cam.z += (ez - cam.z) * e;
    cam.tx += (tx - cam.tx) * e;
    cam.ty += (ty - cam.ty) * e;
    cam.tz += (tz - cam.tz) * e;
    cam.f += (f - cam.f) * e;
    const sway = share === 1 ? 0 : 0.05;
    const { camera, lens } = engine;
    camera.position[0] = cam.x + sway * Math.sin(this.time * 0.23);
    camera.position[1] = cam.y + sway * 0.6 * Math.sin(this.time * 0.31 + 1);
    camera.position[2] = cam.z;
    if (this.quake > 0.01) {
      camera.position[0]! += 0.09 * this.quake * Math.sin(this.time * 71);
      camera.position[1]! += 0.07 * this.quake * Math.sin(this.time * 57);
      this.quake *= 0.93;
    }
    const up = this.elsewhere > 0 ? 3000 : 0;
    if (up > 0) this.elsewhere--;
    camera.position[1]! += up;
    camera.target[0] = cam.tx;
    camera.target[1] = cam.ty + up;
    camera.target[2] = cam.tz;
    camera.fov = cam.f;
    lens.focus = Math.hypot(cam.x - cam.tx, cam.y - cam.ty, cam.z - cam.tz);
    lens.aperture = 0.012 + 0.03 * this.close;
  }
  /** x and y in the picture, 0..1; false when behind the camera. */
  project(v: Vec): boolean {
    const { cam } = this;
    const canvas = document.getElementById("view")!;
    const [fx, fy, fz] = [cam.tx - cam.x, cam.ty - cam.y, cam.tz - cam.z];
    const n = Math.hypot(fx, fy, fz);
    const [ax, ay, az] = [fx / n, fy / n, fz / n];
    const r = Math.hypot(ax, az);
    const [rx, rz] = [-az / r, ax / r];
    const [ux, uy, uz] = [-rz * ay, rz * ax - rx * az, rx * ay];
    const [dx, dy, dz] = [v[0] - cam.x, v[1] - cam.y, v[2] - cam.z];
    const d = dx * ax + dy * ay + dz * az;
    if (d < 0.1) return false;
    const t = Math.tan(cam.f / 2);
    v[0] = 0.5 + (dx * rx + dz * rz) / (d * t * 2 * (canvas.clientWidth / Math.max(1, canvas.clientHeight))); // prettier-ignore
    v[1] = 0.5 - (dx * ux + dy * uy + dz * uz) / (d * t * 2);
    v[2] = 1 / (d * t * 2);
    return true;
  }
  /** The place on the floor under a point of the picture, 0..1. */
  ground(u: number, v: number): [number, number] | null {
    const { cam } = this;
    const canvas = document.getElementById("view")!;
    const [fx, fy, fz] = [cam.tx - cam.x, cam.ty - cam.y, cam.tz - cam.z];
    const n = Math.hypot(fx, fy, fz);
    const [ax, ay, az] = [fx / n, fy / n, fz / n];
    const r = Math.hypot(ax, az);
    const [rx, rz] = [-az / r, ax / r];
    const [ux, uy, uz] = [-rz * ay, rz * ax - rx * az, rx * ay];
    const t = Math.tan(cam.f / 2);
    const a = (u - 0.5) * 2 * t * (canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const b = (0.5 - v) * 2 * t;
    const [dx, dy, dz] = [ax + rx * a + ux * b, ay + uy * b, az + rz * a + uz * b];
    if (dy > -0.01) return null;
    const k = -cam.y / dy;
    return [cam.x + dx * k, cam.z + dz * k];
  }
  update(dt: number): void {
    this.time += dt;
    const { me, time, game } = this;
    if (!me || this.loading) return;
    const p = me.pose;
    // The clerk.
    const speed = this.hurry ? 5.6 : 2.7;
    let left = dt * speed;
    const walking = this.way.length > 0 || this.steering;
    this.steering = false;
    while (left > 0 && this.way.length > 0) {
      const [x, z] = this.way[0]!;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > 0.02) me.want = Math.atan2(x - p.x, z - p.z);
      if (d <= left) {
        p.x = x;
        p.z = z;
        left -= d;
        this.way.shift();
      } else {
        p.x += ((x - p.x) / d) * left;
        p.z += ((z - p.z) / d) * left;
        left = 0;
      }
    }
    const before = Math.sin(p.stride);
    p.pace += ((walking ? 1 : 0) - p.pace) * Math.min(1, dt * 12);
    p.stride += dt * (this.hurry ? 14 : 8.6) * (walking ? 1 : 0);
    if (walking && before * Math.sin(p.stride) < 0) this.steps?.();
    if (!walking && p.pace < 0.02) p.stride = 0;
    if (!walking && this.facing) me.want = Math.atan2(this.facing[0] - p.x, this.facing[1] - p.z);
    p.yaw = turnTo(p.yaw, me.want, Math.min(1, dt * 11));
    p.since += dt;
    p.talk = this.speaking === "me" ? 1 : Math.max(0, p.talk - dt * 6);
    me.figure.show(p, time);
    for (const [id, a] of this.actors) {
      const q = a.pose;
      const stand = this.scene === "tomorrow" ? undefined : game.stand(id);
      const row = this.parade.indexOf(id);
      const spot = id === this.guest ? GUEST : row >= 0 ? ([(row - (this.parade.length - 1) / 2) * 1.15, 1.5, 0] as const) : this.scene === "tomorrow" ? this.place.spots[id] : stand && stand.what === this.scene ? this.place.spots[stand.label] : undefined; // prettier-ignore
      if (!spot) {
        a.there = false;
        a.figure.hide();
        continue;
      }
      if (!a.there) {
        a.there = true;
        q.yaw = (spot[2] * Math.PI) / 2;
      }
      q.x = spot[0];
      q.y = spot[3] ?? 0;
      q.z = spot[1];
      q.sit = 0;
      q.lie = 0;
      q.lean = 0;
      q.arms = "";
      q.asleep = false;
      q.brow = 0;
      q.pace = 0;
      q.size = SIZE;
      q.since += dt;
      let want = (spot[2] * Math.PI) / 2;
      let look = 0;
      const talking = this.partner === id || this.speaking === id;
      // Whoever is spoken to looks at the clerk; the others look when somebody speaks nearby.
      const other = this.speaking && this.speaking !== id && this.speaking !== "me" ? this.actors.get(this.speaking) : undefined; // prettier-ignore
      const to = other ? other.pose : p;
      const toward = Math.atan2(to.x - q.x, to.z - q.z);
      if (talking || Math.hypot(p.x - q.x, p.z - q.z) < 3 || other) {
        let d = (toward - want) % TAU;
        if (d > Math.PI) d -= TAU;
        if (d < -Math.PI) d += TAU;
        const most = talking ? 0.9 : 0;
        const body = Math.max(-most, Math.min(most, d * 0.75));
        want += body;
        look = Math.max(-1, Math.min(1, d - body)) * (Math.abs(d) < 2.2 ? 1 : 0);
      }
      if (id !== this.guest) HABITS[id]?.(q, this.now(dt), a.figure, time);
      if (q.lie === 0) q.yaw = turnTo(q.yaw, want + (q.pace > 0 ? 0 : 0), Math.min(1, dt * 5));
      q.look += (look - q.look) * Math.min(1, dt * 6);
      q.talk = this.speaking === id ? 1 : Math.max(0, q.talk - dt * 6);
      a.figure.show(q, time);
    }
    if (game.state.facts.has("second")) {
      const [s, c] = [Math.sin(p.yaw), Math.cos(p.yaw)];
      const bob = 0.02 * Math.sin(p.stride * 2) * p.pace;
      this.kit.put(this.glow.slot, p.x + c * 0.27 + s * 0.14, 0.62 + bob, p.z - s * 0.27 + c * 0.14, p.yaw); // prettier-ignore
    } else this.kit.hide(this.glow.slot);
    for (const [n, slot] of this.marbles) {
      if (game.state.marbles.has(n)) {
        this.kit.hide(slot);
        continue;
      }
      const [x, y, z] = MARBLES[n]!.at;
      this.kit.put(slot, x + 0.03 * Math.sin(time * 0.6 + n), y, z, time * 0.7 + n);
    }
    this.stage.update(this.now(dt));
    this.aim(Math.min(1, dt * 2.6));
    this.kit.flush();
  }
}

/** What people do when nobody asks them anything. */
type Habit = (q: Pose, now: Now, f: Figure, time: number) => void;
const HABITS: Readonly<Record<string, Habit>> = {
  halt(q, { fact }) {
    q.arms = "back";
    q.brow = fact("tm.halt") ? 0 : -1;
  },
  sharpe(q, { fact }, f) {
    f.holds = "bag";
    q.arms = "hold";
    q.brow = fact("sharpe.doubt") ? 0 : 1;
  },
  crumb(q, _, f, t) {
    f.holds = "cup";
    q.arms = "hold";
    q.up = 0.05 * Math.sin(t * 0.7);
  },
  tarry(q) {
    q.sit = 1;
    q.arms = "lap";
  },
  linger(q, _, f) {
    q.sit = 1;
    f.holds = "paper";
    q.arms = "write";
  },
  dot(q, { fact }, f) {
    q.sit = 0.9;
    q.arms = "hold";
    f.holds = fact("dot.cards") ? "cards" : "beads";
  },
  strake(q, { fact, dt }, f, t) {
    f.holds = "stick";
    if (fact("strake") || fact("act5")) {
      q.arms = "raise";
      return;
    }
    if (q.talk > 0) return;
    // Round and round the lamp.
    const a = t * 0.75;
    q.x = -3.3 + Math.sin(a) * 0.98;
    q.z = 1.5 + Math.cos(a) * 0.98;
    q.y = -0.12;
    q.yaw = a + Math.PI / 2;
    q.pace = 1;
    q.stride += dt * 7;
  },
  founder(q, { fact }) {
    q.arms = "raise";
    q.brow = 1;
    if (!fact("pigeon")) q.talk = 1;
    q.seed = 0;
  },
  dunn(q, { fact }) {
    q.lean = fact("dunn") ? 0 : 0.42;
    q.arms = "write";
    q.brow = fact("dunn") ? 0 : -1;
  },
  ida(q, _, f) {
    f.holds = "spanner";
    q.arms = "hold";
  },
  serafina(q, { fact }) {
    q.sit = fact("serafina") ? 0 : 1;
    q.arms = fact("serafina") ? "raise" : "lap";
    if (!fact("serafina")) q.y = 0.1;
  },
  pim(q, { fact }, _, t) {
    q.arms = "hips";
    q.y = 0.02;
    if (fact("straight.given")) q.brow = 1;
    else q.lean = 0.12 * Math.sin(t * 1.3);
  },
  nil(q, { fact }) {
    q.arms = "back";
    q.brow = fact("nerve.lost") && !fact("nil.done") ? -1 : 1;
  },
  grote(q) {
    q.arms = "hips";
    q.brow = 1;
  },
  winifred(q, _, f) {
    q.sit = 1;
    q.arms = "hold";
    f.holds = "pot";
  },
  edgar(q) {
    q.sit = 1;
    q.arms = "lap";
  },
  jonty(q, { fact }) {
    q.brow = fact("jonty") ? 0 : -1;
    q.arms = fact("jonty") ? "" : "hold";
  },
  bassavel(q, { fact }, f) {
    q.sit = 1;
    q.arms = "hold";
    f.holds = "cards";
    f.wears = fact("count") ? "" : "napkin";
  },
  doubt(q, _, f) {
    q.sit = 1;
    q.arms = "hold";
    f.holds = "bag";
    q.brow = -1;
  },
  light(q, { fact }) {
    q.sit = 1;
    q.asleep = !fact("dark") || fact("lit");
    q.arms = "lap";
  },
  heavy(q, { fact }) {
    if (fact("dark")) {
      q.sit = 1;
      q.arms = "lap";
    } else {
      q.lie = 1;
      q.asleep = true;
      q.yaw = -Math.PI / 2;
      q.x = 0.95;
      q.y = 0.56;
    }
  },
  idea(q, { fact }) {
    q.arms = fact("lit") ? "raise" : "lap";
    q.brow = fact("lit") ? 0 : -1;
    if (!fact("lit")) q.up = -0.2;
  },
  after(q, _, f) {
    f.holds = "shoe";
    q.arms = "hold";
  },
  driver(q, { fact }) {
    q.arms = fact("branch") ? "raise" : "steer";
    q.brow = fact("branch") ? 0 : 1;
  },
  stubb(q, { fact }, f) {
    q.arms = fact("stubb") ? "" : "hold";
    f.holds = fact("stubb") ? "" : "placard";
    q.sit = fact("stubb") ? 0.7 : 0;
  },
  yore(q) {
    q.arms = "hips";
  },
  youth(q, { fact }) {
    q.arms = fact("youth") ? "" : "hips";
    q.brow = fact("youth") ? 0 : -1;
  },
  pell(q, { fact }, f) {
    if (fact("act5")) f.holds = "case";
    else {
      q.sit = 0.6;
      q.arms = "write";
    }
    q.brow = fact("pell.heart") ? 0 : -1;
  },
};
