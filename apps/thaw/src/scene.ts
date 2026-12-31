/** Everything one sees, from the world and nothing else. */
import { type Engine, LIGHT_FLOATS, LightKind, setLight } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import type { ThawSim } from "./core/sim";
import { EMBER } from "./core/tuning";
import type { Foe, Happening } from "./core/world";
import { createBear, type Bear } from "./look/bear";
import { createBody, type Who } from "./look/body";
import { createDay } from "./look/day";
import { Kit, Model } from "./look/kit";
import { Person, type Shape, shapeOf } from "./look/people";
import { type Built, buildSet, type Lamp } from "./look/set";
import { FOLLOWS, LEADS } from "./look/rig";
import { lathe, TAU } from "./look/shapes";
import { createStuff } from "./look/stuff";
import { Things } from "./look/things";

const { sin, cos, max, min, exp, abs } = Math;
/** Who stands in the ice, guest by guest. */
export const GUEST_LOOKS: readonly Who[] = ["cook", "lady", "man", "cook", "man", "lady", "man", "lady", "man", "cook", "lady"]; // prettier-ignore
/** Places in the ballroom, and which way he looks. */
const PAIRS = [[8, -5.4, 1.3], [16.5, -6.4, 0.4], [30, -5.2, 2.2], [44, -6, 1], [54, -5.2, -0.9]] as const; // prettier-ignore
/** Pieces of light that a hall may have at once. */
const LAMPS = 124;
/** Before them those that go with her: the ember, the sky on her, the ember in the ice below, a wash on what is behind her. */
const OWN = 4;
interface Guest {
  who: number;
  at: number;
  person: Person;
  /** Seconds since the ice let go. */
  free: number;
  x: number;
  y: number;
}
export interface Scene {
  /** Builds the hall that the sim's world is in. */
  enter(): Promise<void>;
  show(event: Happening): void;
  update(dt: number, time: number): void;
  /** Eskil is out of the ice. */
  readonly brother: { free: number };
  /** Colour of the light in the lantern. */
  tint: readonly [number, number, number];
}
export async function createScene(engine: Engine, sim: ThawSim, texels?: number): Promise<Scene> {
  const { lights, effects } = engine;
  const kit = new Kit(engine, texels);
  const stuff = createStuff(kit);
  const day = createDay(engine);
  const shapes = new Map<Who, Shape>();
  const plans: [Who, number][] = [["sunniva", 1], ["eskil", 1], ["pike", 2], ["page", 2], ["porter", 2], ["master", 1], ["skater", 1], ["host", 1], ["lady", 6], ["man", 6], ["cook", 2]]; // prettier-ignore
  for (const [who, count] of plans) {
    const plan = await inTurn(() => createBody(engine, kit, stuff, who));
    shapes.set(who, await inTurn(() => shapeOf(kit, plan, count)));
  }
  const crowd = new Map<Who, Person[]>();
  for (const [who, count] of plans) {
    crowd.set(
      who,
      Array.from({ length: count }, () => new Person(engine, kit, shapes.get(who)!)),
    );
    await breathe();
  }
  const heroine = crowd.get("sunniva")![0]!;
  const eskil = crowd.get("eskil")![0]!;
  // The ember itself, and flames that follow it.
  const emberModel = new Model();
  lathe(emberModel.flat(stuff.ember), [[-0.232, 0], [-0.215, 0.026], [-0.19, 0.03], [-0.17, 0]], 7, (p) => p); // prettier-ignore
  const flameModel = new Model();
  lathe(flameModel.round(stuff.flame), [[-0.185, 0.0], [-0.165, 0.017], [-0.14, 0.012], [-0.105, 0]], 7, (p) => p); // prettier-ignore
  const ember = kit.mover(emberModel, 1, false);
  const flame = kit.mover(flameModel, 1, false);
  const bear: Bear = createBear(kit, stuff);
  let built: Built | null = null;
  let things: Things | null = null;
  let lamps: Lamp[] = [];
  let guests: Guest[] = [];
  let actors: { foe: Foe; person: Person | null; gone: number }[] = [];
  let breathing = 0;
  let [dripping, dropped] = [0, 0];
  const brother = { free: 0 };
  let zat = -1;
  let glow = 1;

  const lampModel = [LightKind.point] as const;
  const enter = async (): Promise<void> => {
    const { world } = sim;
    const { hall } = world;
    kit.open();
    for (const list of crowd.values()) for (const p of list) if (p !== heroine) p.hide();
    bear.hide();
    lights.count = 0;
    lights.data.fill(0);
    let result: Built | null = null;
    const steps = buildSet(kit, stuff, hall);
    for (;;) {
      const step = steps.next();
      if (step.done) {
        result = step.value;
        break;
      }
      await breathe();
    }
    built = result;
    things = new Things(engine, kit, stuff, world);
    kit.close();
    await breathe();
    lamps = [...things.lamps, ...built.lamps].slice(0, LAMPS);
    for (const [i, l] of lamps.entries()) setLight(lights, i + OWN, { kind: lampModel[0], position: [l.x, l.y, l.z], direction: [0, -1, 0], color: [...l.colour], range: l.range }); // prettier-ignore
    setLight(lights, 0, { kind: LightKind.point, position: [0, 0, 0], direction: [0, -1, 0], color: [0, 0, 0], range: 8, castsShadow: true }); // prettier-ignore
    setLight(lights, 1, { kind: LightKind.point, position: [0, 0, 0], direction: [0, -1, 0], color: [0, 0, 0], range: 5 }); // prettier-ignore
    for (const [slot, range] of [[2, 4.6], [3, 8.5]] as const) setLight(lights, slot, { kind: LightKind.point, position: [0, 0, 0], direction: [0, -1, 0], color: [0, 0, 0], range }); // prettier-ignore
    const n = min(6, Math.ceil(hall.w / 18));
    const open = built.air.open === true;
    engine.setReflectionProbes(Array.from({ length: n }, (_, i) => {
      const [a, b] = [(hall.w * i) / n, (hall.w * (i + 1)) / n];
      return { position: [(a + b) / 2, min(hall.h - 3, 7), 0.4] as [number, number, number], min: [a - 1, -2, -11] as [number, number, number], max: [b + 1, hall.h + 4, 4] as [number, number, number] };
    })); // prettier-ignore
    engine.setLightVolume(
      open ? null : { min: [-3, 0, -10], max: [hall.w + 3, hall.h + 2, 2], smallest: 0.03 },
    );
    engine.setMirror(built.mirror === null || kit.lean ? null : { height: built.mirror, min: [-9, -10], max: [hall.w + 9, 1.3] }); // prettier-ignore
    day.update(world.minute, built.air, true);
    // Who is there.
    const used = new Map<Who, number>();
    const take = (who: Who): Person => {
      const k = used.get(who) ?? 0;
      used.set(who, k + 1);
      const p = crowd.get(who)![k];
      if (!p) throw new Error(`too many of ${who}`);
      p.motion.jump();
      return p;
    };
    guests = [];
    actors = [];
    zat = -1;
    brother.free = 0;
    for (const [i, t] of hall.things.entries()) {
      if (t.spec.kind === "guest") {
        const free = (world.run.guests & (1 << t.spec.who)) !== 0 ? 99 : 0;
        guests.push({ who: t.spec.who, at: i, person: take(GUEST_LOOKS[t.spec.who] ?? "man"), free, x: t.x + 0.5, y: t.y }); // prettier-ignore
      }
      if (t.spec.kind === "eskil") zat = i;
    }
    for (const foe of world.foes) actors.push({ foe, person: foe.kind === "bear" ? null : take(foe.kind), gone: foe.doing === "gone" ? 9 : 0 }); // prettier-ignore
    // Those who danced when the frost came.
    if (hall.id === "ball")
      for (const [i, [x, z, a]] of PAIRS.entries()) {
        const [dx, dz] = [sin(a) * 0.29, cos(a) * 0.29];
        take(i % 2 ? "cook" : "man").statue(LEADS, x - dx, 3, z - dz, a);
        take("lady").statue(FOLLOWS, x + dx, 3, z + dz, a + Math.PI);
      }
    heroine.motion.jump();
    await kit.ready;
    engine.lens.cut = true;
  };

  const light = (
    slot: number,
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
  ): void => {
    // prettier-ignore
    const o = slot * LIGHT_FLOATS;
    const { data } = lights;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 4] = r;
    data[o + 5] = g;
    data[o + 6] = b;
  };
  const splinter = (x: number, y: number, w: number, h: number, count: number, wild = 1): void => {
    things?.burst(x, y, w, h, count, wild);
    for (let i = 0; i < 10; i++) effects.emit(2, x + (i / 10 - 0.5) * w, y, 0.4, (i % 3) - 1, 1 + (i % 4), 0.6, 2); // prettier-ignore
    effects.emit(0, x, y, 0.3, 0, 0.4, 0.3, 3);
  };

  await enter();
  const scene: Scene = {
    tint: [1.5, 0.66, 0.2],
    enter,
    brother,
    show(e) {
      const { x, y, n } = e;
      const { world } = sim;
      switch (e.what) {
        case "break":
          splinter(x, y, 1, 0.2, 9, 0.6);
          break;
        case "shatter":
          splinter(x, y + 0.2, 0.4, 0.4, 7);
          break;
        case "melted": {
          const t = world.hall.things[n]!;
          splinter(x, y, t.w, t.h, 5, 0.4);
          for (let i = 0; i < 14; i++) effects.emit(2, t.x + (t.w * i) / 14, t.y + t.h * 0.5, 0.8, 0, 0.6, 0.6, 3); // prettier-ignore
          break;
        }
        case "guest":
        case "eskil":
        case "spare":
          splinter(x, y + 1, 1, 2, 12, 0.5);
          for (let i = 0; i < 16; i++) effects.emit(1, x, y + 0.2 + i * 0.12, 0.3, sin(i) * 0.8, 0.9, 0.5, 2); // prettier-ignore
          break;
        case "felled":
          splinter(x, y + 0.9, 0.8, 1.8, 34, 1.3);
          break;
        case "wound":
          splinter(x, y, 0.3, 0.3, 5);
          break;
        case "clash":
        case "ward":
          for (let i = 0; i < 9; i++) effects.emit(1, x, y, 0.35, sin(i * 2.4) * 2.6, cos(i * 2.4) * 2 + 1, 1, 1.4); // prettier-ignore
          break;
        case "disarm":
          splinter(x, y + 1.2, 0.5, 0.5, 12);
          break;
        case "splash":
          for (let i = 0; i < 12; i++) effects.emit(2, x + (i / 12 - 0.5) * 0.8, y, 0.3, (i / 6 - 1) * 1.4, 2 + 2 * n, 0.5, 3); // prettier-ignore
          break;
        case "land":
        case "hard":
        case "skid":
          for (let i = 0; i < 6; i++) effects.emit(0, x + (i / 5 - 0.5) * 0.6, y + 0.05, 0.2, (i / 2.5 - 1) * 0.7, 0.2, 0.2, e.what === "land" ? n * 0.6 : 1); // prettier-ignore
          break;
        case "slam":
          for (let i = 0; i < 6; i++) effects.emit(0, x + (i / 5 - 0.5) * 1.2, y + 0.05, 0.6, (i / 2.5 - 1) * 1.6, 0.2, 0.4, 0.5); // prettier-ignore
          break;
        case "brazier":
        case "back":
          for (let i = 0; i < 10; i++) effects.emit(1, x, y + 1, -0.6, sin(i * 2.1) * 0.7, 1.6, cos(i * 2.1) * 0.5, 2); // prettier-ignore
          break;
      }
    },
    update(dt, time) {
      if (!built || !things) return;
      const { world, at } = sim;
      const { hero, run } = world;
      day.update(world.minute, built.air);
      things.update(dt, time);
      for (const w of built.wheels) {
        const a =
          w.after !== undefined
            ? max(0, world.minute - w.after) * 60 * w.speed * TAU
            : w.hour
              ? (-world.minute / 60) * TAU * w.hour
              : w.swing
                ? sin(time * w.speed * TAU) * w.swing
                : time * w.speed * TAU;
        kit.put(w.slot, w.x, w.y, w.z, 0, 0, a);
      }
      // The heroine.
      const armed = world.against >= 0 && world.foes[world.against]!.doing !== "kneel";
      heroine.motion.hero(hero, at.x, at.y, dt, armed);
      const own = hero.state === "lost" && world.cause === "fall" && hero.y < -1.5;
      if (own) heroine.hide();
      else heroine.draw(at.x, at.y);
      const l = heroine.rig.lantern;
      const burn = max(run.ember, 0.05);
      const melting = hero.state === "melt" || hero.aim < -1;
      glow += ((melting ? 1.7 : 1) - glow) * (1 - exp(-7 * dt));
      const flick = 1 + 0.07 * sin(time * 11) + 0.05 * sin(time * 17.3) + 0.04 * sin(time * 29);
      const size = (0.45 + 0.75 * burn) * flick;
      if (own) {
        kit.hide(ember);
        kit.hide(flame);
      } else {
        kit.put(ember, l[12]!, l[13]!, l[14]!);
        // The flame grows from the middle of the lantern.
        kit.put(
          flame,
          l[12]!,
          l[13]! + 0.185 * (size * glow - 1),
          l[14]!,
          time * 3,
          0,
          0,
          1,
          size * glow,
          1,
        );
      }
      const strong = (run.ember > EMBER.spark ? 1.6 + 6.5 * Math.sqrt(burn) : 0.8) * flick * glow * (0.55 + 0.45 * day.lamps); // prettier-ignore
      light(
        0,
        l[12]!,
        l[13]! - 0.1,
        l[14]! + 0.35,
        strong * scene.tint[0],
        strong * scene.tint[1],
        strong * scene.tint[2],
      );
      // A little of the sky on her, so that she stands out from everything behind.
      const rim = 0.7 + 0.5 * day.night;
      light(1, at.x - hero.dir * 1.6, at.y + 2.5, 2.2, rim * 0.6, rim * 0.95, rim * 1.5);
      // Ice carries light: the ember shines in the blocks below her, and what is behind her is a little brighter than she is dark.
      const deep = 0.42 * strong;
      light(2, l[12]!, at.y - 0.75, 2.15, deep * scene.tint[0], deep * scene.tint[1], deep * scene.tint[2]); // prettier-ignore
      const { wash } = day;
      light(3, at.x + hero.dir * 0.8, at.y + 2.2, -5.4, wash[0], wash[1], wash[2]);
      if (melting && hero.aim !== -1) {
        effects.emit(0, l[12]! + hero.dir * 0.4, l[13]!, l[14]! + 0.1, 0, 0.8, 0.2, dt * 9);
        effects.emit(2, l[12]! + hero.dir * 0.5, l[13]!, l[14]!, 0, -0.6, 0.2, dt * 26);
        effects.emit(1, l[12]!, l[13]!, l[14]!, hero.dir * 0.6, 0.5, 0.1, dt * 9);
      }
      // Breath in the cold.
      breathing -= dt * (abs(hero.vx) > 2 ? 2.2 : 1);
      if (breathing < 0 && !own && hero.state !== "swim") {
        breathing = 2.8;
        const y = at.y + (hero.state === "crouch" || hero.state === "crawl" ? 0.8 : 1.5);
        effects.emit(0, at.x + hero.dir * 0.22, y, 0.1, hero.dir * 0.5, 0.12, 0.1, 0.7 + day.night);
      }
      // It drips, more by the minute: a drop here, a drop there, and its splash.
      dripping += dt * day.melt * 0.35 * built.drips.length;
      while (dripping > 1) {
        dripping--;
        const d = built.drips[(dropped += 7919) % built.drips.length]!;
        if (abs(d[0] - at.x) > 11) continue;
        effects.emit(2, d[0], d[1], d[2], 0, -0.4, 0, 2);
      }
      // Lamps burn low by day.
      for (let i = 0; i < lamps.length; i++) {
        const p = lamps[i]!;
        const k = (p.always ? 0.55 + 0.45 * day.lamps : day.lamps) * (1 + (p.flicker ?? 0) * (sin(time * 9 + i * 2.1) + sin(time * 14.7 + i))); // prettier-ignore
        light(i + OWN, p.x, p.y, p.z, p.colour[0] * k, p.colour[1] * k, p.colour[2] * k);
      }
      // Guards.
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i]!;
        const f = a.foe;
        if (f.kind === "bear") {
          bear.update(f, at.foes[i]!, dt, time, world.about(f), world.pr[f.at]!);
          continue;
        }
        const p = a.person!;
        if (f.doing === "gone") a.gone += dt;
        else a.gone = 0;
        // The Host, spared, goes by himself; others are pieces of ice at once.
        if (
          (!world.about(f) && f.kind !== "host") ||
          (f.doing === "gone" && (f.kind !== "host" || a.gone > 9))
        ) {
          // prettier-ignore
          p.hide();
          continue;
        }
        p.motion.foe(f.kind, f, at.foes[i]!, f.y, dt);
        p.draw(at.foes[i]!, f.y);
        if (f.armed && f.doing === "wind") {
          const k = f.t / max(1, f.long);
          if (k > 0.6) effects.emit(1, p.rig.tool[12]!, p.rig.tool[13]! + 0.4, p.rig.tool[14]!, 0, 0.6, 0.2, dt * 14); // prettier-ignore
        }
      }
      // Guests: still in the ice, then free: a bow, and away to the back.
      for (const g of guests) {
        const free = (run.guests & (1 << g.who)) !== 0;
        if (free) g.free += dt;
        if (g.free > 7) {
          g.person.hide();
          continue;
        }
        const p = g.person;
        const walks = g.free > 2.6;
        const t = max(0, g.free - 2.6);
        statue.state = !free ? "stand" : g.free < 0.9 ? "hurt" : g.free < 1.6 ? "crouch" : walks ? "leave" : "stand"; // prettier-ignore
        statue.t = 60;
        statue.dir = g.x > 0 ? -1 : 1;
        const x = g.x + t * 0.35;
        p.motion.hero(statue, free ? x : g.x, g.y, free ? dt : 0.0001, false);
        if (walks) p.motion.yaw = Math.PI * 0.96;
        else if (!free) p.motion.yaw = 0.35 + (g.who % 3) * 0.2 - 0.3;
        p.draw(x, g.y, 1, free ? -0.75 - t * 0.9 : -0.75);
      }
      if (zat >= 0) {
        const t = world.hall.things[zat]!;
        const free = world.left === zat;
        if (free) brother.free += dt;
        const k = brother.free;
        statue.state = !free ? "stand" : k < 1.2 ? "hurt" : k < 2.6 ? "crouch" : "stand";
        statue.t = 60;
        statue.dir = -1;
        eskil.motion.hero(statue, t.x + 1, t.y, dt, false);
        if (!free) eskil.motion.yaw = -0.35;
        // In the ice he floats, a little above the ground.
        const up = free ? max(0, 0.9 - k * 1.6) : 0.9;
        eskil.draw(t.x + 1, t.y + up, 1, -0.75 * (free ? max(0, 1 - k * 0.5) : 1));
      }
      kit.flush();
    },
  };
  return scene;
}
/** Somebody who only stands there, in the shape of the figure's state. */
const statue = { state: "stand" as import("./core/world").State, t: 60, vx: 0, vy: 0, dir: 1, way: 0, toX: 0, toY: 0, fromX: 0, fromY: 0 }; // prettier-ignore
