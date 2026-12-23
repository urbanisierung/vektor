/**
 * What each person of the valley is doing. A stance writes the pose for a moment `t`; for those who are held it is
 * always the moment at twenty to five. Model space of a person of 1.7 m: feet at the origin, -Z ahead, +X right.
 */
import type { Name } from "./cast";
import { clamp, mix, noise, ramp } from "./mould";
import { Foot, FOOT, Hand, HAND, P, type Pose } from "./pose";
import type { PropName } from "./props";

type V3 = readonly [number, number, number];

/** Something that belongs to a stance. */
export interface Thing {
  prop: PropName;
  /**
   * `fixed`: stands on its own. `R`, `L`: lies in that hand. `RL`, `LR`: from the first palm towards the second.
   * `span`: hangs between both palms, along X. `chest`: against the body.
   */
  at: "fixed" | "R" | "L" | "RL" | "LR" | "span" | "chest";
  /** For `fixed` and `chest`: where. For a hand: moved from the palm. */
  place?: V3;
  /** Its +Y, and its front. */
  up?: V3;
  front?: V3;
}
export interface Stance {
  things?: readonly Thing[];
  /** Held by what they do: they turn the head to Tam, not the whole body. */
  anchored?: boolean;
  /** Hands that are free to talk with. */
  talks: "" | "L" | "R" | "LR";
  /** Moment at which the hour stopped. */
  held?: number;
  pose(b: Limbs, t: number): void;
}

/** Writes a pose in words, scaled to the person. */
export class Limbs {
  constructor(
    readonly pose: Pose,
    private readonly rest: Pose,
    readonly k: number,
  ) {}
  reset(): void {
    this.pose.set(this.rest);
  }
  /** Side 0 is left, 1 right. Wrist, where the elbow points, curl of the fingers, bend and twist of the hand. */
  hand(side: 0 | 1, at: V3, elbow: V3, curl: number, flex = 0, twist = 0, bend = 0): void {
    const { pose, k } = this;
    const o = P.hand + side * HAND;
    for (let c = 0; c < 3; c++) {
      pose[o + c] = at[c]! * k;
      // Elbows hang unless they are meant to stand out.
      pose[o + Hand.elbow + c] = elbow[c]! - (c === 1 && elbow[1]! < 0 ? 0.45 : 0);
    }
    pose[o + Hand.curl] = curl;
    pose[o + Hand.thumb] = curl * 0.6;
    pose[o + Hand.flex] = flex;
    pose[o + Hand.twist] = twist;
    pose[o + Hand.side] = bend;
  }
  /** Both hands, given for the right one. */
  hands(at: V3, elbow: V3, curl: number, flex = 0, twist = 0): void {
    this.hand(1, at, elbow, curl, flex, twist);
    this.hand(0, [-at[0], at[1], at[2]], [-elbow[0], elbow[1], elbow[2]], curl, flex, twist);
  }
  /** Ankle: x, z, height above standing, pitch (heel up is negative), yaw, knee outwards. */
  foot(side: 0 | 1, x: number, z: number, y = 0, pitch = 0, yaw = 0, knee = 0): void {
    const { pose, rest, k } = this;
    const o = P.foot + side * FOOT;
    pose[o] = x * k;
    pose[o + 1] = rest[o + 1]! + y * k;
    pose[o + 2] = z * k;
    pose[o + Foot.pitch] = pitch;
    pose[o + Foot.yaw] = yaw;
    pose[o + Foot.knee] = knee;
    pose[o + Foot.toe] = pitch < 0 ? -pitch * 0.8 : 0;
  }
  hips(x: number, y: number, z: number): void {
    const { pose, k } = this;
    pose[P.hips]! += x * k;
    pose[P.hips + 1]! += y * k;
    pose[P.hips + 2]! += z * k;
  }
  /** Pitch, yaw, roll of the hips, the chest and the head. */
  tilt(p: number, y = 0, r = 0): void {
    this.turn(P.tilt, p, y, r);
  }
  spine(p: number, y = 0, r = 0): void {
    this.turn(P.spine, p, y, r);
  }
  head(p: number, y = 0, r = 0): void {
    this.turn(P.head, p, y, r);
  }
  /** Sits with the hips at `high`, feet ahead. */
  sit(high: number, feet = 0.42): void {
    this.hips(0, high + 0.075 - 0.918, 0.05);
    this.foot(0, -0.13, -feet, 0, 0, 0.2);
    this.foot(1, 0.15, -feet - 0.05, 0, 0, -0.25);
  }
  private turn(o: number, p: number, y: number, r: number): void {
    this.pose[o]! += p;
    this.pose[o + 1]! += y;
    this.pose[o + 2]! += r;
  }
}

