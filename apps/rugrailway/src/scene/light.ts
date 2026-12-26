/** Day and night in the room: sun, sky, lamps, stars that glow. */
import { addLight, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { PLACES, ROOM } from "../core/room";
import { type Kit, Model, random } from "../look/kit";
import { ball, star, turned } from "./forms";
import { DESK_BULB, FLOOR_LAMP } from "./furniture";

interface Air {
  sun: Rgb;
  direction: V3;
  sky: number;
  ambient: Rgb;
}
const DAY: Air = {
  sun: [4.8, 4.05, 3.1],
  direction: [0.1, 0.62, -0.74],
  sky: 6.4,
  ambient: [0.1, 0.094, 0.084],
};
const NIGHT: Air = {
  sun: [0.42, 0.6, 1.05],
  direction: [0.16, 0.66, -0.72],
  sky: 0.05,
  ambient: [0.05, 0.055, 0.085],
};
/** Seconds from day to night. */
const TURN = 1.8;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface Light {
  /** 0 day, 1 night. */
  readonly night: number;
  /** Stars under the bed: 0 out, 1 all lit. */
  stars: number;
  /** All lamps down to a night light, for the end. */
  dim: number;
  set(night: boolean, atOnce?: boolean): void;
  update(dt: number, lamps: readonly Float32Array[], trains: number): void;
}

export function createLight(kit: Kit): Light {
  const { engine } = kit;
  const { environment, lights } = engine;
  const lamp = (
    color: Rgb,
    light: Omit<Parameters<typeof addLight>[1], "color">,
  ): ((k: number) => void) => {
    const at = addLight(lights, { ...light, color }) * LIGHT_FLOATS + 4;
    return (k) => {
      for (let i = 0; i < 3; i++) lights.data[at + i] = color[i]! * k;
    };
  };

  /** What bounces off things that stand still counts them as lit all day, so these count as moving. */
  const glowing = (model: Model): void => kit.put(kit.mover(model, 1, false), 0, 0, 0);

  // A ball of paper on three legs beside the bed, and its brother under the ceiling.
  const paper = (at: V3, r: number, glow: Rgb): void => {
    const model = new Model();
    const skin = engine.addMaterial({
      baseColor: [0.82, 0.78, 0.7],
      roughness: 0.9,
      emissive: glow,
      atNight: true,
    });
    const rows: [number, number][] = [];
    const n = 44;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (0.04 + (0.92 * i) / n) - Math.PI / 2;
      // Ribs of wire under the paper.
      const rib = i % 4 === 0 ? 1.012 : 1 - 0.006 * Math.sin(((i % 4) / 4) * Math.PI);
      rows.push([Math.sin(a) * r * 0.94, Math.cos(a) * r * rib]);
    }
    turned(model.round(skin), at, rows, 40);
    glowing(model);
  };
  const [fx, , fz] = FLOOR_LAMP;
  paper([fx, 3.75, fz], 1.5, [1.5, 0.78, 0.32]);
  paper([0, 21.4, 4], 2.3, [0, 0, 0]);
  const floorLamp = lamp([150, 82, 36], {
    kind: LightKind.point,
    position: [fx + 0.4, 5.6, fz - 0.4],
    direction: [0, 1, 0],
    range: 34,
    castsShadow: true,
  });
  // What the paper lamps would throw back from walls and ceiling: nobody is to be afraid here.
  const cosy = lamp([58, 38, 23], {
    kind: LightKind.point,
    position: [2, 17, 7],
    direction: [0, 1, 0],
    range: 44,
    noAir: true,
  });
  const [bx, by, bz] = DESK_BULB;
  const aim = Math.hypot(0.35, 1, 0.3);
  const bulb = new Model();
  ball(
    bulb.round(
      kit.shared({
        baseColor: [0.7, 0.7, 0.66],
        roughness: 0.3,
        emissive: [14, 9, 4.6],
        atNight: true,
      }),
    ),
    [17.1, 9.75, -11.5],
    [0.34, 0.42, 0.34],
    18,
  );
  kit.place(bulb, false);
  const deskLamp = lamp([190, 128, 66], {
    kind: LightKind.spot,
    position: [bx, by, bz],
    direction: [-0.35 / aim, -1 / aim, 0.3 / aim],
    range: 26,
    inner: 0.35,
    outer: 0.92,
    castsShadow: true,
  });

  // Stars that glow on the ceiling and the far wall, all night.
  const sky = new Model();
  const r = random(77);
  const green = kit.shared({
    baseColor: [0.75, 0.8, 0.6],
    roughness: 0.7,
    emissive: [0.24, 0.42, 0.16],
    atNight: true,
  });
  for (let i = 0; i < 46; i++) {
    const s = 0.2 + 0.32 * r() ** 2;
    star(
      sky.flat(green),
      [ROOM.min[0] + 2 + r() * 36, ROOM.max[1] - 0.02, ROOM.min[2] + 1 + r() * 22],
      [1, 0, 0],
      [0, 0, 1],
      s,
      0.03,
    );
  }
  for (let i = 0; i < 12; i++)
    star(
      sky.flat(green),
      [-18.6 + r() * 12, 15.5 + r() * 5, ROOM.min[2] + 0.02],
      [1, 0, 0],
      [0, 1, 0],
      0.2 + 0.2 * r(),
      0.03,
    );
  kit.place(sky, false);

  // Under the bed: dark until somebody brings the bear.
  const STARS = 26;
  const one = new Model();
  star(one.flat(kit.glow(1.9, 1.5, 0.6)), [0, 0, 0], [1, 0, 0], [0, 0, -1], 0.24, 0.04);
  const first = kit.mover(one, STARS, false);
  const places = Array.from(
    { length: STARS },
    (_, i): readonly [number, number, number, number, number] => [
      -19.2 + 7.2 * r(),
      2.75 - 0.95 * r() * r(),
      -14 + 17.6 * ((i + r()) / STARS),
      0.7 + 0.8 * r(),
      r() * 6,
    ],
  );
  const [hx, , hz] = PLACES.honey.at;
  const starLight = [-5.5, 0, 5.5].map((d) =>
    lamp([13, 9.5, 4.2], {
      kind: LightKind.point,
      position: [hx + 0.4, 2.4, hz + d],
      direction: [0, 1, 0],
      range: 12,
      noAir: true,
    }),
  );

  const heads = [0, 1].map(() => {
    const index = addLight(lights, {
      kind: LightKind.spot,
      position: [0, 1, 0],
      direction: [0, 0, 1],
      color: [0, 0, 0],
      range: 16,
      inner: 0.12,
      outer: 0.5,
      castsShadow: true,
    });
    return index * LIGHT_FLOATS;
  });

  let night = 0;
  let goal = 0;
  let shown = -1;
  let starry = 0;
  let time = 0;
  const light: Light = {
    get night() {
      return night;
    },
    stars: 0,
    dim: 0,
    set(on, atOnce = false) {
      goal = on ? 1 : 0;
      if (atOnce) night = goal;
    },
    update(dt, lamps, trains) {
      time += dt;
      night += Math.max(-dt / TURN, Math.min(dt / TURN, goal - night));
      const k = night * night * (3 - 2 * night);
      const at = k + light.dim * 10;
      if (at !== shown) {
        shown = at;
        let l = 0;
        const { sun } = environment;
        for (let i = 0; i < 3; i++) {
          sun.direction[i] = k > 0.5 ? NIGHT.direction[i]! : DAY.direction[i]!;
          l += sun.direction[i]! ** 2;
          // Out at the middle, where the sun gives way to the moon.
          sun.color[i] = k > 0.5 ? NIGHT.sun[i]! * (2 * k - 1) : DAY.sun[i]! * (1 - 2 * k);
          environment.ambient[i] = mix(DAY.ambient[i]!, NIGHT.ambient[i]!, k);
          environment.fogColor[i] = 0;
        }
        l = Math.sqrt(l);
        for (let i = 0; i < 3; i++) sun.direction[i]! /= l;
        environment.sky = mix(DAY.sky, NIGHT.sky, k);
        environment.night = k > 0.5 ? 1 : 0;
        environment.lamps = k * (1 - 0.6 * light.dim);
        environment.exposure = mix(3, 1.4, k);
        environment.fogDensity = 0.0005;
        environment.rain = environment.wetness = 0;
        environment.clouds = 0.25;
        floorLamp(k * (1 - 0.72 * light.dim));
        deskLamp(k * (1 - light.dim));
        cosy(k * (1 - 0.6 * light.dim));
      }
      starry += (light.stars - starry) * (1 - Math.exp(-1.8 * dt));
      for (let i = 0; i < STARS; i++) {
        const [x, y, z, size, turn] = places[i]!;
        // One after the other, and they twinkle.
        const on = Math.max(0, Math.min(1, starry * 2.4 - (i / STARS) * 1.3));
        if (on <= 0.01) kit.hide(first + i);
        else
          kit.put(
            first + i,
            x,
            y,
            z,
            // They hang and face the room, so whoever looks under the bed sees stars and not their rims.
            Math.PI / 2 + 0.7 * Math.sin(turn + time * 0.3),
            1.25,
            0,
            size * on * (0.9 + 0.12 * Math.sin(time * 3 + i * 2)),
          );
      }
      const glow = starry * (0.92 + 0.08 * Math.sin(time * 2.2));
      for (const s of starLight) s(glow);
      const { data } = lights;
      for (let i = 0; i < 2; i++) {
        const o = heads[i]!;
        const lampAt = lamps[i]!;
        // By day it is only a glimmer; under the bed it shows the way.
        const dark = lampAt[0]! < -11.4 && lampAt[1]! < 3 ? 1 : 0.12 + 0.88 * k;
        const power = i < trains ? 85 * dark * (1 - light.dim) : 0;
        for (let j = 0; j < 3; j++) {
          data[o + j] = lampAt[j]! + lampAt[3 + j]! * 0.12;
          data[o + 8 + j] = lampAt[3 + j]!;
        }
        data[o + 9]! -= 0.2;
        data[o + 4] = power;
        data[o + 5] = power * 0.76;
        data[o + 6] = power * 0.42;
      }
    },
  };
  return light;
}
