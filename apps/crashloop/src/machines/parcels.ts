/** Requests that one can see: a parcel per visitor through the tubes, and light through the cables. */
import type { Ref } from "@vektor/cluster";
import type { V3 } from "@vektor/shell";
import { bezier } from "./cable";
import type { Desk } from "./desk";
import { journeyOf, type Mood, type Step } from "./journey";
import { LOOKS } from "./looks";
import type { Stand } from "./seating";
import { BALL, boxes, sculpt } from "./shapes";
import { Group, type Piece, Pose } from "./stage";
import type { Switchboards } from "./switchboards";
import type { Trip } from "./traffic";
import { createTubes } from "./tubes";
import type { Section, World } from "./world";

const WORLD = new Pose(0, 0, 0);
const QUIET = { castsShadow: false } as const;
/** Metres per second. */
const SPEED = 9;
/** Seconds through a cable. */
const PULSE = 0.55;
const LENGTH = 0.27;
/** Both along +Y, length 1; see `Piece.span`. */
const BODY = boxes([[0, 0.5, 0], [0.058, 0.37, 0.058], 0.012]);
const cap = (from: number, to: number) => (m: Parameters<Parameters<typeof sculpt>[0]>[0]) =>
  m.lathe(
    [
      [from, 0],
      [from, 0.09],
      [to, 0.09],
      [to, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  );
const CAPS = sculpt((m) => {
  cap(0, 0.13)(m);
  cap(0.87, 1)(m);
});
const BANDS = sculpt((m) => {
  cap(0.13, 0.22)(m);
  cap(0.78, 0.87)(m);
});
/** Fills the tube a little before and behind it. */
const HALO = sculpt((m) =>
  m.lathe(
    [
      [-0.3, 0],
      [-0.2, 0.09],
      [0, 0.115],
      [1, 0.115],
      [1.2, 0.09],
      [1.3, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  ),
);
const MOODS = ["waiting", "good", "bad"] as const;
const LIGHTS = { waiting: LOOKS.white, good: LOOKS.good, bad: LOOKS.bad } as const;

/** A light on its way through a cable. */
class Pulse {
  t = 1;
  private service = "";
  private pod = "";
  private ok = true;
  private readonly balls: readonly Piece[];
  constructor(
    private readonly world: World,
    private readonly boards: Switchboards,
    group: Group,
  ) {
    this.balls = [LOOKS.good, LOOKS.bad].map((look) => group.add([BALL, look, QUIET]));
  }
  start(service: Ref, pod: Ref, ok: boolean, wait = 0): void {
    this.t = -wait;
    this.service = service;
    this.pod = pod;
    this.ok = ok;
  }
  update(dt: number): void {
    if (this.t >= 1) return;
    this.t += dt / PULSE;
    const curve = this.boards.cable(this.service, this.pod)?.curve;
    const seen = curve && this.t >= 0 && this.t < 1;
    for (let i = 0; i < 2; i++) {
      const ball = this.balls[i]!;
      if (seen && (i === 0) === this.ok) {
        const { eye } = this.world;
        const x = bezier(curve, 0, this.t);
        const z = bezier(curve, 2, this.t);
        const far = eye ? Math.abs(x - eye[0]!) + Math.abs(z - eye[2]!) : 0;
        // Larger from far away, or nobody sees it.
        ball.set(WORLD, x, bezier(curve, 1, this.t), z, 0.016 + Math.min(0.012, far * 0.0012));
      } else ball.hide();
    }
  }
}

class Parcel {
  busy = false;
  private readonly group: Group;
  private readonly body: readonly Piece[];
  private readonly bands: Record<Mood, Piece>;
  private readonly halo: Piece;
  private readonly pulse: Pulse;
  private steps: readonly Step[] = [];
  private trip: Trip | null = null;
  private index = 0;
  /** Metres or seconds into the step. */
  private along = 0;
  private corner = 1;
  /** Direction it looks in. */
  private dx = 0;
  private dy = 0;
  private dz = 1;

  constructor(
    private readonly world: World,
    boards: Switchboards,
    private readonly desk: Desk,
  ) {
    // In no room: it goes through all of them.
    this.group = new Group(world.stage, -1);
    this.body = [
      this.group.add([BODY, LOOKS.cardboard, QUIET]),
      this.group.add([CAPS, LOOKS.rubber, QUIET]),
    ];
    this.bands = {
      waiting: this.group.add([BANDS, LIGHTS.waiting, QUIET]),
      good: this.group.add([BANDS, LIGHTS.good, QUIET]),
      bad: this.group.add([BANDS, LIGHTS.bad, QUIET]),
    };
    this.halo = this.group.add([HALO, LOOKS.halo, QUIET]);
    this.pulse = new Pulse(world, boards, this.group);
  }

  send(trip: Trip, steps: readonly Step[]): void {
    this.trip = trip;
    this.steps = steps;
    this.busy = true;
    this.index = -1;
    this.next();
  }

  private next(): void {
    this.index++;
    this.along = 0;
    this.corner = 1;
    const step = this.steps[this.index];
    if (!step) {
      this.busy = false;
      this.hide();
    } else if (step.kind === "answer") {
      this.desk.answer(this.trip!.host, this.trip!.status);
      this.next();
    } else if (step.kind === "cable") {
      this.hide();
      this.pulse.start(step.service, step.pod, step.ok);
    } else if (step.kind === "rest") {
      this.draw(step.at[0], step.at[1], step.at[2], step.mood);
      if (step.sparks)
        this.world.effects.emit(1, step.at[0], step.at[1] + 0.1, step.at[2], 0, 1.4, 0.4, 30);
    }
  }

  update(dt: number): void {
    if (!this.busy) return;
    this.pulse.update(dt);
    const step = this.steps[this.index]!;
    if (step.kind === "cable") {
      if (this.pulse.t >= 1) this.next();
    } else if (step.kind === "rest") {
      this.along += dt;
      if (this.along >= step.seconds) this.next();
    } else if (step.kind === "go") this.go(step.path, step.mood, dt * SPEED);
  }

  private go(path: readonly V3[], mood: Mood, metres: number): void {
    let left = this.along + metres;
    while (this.corner < path.length) {
      const a = path[this.corner - 1]!;
      const b = path[this.corner]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (left < length) {
        this.along = left;
        this.dx = dx / length;
        this.dy = dy / length;
        this.dz = dz / length;
        this.draw(a[0] + this.dx * left, a[1] + this.dy * left, a[2] + this.dz * left, mood);
        return;
      }
      left -= length;
      this.corner++;
    }
    this.next();
  }

  private draw(x: number, y: number, z: number, mood: Mood): void {
    const hx = (this.dx * LENGTH) / 2;
    const hy = (this.dy * LENGTH) / 2;
    const hz = (this.dz * LENGTH) / 2;
    for (let i = 0; i < 2; i++) this.body[i]!.span(x - hx, y - hy, z - hz, x + hx, y + hy, z + hz);
    if (mood === "bad") this.halo.span(x - hx, y - hy, z - hz, x + hx, y + hy, z + hz);
    else this.halo.hide();
    for (let i = 0; i < MOODS.length; i++) {
      const band = this.bands[MOODS[i]!];
      if (MOODS[i] === mood) band.span(x - hx, y - hy, z - hz, x + hx, y + hy, z + hz);
      else band.hide();
    }
  }
  private hide(): void {
    for (const piece of this.body) piece.hide();
    this.halo.hide();
    for (const mood of MOODS) this.bands[mood].hide();
  }
}

/** More than this at once are not shown. */
const PARCELS = 24;
const PULSES = 40;

export function createParcels(world: World, boards: Switchboards, desk: Desk): Section {
  const { seating, stage } = world;
  const tubes = createTubes(world);
  const parcels: Parcel[] = [];
  const pulses: Pulse[] = [];
  const lights = new Group(stage, -1);
  const standOf = (ref: Ref): Stand | undefined =>
    seating.stands.get(ref) ?? seating.seats.get(ref)?.stand;
  const wayOf = (ref: Ref): readonly V3[] | null => {
    const stand = standOf(ref);
    return stand ? tubes.way(stand) : null;
  };
  const pulse = (service: Ref, pod: Ref, ok: boolean, wait: number): void => {
    let free = pulses.find((p) => p.t >= 1);
    if (!free) {
      if (pulses.length >= PULSES) return;
      pulses.push((free = new Pulse(world, boards, lights)));
    }
    free.start(service, pod, ok, wait);
  };
  return {
    change() {
      for (const ref of seating.gone) tubes.drop(ref);
      // Services that requests from outside can reach have their tube from the start.
      for (const stand of seating.stands.values())
        if (stand.kind === "Service" && stand.namespace !== "ingress-nginx") tubes.way(stand);
    },
    traffic({ trips, flows }) {
      for (const trip of trips) {
        let parcel = parcels.find((p) => !p.busy);
        if (!parcel) {
          if (parcels.length >= PARCELS) continue;
          parcels.push((parcel = new Parcel(world, boards, desk)));
        }
        parcel.send(trip, journeyOf(trip, wayOf, desk.hole(trip.host)));
      }
      for (const { via, to, ok, count } of flows) {
        if (!via || !to) continue;
        const stand = seating.stands.get(via);
        if (!stand || !world.near(stand.pose)) continue;
        for (let i = 0; i < Math.min(count, 3); i++) pulse(via, to, ok, i * 0.6);
      }
    },
    update(dt) {
      for (let i = 0; i < parcels.length; i++) parcels[i]!.update(dt);
      for (let i = 0; i < pulses.length; i++) pulses[i]!.update(dt);
    },
  };
}
