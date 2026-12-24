/** Shows every pod in its seat: what it toasts, how it burns, how it leaves. */
import { type Manifest, podStatus, type Ref, START } from "@vektor/cluster";
import type { Material } from "@vektor/engine";
import { Label } from "../machines/lettering";
import { LOOKS } from "../machines/looks";
import { seatAt } from "../machines/seating";
import { Group, type Piece, Pose } from "../machines/stage";
import type { Section, World } from "../machines/world";
import { PodState, type PodStateId, podState, restartsOf, severity } from "./state";
import * as mesh from "./unit";

const QUIET = { castsShadow: false } as const;

interface Style {
  strip: Material;
  /** Times per second that the light goes on and off; 0 for always on. */
  blink: number;
  coils: Material;
  slice: Material | null;
}
const STYLES: Readonly<Record<PodStateId, Style>> = {
  [PodState.running]: { strip: LOOKS.good, blink: 0, coils: LOOKS.ember, slice: LOOKS.toast },
  [PodState.starting]: { strip: LOOKS.waiting, blink: 1, coils: LOOKS.ember, slice: LOOKS.dough },
  [PodState.creating]: { strip: LOOKS.waiting, blink: 2, coils: LOOKS.emberLow, slice: null },
  [PodState.homeless]: { strip: LOOKS.ghostEdge, blink: 0, coils: LOOKS.ghostEdge, slice: null },
  [PodState.crash]: { strip: LOOKS.bad, blink: 0.6, coils: LOOKS.alarm, slice: LOOKS.burnt },
  [PodState.bloated]: { strip: LOOKS.bad, blink: 0.6, coils: LOOKS.emberLow, slice: LOOKS.dough },
  [PodState.imageless]: { strip: LOOKS.bad, blink: 1.5, coils: LOOKS.alarm, slice: null },
  [PodState.incomplete]: { strip: LOOKS.bad, blink: 1.5, coils: LOOKS.alarm, slice: LOOKS.dough },
  [PodState.terminating]: { strip: LOOKS.off, blink: 0, coils: LOOKS.steel, slice: null },
  [PodState.done]: { strip: LOOKS.idle, blink: 0, coils: LOOKS.steel, slice: LOOKS.toast },
  [PodState.failed]: { strip: LOOKS.bad, blink: 0, coils: LOOKS.alarm, slice: LOOKS.burnt },
};

/** Seconds to slide into the seat, to pack, to swell. */
const SLIDE = 0.8;
const PACK = 1.2;
const SWELL = 1.5;
const ease = (t: number): number => (t >= 1 ? 1 : 1 - (1 - t) ** 3);

/** How far a slice has swollen: in units of its size. */
const BLOATED = 1.55;

/** The end of a pod's name, which tells it from its brothers. */
export const shortName = (name: string): string =>
  /-([a-z0-9]{5})$/.exec(name)?.[1] ?? /-(\d+)$/.exec(name)?.[1] ?? name;

class Unit {
  private group: Group;
  private strip!: Piece;
  private slice: Piece[] = [];
  private box: Piece[] = [];
  private fixed: Piece[] = [];
  private readonly name: Label;
  private readonly word: Label;
  private style: Style = STYLES[PodState.running];
  /** Since it came, and since its state changed. */
  private age = 0;
  private since = 0;
  private lit = true;
  restarts = 0;
  constructor(
    private readonly world: World,
    readonly pose: Pose,
    readonly room: number,
    public state: PodStateId,
    title: string,
    settled: boolean,
  ) {
    const { stage } = world;
    this.group = new Group(stage, room);
    const z = mesh.UNIT.depth / 2 + 0.007;
    this.name = new Label(stage, room, LOOKS.ink, pose, [0, 0.092, z], 0.03, {
      width: 0.42,
      middle: true,
    });
    this.word = new Label(stage, room, LOOKS.ink, pose, [0, 0.052, z], 0.02, {
      width: 0.42,
      middle: true,
    });
    this.name.write(title);
    if (settled) this.age = this.since = 10;
    this.build();
  }

  say(word: string): void {
    this.word.write(word);
  }

  turn(state: PodStateId): void {
    if (state === this.state) return;
    this.state = state;
    this.since = 0;
    this.build();
  }

  /** It has just died again. */
  cough(): void {
    if (!this.world.near(this.pose)) return;
    const [x, y, z] = this.pose.point(0, 0.5, 0.34);
    const { effects } = this.world;
    effects.emit(0, x, y, z, 0.35 * this.pose.sin, 0.5, 0.35 * this.pose.cos, 14);
    effects.emit(1, x, y - 0.1, z, 0.8 * this.pose.sin, 0.6, 0.8 * this.pose.cos, 12);
  }

