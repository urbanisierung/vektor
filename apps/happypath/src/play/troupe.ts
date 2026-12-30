/** Everybody on stage. Turns what the rules say has happened into walks, flights and gestures, one after the other. */
import { type Engine, isLean } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Actor, Cast } from "../hero/actor";
import type { Kind } from "../hero/body";
import type { Case } from "../rules/bpmn";
import type { Event, State, Token } from "../rules/play";
import { liveOf, type Session } from "../rules/session";
import type { World } from "../world";
import { chance, type Spot, spotOn, type Way, wayOf } from "../world/plan";
import { restOf } from "../world/walk";

interface Walker {
  actor: Actor;
  way: Way;
  t: number;
  life: number;
}
interface Flight {
  actor: Actor;
  from: V3;
  to: V3;
  t: number;
  life: number;
  node: string;
}
const TEAL = 0x2aa79a;
/** Who a pool other than the player's is. */
const kindOf = (name: string): Kind =>
  /dog/i.test(name) ? "dog" : chance(name, 3) < 0.5 ? "fox" : "badger";

export class Troupe {
  /** The two hares: the first with the red scarf, its twin with a green one. */
  readonly hares: readonly [Actor, Actor | null];
  /** What makes a sound: a name and where. */
  onSound: (name: string, z: number) => void = () => {};
  private readonly guests = new Map<string, Actor[]>();
  private readonly clerks: { node: string; actor: Actor }[] = [];
  private readonly by = new Map<string, Actor>();
  private walkers: Walker[] = [];
  private flights: Flight[] = [];
  private plans: { at: number; run: () => void }[] = [];
  private clock = 0;
  private until = 0;
  /** Faster, when the player has no patience. */
  haste = 1;
  private live: Actor;
  private readonly spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly palm: [number, number, number] = [0, 0, 0];

  constructor(
    private readonly engine: Engine,
    private readonly world: World,
    private readonly c: Case,
  ) {
    const cast = new Cast(engine, world.kit, isLean(engine.context.quality.tier));
    const twins = [...c.nodes.values()].some((n) => n.kind === "and" || n.loose);
    this.hares = [cast.join("hare"), twins ? cast.join("hare", TEAL, [0.6, 4, 3.2]) : null];
    this.live = this.hares[0];
    for (const pool of c.pools)
      if (pool.id !== c.pool) {
        const kind = kindOf(pool.name);
        this.guests.set(pool.id, [cast.join(kind), cast.join(kind)]);
      }
    const kinds: Kind[] = ["fox", "badger", "bear"];
    for (const { node, at, yaw } of world.clerks) {
      const actor = cast.join(kinds[Math.floor(chance(node, 21) * 3)]!);
      actor.put(at[0], at[1], at[2], yaw);
      actor.size = 1.08;
      this.clerks.push({ node, actor });
    }
  }

  get player(): Actor {
    return this.live;
  }
  get busy(): boolean {
    return this.clock < this.until;
  }
  flies(actor: Actor): boolean {
    return this.flights.some((f) => f.actor === actor);
  }
  private rest(node: string, beside = 0): V3 {
    const p = this.world.plan.places.get(node)!;
    const { x, z } = restOf(p, this.world.blocks.get(node));
    return [x + beside, p.y, z];
  }

  /** Who is whom in a session. */
  private cast(s: Session): void {
    const { by, hares } = this;
    const old = new Map(by);
    by.clear();
    const names = s.split ? Object.keys(s.split.moves) : s.state.tokens.map((t) => t.id);
    names.forEach((id, i) => by.set(id, hares[i] ?? hares[0]));
    this.live = by.get(liveOf(s)) ?? hares[0];
    for (const [pool, actors] of this.guests) {
      const free = new Set(actors);
      const mine = s.state.others.filter((t) => this.c.nodes.get(t.at)!.pool === pool);
      for (const t of mine) {
        const was = old.get(t.id);
        if (was && free.delete(was)) by.set(t.id, was);
      }
      for (const t of mine) {
        if (by.has(t.id)) continue;
        const [actor] = free;
        if (actor) {
          free.delete(actor);
          by.set(t.id, actor);
        }
      }
    }
  }

