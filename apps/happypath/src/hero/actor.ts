/** Somebody who walks about: turns speed, height and mood into a pose. */
import type { Character, Engine } from "@vektor/engine";
import type { Kit } from "../look/kit";
import { type Body, createBody, type Kind } from "./body";
import { B, type Bone, createPose, pose } from "./rig";

const TAU = Math.PI * 2;
export const turnTo = (from: number, to: number): number => {
  const d = (((to - from) % TAU) + TAU * 1.5) % TAU;
  return d - Math.PI;
};

/** What somebody does besides walking. Each plays once, in seconds. */
const DEEDS = { take: 0.7, wave: 1.8, shrug: 1.3, cheer: 3.2, startle: 0.8 } as const;
export type Deed = keyof typeof DEEDS;

/** Where a bone's angles begin. */
const angle = (b: Bone): number => B[b] * 3;

export class Actor {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  /** Metres per second over the ground. */
  speed = 0;
  /** Off the ground: how fast up. Null on it. */
  rise: number | null = null;
  size = 1;
  visible = false;
  /** Turned to stone: nothing moves any more. */
  stone = false;
  /** Where the head turns to, or null. */
  look: { x: number; y: number; z: number } | null = null;
  readonly matrices: Float32Array;
  private readonly angles = createPose();
  private step = 0;
  private run = 0;
  private air = 0;
  private blink = 2;
  private squash = 1;
  private lift = 0;
  private ear = 0;
  private earSpeed = 0;
  private lastSpeed = 0;
  private lastYaw = 0;
  private lean = 0;
  private headYaw = 0;
  private headPitch = 0;
  private deed: Deed | null = null;
  private since = 0;
  private clock: number;

  constructor(
    readonly kind: Kind,
    private readonly parts: readonly { character: Character; shell: number }[],
    seed: number,
  ) {
    this.matrices = parts[0]!.character.matrices;
    this.clock = seed * 7.3;
  }