const TAU = Math.PI * 2;
/** 0 .. 1 .. 0 between two moments of a cycle, with soft ends. */
const during = (t: number, from: number, to: number, soft = 0.35): number =>
  ramp(from, from + soft, t) * ramp(to, to - soft, t);
const OUT: V3 = [1, -0.2, 0.4];
const IN: V3 = [0.7, -0.8, 0.3];
const FINGER = 0.55;

/** A tool with both hands that swings from up behind to the ground: `s` 0 in the ground, 1 up. */
function swing(b: Limbs, s: number, high: number, low: number): void {
  b.foot(0, -0.16, -0.16, 0, 0, 0.15);
  b.foot(1, 0.17, 0.14, 0, 0, -0.35);
  b.hips(0, -0.1 + 0.07 * s, 0.03 * s);
  b.tilt(mix(-0.4, 0.02, s));
  b.spine(mix(-0.45, 0.12, s), mix(0.1, -0.25, s));
  b.head(mix(0.25, -0.05, s));
  b.hand(1, [mix(0.12, 0.16, s), mix(low, high, s), mix(-0.4, -0.12, s)], OUT, 1.5);
  b.hand(
    0,
    [mix(-0.05, 0.02, s), mix(low - 0.16, high + 0.12, s), mix(-0.62, -0.28, s)],
    [-1, -0.4, 0.3],
    1.5,
  );
}
const step = (b: Limbs, long: number): void => {
  b.foot(0, -0.08, -0.32 * long, 0, 0.12);
  b.foot(1, 0.09, 0.34 * long, 0.09, -0.75);
  b.hips(0, -0.035 * long, -0.02);
};

