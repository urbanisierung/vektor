/** The hero: a small enamel kettle on copper feet. Everything it does with its body is here. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { MOVE, S, TANK, type World, type Event } from "../core/world";
import { ball, turned } from "../look/forms";
import { type Kit, Model } from "../look/kit";

const TAU = Math.PI * 2;
/** How much larger than the box that the rules move: so one sees it well. */
const SIZE = 1.18;
/** Height of the belly's bottom over the soles. */
const LEGS = 0.17;

function shape(kit: Kit) {
  const { stuff } = kit;
  const white = stuff.of("enamel", 0xf2eee2, { clearcoat: 0.8 });
  const blue = stuff.of("enamel", 0x23489a, { clearcoat: 0.8 });
  const copper = stuff.plain({ baseColor: [0.9, 0.46, 0.28], roughness: 0.24, metallic: 1 });
  const black = stuff.plain({ baseColor: [0.012, 0.012, 0.016], roughness: 0.12, clearcoat: 1 });
  const wood = stuff.of("board", 0xc98a52, { clearcoat: 0.3 });
  const shine = stuff.plain({
    baseColor: [0.9, 0.9, 0.9],
    roughness: 0.3,
    emissive: [0.9, 0.9, 0.9],
  });
  const cheek = stuff.plain({ baseColor: [0.8, 0.28, 0.2], roughness: 0.6 });

  const body = new Model();
  // Belly: heights from its own bottom, rim and shoulder.
  turned(
    body.round(white),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.34],
      [0.03, 0.4],
      [0.12, 0.445],
      [0.24, 0.45],
      [0.36, 0.42],
      [0.47, 0.35],
      [0.54, 0.28],
      [0.56, 0.255],
      [0.56, 0],
    ],
    40,
  );
  turned(
    body.round(blue),
    [0, 0, 0],
    [
      [-0.012, 0.3],
      [-0.012, 0.385],
      [0.02, 0.408],
      [0.05, 0.42],
      [0.052, 0.38],
    ],
    40,
  );
  turned(
    body.round(blue),
    [0, 0, 0],
    [
      [0.545, 0.25],
      [0.55, 0.285],
      [0.572, 0.29],
      [0.585, 0.27],
      [0.58, 0.24],
    ],
    36,
  );
  // The spout goes ahead (+z) and up: a tube that gets thinner and opens.
  const spout: V3[][] = [];
  const way: [number, number, number][] = [
    [0.36, 0.16, 0.15],
    [0.46, 0.19, 0.125],
    [0.56, 0.27, 0.098],
    [0.63, 0.38, 0.08],
    [0.69, 0.48, 0.072],
    [0.75, 0.54, 0.076],
  ];
  way.forEach(([z, y, r], i) => {
    const [a, b] = [way[Math.max(0, i - 1)]!, way[Math.min(way.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dz, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    spout.push(
      Array.from({ length: 16 }, (_, k): V3 => {
        const t = (k / 16) * TAU;
        const [u, v] = [Math.cos(t) * r, Math.sin(t) * r];
        return [u, y + v * dz, z - v * dy];
      }),
    );
  });
  body.round(white).grid(spout, true);
  body.round(white).grid(spout.toReversed(), true);
  const lip = spout.at(-1)!;
  body.round(blue).pipe([...lip, lip[0]!, lip[1]!], 0.017, 7);
  // Ears that hold the handle.
  for (const side of [-1, 1])
    ball(body.round(copper), [side * 0.33, 0.49, 0], [0.04, 0.055, 0.055], 12);
  // Eyes to both sides of the spout, looking ahead; the lids are movers.
  for (const side of [-1, 1]) {
    const a = side * 0.72;
    const at: V3 = [Math.sin(a) * 0.405, 0.33, Math.cos(a) * 0.405];
    ball(body.round(black), at, [0.075, 0.1, 0.06], 16);
    ball(
      body.round(shine),
      [at[0] * 1.1 - side * 0.006, 0.375, at[2] * 1.1 + 0.012],
      [0.02, 0.024, 0.014],
      8,
    );
    const c = side * 1.12;
    ball(
      body.round(cheek),
      [Math.sin(c) * 0.432, 0.225, Math.cos(c) * 0.432],
      [0.045, 0.034, 0.022],
      10,
    );
  }

  const lid = new Model();
  turned(
    lid.round(blue),
    [0, 0, 0],
    [
      [0, 0.26],
      [0.02, 0.272],
      [0.045, 0.25],
      [0.09, 0.17],
      [0.115, 0.08],
      [0.12, 0],
    ],
    32,
  );
  turned(
    lid.round(copper),
    [0, 0, 0],
    [
      [0.11, 0.035],
      [0.135, 0.03],
      [0.15, 0.03],
    ],
    12,
  );
  ball(lid.round(wood), [0, 0.195, 0], [0.062, 0.055, 0.062], 16);

  // The handle's foot is its hinge: a bow from ear to ear with a grip of wood.
  const handle = new Model();
  const bow = Array.from({ length: 19 }, (_, i): V3 => {
    const t = (i / 18) * Math.PI;
    return [Math.cos(t) * 0.35, Math.sin(t) ** 0.8 * 0.43, 0];
  });
  handle.round(copper).pipe(bow, 0.018, 8);
  handle.round(wood).pipe(bow.slice(6, 13), 0.036, 12);

  const foot = new Model();
  ball(foot.round(copper), [0, 0.065, 0.045], [0.085, 0.065, 0.125], 14, 0.9);
  foot.round(copper).pipe(
    [
      [0, 0.07, 0],
      [0, 0.2, 0],
    ],
    0.03,
    8,
  );

  const blink = new Model();
  ball(blink.round(white), [0, 0, 0], [0.09, 0.115, 0.075], 14);
  return { body, lid, handle, foot, blink };
}

export interface Kettle {
  show(event: Event): void;
  /** Reads the world between two steps: `x`, `y` are where it is in the picture. */
  update(dt: number, time: number, x: number, y: number): void;
  /** Radians, for the camera's sake and the pictures'. */
  yaw: number;
  /** The end of the spout in the world. */
  readonly spout: Float32Array;
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function createKettle(kit: Kit, world: World): Kettle {
  const parts = shape(kit);
  const body = kit.mover(parts.body);
  const lid = kit.mover(parts.lid);
  const handle = kit.mover(parts.handle);
  const feet = kit.mover(parts.foot, 2);
  const lids = kit.mover(parts.blink, 2, false);
  const { effects, lights } = kit.engine;
  // A little light of its own from where one looks on: it is never lost in the shade.
  const glow = addLight(lights, {
    kind: LightKind.point,
    position: [0, 0, 0],
    direction: [0, 1, 0],
    color: [7, 6.6, 6],
    range: 5.5,
    noAir: true,
  });

  let stretch = 0;
  let stretching = 0;
  let stride = 0;
  let tilt = 0;
  let spin = 0;
  let lidUp = 0;
  let lidSpeed = 0;
  let swing = 0;
  let swinging = 0;
  let last = 0;
  let happy = 0;
  const spout = new Float32Array(3);

  /** A place in the body's own space, into the world. */
  const at = new Float64Array(3);
  const place = (
    slot: number,
    px: number,
    py: number,
    pz: number,
    x: number,
    y: number,
    yaw: number,
    pitch: number,
    wide: number,
    tall: number,
    ownPitch = 0,
    ownYaw = 0,
    size = 1,
  ): void => {
    const [c, s, cc, ss] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const [lx, ly, lz] = [px * wide, py * tall, pz * wide];
    const [ty, tz] = [ly * cc - lz * ss, ly * ss + lz * cc];
    at[0] = x + lx * c + tz * s;
    at[1] = y + ty;
    at[2] = -lx * s + tz * c;
    kit.put(slot, at[0], at[1], at[2], yaw + ownYaw, pitch + ownPitch, 0, wide * size, tall * size);
  };

  const kettle: Kettle = {
    yaw: Math.PI / 2 - 0.72,
    spout,
    show({ kind, x, y, n }) {
      switch (kind) {
        case "jump":
        case "walljump":
          stretching += 5;
          lidSpeed -= 0.6;
          for (let i = 0; i < 5; i++)
            effects.emit(0, x + (i - 2) * 0.12, y + 0.05, 0.1, (i - 2) * 0.5, 0.3, 0.2, 1);
          break;
        case "puff":
          stretching += 6;
          lidSpeed += 3;
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            effects.emit(0, x, y + 0.05, 0, Math.cos(a) * 2.6, -3.5, Math.sin(a) * 2, 2);
          }
          break;
        case "dash":
          lidSpeed += 2;
          for (let i = 0; i < 12; i++)
            effects.emit(
              0,
              x - n * 0.4,
              y + 0.4,
              0,
              -n * (3 + i * 0.7),
              0.4 * Math.sin(i * 2.4),
              0.5 * Math.cos(i * 2.4),
              2,
            );
          break;
        case "land":
          stretching -= Math.min(9, n * 0.45);
          lidSpeed += Math.min(2.4, n * 0.12);
          if (n > 9)
            for (let i = 0; i < 6; i++)
              effects.emit(0, x, y + 0.08, 0.2, (i - 2.5) * 0.9, 0.5, 0.3, 1);
          break;
        case "thud":
          stretching -= 11;
          lidSpeed += 4;
          for (let i = 0; i < 16; i++)
            effects.emit(0, x, y + 0.1, 0.1, (i - 7.5) * 0.8, 0.7, 0.4, 1);
          break;
        case "stomp":
        case "bounce":
          stretching += 7;
          break;
        case "hurt":
          lidSpeed += 5;
          swinging += 8;
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU;
            effects.emit(
              2,
              x,
              y + 0.7,
              0,
              Math.cos(a) * 3,
              4 + 2 * Math.sin(i * 1.7),
              Math.sin(a) * 3,
              2,
            );
          }
          break;
        case "boil":
          lidSpeed += 5;
          break;
        case "goal":
          happy = 1;
          break;
        case "back":
          spin = 0;
          stretching += 4;
      }
    },
    update(dt, time, x, y) {
      const { state: s } = world;
      const [vx, vy] = [s[S.vx]!, s[S.vy]!];
      const face = s[S.face]!;
      const grounded = s[S.on]! > 0;
      const dash = s[S.dash]! > 0;
      const boil = s[S.boil]! > 0;
      const gone = s[S.gone]!;
      const done = s[S.done]! > 0;
      // Turned a little to who looks on, so that both eyes are seen.
      const wanted = done ? 0 : face * (Math.PI / 2 - 0.72);
      kettle.yaw += (wanted - kettle.yaw) * ease(dash ? 40 : 16, dt);
      stretching += (-stretch * 190 - stretching * 15) * dt;
      stretch += stretching * dt;
      const pull = Math.max(-0.35, Math.min(0.35, stretch + (grounded ? 0 : vy * 0.006)));
      const breath = 0.012 * Math.sin(time * 2.6) + (boil ? 0.02 * Math.sin(time * 34) : 0);
      const tall = 1 + pull + breath;
      const wide = 1 / Math.sqrt(1 + pull);
      const speed = Math.abs(vx);
      stride += (grounded ? speed : 5) * dt * 2.5;
      const run = Math.min(1, speed / MOVE.speed);
      const lean = dash ? 0.5 : grounded ? run * 0.2 : Math.max(-0.35, Math.min(0.3, -vy * 0.018));
      tilt += (lean - tilt) * ease(14, dt);
      const slam = s[S.slam]! > 0;
      spin = slam ? Math.min(TAU, spin + dt * 34) : 0;
      if (gone > 0) spin = (40 - Math.min(40, gone)) * 0.05;
      const bob = grounded ? Math.abs(Math.sin(stride)) * 0.075 * run : 0;
      const blinkNow = (time * 0.31) % 1 < 0.03 || s[S.safe]! > 60 || (done && happy > 0);
      // Blinking out: gone, or just hurt.
      const seen =
        gone > 0
          ? Math.max(0, gone / 55)
          : s[S.safe]! > 0 && Math.floor(time * 14) % 2
            ? 0.0001
            : 1;
      const yaw = kettle.yaw;
      const pitch = tilt - spin;
      const base = y + LEGS * tall * SIZE + bob;
      // It turns about its middle in the air.
      const middle = 0.3;
      const shift = spin ? middle : 0;
      const put = (slot: number, px: number, py: number, pz: number, own = 0, ownYaw = 0): void =>
        place(
          slot,
          px,
          py - shift,
          pz,
          x,
          base + shift,
          yaw,
          pitch,
          wide * seen,
          tall * seen,
          own,
          ownYaw,
        );
      put(body, 0, 0, 0);
      // The lid dances when it boils.
      lidSpeed += (-lidUp * 260 - lidSpeed * 9) * dt;
      lidUp += lidSpeed * dt;
      const dance = boil ? 0.035 + 0.03 * Math.abs(Math.sin(time * 21)) : 0;
      put(lid, 0, 0.565 + Math.max(0, lidUp) + dance, 0, boil ? 0.16 * Math.sin(time * 27) : 0);
      // The handle hangs back when it starts and swings on when it stops.
      const push = (vx - last) * face;
      last = vx;
      swinging += (-swing * 90 - swinging * 5) * dt - push * 0.16;
      swing = Math.max(-1.1, Math.min(1.1, swing + swinging * dt));
      put(handle, 0, 0.49, 0, -0.22 - swing - tilt * 0.4);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        const step = stride + (i ? Math.PI : 0);
        const [sin, cos] = [Math.sin(step), Math.cos(step)];
        const lift = grounded ? Math.max(0, cos) * 0.13 * run : 0.02 - Math.max(0, vy) * 0.004;
        const reach = grounded ? sin * 0.2 * run : (i ? 0.12 : -0.1) * (slam ? 0 : 1);
        const [c, sn] = [Math.cos(yaw), Math.sin(yaw)];
        const size = seen * SIZE;
        const px = side * 0.17;
        if (spin) put(feet + i, px, -LEGS, 0);
        else
          kit.put(
            feet + i,
            x + px * SIZE * c + reach * sn,
            y + lift,
            -px * SIZE * sn + reach * c,
            yaw,
            grounded ? -cos * 0.4 * run : 0.45,
            0,
            size,
          );
        const a = side * 0.72;
        if (blinkNow && gone === 0) put(lids + i, Math.sin(a) * 0.4, 0.33, Math.cos(a) * 0.4, 0, a);
        else kit.hide(lids + i);
      }
      const reach = 0.78 * wide * SIZE;
      const lamp = glow * LIGHT_FLOATS;
      lights.data[lamp] = x + 0.8;
      lights.data[lamp + 1] = y + 2;
      lights.data[lamp + 2] = 3;
      spout[0] = x + Math.sin(yaw) * reach;
      spout[1] = base + 0.56 * tall * SIZE - Math.sin(pitch) * reach;
      spout[2] = Math.cos(yaw) * reach;
      // Steam: a thread that shows how full it is, a jet when it boils.
      const full = s[S.water]! / TANK.most;
      if (gone === 0 && dt > 0) {
        if (boil)
          effects.emit(
            0,
            spout[0]!,
            spout[1]!,
            spout[2]!,
            Math.sin(yaw) * 3 + vx * 0.4,
            3.4,
            Math.cos(yaw) * 2,
            70 * dt,
          );
        else
          effects.emit(
            0,
            spout[0]!,
            spout[1]!,
            spout[2]!,
            Math.sin(yaw) * 0.5 + vx * 0.3,
            0.9,
            0.2,
            (1 + full * 7) * dt,
          );
        if (dash) effects.emit(0, x - face * 0.5, y + 0.4, 0, -face * 4, 0.4, 0, 90 * dt);
        if (s[S.wall]! !== 0)
          effects.emit(0, x + s[S.wall]! * 0.45, y + 0.3, 0.2, 0, 0.8, 0.2, 20 * dt);
      }
    },
  };
  return kettle;
}
