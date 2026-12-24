/** HorizontalPodAutoscalers: a dial on a post at the cabinet, and a gloved hand that turns its knob. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { V3 } from "@vektor/shell";
import { refOf } from "../cluster/view";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, CUBE, ROD, sculpt } from "./shapes";
import { Group, type Piece, type Pose } from "./stage";
import type { Section, World } from "./world";

export interface Dial {
  min: number;
  max: number;
  current: number;
  desired: number;
  /** False when the autoscaler cannot read what it scales by. */
  metrics: boolean;
  atMax: boolean;
}

export function dialOf(hpa: Manifest): Dial {
  const { spec = {}, status = {} } = hpa;
  const conditions: { type: string; status: string }[] = status.conditions ?? [];
  const current: number = status.currentReplicas ?? 0;
  const max: number = spec.maxReplicas ?? 1;
  return {
    min: spec.minReplicas ?? 1,
    max,
    current,
    desired: status.desiredReplicas ?? current,
    metrics: !conditions.some((c) => c.type === "ScalingActive" && c.status === "False"),
    atMax: current >= max,
  };
}

export function targetOf(hpa: Manifest): Ref {
  const { kind, name } = hpa["spec"].scaleTargetRef;
  return `${hpa.metadata.namespace}/${String(kind).toLowerCase()}/${name}`;
}

/** Half of the way that the needle can go. */
const SWEEP = (135 * Math.PI) / 180;
/** Where it lies when nothing holds it up. */
const PIN = (152 * Math.PI) / 180;

/** Turn of a needle from straight up, to the left being positive. */
export function angleOf({ min, max, metrics }: Dial, value: number): number {
  if (!metrics) return PIN;
  const t = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 1;
  return SWEEP - 2 * SWEEP * t;
}

export function stateOfDial(d: Dial): string {
  const what = `${d.current} replica${d.current === 1 ? "" : "s"}, ${d.min} to ${d.max}`;
  if (!d.metrics) return `${what}, no metrics`;
  if (d.atMax) return `${what}, at its maximum`;
  return d.desired === d.current ? what : `${what}, wants ${d.desired}`;
}

const QUIET = { castsShadow: false } as const;
const R = 0.215;
const UP = 2.36;
/** The knob, below the drum. */
const KNOB = UP - R - 0.075;

const POST = sculpt((m) => {
  m.pipe(
    [
      [0, 0, 0],
      [0, UP - 0.1, -0.035],
    ],
    0.018,
    8,
  );
  m.pipe(
    [
      [0, 0, 0],
      [0, 0.025, 0],
    ],
    0.07,
    14,
  );
});
const circle = (radius: number, z: number, steps = 32): V3[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius, z];
  });
const disc = (radius: number, from: number, to: number, sides: number) =>
  sculpt((m) =>
    m.pipe(
      [
        [0, 0, from],
        [0, 0, to],
      ],
      radius,
      sides,
    ),
  );
const DRUM = disc(R, -0.07, -0.004, 28);
const FACE = disc(R - 0.012, -0.004, 0.002, 28);
const RIM = sculpt((m) => m.pipe(circle(R, 0.002), 0.012, 6));
const CAP = disc(0.02, 0, 0.022, 12);
const KNOB_BODY = disc(0.038, -0.035, 0.03, 9);
const NOTCH = boxes([
  [0, 0.022, 0.032],
  [0.006, 0.016, 0.003],
]);
/** A white glove: palm, three fat fingers, thumb and cuff. The fingertips are at the origin. */
const GLOVE = sculpt((m) => {
  for (const x of [-0.028, 0, 0.028])
    m.pipe(
      [
        [x * 0.6, 0.004, 0.012],
        [x, -0.04, 0.008],
      ],
      0.0135,
      8,
    );
  m.pipe(
    [
      [-0.03, -0.075, 0.006],
      [-0.06, -0.04, 0.008],
    ],
    0.014,
    8,
  );
  m.pipe(
    [
      [0, -0.035, 0.006],
      [0, -0.1, 0.006],
    ],
    0.036,
    10,
  );
});
const CUFF = boxes([[0, -0.115, 0.006], [0.046, 0.018, 0.026], 0.006]);
const STITCHES = boxes(
  ...[-0.015, 0, 0.015].map(
    (x) =>
      [
        [x, -0.075, 0.043],
        [0.002, 0.018, 0.002],
      ] as [V3, V3],
  ),
);
const PLATE = boxes([[0, UP + R + 0.075, -0.02], [0.17, 0.042, 0.012], 0.006]);