  private build(): void {
    const { state, pose } = this;
    this.group.remove();
    this.group = new Group(this.world.stage, this.room);
    this.style = STYLES[state];
    this.lit = true;
    this.box = [];
    this.slice = [];
    this.fixed = [];
    const { group, style } = this;
    if (state === PodState.homeless) {
      group.put([mesh.EDGES, LOOKS.ghostEdge, QUIET], pose, 0, 0, 0);
      this.strip = group.put([mesh.PLATE, LOOKS.paper, QUIET], pose, 0, 0, 0);
      return;
    }
    if (state === PodState.terminating) {
      this.box = [
        group.add([mesh.CARTON, LOOKS.cardboard]),
        group.add([mesh.CARTON_TAPE, LOOKS.tape, QUIET]),
      ];
      this.strip = group.add([mesh.STRIP, style.strip, QUIET]);
      this.draw();
      return;
    }
    for (const fitting of [
      [mesh.BODY, LOOKS.cream],
      [mesh.LINER, LOOKS.graphite, QUIET],
      [mesh.TRIM, LOOKS.chrome, QUIET],
      [mesh.COILS, style.coils, QUIET],
      [mesh.GLASS, LOOKS.glass, QUIET],
      [mesh.PLATE, LOOKS.paper, QUIET],
    ] as const)
      this.fixed.push(group.add(fitting));
    this.strip = group.add([mesh.STRIP, style.strip, QUIET]);
    if (style.slice)
      this.slice = [
        group.add([mesh.CRUMB, style.slice, QUIET]),
        group.add([mesh.CRUST, style.slice === LOOKS.burnt ? LOOKS.black : LOOKS.crust, QUIET]),
      ];
    this.draw();
  }
  /** Everything that a movement can touch. */
  private draw(): void {
    const { pose, state, since } = this;
    // Comes from the front.
    const z = 0.7 * (1 - ease(this.age / SLIDE));
    for (const piece of this.fixed) piece.set(pose, 0, 0, z);
    if (this.lit) this.strip.set(pose, 0, 0, z);
    if (this.box.length > 0) {
      const t = ease(since / PACK);
      for (const piece of this.box) piece.set(pose, 0, 0, 0, 1, 0.05 + 0.95 * t, 1);
      return;
    }
    const [x, y, at] = mesh.SLICE_AT;
    let grow = 1;
    let hop = 0;
    if (state === PodState.bloated) grow = 1 + (BLOATED - 1) * ease(since / SWELL);
    // Ready: it jumps, as toast does.
    if (state === PodState.running && since < 0.5) hop = 0.12 * Math.sin((since / 0.5) * Math.PI);
    for (const piece of this.slice)
      piece.set(pose, x, y + hop, z + at + (grow - 1) * 0.42, grow, grow, 1 + (grow - 1) * 4);
  }

  update(dt: number): void {
    const moving = this.age < SLIDE || this.since < SWELL;
    this.age += dt;
    this.since += dt;
    if (moving) this.draw();
    const { blink } = this.style;
    if (blink > 0) {
      const lit = (this.world.time * blink + this.pose.x) % 1 < 0.55;
      if (lit !== this.lit) {
        this.lit = lit;
        if (lit) this.strip.set(this.pose, 0, 0, 0);
        else this.strip.hide();
      }
    }
    if (this.state === PodState.crash && this.world.near(this.pose)) {
      const { x, y, z, sin, cos } = this.pose;
      this.world.effects.emit(0, x + sin * 0.3, y + 0.58, z + cos * 0.3, 0, 0.35, 0, dt * 3);
    }
  }

  remove(): void {
    this.group.remove();
    this.name.remove();
    this.word.remove();
  }
}

/** Pods without a label of their own: static pods and Jobs keep their whole name. */
export function createUnits(world: World): Section {
  const { seating, view, things } = world;
  const units = new Map<Ref, Unit>();
  const at = [0, 0, 0];
  let first = true;

  const waited = (pod: Manifest): number =>
    view.now - (Date.parse(String(pod.metadata["creationTimestamp"])) - START) / 1000;

  const show = (ref: Ref, pod: Manifest): void => {
    const seat = seating.seats.get(ref);
    const state = podState(pod, waited(pod));
    let unit = units.get(ref);
    if (unit && (!seat || unit.pose !== poses.get(ref) || seat.stand.pose !== stands.get(ref))) {
      drop(ref);
      unit = undefined;
    }
    if (!seat) return;
    if (!unit) {
      seatAt(seat.stand.columns, seat.seat, at);
      const pose = seat.stand.pose.pose(at[0]!, at[1]!, at[2]!);
      unit = new Unit(world, pose, seat.stand.room, state, shortName(pod.metadata.name), first);
      units.set(ref, unit);
      poses.set(ref, pose);
      stands.set(ref, seat.stand.pose);
      things.set(ref, {
        pose,
        min: [-mesh.UNIT.width / 2, 0, -mesh.UNIT.depth / 2],
        max: [mesh.UNIT.width / 2, mesh.UNIT.height, mesh.UNIT.depth / 2 + 0.03],
        describe: () => describe(ref),
      });
    }
    unit.turn(state);
    const restarts = restartsOf(pod);
    if (restarts > unit.restarts && !first) unit.cough();
    unit.restarts = restarts;
    unit.say(podStatus(pod) + (restarts > 0 ? ` ${restarts}X` : ""));
  };
  const poses = new Map<Ref, Pose>();
  const stands = new Map<Ref, Pose>();
  const drop = (ref: Ref): void => {
    units.get(ref)?.remove();
    units.delete(ref);
    poses.delete(ref);
    stands.delete(ref);
    things.delete(ref);
  };
  const describe = (ref: Ref) => {
    const pod = view.get(ref);
    if (!pod) return null;
    const restarts = restartsOf(pod);
    const state = podState(pod, waited(pod));
    return {
      ref,
      title: pod.metadata.name,
      kind: "Pod",
      namespace: pod.metadata.namespace ?? "",
      state:
        podStatus(pod) + (restarts > 0 ? `, ${restarts} restart${restarts > 1 ? "s" : ""}` : ""),
      skill:
        severity(state) === 2
          ? state === PodState.homeless || state === PodState.imageless
            ? "events"
            : "logs"
          : "describe",
      bad: severity(state) === 2,
    };
  };

  return {
    change(_, gone) {
      for (const ref of gone) if (units.has(ref) && !view.get(ref)) drop(ref);
      for (const pod of view.list("pod"))
        show(`${pod.metadata.namespace}/pod/${pod.metadata.name}`, pod);
      first = false;
    },
    update(dt) {
      for (const unit of units.values()) unit.update(dt);
    },
  };
}
