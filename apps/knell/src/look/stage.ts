/** Who is seen: hands bodies to the foes that are near, and lets sparks fly where something happened. */
import type { Engine } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import type { Foe } from "../core/foe";
import type { KnellSim } from "../core/sim";
import { VISITS } from "../core/map";
import type { Kind } from "../core/tuning";
import type { Happening, World } from "../core/world";
import { Actor, FounderActor, foePose, lerp, lerpAngle } from "./actors";
import { createBody, type Who } from "./body";
import { Cantor, type Creature, Merrow, SMALL } from "./creatures";
import type { Kit } from "./kit";
import { smooth, STANCES } from "./moves";
import { B, mixPose, P } from "./rig";
import type { Signs } from "./signs";
import type { Stuff } from "./stuff";

const { hypot, sin, cos, min, random } = Math;
/** How many of each can be near at once. */
const PEOPLE = { verger: 4, sexton: 2, wader: 3, canon: 3, precentor: 2, osmund: 1, prime: 1, compline: 1, ashlar: 1 } as const; // prettier-ignore
const BEASTS = { choirling: 7, buoy: 2, sally: 3, hound: 4, stray: 1 } as const;
type Person = keyof typeof PEOPLE;
/** Metres; foes farther off are in the fog. */
const FAR = 62;
/** How heavy: slower to strike, longer to come back. */
const HEAVY: Partial<Record<Person, number>> = { sexton: 1.35, osmund: 1.5, canon: 1.1 };
const LONG: Partial<Record<Person, number>> = { wader: 2.1, sexton: 1.35, osmund: 1.3 };