/** Seconds that the hand takes to come, turn and go. */
const TURN = 1.8;
const ease = (t: number): number => t * t * (3 - 2 * t);

class Instrument {
  private readonly group: Group;
  private readonly needle: Piece;
  private readonly wish: Piece;
  private readonly notch: Piece;
  private readonly glove: readonly Piece[];
  private readonly arm: Piece;
  private readonly labels: Label[];
  private readonly ticks: Piece[] = [];
  private readonly warning: Group;
  private readonly lamp: Piece;
  private dial: Dial;
  private angle = 0;
  private wanted = 0;
  /** Seconds since the hand set off; `TURN` when it rests. */
  private turned = TURN;
  private scale = "";

  constructor(
    private readonly world: World,
    readonly stand: Stand,
    readonly pose: Pose,
    dial: Dial,
  ) {
    const { stage } = world;
    const { room } = stand;
    this.dial = dial;
    this.group = new Group(stage, room);
    this.warning = new Group(stage, room);
    const { group } = this;
    group.put([POST, LOOKS.graphite], pose, 0, 0, 0);
    group.put([DRUM, LOOKS.graphite], pose, 0, UP, 0);
    group.put([FACE, LOOKS.paper, QUIET], pose, 0, UP, 0);
    group.put([RIM, LOOKS.brass, QUIET], pose, 0, UP, 0);
    group.put([KNOB_BODY, LOOKS.brass, QUIET], pose, 0, KNOB, 0);
    this.notch = group.add([NOTCH, LOOKS.black, QUIET]);
    this.needle = group.add([CUBE, LOOKS.red, QUIET]);
    this.wish = group.add([CUBE, LOOKS.black, QUIET]);
    group.put([CAP, LOOKS.brass, QUIET], pose, 0, UP, 0.006);
    this.glove = [
      group.add([GLOVE, LOOKS.paper, QUIET]),
      group.add([CUFF, LOOKS.red, QUIET]),
      group.add([STITCHES, LOOKS.black, QUIET]),
    ];
    this.arm = group.add([ROD, LOOKS.steel, QUIET]);
    this.lamp = group.add([BALL, LOOKS.bad, QUIET]);
    const label = (x: number, y: number, size: number): Label =>
      new Label(stage, room, LOOKS.ink, pose, [x, y, 0.004], size, { middle: true });
    this.labels = [
      label(-0.09, UP - 0.14, 0.05),
      label(0.09, UP - 0.14, 0.05),
      label(0, UP - 0.085, 0.028),
    ];
    this.labels[2]!.write("HPA");
    this.angle = angleOf(dial, dial.current);
    this.wanted = angleOf(dial, dial.desired);
    this.show(dial);
    this.draw();
  }

  show(dial: Dial): void {
    const { pose, group } = this;
    if (dial.desired !== this.dial.desired) this.turned = 0;
    this.dial = dial;
    this.labels[0]!.write(String(dial.min));
    this.labels[1]!.write(String(dial.max));
    const scale = `${dial.min} ${dial.max}`;
    if (scale !== this.scale) {
      this.scale = scale;
      for (const tick of this.ticks) tick.remove();
      this.ticks.length = 0;
      const steps = Math.max(1, Math.min(20, dial.max - dial.min));
      const tick = (t: number, r: number, w: number, h: number, red: boolean): void => {
        const a = SWEEP - 2 * SWEEP * t;
        const piece = group.add([CUBE, red ? LOOKS.red : LOOKS.ink, QUIET]);
        const x = -Math.sin(a) * r;
        piece.set(pose, x, UP + Math.cos(a) * r, 0.004, w, h, 0.002, 0, 0, a);
        this.ticks.push(piece);
      };
      for (let i = 0; i <= steps; i++) tick(i / steps, R - 0.033, 0.006, 0.026, false);
      // The red zone at the end of the scale.
      for (let i = 0; i < 6; i++) tick(0.86 + i * 0.028, R - 0.02, 0.016, 0.014, true);
    }
    if (dial.atMax && dial.metrics) this.lamp.set(pose, 0.15, UP + 0.16, -0.02, 0.03);
    else this.lamp.hide();
    this.warning.remove();
    this.blind?.remove();
    this.blind = null;
    if (!dial.metrics) {
      this.warning.put([PLATE, LOOKS.graphite], pose, 0, 0, 0);
      this.warning.put([BALL, LOOKS.waiting, QUIET], pose, -0.142, UP + R + 0.075, 0, 0.018);
      this.blind = new Label(
        this.world.stage,
        this.stand.room,
        LOOKS.white,
        pose,
        [0.018, UP + R + 0.062, -0.006],
        0.028,
        { middle: true },
      );
      this.blind.write("NO METRICS");
    }
  }
  private blind: Label | null = null;

