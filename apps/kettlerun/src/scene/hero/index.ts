/** The hero: Tilly, a young otter who carries the old kettle home on her back. Everything she does with her body is here. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import { breathe, type V3 } from "@vektor/shell";
import { type Event, MOVE, S, TANK, type World } from "../../core/world";
import type { Kit } from "../../look/kit";
import {
  EYE,
  HIP,
  NECK,
  RIBBON,
  type Shape,
  shapes,
  SHIN,
  SPOUT,
  TAIL,
  THIGH,
  UPPER,
  FORE,
} from "./body";
import { Bones } from "./bones";

const TAU = Math.PI * 2;
/** How much larger than she is modelled. */
const SIZE = 1.12;
/** About where she turns over in the air. */
const MIDDLE = 0.52;
/** The ankle over the sole. */
const ANKLE = 0.055;
/** How far beside the stove she cheers. */
const ASIDE = 1.5;
/** Turned out of the side view, so that one sees her face. */
const SIDE = Math.PI / 2 - 0.62;
const PACK: V3 = [0, 0.03, -0.365];

export interface Hero {
  show(event: Event): void;
  /** Reads the world between two steps: `x`, `y` are where she is in the picture. */
  update(dt: number, time: number, x: number, y: number): void;
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** Left and right. */
const pair = async (one: (side: number) => Promise<number>): Promise<[number, number]> => [
  await one(1),
  await one(-1),
];

/** What glides from pose to pose. */
const enum G {
  lean,
  tilt,
  headPitch,
  headYaw,
  headRoll,
  armL,
  armR,
  outL,
  outR,
  elbowL,
  elbowR,
  footLZ,
  footLY,
  footRZ,
  footRY,
  toes,
  tail,
  curl,
  wind,
  lid,
  brow,
  browTilt,
  lookX,
  lookY,
  ears,
  crouch,
  count,
}

export async function createHero(kit: Kit, world: World): Promise<Hero> {
  const make = shapes(kit);
  const bones = new Bones(kit);
  const part = async (shape: () => Shape, casts = true): Promise<number> => {
    await breathe();
    return kit.moverOf(shape(), 1, casts);
  };
  const joint = async (
    parent: number,
    [x, y, z]: V3,
    shape?: () => Shape,
    casts = true,
  ): Promise<number> => bones.add(parent, x, y, z, shape ? await part(shape, casts) : -1);

  const root = await joint(-1, [0, 0, 0]);
  const middle = await joint(root, [0, MIDDLE, 0]);
  const base = await joint(middle, [0, HIP - MIDDLE, 0]);
  await joint(base, [0, 0, 0], make.hips);
  const chest = await joint(base, [0, 0, 0], make.chest);
  const neck = await joint(chest, [0, NECK, 0.012]);
  await joint(neck, [0, 0.0, 0], make.knot);
  const head = await joint(neck, [0, 0.03, 0], make.head);
  const ears = await pair((s) => joint(head, [s * 0.2, 0.395, -0.03], () => make.ear(s)));
  const balls = await pair((s) => joint(head, [s * EYE[0], EYE[1], EYE[2]], make.eye, false));
  const irises = await pair((s) => joint(balls[s > 0 ? 0 : 1]!, [0, 0, 0], make.iris, false));
  const lids = await pair((s) => joint(balls[s > 0 ? 0 : 1]!, [0, 0, 0], make.lid, false));
  const brows = await pair((s) =>
    joint(head, [s * EYE[0], EYE[1] + 0.118, EYE[2] + 0.052], () => make.brow(s), false),
  );
  const mouth: V3 = [0, 0.135, 0.333];
  const smile = await joint(head, mouth, make.smile, false);
  const gape = await joint(head, mouth, make.gape, false);

  const uppers = await pair((s) => joint(chest, [s * 0.158, 0.232, 0.0], () => make.upper(s)));
  const fores = await pair((s) => joint(uppers[s > 0 ? 0 : 1]!, [0, -UPPER, 0], make.fore));
  const hands = await pair((s) => joint(fores[s > 0 ? 0 : 1]!, [0, -FORE, 0], () => make.hand(s)));
  const thighs = await pair((s) => joint(base, [s * 0.088, -0.01, 0], make.thigh));
  const shins = await pair((s) => joint(thighs[s > 0 ? 0 : 1]!, [0, -THIGH, 0], make.shin));
  const feet = await pair((s) => joint(shins[s > 0 ? 0 : 1]!, [0, -SHIN, 0], () => make.foot(s)));

  const tail: number[] = [];
  for (let i = 0; i < TAIL.length; i++)
    tail.push(
      await joint(i ? tail[i - 1]! : base, i ? [0, 0, -TAIL[i - 1]!] : [0, 0.0, -0.1], () =>
        make.tail(i),
      ),
    );
  const ribbons: number[][] = [];
  for (const s of [0, 1]) {
    const chain: number[] = [];
    for (let i = 0; i < 3; i++)
      chain.push(
        await joint(
          i ? chain[i - 1]! : neck,
          i ? [0, 0, -RIBBON] : [0.09 + s * 0.02, 0.0, -0.13],
          () => make.ribbon(i),
        ),
      );
    ribbons.push(chain);
  }

  // The kettle: once on her back, once on the stove at the end.
  const gear = [make.pack, make.cover, make.handle];
  const slots: number[] = [];
  for (const shape of gear) {
    await breathe();
    slots.push(kit.moverOf(shape(), 2));
  }
  const kettle = (on: Bones, parent: number, copy: number): [number, number, number] => {
    const pot = on.add(parent, ...PACK, slots[0]! + copy);
    return [
      pot,
      on.add(pot, 0, 0.274, 0, slots[1]! + copy),
      on.add(pot, 0, 0.235, 0, slots[2]! + copy),
    ];
  };
  const [pack, cover, handle] = kettle(bones, chest, 0);
  const stage = new Bones(kit);
  const [pot, , grip] = kettle(stage, -1, 1);

  const { effects, lights } = kit.engine;
  // A little light of its own from where one looks on: she is never lost in the shade.
  const glow = addLight(lights, {
    kind: LightKind.point,
    position: [0, 0, 0],
    direction: [0, 1, 0],
    color: [14, 12.8, 11.2],
    range: 5.5,
    noAir: true,
  });

  const g = new Float64Array(G.count);
  let fresh = true;
  let yaw = SIDE;
  let stretch = 0;
  let stretching = 0;
  let stride = 0;
  let flip = 1;
  let spin = 0;
  let coverUp = 0;
  let coverSpeed = 0;
  let swing = 0;
  let swinging = 0;
  let last = 0;
  let still = 0;
  let ouch = 0;
  let glad = 0;
  let finished = 0;
  const spout = new Float32Array(3);
  const from = new Float32Array(3);

  /** Bends a leg so that its ankle comes to `y` over the ground and `z` ahead. `toes` up is positive. */
  const leg = (i: number, y: number, z: number, toes: number): void => {
    const dy = y + ANKLE - (HIP - 0.01);
    const d = clamp(Math.hypot(dy, z), 0.1, THIGH + SHIN - 0.002);
    const way = Math.atan2(-z, -dy);
    const a = Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1));
    const b = Math.acos(clamp((SHIN ** 2 + d * d - THIGH ** 2) / (2 * SHIN * d), -1, 1));
    bones.turn(thighs[i]!, way - a, 0, i ? -0.04 : 0.04);
    bones.turn(shins[i]!, a + b);
    bones.turn(feet[i]!, -way - b - toes, i ? -0.14 : 0.14);
  };
  const burst = (n: number, x: number, y: number, wide: number, up: number): void => {
    for (let i = 0; i < n; i++)
      effects.emit(0, x, y, 0.1, (i - (n - 1) / 2) * wide, up, 0.3, n > 12 ? 1 : 1.2);
  };

  return {
    show({ kind, x, y, n }) {
      switch (kind) {
        case "jump":
        case "walljump":
          stretching += 5;
          coverSpeed -= 0.4;
          burst(5, x, y + 0.05, 0.5, 0.3);
          break;
        case "puff":
          stretching += 4;
          coverSpeed += 2;
          flip = 0;
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            effects.emit(0, x, y + 0.05, 0, Math.cos(a) * 2.6, -3.5, Math.sin(a) * 2, 2);
          }
          break;
        case "dash":
          coverSpeed += 1.4;
          for (let i = 0; i < 12; i++)
            effects.emit(
              0,
              x - n * 0.6,
              y + 0.5,
              0,
              -n * (3 + i * 0.7),
              0.4 * Math.sin(i * 2.4),
              0.5 * Math.cos(i * 2.4),
              2,
            );
          break;
        case "land":
          stretching -= Math.min(7, n * 0.36);
          coverSpeed += Math.min(1.4, n * 0.07);
          if (n > 9) burst(6, x, y + 0.08, 0.9, 0.5);
          break;
        case "thud":
          stretching -= 9;
          coverSpeed += 2.4;
          burst(16, x, y + 0.1, 0.8, 0.7);
          break;
        case "stomp":
        case "bounce":
          stretching += 6;
          break;
        case "sugar":
          glad = 1;
          break;
        case "hurt":
          coverSpeed += 3;
          swinging += 8;
          ouch = 0.7;
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU;
            effects.emit(
              2,
              x,
              y + 0.8,
              0,
              Math.cos(a) * 3,
              4 + 2 * Math.sin(i * 1.7),
              Math.sin(a) * 3,
              2,
            );
          }
          break;
        case "boil":
          coverSpeed += 3;
          glad = 1.2;
          break;
        case "back":
          spin = 0;
          flip = 1;
          stretching += 4;
      }
    },
    update(dt, time, x, y) {
      const { state: s } = world;
      const [vx, vy, face] = [s[S.vx]!, s[S.vy]!, s[S.face]!];
      const grounded = s[S.on]! > 0;
      const dash = s[S.dash]! > 0;
      const boil = s[S.boil]! > 0;
      const slam = s[S.slam]! > 0;
      const wall = grounded ? 0 : s[S.wall]!;
      const gone = s[S.gone]!;
      const done = s[S.done]! > 0;
      finished = done ? finished + dt : 0;
      ouch = Math.max(0, ouch - dt);
      glad = Math.max(0, glad - dt);
      const speed = Math.abs(vx);
      const run = Math.min(1, speed / MOVE.speed);
      const skids = grounded && vx * face < -1;
      still = grounded && speed < 0.3 && !done && gone === 0 ? still + dt : 0;
      const bored = still > 4;
      // Every nine seconds she waves at whoever looks on.
      const wave = bored && (still - 4) % 9 < 2.2;
      const cheers = finished > 0.62;

      const wanted = done
        ? finished < 0.55
          ? -0.5
          : 0.3
        : wall
          ? wall * (Math.PI / 2 - 0.35)
          : face * (bored ? 0.35 : SIDE);
      yaw += (wanted - yaw) * (fresh ? 1 : ease(dash ? 40 : 15, dt));
      stretching += (-stretch * 190 - stretching * 16) * dt;
      stretch += stretching * dt;
      const pull = clamp(stretch + (grounded ? 0 : clamp(vy * 0.004, -0.06, 0.08)), -0.3, 0.3);
      stride += (grounded ? speed : 0) * dt * 2.15;

      // Turns over: a somersault with the puff, a roll before the slam.
      flip = grounded || dash || wall ? 1 : Math.min(1, flip + dt / 0.42);
      spin = slam ? Math.min(TAU, spin + dt * 34) : 0;
      const rolls = (flip < 1 ? smooth(flip) * TAU : 0) + spin;
      const tucked = flip < 0.85 || (slam && spin < TAU) ? 1 : 0;

      const to = (k: G, value: number, rate = 16): number =>
        (g[k]! += (value - g[k]!) * (fresh ? 1 : ease(rate, dt)));
      const [sin, cos] = [Math.sin(stride), Math.cos(stride)];
      const breath = Math.sin(time * 2.4);
      const rising = clamp(vy / 14, -1, 1);

      // Body.
      const lean = to(
        G.lean,
        cheers
          ? -0.08
          : dash
            ? 0.1
            : skids
              ? -0.35
              : tucked
                ? 0.75
                : wall
                  ? 0.05
                  : grounded
                    ? 0.03 + run * 0.36
                    : 0.12 + 0.16 * rising,
      );
      const tilt = to(G.tilt, dash ? 1.12 : wall ? -0.1 : slam ? -0.1 : 0, dash ? 30 : 14);
      const bob = grounded ? Math.abs(sin) * 0.055 * run : 0;
      const hop = cheers && finished < 6 ? Math.abs(Math.sin((finished - 0.62) * 7)) * 0.34 : 0;
      const crouch = to(G.crouch, skids ? 0.07 : tucked ? 0.0 : wall ? 0.03 : 0.012 * (1 + breath));
      const tall = 1 + pull;
      const wide = 1 / Math.sqrt(1 + pull);
      const hurtNow = s[S.safe]! > 0 && !done && Math.floor(time * 14) % 2 === 1;
      const seen = gone > 0 ? Math.max(0.0001, gone / 55) : hurtNow ? 0.0001 : 1;

      // At the end she steps aside, so that the kettle gets the stove.
      const hopped = smooth(finished / 0.5);
      const goalX = world.level.goal[0];
      const rootX = x + (goalX - ASIDE - x) * hopped;
      const rootY = y + (hopped > 0 && hopped < 1 ? Math.sin(hopped * Math.PI) * 0.75 : hop);
      bones.move(root, rootX, rootY, 0);
      bones.turn(root, 0, yaw + (cheers ? 0.25 * Math.sin(finished * 3.5) : 0));
      bones.size(root, SIZE * wide * seen, SIZE * tall * seen);
      const fading = gone > 0 ? (40 - Math.min(40, gone)) * 0.05 : 0;
      bones.turn(middle, tilt + rolls + fading);
      bones.move(base, 0, HIP - MIDDLE - crouch + bob * 0.6, 0);
      bones.turn(
        chest,
        lean + (grounded ? 0.03 * Math.cos(stride * 2) * run : 0),
        -0.2 * sin * run * (grounded ? 1 : 0),
        cheers ? 0.08 * Math.sin(finished * 7) : 0.02 * Math.sin(time * 1.2),
      );
      const b = 1 + 0.012 * breath;
      bones.size(chest, b, 1, b);

      // Legs: on the ground they step, in the air they reach.
      const air = !grounded || dash || cheers;
      const tuck = tucked || (cheers && hop > 0.12);
      const foot = [
        [
          to(G.footLZ, dash ? -0.2 : tuck ? 0.13 : wall ? 0.13 : rising > 0 ? 0.13 : 0.1),
          to(G.footLY, dash ? 0.05 : tuck ? 0.17 : wall ? 0.13 : rising > 0 ? 0.15 : 0.03),
        ],
        [
          to(G.footRZ, dash ? -0.24 : tuck ? 0.1 : wall ? 0.06 : rising > 0 ? -0.16 : -0.09),
          to(G.footRY, dash ? 0.1 : tuck ? 0.16 : wall ? 0.02 : rising > 0 ? 0.05 : 0.08),
        ],
      ] as const;
      const toes = to(G.toes, dash ? -1.1 : rising > 0 ? -0.5 : 0.15);
      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        if (air) leg(i, foot[i][1], foot[i][0], cheers ? -0.4 * hop * 3 : toes);
        else if (skids) leg(i, crouch, i ? 0.02 : 0.24, i ? 0 : 0.35);
        else {
          const up = Math.max(0, cos * way);
          leg(
            i,
            crouch - bob * 0.6 + up * 0.17 * run + Math.max(0, -sin * way) * 0.05 * run,
            sin * way * 0.275 * run + way * 0.015,
            run * (up * 0.35 * sin * way - Math.max(0, -sin * way) * 0.75),
          );
        }
      }

      // Arms: forward is negative.
      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        const out = way * (0.16 + 0.02 * breath);
        let [arm, side, elbow] = [0.05 + 0.03 * breath, out, -0.35];
        if (cheers)
          [arm, side, elbow] = [
            -2.75 + 0.25 * Math.sin(finished * 14 + i),
            way * 0.42,
            -0.3 - 0.25 * Math.sin(finished * 14 + i * 2),
          ];
        else if (dash) [arm, side, elbow] = [i ? 0.9 : 0.75, way * 0.3, -0.1];
        else if (tucked) [arm, side, elbow] = [-1.0, way * 0.05, -1.5];
        else if (wall) [arm, side, elbow] = [i ? -1.5 : -2.1, way * 0.1, -0.5];
        else if (ouch > 0.2) [arm, side, elbow] = [-0.9, way * 1.1, -0.7];
        else if (skids) [arm, side, elbow] = [i ? -1.1 : 0.7, way * 0.55, -0.7];
        else if (!grounded)
          [arm, side, elbow] =
            rising > 0.1
              ? [i ? 0.7 : -1.25, way * 0.35, i ? -0.5 : -0.75]
              : [-1.4 - 0.3 * Math.sin(time * 17 + i * 2), way * 0.95, -0.45];
        else if (run > 0.05)
          [arm, side, elbow] = [
            0.1 - sin * way * 0.95 * run,
            way * (0.18 + 0.1 * run),
            -0.4 - 1.05 * run + sin * way * 0.25 * run,
          ];
        else if (wave && i === (face > 0 ? 1 : 0))
          [arm, side, elbow] = [-2.3, way * 1.05, -0.55 - 0.45 * Math.sin(time * 11)];
        const stepping = grounded && run > 0.05;
        const rate = stepping ? 30 : 17;
        bones.turn(
          uppers[i],
          to(i ? G.armR : G.armL, arm, rate),
          0,
          to(i ? G.outR : G.outL, side, rate),
        );
        bones.turn(fores[i], to(i ? G.elbowR : G.elbowL, elbow, rate));
        bones.turn(hands[i], dash ? 0.5 : -0.12, 0, way * -0.1);
      }

      // Head: it stays level while the body leans, and looks about when nothing happens.
      const glance = still > 1.2 ? Math.sin(time * 0.7) * Math.max(0, Math.sin(time * 0.23)) : 0;
      const pitch = to(
        G.headPitch,
        dash
          ? -1.0
          : tucked
            ? 0.35
            : cheers
              ? -0.12
              : wall
                ? 0.15
                : -lean * 0.85 + (grounded ? 0 : clamp(-rising * 0.25, -0.2, 0.28)),
      );
      bones.turn(neck, 0.4 * pitch);
      bones.turn(
        head,
        0.6 * pitch + (grounded ? 0.035 * Math.sin(stride * 2 + 0.6) * run : 0.012 * breath),
        to(G.headYaw, wall ? -wall * 0.7 : bored ? glance * 0.3 : -face * 0.12 + glance * 0.55, 6),
        to(G.headRoll, wave ? 0.2 : cheers ? 0.12 * Math.sin(finished * 7) : 0.05 * glance, 7),
      );
      const flap = to(G.ears, dash ? -0.8 : grounded ? -0.35 * run : -0.5 * rising, 12);
      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        const twitch = (time * 0.37 + i * 0.4) % 1 < 0.04 ? 0.3 : 0;
        bones.turn(ears[i], flap - twitch, way * 0.35, -way * (0.45 + 0.2 * Math.abs(flap)));
      }

      // Face.
      const blink = (time * 0.29) % 1 < 0.035 || (time * 0.29 + 0.07) % 3 < 0.03;
      const squeezed = ouch > 0 || (cheers && Math.sin(finished * 1.7) > -0.2);
      const lid = to(
        G.lid,
        squeezed ? 1.24 : blink ? 1.25 : slam || dash ? -0.6 : boil ? -1.15 : -0.95,
        45,
      );
      const brow = to(G.brow, ouch > 0 || !grounded || cheers || wave ? 0.022 : boil ? 0.03 : 0);
      const cross = to(G.browTilt, dash || slam ? 0.42 : ouch > 0 ? -0.4 : -0.06);
      const lookX = to(G.lookX, clamp(glance * 0.5 + (wall ? -wall * 0.3 : 0), -0.4, 0.4), 12);
      const lookY = to(G.lookY, grounded ? 0 : clamp(-rising * 0.28, -0.3, 0.3), 12);
      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        bones.turn(balls[i], -0.04, way * 0.34);
        bones.size(balls[i], 1, 1.14, 0.96);
        bones.size(irises[i], lid > 0.55 ? 0.0001 : 1);
        bones.turn(irises[i], lookY, -way * 0.2 + lookX);
        bones.turn(lids[i], lid, 0, way * -0.08);
        bones.move(brows[i], way * EYE[0], EYE[1] + 0.118 + brow, EYE[2] + 0.03 - brow * 0.7);
        bones.turn(brows[i], -0.25, way * 0.62, way * cross);
      }
      const open =
        cheers ||
        ouch > 0 ||
        glad > 0 ||
        wave ||
        slam ||
        flip < 1 ||
        boil ||
        // Running is fun, again and again.
        (grounded && run > 0.9 && !skids && (stride + 9) % 44 < 22) ||
        (!grounded && vy < -9);
      const mouthing = cheers ? 1 + 0.15 * Math.sin(finished * 14) : slam || dash ? 0.7 : 0.9;
      const cries = ouch > 0 || slam || (!grounded && vy < -9 && !cheers);
      if (open) bones.size(gape, mouthing * (cries ? 0.62 : 1), mouthing * (cries ? 1.05 : 0.86));
      else bones.size(gape, 0.0001);
      bones.size(smile, open ? 0.0001 : 1);

      // Tail and scarf lag behind.
      const lift = to(G.tail, dash ? 0.1 : clamp(run * 0.42 - vy * 0.035, -0.6, 0.9), 9);
      const curl = to(G.curl, tucked ? 0.35 : dash ? 0 : cheers ? 0.22 : 0.17 - run * 0.09, 9);
      const wag = cheers ? 0.4 : bored ? 0.16 : 0.1;
      for (let i = 0; i < tail.length; i++) {
        const t = time * (cheers ? 9 : 2.1) - i * 0.75;
        bones.turn(
          tail[i]!,
          (i ? curl : -0.62 + lift - lean * 0.3) +
            (grounded
              ? 0.09 * run * Math.sin(stride * 2 - i * 0.9)
              : 0.05 * Math.sin(time * 9 - i)),
          wag * Math.sin(t) * (i ? 0.7 : 1) +
            (grounded ? 0.09 * run * Math.sin(stride - i * 0.6) : 0),
        );
      }
      const wind = to(G.wind, clamp(Math.hypot(vx, vy) / 9, 0.0, 1), 8);
      ribbons.forEach((chain, r) => {
        chain.forEach((bone, i) => {
          const flutter = Math.sin(time * (7 + wind * 14) - i * 1.5 + r * 1.9);
          bones.turn(
            bone,
            i
              ? 0.1 * (1 - wind) + flutter * (0.06 + 0.3 * wind)
              : -1.2 * (1 - wind) -
                  lean * 0.6 -
                  vy * 0.045 * wind +
                  flutter * 0.12 * wind +
                  r * 0.12,
            i ? 0.08 * flutter : 0.5 + 0.35 * r,
            i ? 0 : 0.25 - r * 0.3,
          );
        });
      });

      // The kettle: its lid dances when it boils, its handle swings on when she stops.
      coverSpeed += (-coverUp * 260 - coverSpeed * 9) * dt;
      coverUp += coverSpeed * dt;
      const dance = boil ? 0.022 + 0.02 * Math.abs(Math.sin(time * 21)) : 0;
      const push = (vx - last) * face;
      last = vx;
      swinging += (-swing * 90 - swinging * 5) * dt - push * 0.16;
      swing = clamp(swing + swinging * dt, -1.1, 1.1);
      bones.move(cover, 0, 0.274 + Math.max(0, coverUp) + dance, 0);
      bones.turn(cover, boil ? 0.16 * Math.sin(time * 27) : 0);
      bones.turn(handle, 0.5 - swing);
      bones.size(pack, done ? 0.0001 : 1);
      bones.turn(pack, 0.05 - 0.05 * swing, 0, grounded ? 0.05 * sin * run : 0);
      bones.settle();
      if (done) {
        // It flies in a bow from her back onto the flames.
        if (finished <= dt * 1.5) from.set(spout);
        const t = smooth(finished / 0.6);
        const size = SIZE * 1.25;
        stage.move(
          pot,
          from[0]! + (goalX - from[0]!) * t,
          from[1]! - 0.3 + (y + 0.06 - from[1]! + 0.3) * t + Math.sin(t * Math.PI) * 1.1,
          from[2]! * (1 - t),
        );
        stage.turn(pot, 0, yaw * (1 - t) + 2.1 * t, 0.03 * Math.sin(time * 31) * (t < 1 ? 0 : 1));
        stage.size(pot, size);
        stage.turn(grip, 1.15 * t);
        stage.settle();
        if (dt > 0 && t >= 1) effects.emit(0, goalX + 0.42, y + 0.5, -0.25, 0.7, 1.8, 0, 16 * dt);
      } else for (const slot of slots) kit.hide(slot + 1);
      fresh = false;

      const lamp = glow * LIGHT_FLOATS;
      lights.data[lamp] = rootX + 0.8;
      lights.data[lamp + 1] = y + 2;
      lights.data[lamp + 2] = 3;
      if (!done) bones.at(pack, SPOUT[0], SPOUT[1], SPOUT[2], spout);
      // Steam: a thread that shows how full it is, a jet when it boils.
      const full = s[S.water]! / TANK.most;
      if (gone === 0 && dt > 0 && !done) {
        const [bx, bz] = [-Math.sin(yaw), -Math.cos(yaw)];
        if (boil)
          effects.emit(0, spout[0]!, spout[1]!, spout[2]!, bx * 3 + vx * 0.4, 3.4, bz * 2, 70 * dt);
        else
          effects.emit(
            0,
            spout[0]!,
            spout[1]!,
            spout[2]!,
            bx * 0.5 + vx * 0.3,
            0.9,
            0.2,
            (1 + full * 7) * dt,
          );
        if (dash) effects.emit(0, x - face * 0.7, y + 0.5, 0, -face * 4, 0.4, 0, 90 * dt);
        if (wall) effects.emit(0, x + wall * 0.45, y + 0.3, 0.2, 0, 0.8, 0.2, 20 * dt);
      }
    },
  };
}
