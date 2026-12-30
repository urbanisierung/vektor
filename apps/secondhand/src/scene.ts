/** Everything one sees, from the world and nothing else. */
import { addLight, BEAM_FLOATS, type Engine, LIGHT_FLOATS, LightKind, MAX_BEAMS } from "@vektor/engine"; // prettier-ignore
import { breathe, inTurn } from "@vektor/shell";
import type { NightSim } from "./core/sim";
import { ARMS, DASH, FOES, HAND, type KeeperName, KEEPERS, KINDS, type Weapon, WEAPONS } from "./core/tuning"; // prettier-ignore
import { type Happening, MAX_SELVES, Shot } from "./core/world";
import { bigHand, GATE_HIGH, gateLight, hourHand, placeClock, tongue, wheel } from "./look/clock";
import { Kit, Pool, rgb } from "./look/kit";
import { beast, COLOURS, ice, key, lamp, living, shade, shots } from "./look/shapes";

const TAU = Math.PI * 2;
/** Lines and rings that glow for a moment. */
const FLASHES = 72;
interface Flash {
  kind: 0 | 1;
  x: number;
  y: number;
  tx: number;
  ty: number;
  high: number;
  radius: number;
  wide: number;
  r: number;
  g: number;
  b: number;
  age: number;
  life: number;
}
/** Lamps that flare up with blasts. */
const FLARES = 8;
/** Foes look larger than they are to the rules: one sees them from far above. */
const GROWN = 1.35;
/** Pieces of a ring. */
const ROUND = 18;

export interface Scene {
  show(event: Happening): void;
  update(dt: number, time: number): void;
  /** Where on the clock something is, in the picture: 0..1 across and down. */
  keeper: KeeperName;
}
const colours = Object.fromEntries(WEAPONS.map((w) => [w, rgb(COLOURS[w])])) as unknown as Record<
  Weapon,
  [number, number, number]
>;