  put(x: number, y: number, z: number, yaw = this.yaw): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
  }
  act(deed: Deed): void {
    this.deed = deed;
    this.since = 0;
  }
  land(): void {
    this.squash = 0.8;
  }

  /** `far`: metres to the camera. Fur is only drawn nearby. Returns whether a foot touched the ground just now. */
  update(dt: number, far: number): boolean {
    for (const { character, shell } of this.parts) {
      character.visible = this.visible && (shell === 0 || far < 16);
      character.rate = far > 30 ? 3 : far > 18 ? 2 : 1;
    }
    if (!this.visible) return false;
    if (this.stone) dt = 0;
    const a = this.angles;
    const set = (b: Bone, x: number, y = 0, z = 0): void => {
      const o = angle(b);
      a[o] = x;
      a[o + 1] = y;
      a[o + 2] = z;
    };
    const { sin, cos, max, min, exp } = Math;
    this.clock += dt;
    const t = this.clock;
    const go = min(1, this.speed / 2.2);
    const fast = max(0, min(1, (this.speed - 2.6) / 4.2));
    this.run += (go - this.run) * (1 - exp(-10 * dt));
    this.air += ((this.rise === null ? 0 : 1) - this.air) * (1 - exp(-14 * dt));
    const { run, air } = this;
    const before = this.step;
    this.step += dt * (1.15 + this.speed * 0.36) * run;
    const phase = this.step * TAU;
    const swing = run * (0.55 + 0.5 * fast) * (1 - air);
    const [s, c] = [sin(phase), cos(phase)];
    // The body goes up and down twice in a stride, and further when it runs.
    const bob = run * (0.018 + 0.05 * fast) * Math.abs(s) * (1 - air);
    this.lift += (bob - 0.015 * run - this.lift) * (1 - exp(-30 * dt));
    const breath = sin(t * 1.9);
    const idle = 1 - run;
    const turning = turnTo(this.lastYaw, this.yaw) / max(dt, 0.004);
    this.lastYaw = this.yaw;
    this.lean += (max(-0.3, min(0.3, -turning * 0.055)) * run - this.lean) * (1 - exp(-8 * dt));

    set(
      "hips",
      (0.05 + 0.13 * fast) * run + 0.12 * air,
      0.12 * s * swing,
      this.lean * 0.6 + 0.04 * c * swing + idle * 0.018 * sin(t * 0.7),
    );
    set(
      "chest",
      0.06 * run + 0.1 * fast * run + 0.02 * breath * idle,
      -0.22 * s * swing,
      this.lean * 0.4,
    );
    for (const [k, leg, shin, foot] of LEGS) {
      const q = s * k;
      const forward = -q * swing * 1.05;
      const lifted = max(0, c * k) * swing;
      const tuck = air * (k > 0 ? 0.95 : 0.35);
      set(leg, forward - 0.1 * fast * run - tuck, 0, k * 0.03 * idle);
      set(shin, lifted * (1.25 + 0.5 * fast) + tuck * 1.25 + 0.06 * run, 0, 0);
      set(
        foot,
        -forward * 0.35 - lifted * 0.25 + 0.35 * tuck + max(0, -q) * swing * 0.35,
        k * 0.12,
        0,
      );
    }
    for (const [k, arm, fore, hand] of ARMS) {
      const q = s * k;
      set(
        arm,
        q * swing * 1.05 - 0.15 * run - 0.5 * air,
        0,
        k * (0.4 + 0.12 * run - 0.95 * air - 0.03 * breath * idle),
      );
      set(fore, -0.55 * run - 0.75 * fast * run - 0.21 * idle - 0.4 * air, 0, k * 0.1);
      set(hand, 0, 0, 0);
    }
    // The head looks around, or at something.
    let [wantYaw, wantPitch] = [
      idle * 0.35 * sin(t * 0.43) * sin(t * 0.17 + 1),
      0.03 * breath * idle,
    ];
    if (this.look) {
      const [dx, dy, dz] = [
        this.look.x - this.x,
        this.look.y - this.y - 1.2 * this.size,
        this.look.z - this.z,
      ];
      wantYaw = max(-1, min(1, turnTo(this.yaw, Math.atan2(dx, dz))));
      wantPitch = max(-0.5, min(0.4, -Math.atan2(dy, Math.hypot(dx, dz))));
    }
    this.headYaw += (wantYaw - this.headYaw) * (1 - exp(-6 * dt));
    this.headPitch += (wantPitch - this.headPitch) * (1 - exp(-6 * dt));
    set(
      "head",
      this.headPitch - (0.05 + 0.2 * fast) * run - 0.1 * air,
      this.headYaw + 0.1 * s * swing,
      -this.lean * 0.5 + idle * 0.03 * sin(t * 0.6),
    );

    // Ears are springs: they lag behind whatever the head does.
    const push = (this.speed - this.lastSpeed) * 0.05 + (this.rise ?? 0) * 0.012;
    this.lastSpeed = this.speed;
    const rest = 0.34 * run + 0.5 * fast * run + 0.5 * air * Math.sign(this.rise ?? 0);
    this.earSpeed += ((rest - this.ear) * 130 - this.earSpeed * 9) * dt + push;
    this.ear += this.earSpeed * dt;
    const flap = 0.1 * run * Math.abs(c);
    const twitch = max(0, sin(t * 0.9) - 0.93) * 6;
    set("earL", -this.ear * 0.55 - flap, twitch * 0.5, 0.05 + 0.04 * breath);
    set("earR", -this.ear * 0.55 - flap, 0, -0.05 - 0.04 * breath);
    set("tipL", -this.ear * 0.75 - flap * 1.5, 0, 0.06);
    set("tipR", -this.ear * 0.75 - flap * 1.5 - 0.35 * idle, 0, -0.06);
    set(
      "tail",
      0.1 * run,
      (this.kind === "dog" ? 0.75 * sin(t * 11) : 0.15 * sin(t * 2.2)) * (0.5 + 0.5 * idle),
      0.12 * s * swing,
    );
    const wave = sin(t * (3 + 5 * run));
    set(
      "scarf",
      0.15 + 0.75 * run + 0.35 * fast + 0.5 * air + 0.08 * wave,
      0.1 * wave,
      0.05 * wave,
    );
    set("end", 0.12 + 0.45 * run + 0.2 * sin(t * (3 + 5 * run) - 1.1), 0.12 * sin(t * 4 - 1), 0);
    set("bag", 0.12 * run * c, 0, -0.1 * run * Math.abs(s) - 0.12 * air);

    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.4 + ((t * 7.7) % 3.4);
    let shut = this.blink < 0 ? 1 : 0.08;

    if (this.deed) {
      this.since += dt;
      const long = DEEDS[this.deed];
      const k = this.since / long;
      const swell = sin(min(1, k) * Math.PI);
      switch (this.deed) {
        case "take":
          a[angle("armR")]! -= 1.5 * swell;
          a[angle("foreR")]! -= 0.5 * swell;
          break;
        case "wave":
          a[angle("armL") + 2]! += 2.1 * min(1, swell * 1.6);
          a[angle("foreL") + 2]! += min(1, swell * 1.6) * (0.5 + 0.5 * sin(this.since * 13));
          break;
        case "shrug":
          for (const [side, arm, fore] of [
            [1, "armL", "foreL"],
            [-1, "armR", "foreR"],
          ] as const) {
            a[angle(arm) + 2]! += side * 0.55 * swell;
            a[angle(fore) + 2]! += side * 0.9 * swell;
          }
          a[angle("head") + 2]! += 0.25 * swell;
          break;
        case "cheer": {
          const hop = Math.abs(sin(this.since * 6));
          this.lift += 0.16 * hop * swell;
          for (const [side, arm] of [
            [1, "armL"],
            [-1, "armR"],
          ] as const)
            a[angle(arm) + 2]! += side * 2.3 * min(1, swell * 1.7);
          a[angle("head")]! -= 0.25 * swell;
          break;
        }
        case "startle":
          a[angle("earL")] = a[angle("earR")] = 0.2 * swell;
          a[angle("tipL")] = a[angle("tipR")] = 0;
          this.lift += 0.12 * swell;
          shut = 0;
      }
      if (k >= 1) this.deed = null;
    }
    set("lids", shut * 1.7 - 0.92, 0, 0);
    this.squash += (1 - this.squash) * (1 - exp(-11 * dt));
    pose(
      this.matrices,
      a,
      this.x,
      this.y,
      this.z,
      this.yaw,
      this.lift - (1 - this.squash) * 0.1,
      this.size,
      this.squash,
    );
    // Half a stride has passed.
    return run > 0.4 && air < 0.3 && Math.floor(before * 2) !== Math.floor(this.step * 2);
  }

  /** Where a hand is now, for what is taken. */
  hand(out: [number, number, number]): [number, number, number] {
    const o = B.handR * 16;
    const m = this.matrices;
    for (let k = 0; k < 3; k++)
      out[k] = m[o + k]! * -0.48 + m[o + 4 + k]! * 0.5 + m[o + 8 + k]! * 0.08 + m[o + 12 + k]!;
    return out;
  }
}
const LEGS = [
  [1, "legL", "shinL", "footL"],
  [-1, "legR", "shinR", "footR"],
] as const;
const ARMS = [
  [-1, "armL", "foreL", "handL"],
  [1, "armR", "foreR", "handR"],
] as const;

/** Bodies by kind, each made once, for as many as one wants. */
export class Cast {
  private readonly bodies = new Map<Kind, Body>();
  private count = 0;
  constructor(
    private readonly engine: Engine,
    private readonly kit: Kit,
    private readonly lean: boolean,
  ) {}

  /** `colour`: of what tells tokens apart: scarf, cap band and the light on the chest. */
  join(kind: Kind, colour?: number, light?: readonly [number, number, number]): Actor {
    let body = this.bodies.get(kind);
    if (!body) this.bodies.set(kind, (body = createBody(this.engine, this.kit, kind, this.lean)));
    const { of, glow } = this.kit.stuff;
    let first: Character | undefined;
    const parts = body.skins.map(({ skin, material, shell, token }, i) => {
      const own =
        token && colour !== undefined
          ? i === body.skins.findLastIndex((s) => s.token) && light
            ? glow(...light)
            : of("cloth", colour, { tiling: 6 })
          : material;
      const character = this.engine.addCharacter(skin, own, first);
      first ??= character;
      return { character, shell };
    });
    return new Actor(kind, parts, this.count++);
  }
}
