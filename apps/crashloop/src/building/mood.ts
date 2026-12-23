/** Day, night and power saving, and the alarm on top: what the lamps, the sun and the strobes do. */
import { LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import { ALWAYS, CEILING, DARK, type Kit, NIGHT } from "./kit";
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
/** Strobes that shine at the same time. */
const STROBES = 4;
/** How red everything gets at the height of a turn. */
const GLOW = 0.12;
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
  // A strobe for each place, high on a wall. The nearest few share the lights.
  const strobes: Rgb[] = [];
  AREAS.forEach((a, room) => {
    if (a.open || a.id === "stairs") return;
    const at: Rgb = [a.max[0] - 0.09, a.max[1] - 0.42, a.max[2] - 0.7];
    const { plasticGrey, paintRed } = kit.materials;
    kit
      .mesh(plasticGrey, room, false)
      .box([at[0] + 0.055, at[1], at[2]], [0.035, 0.07, 0.07], 0.01);
    kit.mesh(paintRed, room, false).box(at, [0.045, 0.05, 0.05], 0.03);
    strobes.push([at[0] - 0.08, at[1], at[2]]);
  });
  const pool = Array.from({ length: STROBES }, () =>
    kit.lamp(
      {
        kind: LightKind.spot,
        position: strobes[0]!,
        direction: [-1, 0, 0],
        color: [420, 11, 5],
        range: 19,
        outer: 0.8,
        inner: 0.25,
      },
      ALWAYS,
    ),
  );
  const own = new Set(pool);
  const nearest = new Int32Array(STROBES);
  /** The strobes next to the camera, nearest first. */
  const choose = (): void => {
    const { position } = engine.camera;
    nearest.fill(-1);
    const far = (i: number): number => {
      const s = strobes[i]!;
      // Another floor is far away.
      return Math.hypot(s[0] - position[0]!, 3 * (s[1] - position[1]!), s[2] - position[2]!);
    };
    for (let i = 0; i < strobes.length; i++) {
      let candidate = i;
      for (let k = 0; k < STROBES; k++) {
        const held = nearest[k]!;
        if (held >= 0 && far(held) <= far(candidate)) continue;
        nearest[k] = candidate;
        if (held < 0) break;
        candidate = held;
      }
    }
  };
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
      choose();
      // The whole room breathes red with them.
      const pulse = 0.5 + 0.5 * Math.sin(time * TURN * 2 * Math.PI);
      environment.ambient[0] = AIR[mood].ambient[0]! + GLOW * pulse;
      const { data } = engine.lights;
      for (let i = 0; i < STROBES; i++) {
        const o = pool[i]!.index * LIGHT_FLOATS;
        const which = nearest[i]!;
        const a = time * TURN * 2 * Math.PI + which * 1.7;
        for (let k = 0; k < 3; k++) data[o + k] = strobes[which]![k]!;
        data[o + 8] = Math.cos(a) * 0.96;
        data[o + 9] = -0.28;
        data[o + 10] = Math.sin(a) * 0.96;
      }
    },
  };
}