  /** Everybody to where they are in a session, at once. The live one is put by the player's own walk. */
  reset(s: Session, stone: boolean): void {
    this.walkers = [];
    this.flights = [];
    this.plans = [];
    this.clock = this.until = 0;
    this.cast(s);
    this.settle(s, stone);
  }
  private settle(s: Session, stone: boolean): void {
    const here = new Set(this.by.values());
    for (const actor of [...this.hares, ...[...this.guests.values()].flat()])
      if (actor) {
        actor.visible = here.has(actor);
        actor.stone = false;
        actor.rise = null;
        actor.speed = 0;
      }
    const live = liveOf(s);
    const at = s.state.tokens.find((t) => t.id === live)?.at;
    for (const t of [...s.state.tokens, ...s.state.others]) {
      const actor = this.by.get(t.id);
      if (!actor) continue;
      if (this.c.nodes.get(t.at)!.pool === this.c.pool) actor.stone = stone;
      if (t.id === live) continue;
      const [x, y, z] = this.rest(t.at, t.at === at ? 0.95 : 0);
      if (Math.hypot(actor.x - x, actor.z - z) > 1.4) actor.put(x, y, z);
    }
  }

  /** Shows a beat; `after` is how it ends. The one the player has just led there stands there already. */
  play(
    events: readonly Event[],
    before: Session,
    after: Session,
    walked: boolean,
    done: () => void,
  ): void {
    const { c, world, by } = this;
    this.haste = 1;
    this.clock = 0;
    this.plans = [];
    const live = liveOf(before);
    const standing = new Map<string, string>(
      [...before.state.tokens, ...before.state.others].map((t: Token) => [t.id, t.at]),
    );
    const at = (time: number, run: () => void): void => void this.plans.push({ at: time, run });
    let now = 0;
    let last = 0;
    let who = live;
    /** Changes with every hop of the event list, so each hand is the right one. */
    const palmOf = (id: string) => (): V3 => (by.get(id) ?? this.live).hand(this.palm);
    const zOf = (node: string): number => world.plan.places.get(node)!.z;
    events.forEach((event, i) => {
      switch (event.type) {
        case "walk": {
          who = event.token;
          now = 0;
          if (who === live && walked) break;
          const flow = c.flows.get(event.flow)!;
          const way = world.plan.route(
            flow,
            before.state.targets[flow.id] ?? flow.to,
            standing.get(who)!,
          );
          const life = Math.max(0.8, Math.min(2.4, way.length / 9));
          const next = events
            .slice(i + 1)
            .find((e) => e.type === "arrive" && e.token === event.token);
          const actor = by.get(who);
          if (actor) {
            const points = way.xs.map((x, k): V3 => [x, way.ys[k]!, way.zs[k]!]);
            points[0] = [actor.x, points[0]![1], actor.z];
            if (next?.type === "arrive") points.push(this.rest(next.node));
            this.walkers.push({ actor, way: wayOf(points), t: 0, life });
          }
          now = life;
          break;
        }
        case "arrive": {
          const { node, token } = event;
          who = token;
          at(now, () => {
            this.onSound("arrive", zOf(node));
            const actor = by.get(token);
            const p = world.plan.places.get(node)!;
            if (actor) world.burst(actor.x, p.y + 0.2, actor.z, 7);
            const clerk = this.clerks.find((k) => k.node === node)?.actor;
            if (clerk && token === live) clerk.act("wave");
          });
          break;
        }
        case "gain":
        case "lose": {
          const token = who;
          at(now + 0.12, () => {
            world.show(event, after.state, palmOf(token));
            by.get(token)?.act("take");
            this.onSound(event.type, zOf(event.node));
          });
          last = Math.max(last, now + 0.7);
          break;
        }
        case "message": {
          at(now + 0.1, () => {
            world.show(event, after.state, palmOf(who));
            this.onSound("message", zOf(c.wires.find((w) => w.id === event.wire)!.from));
          });
          now += 1.3;
          break;
        }
        case "signal":
          now = Math.max(now, last) + 0.1;
          at(now, () => {
            world.show(event, after.state, palmOf(live));
            this.onSound("bell", zOf(event.node));
            for (const id of event.heard) by.get(id)?.act("startle");
          });
          now += 0.8;
          break;
        case "snatch": {
          const own = events[i - 1];
          if (!(own && "token" in own && own.token === event.token) && own?.type !== "gain")
            now = Math.max(now, last);
          who = event.token;
          at(now + 0.25, () => {
            const actor = by.get(event.token);
            if (!actor) return;
            this.walkers = this.walkers.filter((w) => w.actor !== actor);
            this.flights.push({
              actor,
              from: [actor.x, actor.y, actor.z],
              to: this.rest(event.to),
              t: 0,
              life: 1.5,
              node: event.to,
            });
            this.onSound("snatch", zOf(event.to));
          });
          now += 1.8;
          break;
        }
        case "split":
          now = Math.max(now, last) + 0.15;
          at(now, () => {
            this.cast(after);
            const [a, b] = this.hares;
            if (b) {
              b.put(a.x + 0.95, a.y, a.z, a.yaw);
              b.visible = true;
              b.act("startle");
            }
            a.act("startle");
            world.burst(a.x + 0.5, a.y + 0.6, a.z, 26);
            this.onSound("split", zOf(event.node));
          });
          now += 0.7;
          break;
        case "join":
          now = Math.max(now, last) + 0.25;
          at(now, () => {
            const { live: from } = this;
            const { x, y, z, yaw } = from;
            this.cast(after);
            this.live.put(x, y, z, yaw);
            const [a, b] = this.hares;
            if (b) b.visible = false;
            a.visible = true;
            a.act("cheer");
            world.burst(x, y + 0.6, z, 26);
            this.onSound("join", zOf(event.node));
          });
          now += 0.7;
          break;
        case "born": {
          at(now, () => {
            this.cast(after);
            const actor = by.get(event.token);
            if (!actor) return;
            const [x, y, z] = this.rest(event.node);
            actor.put(x, y, z);
            actor.visible = true;
            actor.act("startle");
            world.burst(x, y + 0.4, z, 12);
          });
          who = event.token;
          break;
        }
        case "gone": {
          const actor = by.get(event.token);
          at(now + 0.4, () => {
            if (!actor) return;
            actor.visible = false;
            world.burst(actor.x, actor.y + 0.4, actor.z, 12);
          });
          break;
        }
        case "over":
          at(now + 0.2, () => {
            this.live.act(event.good ? "cheer" : "shrug");
            this.onSound(event.good ? "closed" : "wrong", zOf(event.node));
          });
      }
      last = Math.max(last, now);
    });
    this.until = last + 0.05;
    at(this.until, done);
  }