export async function createScene(engine: Engine, sim: NightSim, texels?: number): Promise<Scene> {
  const { environment, lights, beams, effects } = engine;
  const kit = new Kit(engine, texels);
  environment.sun = { direction: [-0.46, 0.76, -0.46], color: [0.75, 0.98, 1.6] };
  environment.sky = 0.3;
  environment.night = 1;
  environment.lamps = 1;
  environment.clouds = 0.25;
  environment.fogDensity = 0.002;
  environment.fogColor = [0.01, 0.015, 0.035];
  environment.exposure = 1.0;

  await inTurn(() => placeClock(kit));
  const wheels: { slot: number; x: number; y: number; z: number; speed: number }[] = [];
  for (const [r, teeth, x, y, z, speed] of [
    [9, 52, -13, -5, -9, 0.05],
    [6, 34, 4.6, -6.5, -15, -0.075],
    [7.5, 44, 17, -7, 2, 0.06],
    [5, 28, -16, -4.5, 6.5, -0.09],
    [8, 46, 5, -9, 14, 0.045],
  ] as const) {
    await breathe();
    wheels.push({ slot: kit.mover(wheel(kit, r, teeth), 1, false), x, y, z, speed });
  }
  const hour = await inTurn(() => kit.mover(hourHand(kit)));
  const hand = await inTurn(() => kit.mover(bigHand(kit)));
  const open = new Pool(kit, gateLight(kit, 0xff3a2a, 8), 12, false);
  const next = new Pool(kit, gateLight(kit, 0xffa03a, 7), 2, false);
  const still = new Pool(kit, gateLight(kit, 0x2a4a8a, 0.6), 12, false);
  const flame = kit.mover(tongue(kit), 3, false);
  const people = {} as Record<KeeperName, number>;
  for (const k of Object.keys(KEEPERS) as KeeperName[]) {
    await breathe();
    people[k] = kit.mover(living(kit, k));
  }
  await breathe();
  const shades = new Pool(kit, shade(kit), MAX_SELVES);
  const keys = new Pool(kit, key(kit), MAX_SELVES, false);
  const lamps = {} as Record<Weapon, Pool>;
  for (const w of WEAPONS) lamps[w] = new Pool(kit, lamp(kit, COLOURS[w]), MAX_SELVES, false);
  const beasts: { body: Pool; wings: Pool | null; high: number }[] = [];
  for (const kind of KINDS) {
    await breathe();
    const b = beast(kit, kind);
    // Of the many small ones only the bodies throw a shadow.
    beasts.push({
      body: new Pool(kit, b.body, b.most),
      wings: b.wings ? new Pool(kit, b.wings, b.most, kind !== "moth") : null,
      high: b.high,
    });
  }
  const cold = new Pool(kit, ice(kit), 90, false);
  await breathe();
  const models = shots(kit);
  const pools: Pool[] = [];
  pools[Shot.needle] = new Pool(kit, models.needle, 140, false);
  pools[Shot.note] = new Pool(kit, models.note, 60, false);
  pools[Shot.weight] = new Pool(kit, models.weight, 30);
  pools[Shot.trap] = new Pool(kit, models.trap, 120, false);
  pools[Shot.splinter] = new Pool(kit, models.splinter, 90, false);
  pools[Shot.spit] = new Pool(kit, models.spit, 60, false);
  await kit.ready;

  const point = (x: number, y: number, z: number, range: number, noAir = false): number =>
    addLight(lights, { kind: LightKind.point, position: [x, y, z], direction: [0, 1, 0], color: [0, 0, 0], range, noAir }) * LIGHT_FLOATS; // prettier-ignore
  const fire = point(0, 1.75, 0, 17);
  // The lamp that hangs over the whole clock, so that one sees who comes.
  addLight(lights, {
    kind: LightKind.spot,
    position: [-5, 21, 7],
    direction: [0.22, -0.93, -0.3],
    color: [900, 960, 1250],
    range: 44,
    inner: 0.45,
    outer: 0.72,
    castsShadow: true,
    noAir: true,
  });
  // The clock keeps the moon from the wheels on this side.
  addLight(lights, {
    kind: LightKind.point,
    position: [19, 1, 9],
    direction: [0, 1, 0],
    color: [150, 92, 40],
    range: 24,
    noAir: true,
  });
  const lit = Array.from({ length: MAX_SELVES }, () => point(0, -50, 0, 3.4, true));
  const gates = [point(0, -50, 0, 6), point(0, -50, 0, 6)];
  const flares = Array.from({ length: FLARES }, () => ({ at: point(0, -50, 0, 7, true), age: 9, r: 0, g: 0, b: 0 })); // prettier-ignore
  let flare = 0;
  const flashes: Flash[] = Array.from({ length: FLASHES }, () => ({ kind: 0, x: 0, y: 0, tx: 0, ty: 0, high: 0.6, radius: 0, wide: 0, r: 0, g: 0, b: 0, age: 1, life: 0 })); // prettier-ignore
  let nextFlash = 0;
  const flash = (
    kind: 0 | 1,
    x: number,
    y: number,
    tx: number,
    ty: number,
    c: readonly number[],
    gain: number,
    wide: number,
    life: number,
    radius = 0,
    high = 0.6,
  ): void => {
    // prettier-ignore
    const f = flashes[nextFlash++ % FLASHES]!;
    f.kind = kind;
    f.x = x;
    f.y = y;
    f.tx = tx;
    f.ty = ty;
    f.r = c[0]! * gain;
    f.g = c[1]! * gain;
    f.b = c[2]! * gain;
    f.wide = wide;
    f.life = life;
    f.age = 0;
    f.radius = radius;
    f.high = high;
  };
  const flareUp = (x: number, y: number, c: readonly number[], gain: number): void => {
    const f = flares[flare++ % FLARES]!;
    lights.data[f.at] = x;
    lights.data[f.at + 1] = 0.9;
    lights.data[f.at + 2] = y;
    f.age = 0;
    f.r = c[0]! * gain;
    f.g = c[1]! * gain;
    f.b = c[2]! * gain;
  };
  const sparks = (x: number, high: number, y: number, n: number, speed: number): void => {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * TAU;
      effects.emit(1, x, high, y, Math.cos(a) * speed, 1.2 + Math.random() * speed, Math.sin(a) * speed, n / 4); // prettier-ignore
    }
  };
  const puff = (x: number, y: number, n: number, speed: number): void => {
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * TAU;
      effects.emit(0, x, 0.25, y, Math.cos(a) * speed, 0.5, Math.sin(a) * speed, n / 3);
    }
  };
  const FIRE = rgb(0xff9a3a);
  const RED = rgb(0xff4a2a);
  const PALE = rgb(0x9fc8ff);
  const GOLD = rgb(0xffd070);

  /** Three numbers of a light. */
  const shine = (at: number, r: number, g: number, b: number): void => {
    lights.data[at + 4] = r;
    lights.data[at + 5] = g;
    lights.data[at + 6] = b;
  };
  const beam = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    wide: number,
    r: number,
    g: number,
    b: number,
  ): void => {
    // prettier-ignore
    if (beams.count >= MAX_BEAMS) return;
    const { data } = beams;
    const o = beams.count++ * BEAM_FLOATS;
    data[o] = ax;
    data[o + 1] = ay;
    data[o + 2] = az;
    data[o + 3] = wide;
    data[o + 4] = bx;
    data[o + 5] = by;
    data[o + 6] = bz;
    // Without the dot where it ends: these lines join.
    data[o + 7] = -1;
    data[o + 8] = r;
    data[o + 9] = g;
    data[o + 10] = b;
  };
  /** How far each self has walked, for its waddle; how far its key has turned. */
  const paces = new Float32Array(MAX_SELVES);
  const turns = new Float32Array(MAX_SELVES);
  const yaws = new Float32Array(MAX_SELVES);
  const kicks = new Float32Array(MAX_SELVES);
  let burns = 1;
  let bite = 0;
  let hourAt = 0;

  const scene: Scene = {
    keeper: "ines",
    show(e) {
      const self = sim.world.selves[e.self];
      const c = self ? colours[self.weapon] : PALE;
      const shadeOnly = self && self !== sim.world.selves.at(-1) ? 0.55 : 1;
      switch (e.what) {
        case "shot":
        case "note":
        case "throw":
        case "trap":
          if (e.self >= 0) kicks[e.self] = 1;
          break;
        case "swing":
          kicks[e.self] = 1;
          flash(1, e.x, e.y, 0, 0, c, 5 * shadeOnly, 0.035, 0.28, e.n, 0.35);
          flareUp(e.x, e.y, c, 26 * shadeOnly);
          break;
        case "ring":
          kicks[e.self] = 1;
          flash(1, e.x, e.y, 0, 0, c, 4 * shadeOnly, 0.025, 0.5, e.n, 0.45);
          break;
        case "spark":
          flash(0, e.x, e.y, e.tx, e.ty, c, 9 * shadeOnly, 0.022, 0.16, 0, e.n ? 0.45 : 0.9);
          if (e.n === 0) flareUp(e.tx, e.ty, c, 24 * shadeOnly);
          break;
        case "ray":
          flash(0, e.x, e.y, e.tx, e.ty, c, (2 + 9 * e.n) * shadeOnly, 0.012 + 0.02 * e.n, 0.075, 0, 0.8); // prettier-ignore
          break;
        case "cut":
          flash(0, e.x, e.y, e.tx, e.ty, c, 4.5 * shadeOnly, 0.016, 0.11, 0, 0.42);
          break;
        case "breath":
          for (let i = 0; i < 3; i++) {
            const a = (Math.random() - 0.5) * 0.8;
            const [dx, dy] = [e.tx * Math.cos(a) - e.ty * Math.sin(a), e.ty * Math.cos(a) + e.tx * Math.sin(a)]; // prettier-ignore
            effects.emit(0, e.x + dx * 0.5, 0.5, e.y + dy * 0.5, dx * 6, 0.1, dy * 6, 0.7);
          }
          break;
        case "blast":
          flash(1, e.x, e.y, 0, 0, FIRE, 6, 0.04, 0.34, e.n, 0.2);
          flareUp(e.x, e.y, FIRE, 60);
          sparks(e.x, 0.3, e.y, 9, 3.4);
          puff(e.x, e.y, 3, 1.2);
          break;
        case "fall": {
          const { size } = FOES[KINDS[e.n]!];
          sparks(e.x, 0.4, e.y, 2 + size * 7, 1.6 + size);
          if (size > 0.5) puff(e.x, e.y, size * 4, 1);
          break;
        }
        case "bite":
          bite = 1;
          sparks(e.x, 0.9, e.y, 12, 3);
          flash(1, 0, 0, 0, 0, RED, 8, 0.05, 0.5, 2.6, 0.2);
          break;
        case "hurt":
          flash(1, e.x, e.y, 0, 0, RED, 10, 0.05, 0.4, 1.6, 0.5);
          flareUp(e.x, e.y, RED, 60);
          break;
        case "dash":
          puff(e.x, e.y, 3, 0.7);
          flash(0, e.x, e.y, e.x + e.tx * DASH.ticks * DASH.speed, e.y + e.ty * DASH.ticks * DASH.speed, PALE, 2, 0.03, 0.22, 0, 0.35); // prettier-ignore
          break;
        case "wound":
          flash(1, e.x, e.y, 0, 0, GOLD, 5, 0.025, 0.45, 0.85, 0.3);
          break;
        case "rescue":
          flash(1, e.x, e.y, 0, 0, PALE, 9, 0.04, 0.8, 2, 0.3);
          sparks(e.x, 0.5, e.y, 10, 2);
          break;
        case "stomp":
          flash(1, e.x, e.y, 0, 0, RED, 12, 0.08, 0.5, e.n, 0.15);
          flareUp(e.x, e.y, RED, 120);
          puff(e.x, e.y, 14, 4);
          break;
        case "charge":
          if (e.n) flash(1, e.x, e.y, 0, 0, RED, 3, 0.03, 0.95, e.n, 0.1);
          else flash(0, e.x, e.y, e.tx, e.ty, RED, 2.2, 0.02, 0.7, 0, 0.12);
          break;
        case "gate":
          puff(e.x, e.y, 5, 1.4);
          break;
        case "out":
          puff(0, 0, 12, 1);
          break;
        case "held":
          for (const r of [3, 6, 9.5]) flash(1, 0, 0, 0, 0, GOLD, 7, 0.05, 1.2, r, 0.25);
      }
    },
    update(dt, time) {
      const { world, alpha: a } = sim;
      const { selves, phase } = world;
      const rewinding = phase === "back";
      beams.count = 0;
      const ease = (rate: number): number => 1 - Math.exp(-rate * dt);
      for (const w of wheels) kit.put(w.slot, w.x, w.y, w.z, time * w.speed * (rewinding ? -9 : 1));

      // The flame, as high as it has life left.
      const share = world.flame / world.mostFlame;
      burns +=
        ((phase === "lost" ? 0 : 0.35 + 0.65 * share) - burns) * ease(phase === "lost" ? 1.5 : 5);
      bite = Math.max(0, bite - dt * 3);
      const flicker = 1 + 0.05 * Math.sin(time * 13.1) + 0.04 * Math.sin(time * 23.7 + 1);
      for (let i = 0; i < 3; i++) {
        const s = burns * (1 - i * 0.24) * (1 + 0.4 * bite * Math.sin(time * 41 + i));
        const sway = Math.sin(time * (5 + i * 2.3) + i) * 0.05;
        kit.put(flame + i, sway + (i - 1) * 0.09, 0.98, (i % 2) * 0.08, time + i * 2, sway, sway, s, s * flicker * (1.1 + 0.1 * Math.sin(time * (9 + i * 4))), s); // prettier-ignore
      }
      const glow = burns * flicker;
      shine(fire, 52 * glow + 60 * bite, 26 * glow, 8.5 * glow);

      // Hands: the short one points to where the next ones come from.
      kit.put(hand, 0, 0, 0, -Math.atan2(world.handX, -world.handY));
      const party = world.parties[Math.min(world.loop, world.parties.length - 1)]!;
      const want = -(party.hour / 12) * TAU;
      let way = (want - hourAt) % TAU;
      if (way > Math.PI) way -= TAU;
      if (way < -Math.PI) way += TAU;
      hourAt += way * ease(3.5);
      kit.put(hour, 0, 0, 0, hourAt);
      if (phase === "loop") {
        const [hx, hy] = [world.handX, world.handY];
        for (const s of [-1, 1])
          beam(hx * 1.4 - hy * HAND.width * s, 0.05, hy * 1.4 + hx * HAND.width * s, hx * HAND.reach - hy * HAND.width * s, 0.05, hy * HAND.reach + hx * HAND.width * s, 0.012, 0.5, 0.36, 0.12); // prettier-ignore
      }
      let used = 0;
      const upTo = world.parties.length;
      for (let h = 1; h <= 12; h++) {
        let state = 0;
        for (let p = 0; p < upTo; p++) {
          const known = p < world.loop || (p === world.loop && phase !== "arm");
          if (world.parties[p]!.hour !== h) continue;
          if (known || (world.loop === 7 && phase !== "arm")) state = 1;
          else if (p === world.loop || (world.loop === 7 && p > 7)) state = 2;
        }
        const t = (h / 12) * TAU;
        const [x, z] = [Math.sin(t) * 12.35, -Math.cos(t) * 12.35];
        const slot = (state === 2 ? next : state ? open : still).take();
        const beat = state === 2 ? 1.1 + 0.25 * Math.sin(time * 5) : 1;
        if (slot >= 0) kit.put(slot, x, GATE_HIGH, z, 0, 0, 0, beat);
        const newest = party.hour === h;
        if (newest && used < gates.length) {
          const at = gates[used++]!;
          lights.data[at] = x * 0.95;
          lights.data[at + 1] = 1.6;
          lights.data[at + 2] = z * 0.95;
          const k = state === 2 ? 9 + 5 * Math.sin(time * 5) : 9;
          shine(at, k, k * (state === 2 ? 0.4 : 0.12), k * 0.06);
        }
      }

      // All selves.
      for (const k of Object.keys(people) as KeeperName[]) kit.hide(people[k]);
      for (let i = 0; i < lit.length; i++) shine(lit[i]!, 0, 0, 0);
      for (let i = 0; i < selves.length && i < MAX_SELVES; i++) {
        const s = selves[i]!;
        const live = i === selves.length - 1 && phase !== "arm";
        const x = s.px + (s.x - s.px) * a;
        const y = s.py + (s.y - s.py) * a;
        const step = Math.hypot(s.x - s.px, s.y - s.py) * 60;
        const facing = Math.atan2(s.dx, s.dy);
        let turn = (facing - yaws[i]!) % TAU;
        if (turn > Math.PI) turn -= TAU;
        if (turn < -Math.PI) turn += TAU;
        yaws[i] = yaws[i]! + turn * ease(16);
        paces[i] = paces[i]! + step * dt * 2.6;
        turns[i] = turns[i]! + dt * (s.wound > 0 ? 14 : 2.4) * (rewinding ? -6 : 1);
        kicks[i] = Math.max(0, kicks[i]! - dt * 7);
        const waddle = s.moving ? Math.sin(paces[i]!) : 0;
        const hop = s.moving
          ? Math.abs(Math.cos(paces[i]!)) * 0.07
          : 0.012 * Math.sin(time * 2 + i);
        const fast = live && world.dash > 0;
        const down = s.lies || (live && phase === "lost" && world.hearts <= 0);
        const tip = down ? 1.45 : fast ? 0.6 : (s.moving ? 0.12 : 0) - kicks[i]! * 0.16;
        const roll = down ? 0 : waddle * 0.13;
        // Spared after a bite: it flickers.
        const seen = !(live && world.spared > DASH.safe && Math.floor(time * 16) % 2 === 0);
        const slot = live ? people[scene.keeper] : shades.take();
        const yaw = yaws[i]!;
        if (slot >= 0 && seen) kit.put(slot, x, down ? 0.14 : Math.max(0, hop), y, yaw, tip, roll, live ? 1.5 : 1.36); // prettier-ignore
        const [sn, cs] = [Math.sin(yaw), Math.cos(yaw)];
        if (!down) {
          const k = keys.take();
          const back = 0.3 - tip * 0.6;
          if (k >= 0) kit.put(k, x - sn * back, 0.74 + hop, y - cs * back, yaw, 0, turns[i]!, live ? 1.7 : 1.5); // prettier-ignore
        }
        const l = lamps[s.weapon].take();
        const pulse = 1 + 0.5 * kicks[i]! + (s.wound > 0 ? 0.35 + 0.15 * Math.sin(time * 18) : 0);
        const [ox, oz] = [0.52, 0.55 + tip * 1.1];
        const [px, pz] = [x + cs * ox + sn * oz, y - sn * ox + cs * oz];
        if (l >= 0) kit.put(l, px, down ? 0.15 : 1.36 + hop - tip * 0.4, pz, 0, 0, 0, pulse * (live ? 1.6 : 1.35)); // prettier-ignore
        const at = lit[i]!;
        const c = colours[s.weapon];
        const g = (live ? 3.4 : 1.3) * pulse * (s.lies ? 0.3 : 1);
        lights.data[at] = px;
        lights.data[at + 1] = 1.05;
        lights.data[at + 2] = pz;
        shine(at, c[0] * g, c[1] * g, c[2] * g);
        if (live) {
          // A ring under the feet: who of all these one is.
          const r = 0.66 + 0.03 * Math.sin(time * 4);
          ring(x, 0.04, y, r, 0.016, 1.6, 1.15, 0.45, 14);
        } else if (s.lies) {
          const wave = (time * 0.9) % 1;
          ring(x, 0.05, y, 0.4 + wave * 1.1, 0.016, 0.5 * (1 - wave), 1.4 * (1 - wave), 3 * (1 - wave), 14); // prettier-ignore
        }
        if (s.weapon === "music" && !s.lies && phase === "loop")
          ring(x, 0.04, y, ARMS.music.area, 0.009, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 20);
      }

      for (let i = 0; i < world.foes; i++) {
        const k = world.fkind[i]!;
        const kind = KINDS[k]!;
        const b = beasts[k]!;
        const slot = b.body.take();
        if (slot < 0) continue;
        const x = world.fpx[i]! + (world.fx[i]! - world.fpx[i]!) * a;
        const y = world.fpy[i]! + (world.fy[i]! - world.fpy[i]!) * a;
        const id = world.fid[i]!;
        const yaw = Math.atan2(world.fdx[i]!, world.fdy[i]!);
        const age = world.fage[i]! / 60;
        const chilled = world.fcold[i]! > 0;
        const hit = world.fhit[i]! / 7;
        const come = Math.min(1, age * 3);
        const size = come * GROWN * (1 + 0.22 * hit);
        let high = b.high;
        if (high > 0) high += Math.sin(age * 4 + id) * 0.09;
        else high = Math.abs(Math.sin(age * (chilled ? 5 : 11) + id)) * 0.025;
        let pitch = -0.25 * hit;
        if (kind === "midnight") {
          const t = world.fage[i]! % 300;
          pitch = t > 240 ? (t < 285 ? -0.2 : 0.35) : Math.sin(age * 2.2) * 0.04;
        }
        const roll = b.high > 0 ? Math.sin(age * 3 + id) * 0.2 : Math.sin(age * 11 + id) * 0.04;
        kit.put(slot, x, high, y, yaw, pitch, roll, size);
        const w = b.wings?.take() ?? -1;
        const beat = kind === "wasp" ? 60 : kind === "moth" ? 26 : kind === "queen" ? 9 : 17;
        if (w >= 0) kit.put(w, x, high + 0.04, y, yaw, pitch, roll, size, size * (0.45 + 1.25 * Math.sin(age * beat * (chilled ? 0.4 : 1) + id)), size); // prettier-ignore
        if (chilled) {
          const c = cold.take();
          const s = FOES[kind].size * 1.25;
          if (c >= 0) kit.put(c, x, Math.max(0, high - 0.3), y, id, 0, 0, s);
        }
        // How much the great ones still bear.
        if (
          kind === "queen" ||
          kind === "midnight" ||
          (world.flife[i]! < FOES[kind].life * 0.98 && FOES[kind].life > 60)
        ) {
          // prettier-ignore
          const full = FOES[kind].life * world.rules.life;
          const half = kind === "queen" || kind === "midnight" ? 0.9 : 0.35;
          const top = kind === "midnight" ? 3.3 : kind === "queen" ? 2 : 0.85;
          const left = Math.max(0, world.flife[i]! / full);
          beam(x - half, top, y, x - half + 2 * half * left, top, y, 0.03, 3, 0.7, 0.25);
        }
      }

      for (let i = 0; i < world.shots; i++) {
        const kind = world.skind[i]!;
        const slot = pools[kind]!.take();
        if (slot < 0) continue;
        const x = world.spx[i]! + (world.sx[i]! - world.spx[i]!) * a;
        const y = world.spy[i]! + (world.sy[i]! - world.spy[i]!) * a;
        const yaw = Math.atan2(world.svx[i]!, world.svy[i]!);
        const life = world.slife[i]!;
        if (kind === Shot.weight) {
          const t = 1 - life / 46;
          kit.put(slot, x, 0.9 + 4 * 4.2 * t * (1 - t) - 0.7 * t, y, time * 3, t * 2.4, 0, 1.25);
          // Its shade says where it comes down.
          const left = life - a;
          ring(world.sx[i]! + world.svx[i]! * left, 0.04, world.sy[i]! + world.svy[i]! * left, ARMS.mortar.area * (0.35 + 0.65 * t), 0.01, 0.7, 0.2, 0.1, 12); // prettier-ignore
        } else if (kind === Shot.trap) kit.put(slot, x, 0, y, i, 0, 0, Math.min(1, life / 30));
        else if (kind === Shot.note)
          kit.put(slot, x, 0.75 + 0.12 * Math.sin(life * 0.3), y, yaw, 0, Math.sin(life * 0.2) * 0.4); // prettier-ignore
        else kit.put(slot, x, kind === Shot.spit ? 0.5 : 0.72, y, yaw, 0, 0, 1);
      }

      for (const f of flashes) {
        if (f.age >= f.life) continue;
        const k = 1 - f.age / f.life;
        if (f.kind === 0)
          beam(f.x, f.high, f.y, f.tx, Math.min(f.high, 0.45), f.ty, f.wide, f.r * k, f.g * k, f.b * k); // prettier-ignore
        else {
          const out = 1 - (1 - f.age / f.life) ** 3;
          ring(f.x, f.high, f.y, f.radius * (0.25 + 0.75 * out), f.wide, f.r * k, f.g * k, f.b * k, ROUND); // prettier-ignore
        }
        f.age += dt;
      }
      for (const f of flares) {
        f.age += dt;
        const k = Math.max(0, 1 - f.age * 4) ** 2;
        shine(f.at, f.r * k, f.g * k, f.b * k);
      }
      if (rewinding) {
        // Time runs back around the clock.
        for (let i = 0; i < 5; i++) {
          const r = 2.2 + i * 1.9;
          const t = -time * (9 - i) + i;
          for (let p = 0; p < 7; p++)
            beam(Math.sin(t + p * 0.13) * r, 0.3, Math.cos(t + p * 0.13) * r, Math.sin(t + p * 0.13 + 0.13) * r, 0.3, Math.cos(t + p * 0.13 + 0.13) * r, 0.02, 0.5 * (7 - p) * 0.2, 1.2 * (7 - p) * 0.2, 3 * (7 - p) * 0.2); // prettier-ignore
        }
      }
      for (const p of [open, next, still, shades, keys, cold]) p.rest();
      for (const p of pools) p.rest();
      for (const w of WEAPONS) lamps[w].rest();
      for (const b of beasts) {
        b.body.rest();
        b.wings?.rest();
      }
      kit.flush();
    },
  };
  function ring(
    x: number,
    high: number,
    y: number,
    radius: number,
    wide: number,
    r: number,
    g: number,
    b: number,
    n: number,
  ): void {
    // prettier-ignore
    let [px, py] = [x, y + radius];
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * TAU;
      const [qx, qy] = [x + Math.sin(t) * radius, y + Math.cos(t) * radius];
      beam(px, high, py, qx, high, qy, wide, r, g, b);
      [px, py] = [qx, qy];
    }
  }
  return scene;
}
