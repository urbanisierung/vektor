/** Everything one sees, from the world and nothing else. */
import { BEAM_FLOATS, type Engine, MAX_BEAMS } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import { B, FULL, PLACES } from "./core/blocks";
import { CORNER, HIGH, SEA, STEP, xOf, yOf, zOf } from "./core/grid";
import type { IslandSim } from "./core/sim";
import type { Happening, World } from "./core/world";
import { Hand } from "./look/hand";
import { bar, Copies, Kit, Model, P } from "./look/kit";
import { Land } from "./look/land";
import { Sea } from "./look/sea";
import { Stage } from "./look/set";
import { Sky } from "./look/sky";

enum Puff {
  dust,
  soil,
  stone,
  sand,
  leaf,
  wood,
  spray,
  mist,
}
const LOOKS = [
  [0, [0.5, 0.42, 0.33], 0.22, 0.12, 0.35, 0.9, 0.3, 2, 0.6],
  [1, [0.16, 0.08, 0.04], 1, 0.035, 0, 0.9, 0, 0.3, 1.5],
  [1, [0.5, 0.45, 0.36], 1, 0.03, 0, 0.9, 0, 0.3, 1.6],
  [1, [0.7, 0.55, 0.33], 1, 0.022, 0, 0.8, 0, 0.4, 1.4],
  [1, [0.18, 0.33, 0.08], 1, 0.045, 0, 1.6, 0, 1.8, 1.4],
  [1, [0.42, 0.24, 0.1], 1, 0.03, 0, 0.9, 0, 0.3, 1.5],
  [1, [0.8, 0.95, 0.95], 0.9, 0.022, 0, 0.8, 0, 0.2, 1.3],
  [0, [0.75, 0.9, 0.92], 0.18, 0.16, 0.5, 1.1, 0.2, 2, 0.8],
] as const;
const GULLS = 9;

export interface Scene {
  world: World;
  readonly hand: Hand;
  readonly sea: Sea;
  readonly kit: Kit;
  show(event: Happening): void;
  update(dt: number, time: number, below: boolean): void;
  /** No outline, no hand: for pictures. */
  bare: boolean;
  /** Hears of lightning. */
  thunder: () => void;
  /** 0..1, for the ear. */
  readonly storm: number;
  readonly roofed: number;
  /** Everything that has to be on the card is there. */
  readonly settled: boolean;
  /** For pictures: builds all that has changed now. */
  finish(): void;
}