export const STANCES: Record<Name, Stance> = {
  // Argues with the wheel.
  bram: {
    talks: "LR",
    pose(b, t) {
      const c = t % 11;
      const wag = during(c, 4, 7.5);
      b.foot(0, -0.17, -0.03, 0, 0, 0.3);
      b.foot(1, 0.17, 0.02, 0, 0, -0.35);
      b.tilt(0.03);
      b.spine(0.06 - 0.1 * wag, 0.1 * noise(t * 0.2, 1, 5));
      b.head(-0.05 * wag, 0.2 * noise(t * 0.25, 2, 5), 0.08 * during(c, 8, 10));
      b.hands([0.235, 0.99, -0.035], [1, 0.05, 0.35], 1.4, 0.5);
      if (wag > 0)
        b.hand(
          1,
          [
            mix(0.235, 0.24, wag),
            mix(0.99, 1.3, wag),
            mix(-0.035, -0.34, wag) - 0.03 * wag * Math.sin(c * 9),
          ],
          [1, -0.5 * wag, 0.3],
          1.1,
          0.3 * wag * Math.sin(c * 9),
          0.2,
        );
    },
  },
  // Measures curtain by the arm's length, from the nose.
  nettie: {
    talks: "R",
    things: [{ prop: "yard", at: "span" }],
    pose(b, t) {
      const s = 0.5 - 0.5 * Math.cos((t * TAU) / 5);
      b.spine(-0.03, 0.12 * (s - 0.5));
      b.head(-0.16, -0.25 * s);
      b.hand(0, [mix(-0.24, -0.16, s), mix(1.14, 1.3, s), -0.3], [-1, -0.5, 0.2], 1.35, 0.2);
      b.hand(
        1,
        [mix(0.24, 0.5, s), mix(1.14, 1.28, s), mix(-0.3, -0.2, s)],
        [1, -0.6, 0.3],
        1.35,
        0.2,
      );
    },
  },
  // Leans on his spade. Lifts a finger, opens his mouth, thinks better of it.
  corvin: {
    talks: "R",
    things: [
      {
        prop: "spade",
        at: "fixed",
        place: [-0.24, 1.0, -0.34],
        up: [0.06, -1, -0.02],
        front: [0, 0, -1],
      },
    ],
    pose(b, t) {
      const c = t % 13;
      const joke = during(c, 5, 8.6, 0.7);
      b.foot(0, -0.12, -0.02, 0, 0, 0.25);
      b.foot(1, 0.17, 0.06, 0, 0, -0.45);
      b.hips(-0.04, -0.015, 0);
      b.tilt(-0.03, 0.1, 0.06);
      b.spine(-0.1 + 0.08 * joke, 0, -0.08);
      b.head(0.05 * joke - 0.12 * during(c, 8.6, 11, 0.6), -0.2 * joke);
      b.pose[P.jaw] = 0.22 * during(c, 6.2, 7.6, 0.2);
      b.hand(0, [-0.23, 1.06, -0.27], [-1, -0.1, 0.4], 1.3, 0.5);
      b.hand(
        1,
        [mix(0.27, 0.23, joke), mix(0.86, 1.34, joke), mix(-0.02, -0.3, joke)],
        [1, -0.8 * joke, 0.6],
        mix(0.5, 0.8, joke),
      );
    },
  },
  // Writes "Same."
  halla: {
    talks: "R",
    things: [
      {
        prop: "book",
        at: "L",
        place: [0.03, 0.02, -0.05],
        up: [0, 0.25, -1],
        front: [0, -1, -0.25],
      },
      { prop: "pencil", at: "R", up: [-0.4, -1, -0.3] },
    ],
    pose(b, t) {
      const c = t % 12;
      const looks = during(c, 6, 10.5, 0.8);
      b.spine(-0.08 + 0.1 * looks);
      b.head(mix(-0.42, 0.38, looks), 0.3 * looks);
      b.hand(0, [-0.13, 1.1, -0.27], [-1, -0.7, 0.4], 0.9, 0, 1.2);
      const pen = 1 - looks;
      b.hand(
        1,
        [0.13 + 0.03 * Math.sin(t * 1.1) * pen, 1.17 + 0.004 * Math.sin(t * 13) * pen, -0.3],
        [1, -0.4, 0.4],
        1.1,
        0.4,
      );
    },
  },
  // The sky through a glass, slightly.
  emmet: {
    talks: "L",
    things: [{ prop: "spyglass", at: "RL", place: [0, 0, 0] }],
    pose(b, t) {
      const c = t % 10;
      const down = during(c, 6.5, 9.5, 0.6);
      const sweep = 0.3 * Math.sin(t * 0.35);
      b.foot(0, -0.15, -0.08, 0, 0, 0.1);
      b.foot(1, 0.15, 0.08, 0, 0, -0.4);
      b.spine(0.12 * (1 - down), sweep);
      b.head(0.16 * (1 - down) - 0.1 * down, sweep, -0.06);
      const [s, co] = [Math.sin(sweep), Math.cos(sweep)];
      const y = mix(1.53, 1.13, down);
      b.hand(1, [0.1 * co - 0.14 * s, y - 0.04, -0.14 * co - 0.1 * s], [1, -0.5, 0.1], 1.2);
      b.hand(0, [-0.02 * co - 0.36 * s, y + 0.03, -0.34 * co], [-1, -0.9, 0.1], 1.2);
    },
  },
  // Sits on a fish crate with his oar, forty metres from the water.
  jory: {
    talks: "R",
    anchored: true,
    things: [
      { prop: "crate", at: "fixed", place: [0, 0.42, 0.08], up: [0, 1, 0], front: [0, 0, -1] },
      {
        prop: "oar",
        at: "fixed",
        place: [-0.33, 0.95, -0.28],
        up: [0.05, 1, 0.05],
        front: [0, 0, -1],
      },
      { prop: "mug", at: "R", up: [0, 1, 0], place: [0, 0, 0] },
    ],
    pose(b, t) {
      const c = t % 14;
      const sip = during(c, 9, 12, 0.8);
      b.sit(0.45);
      b.spine(-0.22 + 0.12 * sip, 0.08 * noise(t * 0.15, 3, 8));
      b.head(0.12 + 0.12 * sip, 0.3 * noise(t * 0.12, 4, 8) * (1 - sip));
      b.hand(0, [-0.31, 0.93, -0.22], [-1, -0.5, 0.3], 1.5);
      b.hand(
        1,
        [mix(0.2, 0.09, sip), mix(0.7, 1.05, sip), mix(-0.3, -0.27, sip)],
        [1, -0.3, 0.4],
        1.2,
        0.2,
      );
    },
  },
  // Digs for shade.
  marit: {
    talks: "L",
    things: [{ prop: "spade", at: "RL" }],
    pose(b, t) {
      const c = (t / 3.4) % 1;
      // Into the ground, lever, lift and throw to the left.
      const lift = ramp(0.35, 0.62, c) * ramp(1, 0.82, c);
      const toss = ramp(0.55, 0.7, c) * ramp(1, 0.8, c);
      const push = ramp(0.05, 0.2, c) * ramp(0.4, 0.3, c);
      b.foot(0, -0.15, -0.2, 0, 0, 0.15);
      b.foot(1, 0.15, 0.16, 0, -0.2 * push, -0.35);
      b.hips(0, -0.16 + 0.08 * lift - 0.03 * push, 0);
      b.tilt(-0.5 + 0.25 * lift, 0.35 * toss);
      b.spine(-0.35 + 0.15 * lift, 0.5 * toss);
      b.head(0.35, 0.1 * toss);
      const x = -0.35 * toss;
      b.hand(1, [0.17 + x * 0.6, 0.94 + 0.02 * lift - 0.1 * push, -0.28], OUT, 1.5);
      b.hand(0, [-0.04 + x, 0.58 + 0.3 * lift - 0.1 * push, -0.52], [-1, -0.2, 0.5], 1.5);
    },
  },
  dov: {
    talks: "",
    things: [{ prop: "pick", at: "RL" }],
    pose(b, t) {
      const c = (t / 2.7) % 1;
      // Slowly up, quickly down.
      const s = c < 0.6 ? ramp(0.08, 0.56, c) : ramp(0.76, 0.62, c);
      swing(b, s, 1.52, 0.72);
    },
  },
  // Shows how to sleep.
  pim: {
    talks: "LR",
    anchored: true,
    pose(b, t) {
      const c = t % 9;
      const nap = during(c, 4.5, 8, 0.6);
      b.hips(0, -0.76, 0.02);
      b.foot(0, 0.12, -0.24, 0, 0, 1.1, 1.3);
      b.foot(1, -0.1, -0.3, 0, 0, -1.1, 1.3);
      b.spine(-0.12, 0, 0.12 * nap);
      b.head(-0.05, 0.2 * noise(t * 0.3, 1, 3) * (1 - nap), 0.45 * nap);
      b.pose[P.lids] = nap;
      // Both palms under one cheek; else a finger that explains.
      b.hand(
        0,
        [mix(-0.2, -0.12, nap), mix(0.42, 0.63, nap), mix(-0.26, -0.13, nap)],
        [-1, -0.6, 0],
        0.4 * (1 - nap),
      );
      b.hand(
        1,
        [
          mix(0.2, -0.1, nap),
          mix(0.62, 0.61, nap) + 0.02 * (1 - nap) * Math.sin(t * 5),
          mix(-0.3, -0.18, nap),
        ],
        [1, -0.7, 0.1],
        0.7 * (1 - nap),
      );
    },
  },
  // Waits for the tide, dressed for dinner.
  aune: {
    talks: "R",
    things: [{ prop: "spyglass", at: "L", place: [0, 0, 0], up: [0.2, -0.2, -1] }],
    pose(b, t) {
      const c = t % 15;
      const looks = during(c, 8, 13, 0.7);
      const heels = 0.022 * during(c, 2, 4, 0.5);
      b.foot(0, -0.1, 0, heels, -heels * 6, 0.2);
      b.foot(1, 0.1, 0, heels, -heels * 6, -0.2);
      b.hips(0, heels, 0);
      b.spine(0.07);
      b.head(0.03, 0.35 * noise(t * 0.14, 5, 2) * (1 - looks));
      b.hand(1, [0.05, 0.96, 0.2], [1, 0, 0.35], 1.0, 0, 1);
      b.hand(
        0,
        [mix(-0.24, -0.1, looks), mix(1.02, 1.5, looks), mix(-0.2, -0.2, looks)],
        [-1, -0.4 * looks, 0.4],
        1.3,
      );
    },
  },
  // Has not slept lying down for twenty-three years.
  oda: {
    talks: "R",
    things: [
      {
        prop: "crook",
        at: "fixed",
        place: [0.02, 1.02, -0.36],
        up: [-0.04, 1, 0.06],
        front: [1, 0, 0],
      },
    ],
    pose(b, t) {
      const nod = during(t % 17, 10, 14.5, 1.2);
      b.foot(0, -0.12, 0, 0, 0, 0.2);
      b.foot(1, 0.12, 0.03, 0, 0, -0.25);
      b.hips(0, -0.03, 0.03);
      b.tilt(-0.08);
      b.spine(-0.24 - 0.04 * nod);
      b.head(0.12 - 0.22 * nod);
      b.pose[P.lids] = nod * 0.9;
      b.hand(1, [0.07, 1.05, -0.3], [1, -0.4, 0.3], 1.45, 0.2);
      b.hand(0, [-0.06, 0.95, -0.3], [-1, -0.4, 0.3], 1.45, 0.2);
    },
  },
  // One raised arm: hold. She looks up at the Needle and has just taken the next step.
  ines: {
    talks: "L",
    held: 0,
    pose(b) {
      step(b, 1);
      b.tilt(-0.07, 0.16);
      b.spine(0.03, -0.2, -0.07);
      b.head(0.24, 0.05);
      b.pose[P.jaw] = 0.12;
      b.hand(1, [0.27, 1.855, -0.07], [1, 0.1, 0.35], 0.02, -0.25, 0.2);
      b.hand(0, [-0.33, 0.95, 0.12], [-0.6, 0.1, 1], 0.45);
    },
  },

  // There is no bridge in the bridge.
  henrik: {
    talks: "LR",
    held: 0,
    pose(b) {
      b.foot(0, -0.13, -0.3, 0.05, 0.3, 0.1);
      b.foot(1, 0.14, 0.18, 0, 0, -0.4);
      b.hips(0, -0.09, 0.13);
      b.tilt(0.2);
      b.spine(0.05, 0.1);
      b.head(-0.5);
      b.pose[P.jaw] = 0.2;
      b.hand(1, [0.52, 1.28, -0.2], [0.6, -1, 0.3], 0.15, -0.4);
      b.hand(0, [-0.56, 1.18, -0.05], [-0.6, -1, 0.3], 0.15, -0.4);
    },
  },
  osric: {
    talks: "",
    held: 0,
    things: [
      { prop: "tray", at: "fixed", place: [0, 1.1, -0.32], up: [0.18, 1, 0.25], front: [0, 0, -1] },
      { prop: "rolls", at: "fixed", place: [0, 1.16, -0.38], up: [0, 1, 0], front: [0, 0, -1] },
    ],
    pose(b) {
      b.foot(0, -0.09, -0.42, 0.13, 0.35);
      b.foot(1, 0.1, 0.44, 0.13, -0.95);
      b.hips(0, 0.0, -0.03);
      b.tilt(-0.16);
      b.spine(-0.05, 0.12);
      b.head(0.35);
      b.pose[P.jaw] = 0.25;
      b.hands([0.24, 1.06, -0.31], [1, -0.5, 0.4], 1.3, 0.3);
    },
  },
  // The cash box is on the ground, the child on her arm.
  frida: {
    talks: "",
    held: 0,
    pose(b) {
      step(b, 0.9);
      b.tilt(-0.12, -0.05);
      b.spine(0.02, 0, 0.1);
      b.head(-0.18, 0.45);
      b.hand(0, [-0.12, 0.98, -0.27], [-1, -0.3, 0.3], 0.6, 0.6);
      b.hand(1, [0.02, 1.24, -0.34], [1, -0.5, 0], 0.4, 0.5);
    },
  },
  // On her arm, looks at the hill as if it were interesting.
  veit: {
    talks: "",
    anchored: true,
    held: 0,
    pose(b) {
      b.hips(0, 0, 0);
      b.foot(0, -0.24, -0.3, 0.45, -0.5, 0.2, 0.5);
      b.foot(1, 0.24, -0.3, 0.42, -0.5, -0.2, 0.5);
      b.spine(-0.1);
      b.head(0.25, 0.5);
      b.hand(0, [-0.16, 1.42, -0.42], [-1, -0.6, 0], 0.4);
      b.hand(1, [0.16, 1.44, -0.42], [1, -0.6, 0], 0.4);
    },
  },
  lotte: {
    talks: "",
    held: 0.4,
    things: [{ prop: "sheet", at: "span" }],
    pose(b, t) {
      const s = 0.5 + 0.5 * Math.sin(t * 2.2);
      b.foot(0, -0.17, -0.05, 0, 0, 0.2);
      b.foot(1, 0.17, 0.05, 0, 0, -0.3);
      b.hips(0, -0.04, 0);
      b.spine(-0.12, 0, 0.06);
      b.head(0.22, 0.4, -0.12);
      b.pose[P.jaw] = 0.22;
      b.hand(1, [0.3, 1.12 + 0.03 * s, -0.34], [1, 0.2, 0.2], 1.5, 0.3, 0.8 * s);
      b.hand(0, [-0.3, 1.12 - 0.03 * s, -0.34], [-1, 0.2, 0.2], 1.5, 0.3, 0.8 * s);
    },
  },
  // On one leg in the stream, with a frog.
  hanne: {
    talks: "",
    held: 0.2,
    things: [
      { prop: "frog", at: "fixed", place: [0.02, 1.1, -0.42], up: [0, 1, 0], front: [0.3, 0, -1] },
    ],
    pose(b, t) {
      b.foot(0, -0.02, 0.0);
      b.foot(1, 0.13, 0.22, 0.38, -0.8, 0, 0.3);
      b.hips(-0.05, -0.01, 0);
      b.tilt(-0.06, 0, 0.1);
      b.spine(-0.05, 0, -0.2 + 0.04 * Math.sin(t * 3));
      b.head(-0.3, 0, 0.15);
      b.hands([0.07, 1.04, -0.34], [1, -0.4, 0], 0.5, 0.2, 1.2);
    },
  },
  // Has just pushed his sister, and hasn't.
  piet: {
    talks: "LR",
    held: 0,
    pose(b) {
      step(b, 0.8);
      b.tilt(-0.2);
      b.spine(-0.05, 0.3);
      b.head(0.1, -0.7);
      b.hand(1, [0.1, 1.22, -0.52], [1, -0.5, 0], 0.05, -0.9);
      b.hand(0, [-0.12, 1.2, -0.45], [-1, -0.5, 0], 0.05, -0.9);
    },
  },
  matthis: {
    talks: "",
    held: 0,
    things: [{ prop: "rod", at: "LR" }],
    pose(b, t) {
      const pull = 0.03 * Math.sin(t * 5);
      b.foot(0, -0.15, -0.3, 0, 0, 0.1);
      b.foot(1, 0.15, 0.2, 0, 0, -0.5);
      b.hips(0, -0.1, 0.12);
      b.tilt(0.18 + pull);
      b.spine(0.08);
      b.head(-0.1);
      b.pose[P.jaw] = 0.18;
      b.hand(0, [0.02, 0.98, -0.24], [-1, -0.3, 0.3], 1.5);
      b.hand(1, [0.1, 1.2 + pull, -0.42], [1, -0.6, 0.2], 1.5);
    },
  },
  // Holds on to a bedpost.
  greta: {
    talks: "",
    anchored: true,
    held: 1.5,
    pose(b, t) {
      const pain = 0.5 - 0.5 * Math.cos(t * 0.9);
      b.foot(0, -0.17, 0, 0, 0, 0.25);
      b.foot(1, 0.17, 0.06, 0, 0, -0.25);
      b.hips(0, -0.09, 0.14);
      b.tilt(-0.3 - 0.06 * pain);
      b.spine(-0.22 - 0.1 * pain);
      b.head(-0.15 - 0.15 * pain);
      b.pose[P.lids] = 0.9 * pain;
      b.pose[P.jaw] = 0.12 * pain;
      b.hand(1, [0.06, 1.14, -0.46], [1, -0.5, 0.3], 1.5);
      b.hand(0, [-0.04, 1.02, -0.46], [-1, -0.5, 0.3], 1.5);
    },
  },
  ilse: {
    talks: "R",
    held: 0.5,
    pose(b, t) {
      b.foot(0, -0.12, -0.14, 0, 0, 0.1);
      b.foot(1, 0.12, 0.12, 0, 0, -0.3);
      b.hips(0, -0.04, 0);
      b.tilt(-0.12);
      b.spine(-0.12, 0.08);
      b.head(0.02, 0.05 * Math.sin(t * 0.7));
      b.hand(0, [-0.14, 1.1, -0.46], [-1, -0.8, 0.2], 0.3, 0.1, 0.5);
      b.hand(1, [0.25, 0.98, -0.34], [1, -0.4, 0.4], 0.3, -0.2, 1);
    },
  },
  // A cat under her arm that was not consulted.
  agnes: {
    talks: "L",
    held: 0,
    things: [
      { prop: "cat", at: "chest", place: [0.215, 1.0, -0.1], up: [0.1, 1, 0], front: [0.1, 0, -1] },
    ],
    pose(b, t) {
      b.spine(-0.2);
      b.head(0.16, 0.25 * noise(t * 0.3, 2, 2));
      b.hand(1, [0.17, 0.98, -0.27], [1, 0.1, 0.4], 0.7, 0.5);
      b.hand(0, [-0.22, 1.28, -0.36], [-1, -0.6, 0.2], 0.5);
    },
  },
  tobias: {
    talks: "",
    held: 0,
    things: [
      { prop: "candle", at: "L", up: [0, 1, 0], place: [0, 0, 0] },
      { prop: "candle", at: "R", up: [-0.5, 1, -0.3], place: [0, 0, 0] },
    ],
    pose(b, t) {
      b.spine(-0.06, 0.12);
      b.head(0.02 + 0.03 * Math.sin(t * 1.3), 0.1, 0.05 * Math.sin(t * 1.3));
      b.pose[P.jaw] = 0.05;
      b.hand(0, [-0.12, 1.2, -0.42], [-1, -0.7, 0.2], 0.9);
      b.hand(1, [0.08, 1.42, -0.42], [1, -0.4, 0.2], 1.1);
    },
  },
  // A finger on her lips, the other arm round three children.
  edda: {
    talks: "",
    held: 0,
    pose(b) {
      b.foot(0, -0.12, -0.06, 0, 0, 0.1);
      b.foot(1, 0.13, 0.1, 0, 0, -0.3);
      b.hips(0, -0.05, 0);
      b.tilt(-0.12, 0, -0.04);
      b.spine(-0.12, -0.1, -0.06);
      b.head(0.16, 0.75);
      b.hand(1, [0.1, 1.38, -0.22], [1, -0.7, 0], 1.0, 0.1);
      b.hand(0, [-0.42, 0.86, -0.34], [-1, 0.2, 0.4], 0.35, 0.4);
    },
  },
  // The class hamster is in his shirt.
  lukas: {
    talks: "",
    held: 0,
    pose(b) {
      b.spine(-0.22);
      b.head(0.32, -0.4);
      b.hand(1, [0.05, 1.14, -0.19], [1, -0.4, 0.1], 0.7, 0.6);
      b.hand(0, [-0.05, 1.08, -0.2], [-1, -0.4, 0.1], 0.7, 0.6);
    },
  },
  // Her hands are over the ears of the boy in front of her.
  sanne: {
    talks: "",
    held: 0,
    pose(b) {
      b.hips(0, -0.03, 0);
      b.tilt(-0.1);
      b.spine(-0.12);
      b.head(-0.1, 0.35);
      b.hands([0.13, 1.2, -0.44], [1, -0.4, 0.1], 0.15, 0.3);
    },
  },
  // Counts to twelve with his eyes shut.
  benno: {
    talks: "",
    held: 0,
    pose(b) {
      b.spine(-0.1);
      b.head(-0.12);
      b.pose[P.lids] = 1;
      b.pose[P.jaw] = 0.1;
      b.hands([0.17, 1.08, -0.22], [1, -0.6, 0.3], 1.4);
    },
  },
  // About to say something very funny.
  anselm: {
    talks: "LR",
    held: 0,
    things: [
      {
        prop: "fork",
        at: "fixed",
        place: [0.42, 0.95, 0.1],
        up: [0.1, -1, 0.05],
        front: [0, 0, -1],
      },
    ],
    pose(b) {
      b.foot(0, -0.16, -0.08, 0, 0, 0.3);
      b.foot(1, 0.18, 0.04, 0, 0, -0.4);
      b.tilt(0.05);
      b.spine(0.1, 0.15);
      b.head(0.12, 0.2, 0.1);
      b.pose[P.jaw] = 0.32;
      b.hand(1, [0.38, 1.3, -0.33], [1, -0.8, 0.1], 0.2, -0.3, 1.2);
      b.hand(0, [-0.42, 1.18, -0.3], [-1, -0.8, 0.1], 0.2, -0.3, 1.2);
    },
  },
  // Two fingers in her mouth: a very loud whistle.
  wilma: {
    talks: "L",
    held: 0,
    things: [{ prop: "crook", at: "L", up: [0, 1, 0.1], front: [1, 0, 0] }],
    pose(b) {
      b.foot(0, -0.12, -0.14, 0, 0, 0.1);
      b.foot(1, 0.12, 0.1, 0, 0, -0.4);
      b.spine(0.08, -0.15);
      b.head(0.14, 0.2);
      b.hand(1, [0.085, 1.42, -0.2], [1, -0.3, 0], 0.9, 0.3);
      b.hand(0, [-0.36, 1.12, -0.18], [-1, -0.5, 0.4], 1.5);
    },
  },
  joost: {
    talks: "R",
    held: 0,
    things: [
      {
        prop: "rake",
        at: "fixed",
        place: [0.05, 1.12, -0.34],
        up: [-0.08, -1, -0.1],
        front: [0, 0, -1],
      },
    ],
    pose(b, t) {
      b.foot(0, -0.09, 0.02, 0, 0, 0.2);
      b.foot(1, -0.02, -0.2, 0.05, -0.5, -0.2);
      b.hips(-0.05, -0.02, 0);
      b.tilt(-0.1, 0, 0.1);
      b.spine(-0.16, 0, -0.1);
      b.head(0.1, 0.6 + 0.05 * Math.sin(t));
      b.hand(1, [0.08, 1.16, -0.27], [1, -0.1, 0.3], 0.8, 0.5);
      b.hand(0, [-0.02, 1.2, -0.27], [-1, -0.1, 0.3], 0.8, 0.5);
    },
  },
  // It will land on Joost. It isn't an accident.
  karl: {
    talks: "",
    held: 0.55,
    things: [{ prop: "fork", at: "RL" }],
    pose(b, t) {
      swing(b, clamp(0.5 + 0.55 * Math.sin(t * 2)), 1.5, 0.8);
      b.head(0.1, -0.35);
      b.pose[P.jaw] = 0.12;
    },
  },
};
