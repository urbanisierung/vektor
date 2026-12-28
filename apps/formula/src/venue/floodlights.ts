/** Lamps under the edges of the stands' roofs: at dusk and in the rain they light the road in front. */
import { addLight, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import type { Ground, Part, Stage } from "../part";
import { groupsIn } from "./ground";
import { BAY, outOf, sign, spotAt, type Venue } from "./plan";

/** The roof's front edge: metres behind the stand's front, and up. */
const EDGE = { main: [6, 20], roofed: [1.6, 13.2] } as const;
/** Metres before the stand where the beams meet the road. */
const AIM = 15;
/** At one metre, warm white; what reaches the road is a fifth of a low sun. */
const COLOUR: Rgb = [1, 0.93, 0.8];
const LUX = 1.1;

/** At night the lamps that light the people under a roof, and the front of the garages: at one metre. */
const FILL = { every: 3, up: 11.5, before: 2.5, power: 260, range: 34 } as const;

/** Under a bridge, where no mast reaches. */
const UNDER = { up: 4.7, power: 70 } as const;

/** Where they hang: one for so many bays, one for every two garages, one under every bridge. */
export function fillsOf(
  road: Road,
  ground: Ground,
  { pits, masts, bridges }: Venue,
): { at: Rgb; power: number }[] {
  if (!masts) return [];
  const { power } = FILL;
  const out: { at: Rgb; power: number }[] = [];
  for (const group of groupsIn(ground)) {
    const count = Math.max(1, Math.round(group.bays / FILL.every));
    for (let i = 0; i < count; i++) {
      const [x, z] = outOf(group, ((i + 0.5) / count - 0.5) * group.bays * BAY, -FILL.before);
      out.push({ at: [x, group.y + FILL.up, z], power });
    }
  }
  for (let i = 0; i < 5; i++) {
    const s = pits.first + (i * 2 + 0.5) * pits.bay;
    const { x, y, z } = spotAt(road, s, sign(pits.side) * (pits.doors - 9));
    out.push({ at: [x, y + 9, z], power });
  }
  for (const { s } of bridges) {
    const { x, y, z } = spotAt(road, s, 0.01);
    out.push({ at: [x, y + UNDER.up, z], power: UNDER.power });
  }
  return out;
}

export function createFloodlights({ engine, mood, road, circuit }: Stage, ground: Ground): Part {
  const { lights } = engine;
  const first = lights.count;
  const lamps = lampsOf(ground, isLean(engine.context.quality.tier) ? 4 : 2);
  const power: number[] = [];
  for (const { position, direction, far } of lamps) {
    addLight(lights, {
      kind: LightKind.spot,
      position,
      direction,
      color: [0, 0, 0],
      range: far * 2,
      inner: 0.45,
      outer: 0.95,
    });
    power.push(LUX * far * far * (circuit.venue.masts?.roofs ?? 1));
  }
  for (const { at: position, power: strong } of fillsOf(road, ground, circuit.venue)) {
    addLight(lights, {
      kind: LightKind.point,
      position,
      direction: [0, -1, 0],
      color: [0, 0, 0],
      range: FILL.range,
      noAir: true,
    });
    power.push(strong);
  }
  let burns = 0;
  return {
    update() {
      if (mood.lamps === burns) return;
      burns = mood.lamps;
      for (let i = 0; i < power.length; i++)
        for (let c = 0; c < 3; c++)
          lights.data[(first + i) * LIGHT_FLOATS + 4 + c] = COLOUR[c]! * power[i]! * burns;
    },
  };
}

/** One lamp for every so many bays of a stand with a roof. `far`: metres to the road. */
export function lampsOf(ground: Ground, every: number) {
  const lamps: { position: Rgb; direction: Rgb; far: number }[] = [];
  for (const group of groupsIn(ground)) {
    const { kind } = group.tribune;
    if (kind === "open") continue;
    const [back, up] = EDGE[kind];
    const count = Math.max(1, Math.round(group.bays / every));
    for (let i = 0; i < count; i++) {
      const right = ((i + 0.5) / count - 0.5) * group.bays * BAY;
      const [x, z] = outOf(group, right, back);
      const [tx, tz] = outOf(group, right, -AIM);
      const far = Math.hypot(tx - x, up, tz - z);
      lamps.push({
        position: [x, group.y + up, z],
        direction: [(tx - x) / far, -up / far, (tz - z) / far],
        far,
      });
    }
  }
  return lamps;
}