export async function createScene(engine: Engine, sim: IslandSim, texels?: number): Promise<Scene> {
  const world = sim.world!;
  const { effects, beams } = engine;
  const kit = await inTurn(() => new Kit(engine, texels));
  effects.plumes(LOOKS.map(([form, color, thick, size, grows, life, rise, drag, spread]) => ({ form, color, thick, size, grows, life, rise, drag, carry: 1, spread }))); // prettier-ignore
  // A little more room than the islands take.
  engine.reserveMeshes(kit.phone ? 48 << 20 : 110 << 20);
  const land = await inTurn(() => new Land(kit, world));
  await land.build();
  const sea = await inTurn(() => new Sea(kit, world));
  sea.update(0, false, true);
  await breathe();
  const stage = await Stage.create(kit, world);
  const hand = await inTurn(() => new Hand(kit, world));
  const gulls = await inTurn(() => {
    const wing = new Model(kit);
    bar(wing.props, [0, 0, 0], [0.42, 0.03, -0.03], 0.055, P.cream, { sides: 3, end: 0.04 });
    bar(wing.props, [0.42, 0.03, -0.03], [0.8, -0.02, -0.16], 0.04, P.iron, {
      sides: 3,
      end: 0.006,
    });
    return new Copies(kit, wing, GULLS * 2, { castsShadow: false });
  });
  const sky = new Sky(engine, kit.phone);
  await kit.ready;

  world.onCell = (cell) => {
    const c = Math.floor(cell / HIGH);
    const near = Math.hypot(xOf(c) - world.x, zOf(c) - world.z) < 9;
    land.change(cell, near);
    sea.change(cell);
    stage.change(cell);
  };
  world.onWet = (cell) => sea.change(cell);
  world.onThing = (c) => stage.thing(c);

  const line = (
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
    data[o + 7] = -1;
    data[o + 8] = r;
    data[o + 9] = g;
    data[o + 10] = b;
  };
  const hexagon = (
    x: number,
    y: number,
    z: number,
    r: number,
    wide: number,
    gain: number,
    warm = 0,
  ): void => {
    // prettier-ignore
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) * Math.PI) / 3;
      const b = ((k + 1.5) * Math.PI) / 3;
      line(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, wide, gain, gain * (1 - 0.35 * warm), gain * (1 - 0.8 * warm)); // prettier-ignore
    }
  };
  const chips = (look: Puff, x: number, y: number, z: number, n: number, up = 1.6): void =>
    effects.plume(look, x, y, z, 0, up, 0, n, y - 0.6);
  const rings: { x: number; y: number; z: number; age: number; life: number; to: number; gain: number }[] = Array.from({ length: 10 }, () => ({ x: 0, y: 0, z: 0, age: 9, life: 1, to: 1, gain: 0 })); // prettier-ignore
  let nextRing = 0;
  const ring = (x: number, y: number, z: number, to: number, life: number, gain: number): void => {
    Object.assign(rings[nextRing++ % rings.length]!, { x, y, z, to, life, gain, age: 0 });
  };
  const outline = { gain: 0 };

  /** The sky or a roof over the head, 0..1. */
  let roofed = 0;
  const scene: Scene = {
    world,
    hand,
    sea,
    kit,
    bare: false,
    thunder: () => {},
    get storm() {
      return sky.storm;
    },
    get roofed() {
      return roofed;
    },
    get settled() {
      return land.settled;
    },
    finish() {
      while (!land.settled) land.update();
    },
    show(e) {
      const { x, y, z, n } = e;
      switch (e.what) {
        case "dig":
          hand.strike();
          if (n >= 100) chips(Puff.leaf, x, y + 0.3, z, 2);
          else chips(looksOf(n), x, y + 0.2, z, 3);
          break;
        case "dug":
          chips(looksOf(n), x, y, z, 16, 2);
          effects.plume(Puff.dust, x, y, z, 0, 0.3, 0, 3, y - 0.4);
          break;
        case "place":
          hand.give();
          effects.plume(Puff.dust, x, y - 0.2, z, 0, 0.2, 0, 3, y - 0.4);
          break;
        case "gather":
          hand.strike();
          chips(Puff.leaf, x, y + 0.2, z, 7);
          break;
        case "fell":
          for (let i = 0; i < 5; i++) chips(Puff.leaf, x, y + 1.2 + i * 0.6, z, 16, 0.6);
          chips(Puff.wood, x, y + 0.4, z, 14);
          break;
        case "splash":
          chips(Puff.spray, x, y, z, 26, 1.6 + n * 0.22);
          effects.plume(Puff.mist, x, y, z, 0, 0.8, 0, 4, y - 0.3);
          ring(x, y + 0.03, z, 1.6, 0.8, 0.8);
          break;
        case "step":
          if (n < 0) {
            chips(Puff.spray, x, y + world.wet * 1.7, z, n === -1 ? 3 : 7, 0.9);
            if (!world.under) ring(x, y + world.wet * 1.72 + 0.02, z, 0.8, 0.8, 0.25);
          }
          break;
        case "broke":
          chips(Puff.spray, x, y + 0.2, z, 9, 1.4);
          effects.plume(Puff.mist, x, y + 0.2, z, 0, 0.4, 0, 2, y - 0.3);
          break;
        case "washed":
          chips(looksOf(n), x, y, z, 10, 0.8);
          chips(Puff.spray, x, y + 0.2, z, 12, 1.5);
          break;
        case "swing":
          hand.strike();
          break;
        case "hit":
          if (n < 9) {
            chips(Puff.spray, x, y, z, 14, 1.8);
            effects.emit(1, x, y, z, 0, 1.5, 0, 6);
          }
          break;
        case "gone":
          chips(Puff.spray, x, y, z, 22, 2);
          effects.plume(Puff.mist, x, y, z, 0, 0.5, 0, 6, y - 0.4);
          break;
        case "ring":
          stage.ring(x, z);
          ring(x, y + 0.6, z, 18, 1.8, 1.6);
          ring(x, y + 0.5, z, 12, 1.3, 1);
          break;
        case "lit":
          effects.emit(1, x, y + 0.6, z, 0, 1.6, 0, 14);
          break;
        case "gave":
        case "chapter":
          for (let i = 0; i < 6; i++) effects.emit(1, x, y + 0.4, z, Math.cos(i) * 1.6, 3 + i * 0.4, Math.sin(i) * 1.6, 12); // prettier-ignore
          ring(x, y + 0.1, z, e.what === "chapter" ? 7 : 2, 1.4, 2);
          if (e.what === "chapter" && n >= 6) stage.tolls = 1;
          break;
        case "relic":
        case "letter":
          for (let i = 0; i < 4; i++) effects.emit(1, x, y + 0.5, z, Math.cos(i * 1.6), 2.5, Math.sin(i * 1.6), 10); // prettier-ignore
          ring(x, y + 0.2, z, 2.6, 1.2, 1.6);
          break;
        case "peak":
        case "won":
          if (world.chapter >= 6) stage.tolls = 1;
          break;
        default:
      }
    },
    update(dt, time, below) {
      const eye = engine.camera.position;
      land.update();
      let over = 0;
      const c = world.columnHere();
      if (!world.openSky(c * HIGH + Math.min(HIGH - 2, world.layerHere() + 3))) over = 1;
      roofed += (over - roofed) * (1 - Math.exp(-dt * 2));
      sky.update(world, dt, below, roofed, scene.thunder);
      sea.storm = sky.storm;
      sea.update(time, below);
      beams.count = 0;
      stage.update(dt, time, sea, eye);
      hand.visible = !scene.bare && !world.asleep;
      hand.update(dt, time, world.onGround ? Math.min(1, Math.hypot(world.vx, world.vz) / 5) : 0);
      const { aim } = world;
      const wanted = scene.bare || world.asleep ? 0 : 1;
      outline.gain += (wanted - outline.gain) * (1 - Math.exp(-dt * 12));
      if (outline.gain > 0.02 && aim.cell >= 0) {
        const at = Math.floor(aim.cell / HIGH);
        const [x, z] = [xOf(at), zOf(at)];
        const y = yOf(aim.cell % HIGH);
        const bright = 0.35 * outline.gain * (world.night > 0.5 ? 0.35 : 1);
        for (const h of [0.004, STEP + 0.004]) hexagon(x, y + h, z, CORNER + 0.004, 0.006, bright);
        for (let k = 0; k < 6; k++) {
          const a = ((k + 0.5) * Math.PI) / 3;
          const r = CORNER + 0.004;
          line(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(a) * r, y + STEP, z + Math.sin(a) * r, 0.006, bright, bright, bright); // prettier-ignore
        }
        if (world.digging > 0.02) for (const h of [STEP + 0.012]) hexagon(x, y + h, z, CORNER * (1 - world.digging), 0.012, 2.2 * outline.gain, 1); // prettier-ignore
        // Where the block would go.
        const b = world.holding ? PLACES[world.holding] : 0;
        if (
          b &&
          aim.before >= 0 &&
          world.count(world.holding!) > 0 &&
          world.mayPlace(aim.before, b)
        ) {
          // prettier-ignore
          const to = Math.floor(aim.before / HIGH);
          if (to !== at) hexagon(xOf(to), yOf(aim.before % HIGH) + (FULL[b] ? STEP : 0.03), zOf(to), CORNER * 0.8, 0.008, bright * 0.8, 1); // prettier-ignore
        }
      }
      for (const r of rings) {
        if (r.age >= r.life) continue;
        r.age += dt;
        const t = Math.min(1, r.age / r.life);
        const radius = r.to * (1 - (1 - t) ** 2);
        hexagon(r.x, r.y, r.z, radius, 0.012 + 0.01 * r.to * (1 - t), r.gain * (1 - t), 0.3);
      }
      // Gulls circle over the islands by day.
      for (let i = 0; i < GULLS; i++) {
        const day = 1 - world.night;
        if (day < 0.5 || sky.storm > 0.5) {
          gulls.hide(i * 2);
          gulls.hide(i * 2 + 1);
          continue;
        }
        const a = time * (0.16 + 0.02 * (i % 4)) + i * 2.1;
        const r = 9 + (i % 3) * 5;
        const m = i * 1.7;
        const x = Math.sin(m) * 34 + Math.cos(a) * r;
        const z = Math.cos(m * 1.3) * 34 + Math.sin(a) * r;
        const y = 13 + (i % 5) * 1.7 + Math.sin(a * 2.3) * 0.8 + 0.2 * SEA * 0.1;
        const flap =
          Math.sin(time * 7 + i) * 0.45 * Math.max(0, Math.sin(time * 0.6 + i * 2)) + 0.12;
        const yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        gulls.put(i * 2, x, y, z, yaw, 1, 1, 1, 0, flap + 0.25);
        gulls.put(i * 2 + 1, x, y, z, yaw, -1, 1, 1, 0, -flap + 0.25);
      }
      gulls.flush();
    },
  };
  return scene;
}
function looksOf(block: number): Puff {
  if (block >= 100) return Puff.leaf;
  if (block === B.sand || block === B.shingle) return Puff.sand;
  if (block === B.turf || block === B.soil || block === B.clay || block === B.polder) return Puff.soil; // prettier-ignore
  if (block === B.plank || block >= B.lamp || block === B.dike || block === B.thatch) return Puff.wood; // prettier-ignore
  return Puff.stone;
}