  update(dt: number): void {
    const { engine, world, spot } = this;
    const { position } = engine.camera;
    const fast = dt * this.haste;
    this.clock += fast;
    for (const w of this.walkers) {
      w.t = Math.min(1, w.t + fast / w.life);
      const k = w.t < 1 ? w.t * w.t * (3 - 2 * w.t) : 1;
      spotOn(w.way, k * w.way.length, spot);
      w.actor.put(spot.x, spot.y, spot.z, turnSoft(w.actor.yaw, spot.yaw, 12 * fast));
      w.actor.speed = w.t < 1 ? Math.min(7.5, (6 * w.t * (1 - w.t) * w.way.length) / w.life) : 0;
    }
    if (this.walkers.some((w) => w.t >= 1)) this.walkers = this.walkers.filter((w) => w.t < 1);
    for (const f of this.flights) {
      f.t = Math.min(1, f.t + fast / f.life);
      const { t, from, to, actor } = f;
      const k = t * t * (3 - 2 * t);
      const high = 3.5 + Math.hypot(to[0] - from[0], to[2] - from[2]) * 0.16;
      const x = from[0] + (to[0] - from[0]) * k;
      const y = from[1] + (to[1] - from[1]) * k + Math.sin(Math.PI * t) * high;
      const z = from[2] + (to[2] - from[2]) * k;
      actor.put(x, y, z, actor.yaw + fast * 9 * (1 - t));
      actor.rise = t < 1 ? 3 - 6 * t : null;
      engine.effects.emit(0, x, y + 0.5, z, 0, 0.3, 0, dt * 22);
      engine.effects.emit(1, x, y + 0.7, z, 0, 0.6, 0, dt * 40);
      if (t >= 1) {
        actor.land();
        world.burst(x, y + 0.2, z, 18);
      }
    }
    if (this.flights.some((f) => f.t >= 1)) this.flights = this.flights.filter((f) => f.t < 1);
    // Things that happen now may plan others: the list is taken first.
    for (let i = 0; i < this.plans.length; i++) {
      const plan = this.plans[i]!;
      if (plan.at > this.clock) continue;
      this.plans.splice(i--, 1);
      plan.run();
    }
    const { live } = this;
    for (const { actor } of this.clerks) {
      const far = Math.hypot(actor.x - live.x, actor.z - live.z);
      actor.look = far < 9 ? live : null;
    }
    const see = (actor: Actor): boolean => {
      const far = Math.hypot(
        actor.x - position[0]!,
        actor.y - position[1]!,
        actor.z - position[2]!,
      );
      return actor.update(dt, far);
    };
    for (const { actor } of this.clerks) {
      actor.visible = Math.hypot(actor.x - position[0]!, actor.z - position[2]!) < 70;
      see(actor);
    }
    for (const actor of this.hares) if (actor && see(actor)) this.step(actor);
    for (const actors of this.guests.values()) for (const actor of actors) see(actor);
  }
  private step(actor: Actor): void {
    this.engine.effects.emit(0, actor.x, actor.y + 0.05, actor.z, 0, 0.25, 0, 0.7);
    if (actor === this.live) this.onSound("step", 0);
  }
}

export function turnSoft(from: number, to: number, k: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, k);
}
export type { State };
