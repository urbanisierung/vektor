/** Everything one sees: the mobile where the physics has it, Pim, the sky. */
import { addLight, isLean, type Engine, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import { ISLANDS, LAMP, THINGS } from "../core/level";
import type { Shown } from "../core/sim";
import { type Event, ROW, type World } from "../core/world";
import { Kit, Model } from "../look/kit";
import { createAir, dusk } from "./air";
import { great, skyline, small } from "./beams";
import { rig, ground } from "./ground";
import { house } from "./houses";
import { bulb, canopy, flame, hawser, ISLES, knot, LIGHT, SAILS, sails, village } from "./islands";
import { createPim } from "./pim";
import { createStock, type Stock } from "./stock";
import { MAKE } from "./things";

export interface Scene {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

/** An island for far away. */
function distant(s: Stock) {
  const m = new Model();
  const shape = { radius: 3.6, deep: 2.6, seed: 51, hill: 0.5 };
  ground(m, s, shape, s.turf, 28);
  rig(m, s, 3.6, 40);
  const o = { w: 0.9, h: 1.2, d: 0.7, peak: 0.8, wall: s.plaster, roof: s.tile, door: false };
  house(m, s, [-0.6, 0, -0.8], 0.4, o);
  house(m, s, [1.4, 0, 0.6], 2.4, { ...o, w: 0.6, h: 0.9 });
  return m.meshes(40);
}

export async function createScene(
  engine: Engine,
  world: World,
  shown: Shown,
  texels?: number,
): Promise<Scene> {
  const lean = isLean(engine.context.quality.tier);
  const kit = new Kit(engine, texels);
  const s = createStock(kit);
  const blades = lean ? 500 : 1700;
  const slots: number[] = [];
  const add = async (built: () => ReturnType<typeof sails>, count = 1): Promise<number> => {
    await breathe();
    const shape = built();
    await breathe();
    return kit.moverOf(shape, count);
  };
  const thread = await add(() => skyline(s));
  slots[ROW.great] = await add(() => great(s));
  slots[ROW.left] = await add(() => small(s), 2);
  slots[ROW.right] = slots[ROW.left]! + 1;
  for (let i = 0; i < ISLES.length; i++) {
    const slot = await add(() => ISLES[i]!(s, blades));
    if (i < ISLANDS.length) slots[ROW.island + i] = slot;
    else kit.put(slot, LAMP.x, LAMP.y, 0);
  }
  slots[ROW.village] = await add(() => village(s, blades));
  const things: number[] = [];
  for (const make of MAKE) things.push(await add(() => make(s)));
  const arms = await add(() => sails(s));
  const rope = await add(() => hawser(s));
  const tied = await add(() => knot(s));
  const sail = await add(() => canopy(s));
  const glass = await add(() => bulb(s));
  const fire = await add(() => flame(s));
  const pim = await inTurn(() => createPim(kit, world, shown));
  await createAir(kit, lean, distant(s));
  await kit.stuff.ready;

  const { lights, environment, effects } = engine;
  const beacon =
    addLight(lights, {
      kind: LightKind.point,
      position: [LAMP.x + LIGHT[0], LAMP.y + LIGHT[1], LIGHT[2] + 0.4],
      direction: [0, 1, 0],
      color: [0, 0, 0],
      range: 30,
    }) * LIGHT_FLOATS;
  // What the clouds throw back at the side that one sees. It goes along with Pim.
  const fill =
    addLight(lights, {
      kind: LightKind.point,
      position: [0, 0, 12],
      direction: [0, 1, 0],
      color: [120, 92, 78],
      range: 34,
      noAir: true,
    }) * LIGHT_FLOATS;
  kit.put(thread, 0, 15, 0);
  kit.put(glass, LAMP.x + LIGHT[0], LAMP.y + LIGHT[1], LIGHT[2]);
  /** Seconds since the cut. */
  let since = 0;
  let turn = 0;
  let darker = 0;
  let glow = environment.lamps;
  return {
    show(event) {
      pim.show(event);
      if (event.kind === "bump" && event.n > 3)
        for (let i = 0; i < 8; i++)
          effects.emit(0, event.x, event.y - 0.3, 0.2, Math.cos(i * 0.8) * 1.4, 0.6, Math.sin(i * 0.8), 0.8); // prettier-ignore
    },
    update(dt, time) {
      const m = shown.matrices;
      for (let i = ROW.great; i <= ROW.village; i++) kit.copy(slots[i]!, m, i * 16);
      THINGS.forEach((_, i) => {
        const row = world.row(i);
        if (row >= 0) kit.copy(things[i]!, m, row * 16);
        else if (world.held === i) pim.carries(things[i]!);
        else kit.hide(things[i]!);
      });
      turn += dt * (0.75 + 0.35 * Math.sin(time * 0.31));
      kit.put(arms, ...SAILS, 0, 0, turn);
      kit.onto(arms, slots[ROW.island + 2]!);
      since = world.cut ? since + dt : 0;
      if (world.cut) {
        kit.hide(tied);
        kit.hide(rope);
        const open = 1 - Math.exp(-2.2 * Math.max(0, since - 0.35));
        const wide = Math.max(0.001, open) * (1 + 0.03 * Math.sin(time * 2.1));
        kit.put(sail, 0, 0, 0, 0, 0, 0, wide, Math.max(0.001, open), wide);
        kit.onto(sail, slots[ROW.village]!);
      } else {
        kit.copy(tied, m, (ROW.island + 3) * 16);
        kit.copy(rope, m, ROW.village * 16);
        kit.hide(sail);
      }
      // The lamp is lit, and one window after the other follows.
      const lit = world.done / 60;
      const want = lit > 0.25 ? Math.min(1, 0.16 + (lit - 0.25) * 0.5) : 0.16;
      glow += (want - glow) * (1 - Math.exp(-3 * dt));
      environment.lamps = glow;
      const late = Math.max(0, Math.min(1, (lit - 0.6) / 4.5));
      if (late !== darker) dusk(engine, (darker = late));
      const flicker = 1 + 0.06 * Math.sin(time * 13) + 0.04 * Math.sin(time * 23.7);
      const burns = lit > 0.25 ? Math.min(1, (lit - 0.25) * 1.6) : 0;
      if (burns > 0)
        kit.put(fire, LAMP.x + LIGHT[0], LAMP.y + LIGHT[1], LIGHT[2], time, 0, 0, burns, burns * flicker); // prettier-ignore
      else kit.hide(fire);
      setColour(lights.data, beacon, 620 * burns * flicker, 330 * burns * flicker, 110 * burns);
      lights.data[fill] = shown.x + 3;
      lights.data[fill + 1] = shown.y + 3;
      pim.update(dt, time);
      kit.flush();
    },
  };
}
/** Of a light in `Lights.data`. */
function setColour(data: Float32Array, at: number, r: number, g: number, b: number): void {
  data[at + 4] = r;
  data[at + 5] = g;
  data[at + 6] = b;
}
