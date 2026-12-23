/** Day, night and power saving, and the alarm on top: what the lamps, the sun and the strobes do. */
import { LightKind, type Rgb } from "@vektor/engine";
import { ALWAYS, CEILING, DARK, type Kit, type Lamp, NIGHT } from "./kit";
import type { Part } from "./places/design";
import { AREAS } from "./plan";

export type Mood = "day" | "night" | "saving";

interface Air {
  sun: Rgb;
  sky: number;
  ambient: Rgb;
  exposure: number;
  /** Every how many of the normal lamps burn, and how bright. */
  every: number;
  level: number;
}
const AIR: Readonly<Record<Mood, Air>> = {
  day: {
    sun: [3.4, 2.95, 2.35],
    sky: 3,
    ambient: [0.05, 0.055, 0.065],
    exposure: 1,
    every: 1,
    level: 1,
  },
  // Without a sky the bounce light is off and `ambient` fills in.
  night: {
    sun: [0, 0, 0],
    sky: 0,
    ambient: [0.035, 0.042, 0.06],
    exposure: 1,
    every: 1,
    level: 0.6,
  },
  saving: {
    sun: [0, 0, 0],
    sky: 0,
    ambient: [0.014, 0.02, 0.036],
    exposure: 1.1,
    every: 4,
    level: 0.5,
  },
};
/** Eleven in the morning, from the front and the right. */
const SUN: Rgb = [0.46, 0.55, 0.7];
/** Turns of a strobe per second. */
const TURN = 0.8;

/** How bright the lamps of a group are in a mood, 1 as built. */
export function levelOf(mood: Mood, group: number, alarm = false): number {
  if (group === ALWAYS) return 1;
  if (group === NIGHT) return mood === "day" ? 0 : 1;
  const { every, level } = AIR[mood];
  return group % Math.max(every, alarm ? 2 : 1) === 0 ? level : 0;
}

export interface Moods extends Part {
  readonly mood: Mood;
  set(mood: Mood): void;
  /** The alarm: strobes, and every second lamp out. 0 ends it. */
  ring(seconds: number): void;
  /** Once, after `Kit.flush`. */
  start(): void;
}

export function createMoods(kit: Kit): Moods {
  const { engine } = kit;
  const { environment } = engine;
  // A strobe for each place, high on a wall.
  const strobes: { lamp: Lamp; phase: number }[] = [];
  const spots = AREAS.filter((a) => !a.open && a.id !== "stairs");
  const red = kit.materials.paintRed;
  spots.forEach((a, i) => {
    const room = AREAS.indexOf(a);
    const at: Rgb = [a.max[0] - 0.09, a.max[1] - 0.42, a.max[2] - 0.7];
    kit
      .mesh(kit.materials.plasticGrey, room, false)
      .box([at[0] + 0.055, at[1], at[2]], [0.035, 0.07, 0.07], 0.01);
    kit.mesh(red, room, false).box(at, [0.045, 0.05, 0.05], 0.03);
    const lamp = kit.lamp(
      {
        kind: LightKind.spot,
        position: [at[0] - 0.08, at[1], at[2]],
        direction: [-1, 0, 0],
        color: [70, 2.2, 1.1],
        range: 13,
        outer: 0.62,
        inner: 0.3,
      },
      ALWAYS,
    );
    strobes.push({ lamp, phase: i * 1.7 });
  });
  const own = new Set(strobes.map((s) => s.lamp));
  let mood: Mood = "day";
  /** Seconds that the alarm still rings. */
  let left = 0;

  const apply = (): void => {
    const air = AIR[mood];
    const l = Math.hypot(...SUN);
    for (let k = 0; k < 3; k++) {
      environment.sun.direction[k] = SUN[k]! / l;
      environment.sun.color[k] = air.sun[k]!;
      environment.ambient[k] = air.ambient[k]!;
      environment.fogColor[k] = 0;
    }
    environment.sky = air.sky;
    environment.exposure = air.exposure;
    environment.fogDensity = mood === "day" ? 0.0015 : 0.004;
    environment.rain = environment.wetness = 0;
    for (const lamp of kit.lamps) {
      if (own.has(lamp)) kit.dim(lamp, left > 0 ? 1 : 0);
      else kit.dim(lamp, levelOf(mood, lamp.group, left > 0));
    }
    for (const { batch, group } of kit.switched) {
      if (group === CEILING) batch.visible = mood === "day";
      else if (group === DARK) batch.visible = mood !== "day";
      else batch.visible = levelOf(mood, group, left > 0) > 0;
    }
  };

  return {
    start: () => apply(),
    get mood() {
      return mood;
    },
    set(next) {
      if (next === mood) return;
      mood = next;
      apply();
    },
    ring(seconds) {
      left = seconds;
      apply();
    },
    update(dt, time) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) {
        apply();
        return;
      }
      const { data } = engine.lights;
      for (let i = 0; i < strobes.length; i++) {
        const { lamp, phase } = strobes[i]!;
        const a = time * TURN * 2 * Math.PI + phase;
        const o = lamp.index * 16 + 8;
        data[o] = Math.cos(a) * 0.94;
        data[o + 1] = -0.342;
        data[o + 2] = Math.sin(a) * 0.94;
      }
    },
  };
}