class Played implements Creature {
  readonly bell = new Float32Array(3);
  constructor(
    readonly actor: Actor,
    private readonly kind: Person,
  ) {}
  hide(): void {
    this.actor.hide();
  }
  show(w: World, f: Foe, alpha: number, dt: number, time: number): void {
    const { actor, kind } = this;
    const heavy = HEAVY[kind] ?? 1;
    const { rate, spin } = foePose(actor.want, f, alpha, time, heavy);
    const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
    const yaw = lerpAngle(f.pyaw, f.yaw, alpha) + spin;
    if (kind === "canon" && f.up) {
      // The shield is up while it waits and until it strikes.
      const low = f.doing === "hushed" || f.doing === "reel" || f.doing === "sleep" ? 1 : f.doing === "wind" ? smooth((14 - f.left) / 8) : f.doing === "strike" || f.doing === "rest" ? 1 : 0; // prettier-ignore
      const { want } = actor;
      want[P.free] = 1;
      want[P.leftX] = lerp(0.1, 0.5, low);
      want[P.leftY] = lerp(-0.12, -0.35, low);
      want[P.leftZ] = lerp(0.46, 0.05, low);
    }
    const planted = f.doing === "fall" || (f.doing === "strike" && f.now?.pose === "sweep");
    actor.show(w.freeze > 0 ? dt * 0.05 : dt, x, f.y, z, yaw, rate, 1.5 * (LONG[kind] ?? 1), 0.1, actor.plan.size, planted); // prettier-ignore
    const { on, at } = actor.plan.bell;
    actor.where(on === "tool" ? -1 : B[on], at[0], at[1], at[2], this.bell);
  }
}
export interface Stage {
  readonly founder: FounderActor;
  update(dt: number, time: number): void;
  show(e: Happening): void;
  /** Where the bell of a foe is just now, if it is seen. */
  bellOf(f: Foe): Float32Array | null;
}
export async function createStage(
  engine: Engine,
  kit: Kit,
  s: Stuff,
  sim: KnellSim,
  signs: Signs,
): Promise<Stage> {
  const pools = new Map<Kind, { one: Creature; plays: Foe | null }[]>();
  const founder = new FounderActor(engine, kit, s, createBody(engine, kit, s, "founder"));
  const people = async (who: Who, count: number): Promise<Actor[]> => {
    const plan = createBody(engine, kit, s, who);
    await breathe();
    const actors: Actor[] = [];
    for (let i = 0; i < count; i++) actors.push(new Actor(engine, kit, plan, actors[0]));
    for (const { model, on } of plan.rigid) {
      const first = kit.mover(model, count);
      actors.forEach((a, i) => a.carry(first + i, on === "tool" ? -1 : B[on]));
    }
    return actors;
  };
  const sizes = new Map<Kind, number>();
  for (const kind of Object.keys(PEOPLE) as Person[]) {
    const actors = await people(kind, PEOPLE[kind]);
    pools.set(
      kind,
      actors.map((a) => ({ one: new Played(a, kind), plays: null })),
    );
    sizes.set(kind, actors[0]!.plan.bell.size * actors[0]!.plan.size);
    await breathe();
  }
  for (const kind of Object.keys(BEASTS) as (keyof typeof BEASTS)[]) {
    const next = SMALL[kind](kit, s, BEASTS[kind]);
    pools.set(
      kind,
      Array.from({ length: BEASTS[kind] }, () => ({ one: next(), plays: null })),
    );
    sizes.set(kind, { choirling: 0.24, buoy: 0.3, sally: 0.36, hound: 0.2, stray: 0.28 }[kind]);
  }
  await breathe();
  pools.set("merrow", [{ one: new Merrow(engine, kit, s), plays: null }]);
  sizes.set("merrow", 0.5);
  pools.set("cantor", [{ one: new Cantor(engine, kit, s), plays: null }]);
  sizes.set("cantor", 0.6);
  await breathe();
  const pell = (await people("pell", 1))[0]!;
  let pellTurn = 0;
  const { effects } = engine;
  const near: Foe[] = [];
  let world: World | null = null;
  const spark = (x: number, y: number, z: number, n: number, speed: number, up = 1): void => {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283;
      const v = speed * (0.4 + random() * 0.8);
      effects.emit(1, x, y, z, sin(a) * v, (random() * 1.1 + 0.1) * v * up, cos(a) * v, 1);
    }
  };
  const drops = (x: number, y: number, z: number, n: number, speed: number, up = 1): void => {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283;
      const v = speed * (0.3 + random() * 0.8);
      effects.emit(
        2,
        x + sin(a) * 0.3,
        y,
        z + cos(a) * 0.3,
        sin(a) * v,
        (0.5 + random()) * v * up,
        cos(a) * v,
        1,
      );
    }
  };
  const smoke = (x: number, y: number, z: number, n: number, speed: number): void => {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283;
      effects.emit(0, x, y, z, sin(a) * speed, 0.3 + random() * 0.7, cos(a) * speed, 0.6);
    }
  };
  return {
    founder,
    bellOf(f) {
      for (const p of pools.get(f.kind)!) if (p.plays === f) return p.one.bell;
      return null;
    },
    show(e) {
      const { x, y, z, n, what, foe } = e;
      if (what === "hit") spark(x, y, z, 5 + n * 5, 3.2 + n);
      else if (what === "knell") {
        spark(x, y, z, 34, 6.5);
        signs.burst(1, x, y, z, 4);
      } else if (what === "clang") spark(x, y, z, 16, 4.5);
      else if (what === "still" || what === "back") {
        spark(x, y, z, 22, 5);
        signs.burst(0, x, y, z, 2.4);
      } else if (what === "hush") {
        signs.burst(1, x, (foe?.y ?? y) + 0.1, z, foe?.row.boss ? 7 : 4);
        spark(x, y, z, 18, 4);
      } else if (what === "tone") signs.burst(2, x, y - 0.5, z, n + 1);
      else if (what === "bell") {
        signs.burst(2, x, y + 0.3, z, 10);
        spark(x, y + 0.7, z, 20, 4);
      } else if (what === "call") signs.burst(2, x, y - 1, z, 9);
      else if (what === "boom") {
        const floor = y + 0.05;
        const wide = Math.abs(n);
        smoke(x, floor, z, 3 + wide * 3, 1 + wide * 0.8);
        drops(x, floor, z, 5 + wide * 7, 2.2 + wide * 0.7);
      } else if (what === "wave") smoke(x, y + 0.1, z, 10, 3);
      else if (what === "hurt") spark(x, y, z, 8, 3);
      else if (what === "ward") {
        signs.burst(0, x, y, z, 1.8);
        spark(x, y, z, 18, 4);
      } else if (what === "splash") drops(x, y, z, n ? 40 : 7, n ? 5 : 2);
      else if (what === "surface") drops(x, y - 0.5, z, 70, 6.5, 1.4);
      else if (what === "dodge" || what === "step")
        drops(x, y + 0.05, z, what === "step" ? 2 : 7, what === "step" ? 0.8 : 1.6);
      else if (what === "foedown") {
        spark(x, y, z, foe?.row.boss ? 90 : 20, foe?.row.boss ? 7 : 3.5);
        smoke(x, y - 0.6, z, 7, 0.8);
      } else if (what === "phase") {
        signs.burst(1, x, y, z, 9);
        smoke(x, y - 0.8, z, 14, 3);
      } else if (what === "door") {
        smoke(x, y - 0.8, z, n === 2 ? 26 : 8, n === 2 ? 2 : 0.7);
        if (n === 2) drops(x, y, z, 20, 3);
      } else if (what === "lit" || what === "take" || what === "name")
        spark(x, y + 0.6, z, what === "lit" ? 40 : 16, 3, 1.5);
      else if (what === "drink") signs.burst(2, x, y + 0.2, z, 1.6);
      else if (what === "charged") {
        spark(x, y + 2, z, 8, 2);
        signs.burst(2, x, y + 0.1, z, 1.7);
      } else if (what === "wake") signs.burst(2, x, y + 0.1, z, 3);
    },
    update(dt, time) {
      const { world: w, alpha } = sim;
      if (w !== world) {
        world = w;
        for (const list of pools.values())
          for (const p of list) {
            p.plays = null;
            p.one.hide();
          }
        founder.actor.cut();
      }
      founder.update(w, alpha, dt, time);
      // The nearest get a body, and keep it as long as they are near.
      for (const [kind, list] of pools) {
        near.length = 0;
        for (const f of w.foes)
          if (f.kind === kind && f.doing !== "gone" && hypot(f.x - w.x, f.z - w.z) < FAR)
            near.push(f);
        // More than there are bodies: the farthest go without.
        while (near.length > list.length) {
          let worst = 0;
          for (let i = 1; i < near.length; i++) {
            const [p, q] = [near[i]!, near[worst]!];
            if (hypot(p.x - w.x, p.z - w.z) > hypot(q.x - w.x, q.z - w.z)) worst = i;
          }
          near[worst] = near.at(-1)!;
          near.pop();
        }
        for (const p of list)
          if (p.plays && !near.includes(p.plays)) {
            p.plays = null;
            p.one.hide();
          }
        for (const f of near) {
          let place = list.find((p) => p.plays === f);
          if (!place) {
            place = list.find((p) => !p.plays)!;
            place.plays = f;
            place.one.hide();
          }
          place.one.show(w, f, alpha, dt, time);
          signs.toll(f, place.one.bell, sizes.get(kind)!);
        }
      }
      // Pell, where Pell is just now.
      const visit = VISITS.findIndex((_, i) => w.isHere(i));
      if (visit < 0 || w.mode !== "story") pell.hide();
      else {
        const v = VISITS[visit]!;
        const { want } = pell;
        foePose(want, IDLE, 1, time, 1);
        want[P.gripX] = -0.36;
        want[P.gripY] = -0.24;
        want[P.gripZ] = 0.24;
        want[P.aimX] = -0.05;
        want[P.aimY] = 1;
        want[P.aimZ] = 0.05;
        want[P.free] = 1;
        want[P.leftX] = 0.27;
        want[P.leftY] = -0.52;
        want[P.leftZ] = 0.1;
        const far = hypot(w.x - v.x, w.z - v.z);
        const to = far < 5 ? Math.atan2(w.x - v.x, w.z - v.z) : v.yaw;
        pellTurn = lerpAngle(pellTurn, to, min(1, dt * 3));
        want[P.headPitch] = 0.04 * sin(time * 0.8);
        if (w.near?.kind === "visit" && w.act === "use") mixPose(want, STANCES.reach, 0.4);
        pell.show(dt, v.x, w.floor(v.x, v.z), v.z, pellTurn, 6, 1.4, 0.1);
      }
    },
  };
}
const IDLE = { doing: "come", id: 3, now: null, t: 0, pace: 1, hit: 0, up: true } as unknown as Foe;
