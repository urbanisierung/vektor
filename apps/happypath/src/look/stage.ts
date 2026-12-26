/** The canvas: camera, both sides of the game, tokens in motion, sparks. Draws what it is told, decides nothing. */
import type { Box, Case, Point } from "../rules/bpmn";
import { doors, type Event, type State } from "../rules/play";
import type { Session } from "../rules/session";
import { liveOf } from "../rules/session";
import { drawCase, tracksOf, type View } from "./draw";
import { along, boundsOf, centre, inBox, standing, thread, type Track, trackOf } from "./geometry";
import { drawIcon } from "./icons";
import { type Look, NIGHT, PAPER } from "./palette";

interface Actor extends Point {
  color: 0 | 1 | 2;
  alpha: number;
  statue: boolean;
}
interface Spark extends Point {
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
  color: string;
}
interface Ring extends Point {
  age: number;
  life: number;
  size: number;
  color: string;
}
interface Flying {
  item: string;
  track: Track;
  t: number;
  life: number;
}
interface Tween {
  t: number;
  life: number;
  run: (k: number) => void;
  done: () => void;
}

const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
const OTHER = "#e9a5ff";

export class Stage {
  c!: Case;
  view!: View;
  live = "";
  /** Everything moves but nothing is drawn: for the test, without a graphics card. */
  blind = false;
  /** Room the page's own things take from the canvas, in CSS pixels. */
  inset = { top: 80, bottom: 170, left: 0 };
  onSound: (name: string, where: Point) => void = () => {};
  private actors = new Map<string, Actor>();
  private sparks: Spark[] = [];
  private rings: Ring[] = [];
  private flying: Flying[] = [];
  private trail: (Point & { age: number; color: 0 | 1 | 2 })[] = [];
  private dust: { x: number; y: number; z: number; p: number }[] = [];
  private tweens: Tween[] = [];
  private camera = { x: 0, y: 0, zoom: 1 };
  private pan: Point | null = null;
  private zoomBy = 1;
  private bounds: Box = { x: 0, y: 0, w: 1, h: 1 };
  private paper = 0;
  private flip = 0;
  private floor: CanvasPattern | null = null;
  /** Goes up whenever the picture is set anew, so that a beat still being shown knows it is over. */
  private shown = 0;
  private last = 0;
  private fresh = true;
  private readonly ctx: CanvasRenderingContext2D;
  readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    const fit = (): void => {
      const dpr = Math.min(devicePixelRatio || 1, 3);
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
      this.floor = null;
    };
    fit();
    addEventListener("resize", fit);
    for (let i = 0; i < 70; i++)
      this.dust.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random(), p: i });
    const frame = (now: number): void => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.c) this.draw(dt);
    };
    requestAnimationFrame(frame);
  }

  open(c: Case, state: State, hub = false): void {
    this.shown++;
    this.c = c;
    this.bounds = boundsOf(c);
    this.actors.clear();
    this.sparks = [];
    this.rings = [];
    this.flying = [];
    this.trail = [];
    this.tweens = [];
    this.flip = this.paper = 0;
    this.pan = null;
    this.zoomBy = 1;
    this.fresh = true;
    this.view = {
      c,
      state,
      time: 0,
      seen: new Set([c.start]),
      doors: [],
      lamps: [],
      flood: 0,
      tracks: tracksOf(c, state),
      closed: new Set(),
      next: null,
      hub,
      pull: null,
      picked: null,
    };
  }

  /** Everything where the session says, at once. `seen` starts anew from what is given. */
  show(session: Session, stuck = false): void {
    this.shown++;
    const { state } = session;
    const { view, c } = this;
    view.state = state;
    view.tracks = tracksOf(c, state);
    view.flood = state.over?.good ? view.flood : 0;
    this.live = liveOf(session);
    const token = state.tokens.find((t) => t.id === this.live);
    view.doors = token && !view.hub ? doors(c, state, token) : [];
    if (view.hub) return;
    this.actors.clear();
    const twins = Object.keys(session.split?.moves ?? {});
    for (const t of [...state.tokens, ...state.others]) {
      const second = twins.indexOf(t.id) === 1;
      const p = this.place(t.at);
      const pair = state.tokens.filter((o) => o.at === t.at).length > 1;
      this.actors.set(t.id, {
        x: p.x + (pair ? (second ? 9 : -9) : 0),
        y: p.y,
        color: state.others.includes(t) ? 2 : second ? 1 : 0,
        alpha: twins.length && t.id !== this.live ? 0.55 : 1,
        statue: stuck && state.tokens.includes(t),
      });
    }
  }

  setPen(on: boolean): void {
    this.paper = on ? 1 : 0;
    this.pan = null;
    this.zoomBy = 1;
  }

  private place(id: string): Point {
    const node = this.c.nodes.get(id)!;
    return standing(node.box, node.kind === "task");
  }

  /** Plays what happened in a beat; resolves when everybody has arrived. */
  async play(events: Event[], after: Session, stuck: boolean, haste = 1): Promise<void> {
    const pace = (this.calm ? 0.12 : 0.42) / haste;
    const { c, view } = this;
    const { shown } = this;
    const walks = events.filter((e) => e.type === "walk");
    view.doors = [];
    this.pan = null;
    await Promise.all(
      walks.map((e) => {
        const actor = this.actors.get(e.token);
        if (!actor) return;
        const arrived = events.find((a) => a.type === "arrive" && a.token === e.token);
        const track = view.tracks.get(e.flow)!;
        view.seen.add(e.flow);
        const end = arrived?.type === "arrive" ? this.place(arrived.node) : track.points.at(-1)!;
        this.onSound("step", end);
        const way = trackOf([{ x: actor.x, y: actor.y }, ...track.points, end]);
        return this.tween(pace * Math.min(1.7, 0.75 + way.length / 700), (k) => {
          Object.assign(actor, along(way, way.length * ease(k)));
        });
      }),
    );
    if (shown !== this.shown) return;
    for (const e of events) {
      if (e.type === "arrive") {
        view.seen.add(e.node);
        this.ring(this.place(e.node), 26, this.actors.get(e.token)?.color ?? 0);
        this.onSound("arrive", this.place(e.node));
      } else if (e.type === "gain" || e.type === "lose") {
        const at = centre(c.nodes.get(e.node)!.box);
        const good = e.type === "gain";
        this.burst(at, good ? NIGHT.bright : NIGHT.loose, good ? 26 : 14);
        this.onSound(e.type, at);
        e.items.forEach((item, i) => {
          const from = { x: at.x + i * 22, y: at.y - (good ? 10 : 0) };
          const to = { x: from.x, y: from.y + (good ? -70 : 60) };
          this.flying.push({ item, track: trackOf([from, to]), t: 0, life: 1.1 });
        });
      }
    }
    for (const e of events) {
      if (shown !== this.shown) return;
      if (e.type === "snatch") {
        const actor = this.actors.get(e.token)!;
        const [from, to] = [{ x: actor.x, y: actor.y }, this.place(e.to)];
        this.burst(from, NIGHT.loose, 40);
        this.onSound("snatch", from);
        await this.tween(pace * 1.4, (k) => {
          actor.x = from.x + (to.x - from.x) * ease(k);
          actor.y = from.y + (to.y - from.y) * ease(k) - Math.sin(k * Math.PI) * 60;
        });
        view.seen.add(e.to);
      } else if (e.type === "message") {
        const wire = c.wires.find((w) => w.id === e.wire)!;
        const track = trackOf(wire.points);
        this.onSound("message", wire.points[0]!);
        this.flying.push({ item: "message", track, t: 0, life: pace * 1.8 });
        e.items.forEach((item, i) =>
          this.flying.push({ item, track, t: -0.12 * (i + 1), life: pace * 1.8 }),
        );
        await this.tween(pace * 1.9, () => {});
        this.ring(wire.points.at(-1)!, 44, 2);
      } else if (e.type === "signal") {
        const at = this.place(e.node);
        for (let i = 0; i < 4; i++)
          this.rings.push({ ...at, age: -i * 0.16, life: 1.3, size: 430, color: NIGHT.bright });
        this.onSound("bell", at);
        await this.tween(pace * 1.5, () => {});
      } else if (e.type === "split" || e.type === "join") {
        const at = this.place(e.node);
        this.burst(at, NIGHT.tokens[0], 40);
        this.burst(at, NIGHT.tokens[1], 40);
        this.onSound(e.type, at);
      }
    }
    if (shown !== this.shown) return;
    this.show(after, stuck);
    const { over } = after.state;
    if (over?.good) {
      const at = this.place(over.node);
      this.onSound("closed", at);
      for (let i = 0; i < 5; i++)
        this.rings.push({ ...at, age: -i * 0.22, life: 2.2, size: 900, color: NIGHT.bright });
      this.burst(at, NIGHT.bright, 120, 3);
      await this.tween(this.calm ? 0.2 : 1.7, (k) => (view.flood = k));
    } else if (over) this.onSound("wrong", this.place(over.node));
  }

  private tween(life: number, run: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ t: 0, life, run, done }));
  }

  /** Finishes everything in motion, for a player in a hurry. */
  hurry(): void {
    for (const tween of this.tweens) tween.t = tween.life;
  }

  private burst(at: Point, color: string, n: number, power = 1): void {
    for (let i = 0; i < (this.calm ? n / 4 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (20 + Math.random() * 110) * power;
      this.sparks.push({
        ...at,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        life: 0.5 + Math.random() * 0.9,
        size: 0.8 + Math.random() * 1.8,
        color,
      });
    }
  }
  private ring(at: Point, size: number, color: 0 | 1 | 2): void {
    this.rings.push({ x: at.x, y: at.y, age: 0, life: 0.6, size, color: colorOf(NIGHT, color) });
  }

  // Input, in the canvas's CSS pixels.
  toCase(x: number, y: number): Point {
    const { zoom } = this.camera;
    return {
      x: (x - this.across()) / zoom + this.camera.x,
      y: (y - this.middle()) / zoom + this.camera.y,
    };
  }
  toScreen(p: Point): Point {
    const { zoom } = this.camera;
    return {
      x: (p.x - this.camera.x) * zoom + this.across(),
      y: (p.y - this.camera.y) * zoom + this.middle(),
    };
  }
  get zoom(): number {
    return this.camera.zoom;
  }
  /** Moves the picture by a finger's way; it stays there until the next step. */
  drag(dx: number, dy: number): void {
    const from = this.pan ?? { x: this.camera.x, y: this.camera.y };
    this.pan = { x: from.x - dx / this.camera.zoom, y: from.y - dy / this.camera.zoom };
  }
  pinch(by: number): void {
    this.zoomBy = Math.max(0.4, Math.min(3, this.zoomBy * by));
    this.pan ??= { x: this.camera.x, y: this.camera.y };
  }
  /** The end of the loose line under a finger. */
  looseAt(p: Point): string | null {
    let best = 34 / Math.min(1, this.camera.zoom);
    let found: string | null = null;
    for (const flow of this.c.flows.values()) {
      if (!flow.loose) continue;
      const track = this.view.tracks.get(flow.id)!;
      const tip = along(track, track.length - 13);
      const d = Math.hypot(tip.x - p.x, tip.y - p.y);
      if (d < best) [best, found] = [d, flow.id];
    }
    return found;
  }
  /** The smallest shape under a finger. */
  nodeAt(p: Point, more = 10): string | null {
    const under = [...this.c.nodes.values()].filter((n) => inBox(n.box, p, more));
    under.sort((a, b) => a.box.w * a.box.h - b.box.w * b.box.h);
    return under[0]?.id ?? null;
  }
  pull(flow: string | null, to: Point | null, target: string | null): void {
    if (!flow || !to) {
      this.view.pull = null;
      return;
    }
    const line = this.c.flows.get(flow)!;
    const end = target ? this.c.nodes.get(target)!.box : to;
    this.view.pull = { flow, track: thread(line, end), target };
  }

  private across(): number {
    return this.inset.left + (innerWidth - this.inset.left) / 2;
  }
  private middle(): number {
    return this.inset.top + (innerHeight - this.inset.top - this.inset.bottom) / 2;
  }

  private moveCamera(dt: number): void {
    const { bounds: b, camera } = this;
    const pad = 26;
    const room = {
      w: innerWidth - this.inset.left,
      h: innerHeight - this.inset.top - this.inset.bottom,
    };
    const whole = Math.min(room.w / (b.w + pad), room.h / (b.h + pad));
    // A closed case is shown as a whole, in its light.
    const all = this.view.hub || !!this.paper || this.view.flood > 0;
    // Small screens stay near the token; the drawing and the Ministry are shown as a whole.
    const close = Math.min(room.w / 490, 0.95);
    const zoom = Math.min(1.5, all ? whole : Math.max(whole, close)) * this.zoomBy;
    const actor = this.actors.get(this.live);
    let to = centre(b);
    if (this.pan) to = this.pan;
    else if (actor && !all) {
      // Between the token and where it can go.
      const ways = this.view.doors.filter((d) => d.open).map((d) => this.place(d.to));
      const near = [actor, actor, ...ways];
      to = {
        x: near.reduce((sum, p) => sum + p.x, 0) / near.length,
        y: near.reduce((sum, p) => sum + p.y, 0) / near.length,
      };
    }
    const hold = (at: number, from: number, size: number, seen: number): number =>
      seen >= size + pad
        ? from + size / 2
        : Math.max(from - pad / 2 + seen / 2, Math.min(from + size + pad / 2 - seen / 2, at));
    const x = hold(to.x, b.x, b.w, room.w / zoom);
    const y = hold(to.y, b.y, b.h, room.h / zoom);
    if (this.pan) this.pan = { x, y };
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * (this.pan ? 22 : 4.5));
    this.fresh = false;
    camera.x += (x - camera.x) * k;
    camera.y += (y - camera.y) * k;
    camera.zoom += (zoom - camera.zoom) * k;
  }

  private draw(dt: number): void {
    const { ctx, canvas, view } = this;
    view.time += dt;
    const { tweens } = this;
    for (const tween of tweens) {
      tween.t += dt;
      const k = Math.min(1, tween.t / tween.life);
      tween.run(k);
      if (k < 1) continue;
      this.tweens = this.tweens.filter((t) => t !== tween);
      tween.done();
    }
    this.moveCamera(dt);
    const speed = this.calm ? 60 : 2.6;
    this.flip += Math.max(-dt * speed, Math.min(dt * speed, this.paper - this.flip));
    view.lamps = [...this.actors.values()].filter((a) => a.color < 2);

    if (this.blind) {
      this.sparks = [];
      this.rings = [];
      this.flying = [];
      return;
    }
    const dpr = canvas.width / innerWidth;
    const lamp = this.actors.get(this.live) ?? centre(this.bounds);
    const from = this.toScreen(lamp);
    if (this.flip < 1) this.world(NIGHT, dt, dpr);
    if (this.flip > 0) {
      // The drawing opens from the token, as if the light were turned on over a table.
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const far = Math.hypot(innerWidth, innerHeight);
      ctx.beginPath();
      ctx.arc(from.x, from.y, far * ease(this.flip), 0, 7);
      ctx.clip();
      this.world(PAPER, dt, dpr);
      ctx.restore();
    }
  }

  private world(look: Look, dt: number, dpr: number): void {
    const { ctx, view, camera } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = look.ground;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    const k = dpr * camera.zoom;
    const toCase = (): void =>
      ctx.setTransform(
        k,
        0,
        0,
        k,
        (this.across() - camera.x * camera.zoom) * dpr,
        (this.middle() - camera.y * camera.zoom) * dpr,
      );
    toCase();
    this.ground(look);
    toCase();
    drawCase(ctx, look, view);
    this.tokens(look, dt);
    if (look.night) this.air(dt, dpr);
  }

  /** Marble fans under the lamp, or the squares of drafting paper. */
  private ground(look: Look): void {
    const { ctx, camera, view } = this;
    const a = this.toCase(0, 0);
    const b = this.toCase(innerWidth, innerHeight);
    if (!look.night) {
      ctx.lineWidth = 0.7;
      for (const [step, alpha] of [
        [20, 0.07],
        [100, 0.15],
      ] as const) {
        ctx.strokeStyle = `rgba(36, 80, 120, ${alpha})`;
        ctx.beginPath();
        for (let x = Math.floor(a.x / step) * step; x < b.x; x += step) {
          ctx.moveTo(x, a.y);
          ctx.lineTo(x, b.y);
        }
        for (let y = Math.floor(a.y / step) * step; y < b.y; y += step) {
          ctx.moveTo(a.x, y);
          ctx.lineTo(b.x, y);
        }
        ctx.stroke();
      }
      return;
    }
    this.floor ??= fans(ctx);
    ctx.fillStyle = this.floor;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const lamps = view.hub ? [{ x: camera.x, y: camera.y - 60 }] : view.lamps;
    // The dark lies on the floor; every lamp lifts it a little around itself.
    ctx.fillStyle = `rgba(6, 16, 15, ${0.62 - view.flood * 0.5})`;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.globalCompositeOperation = "lighter";
    for (const [i, lamp] of lamps.entries()) {
      const r = (view.hub ? 620 : 330) + view.flood * 700;
      const g = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, r);
      const [c1, c2] = i ? ["30, 92, 84", "10, 36, 34"] : ["104, 74, 32", "38, 32, 18"];
      g.addColorStop(0, `rgba(${c1}, 0.55)`);
      g.addColorStop(0.4, `rgba(${c2}, 0.5)`);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(lamp.x - r, lamp.y - r, 2 * r, 2 * r);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  private tokens(look: Look, dt: number): void {
    const { ctx, view } = this;
    if (look.night) {
      for (const a of this.actors.values())
        if (!a.statue) this.trail.push({ x: a.x, y: a.y, age: 0, color: a.color });
      for (const t of this.trail) t.age += dt;
      this.trail = this.trail.filter((t) => t.age < 0.5);
      ctx.globalCompositeOperation = "lighter";
      for (const t of this.trail) {
        const k = 1 - t.age / 0.5;
        ctx.globalAlpha = 0.16 * k * k;
        ctx.fillStyle = colorOf(look, t.color);
        ctx.beginPath();
        ctx.arc(t.x, t.y, 9 * k, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    for (const [id, a] of this.actors) {
      const color = a.statue ? "#a7a59d" : colorOf(look, a.color);
      const live = id === this.live;
      const beat = 1 + Math.sin(view.time * 3.2) * 0.06;
      ctx.globalAlpha = a.alpha;
      if (look.night && !a.statue) {
        ctx.globalCompositeOperation = "lighter";
        const r = (live ? 46 : 32) * beat;
        const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
        g.addColorStop(0, color);
        g.addColorStop(0.25, `${color}66`);
        g.addColorStop(1, `${color}00`);
        ctx.fillStyle = g;
        ctx.fillRect(a.x - r, a.y - r, 2 * r, 2 * r);
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.beginPath();
      ctx.arc(a.x, a.y, 8.5, 0, 7);
      ctx.fillStyle = look.night && !a.statue ? "#fffaf0" : color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
      if (!live && view.state.tokens.length > 1 && a.color < 2) {
        // The other twin is a recording.
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(a.x, a.y, 14, 0, 7);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
  }

  private air(dt: number, dpr: number): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = "lighter";
    for (const s of this.sparks) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 2.2 * dt;
      s.vy = s.vy * (1 - 2.2 * dt) + 26 * dt;
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, 7);
      ctx.fill();
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
    for (const r of this.rings) {
      r.age += dt;
      if (r.age < 0) continue;
      const k = r.age / r.life;
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.7);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.2 * (1 - k) + 0.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + r.size * (1 - (1 - k) * (1 - k)), 0, 7);
      ctx.stroke();
    }
    this.rings = this.rings.filter((r) => r.age < r.life);
    ctx.globalCompositeOperation = "source-over";
    for (const f of this.flying) {
      f.t += dt;
      if (f.t < 0) continue;
      const k = f.t / f.life;
      const p = along(f.track, f.track.length * ease(Math.min(1, k)));
      ctx.globalAlpha = Math.min(1, (1 - k) * 4);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, 7);
      ctx.fillStyle = NIGHT.bright;
      ctx.fill();
      ctx.strokeStyle = NIGHT.shape;
      drawIcon(ctx, f.item, p.x, p.y, 23);
    }
    this.flying = this.flying.filter((f) => f.t < f.life);

    // Dust in the lamplight, and the dark at the edge of the picture.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffe7b8";
    const lamp = this.toScreen(this.actors.get(this.live) ?? centre(this.bounds));
    for (const d of this.dust) {
      const x = ((d.x + this.view.time * 0.004 * d.z) % 1) * innerWidth;
      const y = (((d.y - this.view.time * 0.006 * d.z) % 1) + 1) % 1;
      const near = 1 - Math.min(1, Math.hypot(x - lamp.x, y * innerHeight - lamp.y) / 420);
      ctx.globalAlpha = (0.06 + 0.4 * near) * (0.6 + 0.4 * Math.sin(this.view.time * d.z + d.p));
      ctx.beginPath();
      ctx.arc(x, y * innerHeight, 0.5 + d.z * 0.7, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const far = Math.hypot(innerWidth, innerHeight) / 2;
    const g = ctx.createRadialGradient(
      innerWidth / 2,
      innerHeight / 2,
      far * 0.55,
      innerWidth / 2,
      innerHeight / 2,
      far * 1.05,
    );
    g.addColorStop(0, "rgba(0, 0, 0, 0)");
    g.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
  }
}

const colorOf = (look: Look, color: 0 | 1 | 2): string =>
  color === 2 ? (look.night ? OTHER : "#7b3fa0") : look.tokens[color];

/** The floor of the Ministry: scales of brass in dark marble. */
function fans(ctx: CanvasRenderingContext2D): CanvasPattern {
  const s = 96;
  const tile = document.createElement("canvas");
  tile.width = s * 2;
  tile.height = s * 2;
  const t = tile.getContext("2d")!;
  t.scale(2, 2);
  t.fillStyle = "#0a1716";
  t.fillRect(0, 0, s, s);
  t.lineWidth = 1;
  for (const [cx, cy] of [
    [0, 0],
    [s, 0],
    [s / 2, s / 2],
    [0, s],
    [s, s],
    [s / 2, s * 1.5],
  ] as const) {
    t.save();
    t.beginPath();
    t.arc(cx, cy, s / 2, 0, 7);
    t.fillStyle = "#0b1a18";
    t.fill();
    t.clip();
    for (let r = s / 2; r > 6; r -= 9) {
      t.strokeStyle = `rgba(214, 173, 104, ${r === s / 2 ? 0.42 : 0.16})`;
      t.beginPath();
      t.arc(cx, cy, r, 0, 7);
      t.stroke();
    }
    t.restore();
  }
  const pattern = ctx.createPattern(tile, "repeat")!;
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
}