  private draw(): void {
    const { pose } = this;
    const hand = (piece: Piece, angle: number, length: number, width: number, z: number) => {
      // The needle sticks out a little behind its pivot.
      const r = length * 0.38;
      const x = -Math.sin(angle) * r;
      piece.set(pose, x, UP + Math.cos(angle) * r, z, width, length, 0.004, 0, 0, angle);
    };
    hand(this.needle, this.angle, 0.215, 0.017, 0.014);
    hand(this.wish, this.wanted, 0.15, 0.009, 0.009);
    // Comes in the first third, turns, leaves in the last.
    const t = Math.min(1, this.turned / TURN);
    const there = ease(Math.min(1, Math.min(t, 1 - t) * 3.4));
    const twist = t > 0.3 && t < 0.7 ? Math.sin(((t - 0.3) / 0.4) * Math.PI * 3) * 0.6 : 0;
    const x = 0.15 * (1 - there);
    const y = KNOB - 0.028 - 0.07 * (1 - there);
    const lean = -0.75 * (1 - there) + twist;
    for (const piece of this.glove) piece.set(pose, x, y, 0.035, 1, 1, 1, 0, 0, lean);
    this.notch.set(pose, 0, KNOB, 0, 1, 1, 1, 0, 0, twist * 1.6 + this.angle * 0.5);
    const [ax, ay, az] = pose.point(0, KNOB - 0.3, -0.03);
    const [bx, by, bz] = pose.point(x + Math.sin(lean) * 0.12, y - Math.cos(lean) * 0.12, 0.035);
    this.arm.span(ax, ay, az, bx, by, bz, 0.012);
  }

  update(dt: number): void {
    const goal = angleOf(this.dial, this.dial.current);
    const wish = angleOf(this.dial, this.dial.desired);
    if (this.turned >= TURN && goal === this.angle && wish === this.wanted) return;
    this.turned = Math.min(TURN, this.turned + dt);
    const step = dt * 2.4;
    this.angle += Math.max(-step, Math.min(step, goal - this.angle));
    // The wish moves when the hand turns.
    if (this.turned > TURN * 0.3)
      this.wanted += Math.max(-step, Math.min(step, wish - this.wanted));
    if (this.world.near(this.pose)) this.draw();
  }

  remove(): void {
    this.group.remove();
    this.warning.remove();
    this.blind?.remove();
    for (const tick of this.ticks) tick.remove();
    for (const label of this.labels) label.remove();
  }
}

export function createDials(world: World): Section {
  const { view, seating, things } = world;
  const dials = new Map<Ref, Instrument>();
  const drop = (ref: Ref): void => {
    dials.get(ref)?.remove();
    dials.delete(ref);
    things.delete(`dial ${ref}`);
  };
  return {
    change() {
      const seen = new Set<Ref>();
      for (const hpa of view.list("horizontalpodautoscaler")) {
        const ref = refOf(hpa);
        const stand = seating.stands.get(targetOf(hpa));
        if (!stand) continue;
        seen.add(ref);
        const dial = dialOf(hpa);
        let made = dials.get(ref);
        if (made && made.stand !== stand) {
          drop(ref);
          made = undefined;
        }
        if (made) made.show(dial);
        else {
          const pose = stand.pose.pose(stand.width / 2 - 0.02, 0, 0.45);
          dials.set(ref, new Instrument(world, stand, pose, dial));
          things.set(`dial ${ref}`, {
            pose,
            min: [-R, KNOB - 0.1, -0.08],
            max: [R, UP + R + 0.12, 0.06],
            describe() {
              const now = view.get(ref);
              if (!now) return null;
              const d = dialOf(now);
              return {
                ref,
                title: now.metadata.name,
                kind: "HorizontalPodAutoscaler",
                namespace: now.metadata.namespace ?? "",
                state: stateOfDial(d),
                skill: "hpa",
                bad: !d.metrics || d.atMax,
              };
            },
          });
        }
      }
      for (const ref of dials.keys()) if (!seen.has(ref)) drop(ref);
    },
    update(dt) {
      for (const dial of dials.values()) dial.update(dt);
    },
  };
}
