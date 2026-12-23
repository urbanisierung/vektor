/** Volumes: a tank for every claim, filled as far as its disk is. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { Material } from "@vektor/engine";
import { roomOf } from "../building/plan";
import { refOf } from "../cluster/view";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import { BALL, boxes, sculpt } from "./shapes";
import { Group, type Piece, Pose } from "./stage";
import type { Section, World } from "./world";

const QUIET = { castsShadow: false } as const;

/* ------------------------------------------------------------------ picture ------------------- */

const PER_ROW = 19;
const FIRST = -10.5;
const PITCH = 0.68;

/** Two rows in the storage room; the fronts of both look into the aisle between them. */
export const PLACES: readonly { x: number; z: number; yaw: number }[] = [
  { z: -15.2, yaw: Math.PI },
  { z: -18.6, yaw: 0 },
].flatMap(({ z, yaw }) =>
  Array.from({ length: PER_ROW }, (_, i) => ({ x: FIRST + i * PITCH, z, yaw })),
);

export interface Claim {
  ref: Ref;
  namespace: string;
}

/**
 * A claim keeps its place. The first ones stand by namespace with a gap between them; a later one takes a free
 * place next to its own kind, or else the first free one.
 */
export function placeClaims(
  taken: ReadonlyMap<Ref, number>,
  claims: readonly Claim[],
): Map<Ref, number> {
  const next = new Map<Ref, number>();
  const used = new Set<number>();
  const last = new Map<string, number>();
  const put = ({ ref, namespace }: Claim, place: number): void => {
    next.set(ref, place);
    used.add(place);
    last.set(namespace, Math.max(place, last.get(namespace) ?? 0));
  };
  const fresh: Claim[] = [];
  for (const claim of claims) {
    const place = taken.get(claim.ref);
    if (place === undefined) fresh.push(claim);
    else put(claim, place);
  }
  fresh.sort((a, b) => (a.ref < b.ref ? -1 : 1));
  const spaces = new Set(fresh.map((c) => c.namespace)).size - 1;
  const gap = next.size === 0 && fresh.length + spaces <= PLACES.length ? 1 : 0;
  let at = 0;
  let before: string | undefined;
  for (const claim of fresh) {
    if (next.size > 0 && taken.size > 0) {
      at = (last.get(claim.namespace) ?? -1) + 1;
      while (at < PLACES.length && used.has(at)) at++;
      if (at >= PLACES.length) at = 0;
    } else if (before !== undefined && before !== claim.namespace) at += gap;
    before = claim.namespace;
    while (used.has(at)) at++;
    if (at < PLACES.length) put(claim, at);
  }
  return next;
}

export interface ClaimPicture {
  phase: "bound" | "pending" | "lost" | "terminating";
  /** 0..1, null without a measurement. */
  level: number | null;
  /** 0 blue-green, 1 amber, 2 red. */
  liquid: 0 | 1 | 2;
  size: string;
  className: string;
  /** A brass cap. */
  fast: boolean;
  state: string;
  bad: boolean;
}

export function claimPicture(claim: Manifest, measured?: number): ClaimPicture {
  const { spec = {}, status = {} } = claim;
  const phase = claim.metadata["deletionTimestamp"]
    ? "terminating"
    : status.phase === "Bound"
      ? "bound"
      : status.phase === "Lost"
        ? "lost"
        : "pending";
  const size: string = status.capacity?.storage ?? spec.resources?.requests?.storage ?? "";
  const className: string = spec.storageClassName ?? "";
  const holds = phase === "bound" || phase === "terminating";
  const level = holds && measured !== undefined ? measured : null;
  const liquid = level !== null && level > 0.95 ? 2 : level !== null && level > 0.8 ? 1 : 0;
  const words = [phase[0]!.toUpperCase() + phase.slice(1)];
  if (phase !== "lost") words.push(size);
  if (phase === "pending") words.push(`class ${className || "none"}`);
  if (level !== null) words.push(`${Math.round(level * 100)}% full`);
  return {
    phase,
    level,
    liquid,
    size,
    className,
    fast: className === "fast",
    state: words.join(", "),
    bad: phase === "pending" || phase === "lost" || liquid === 2,
  };
}

/* ------------------------------------------------------------------ meshes -------------------- */

type Profile = [height: number, radius: number][];
const round = (profile: Profile, segments = 20, at: [number, number, number] = [0, 0, 0]) =>
  sculpt((m) => m.lathe(profile, segments, at, "y"));

/** Where the glass begins and how high it is. */
const FOOT = 0.7;
const TALL = 1.02;

const STAND = round([
  [0, 0.27],
  [0.05, 0.27],
  [0.07, 0.2],
  [0.56, 0.2],
  [0.6, 0.27],
  [0.62, 0.27],
  [0.62, 0],
]);
const PLATE = boxes([[0, 0.33, 0.232], [0.29, 0.2, 0.012], 0.006]);
const LOWER_CAP = round([
  [0.62, 0.26],
  [0.69, 0.255],
  [FOOT, 0.22],
  [FOOT, 0],
]);
const UPPER_CAP = round([
  [FOOT + TALL, 0],
  [FOOT + TALL, 0.255],
  [1.8, 0.255],
  [1.85, 0.2],
  [1.87, 0.07],
  [1.93, 0.05],
  [1.94, 0],
]);
const GLASS = sculpt((m) =>
  m.lathe(
    [
      [FOOT, 0.232],
      [FOOT + TALL, 0.232],
    ],
    24,
    [0, 0, 0],
    "y",
  ),
);
/** Radius 1, height 1 from the origin: stretched to the level. */
const LIQUID = round(
  [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
  ],
  24,
);
/** Stays behind the glass, at the back. */
const RODS = sculpt((m) => {
  for (const a of [2.2, Math.PI, -2.2])
    m.pipe(
      [
        [0.247 * Math.sin(a), 0.68, 0.247 * Math.cos(a)],
        [0.247 * Math.sin(a), 1.74, 0.247 * Math.cos(a)],
      ],
      0.011,
      6,
    );
});
/** A point on the outside of the glass, `a` around from the front. */
const onGlass = (a: number, y: number): [number, number, number] => [
  0.236 * Math.sin(a),
  y,
  0.236 * Math.cos(a),
];
/** Ticks at every tenth, longer at the quarters, a little to the right. */
const SCALE = sculpt((m) => {
  const ring = (y: number, from: number, to: number, thick: number): void =>
    m.pipe(
      Array.from({ length: 5 }, (_, i): [number, number, number] => {
        const a = from + ((to - from) * i) / 4;
        return onGlass(a, y);
      }),
      thick,
      4,
    );
  for (let i = 1; i < 8; i++) ring(FOOT + (TALL * i) / 8, 0.45, i % 2 ? 0.62 : 0.85, 0.004);
});

/** A claim without a disk: two forks that hold nothing. */
const CRADLE = sculpt((m) => {
  for (const x of [-0.2, 0.2])
    m.pipe(
      [
        [x, 0.66, 0],
        [x, 0.92, 0],
        [x * 1.25, 1.05, 0],
      ],
      0.022,
      8,
    );
});
const NOTE = boxes([
  [0, 0.94, 0.06],
  [0.19, 0.23, 0.004],
]);
const PIN = round(
  [
    [1.14, 0],
    [1.14, 0.022],
    [1.17, 0],
  ],
  10,
);
const STALK = round(
  [
    [0.65, 0.016],
    [1.34, 0.016],
    [1.34, 0],
  ],
  8,
  [0.23, 0, -0.08],
);
const CRACK = sculpt((m) => {
  const run = (thick: number, ...points: [a: number, y: number][]): void =>
    m.pipe(
      points.map(([a, y]) => onGlass(a, y)),
      thick,
      5,
    );
  run(0.006, [-0.5, 1.68], [-0.1, 1.45], [-0.35, 1.3], [0.2, 1.1], [0.05, 0.9], [0.4, 0.74]);
  run(0.004, [-0.35, 1.3], [-0.8, 1.18], [-0.9, 0.98]);
  run(0.004, [0.2, 1.1], [0.65, 1.2], [0.85, 1.42]);
});

/* ------------------------------------------------------------------ pieces -------------------- */

const LIQUIDS = [LOOKS.liquid, LOOKS.liquidAmber, LOOKS.liquidRed] as const;

/** Shown where nothing is measured, and the least that can be seen. */
const DREGS = 0.05;

class Tank {
  private group: Group;
  private labels: Label[] = [];
  private liquid: Piece | null = null;
  private shown = "";
  private level = -1;
  private goal = DREGS;
  picture!: ClaimPicture;

  constructor(
    private readonly world: World,
    readonly pose: Pose,
    readonly place: number,
    private readonly claim: Manifest,
  ) {
    this.group = new Group(world.stage, roomOf("storage"));
  }

  show(picture: ClaimPicture): void {
    this.picture = picture;
    this.goal = Math.max(DREGS, Math.min(1, picture.level ?? 0));
    const key = `${picture.phase} ${picture.liquid} ${picture.size} ${picture.className}`;
    if (key !== this.shown) this.build(key);
  }

  private build(key: string): void {
    this.shown = key;
    this.remove();
    const { pose, picture, group } = this;
    const { phase, fast } = picture;
    const gone = phase === "terminating";
    const cap = gone ? LOOKS.graphiteLight : fast ? LOOKS.brass : LOOKS.steel;
    group.put([STAND, LOOKS.graphite], pose, 0, 0, 0);
    group.put([PLATE, gone ? LOOKS.graphiteLight : LOOKS.cream, QUIET], pose, 0, 0, 0);
    group.put([LOWER_CAP, cap, QUIET], pose, 0, 0, 0);
    this.liquid = null;
    if (phase === "pending") {
      group.put([CRADLE, LOOKS.steel, QUIET], pose, 0, 0, 0);
      group.put([NOTE, LOOKS.paper, QUIET], pose, 0, 0, 0);
      group.put([PIN, LOOKS.red, QUIET], pose, 0, 0, 0.066, 1, 1, 1);
      group.put([STALK, LOOKS.steel, QUIET], pose, 0, 0, 0);
      group.put([BALL, LOOKS.waiting, QUIET], pose, 0.23, 1.38, -0.08, 0.055);
      this.write(LOOKS.ink, 1.01, 0.066, 0.06, "pending", 0.36);
      this.write(LOOKS.ink, 0.9, 0.066, 0.038, "class", 0.34);
      this.write(LOOKS.ink, 0.81, 0.066, 0.06, picture.className || "none", 0.34);
    } else {
      group.put([UPPER_CAP, cap], pose, 0, 0, 0);
      group.put([RODS, cap, QUIET], pose, 0, 0, 0);
      group.put([GLASS, phase === "lost" ? LOOKS.smoked : LOOKS.glass, QUIET], pose, 0, 0, 0);
      group.put([SCALE, LOOKS.white, QUIET], pose, 0, 0, 0);
      if (phase === "lost") {
        group.put([CRACK, LOOKS.paper, QUIET], pose, 0, 0, 0);
        group.put([BALL, LOOKS.bad, QUIET], pose, 0, 1.98, 0, 0.065);
      } else {
        const look = gone ? LOOKS.off : LIQUIDS[picture.liquid];
        this.liquid = group.add([LIQUID, look, QUIET]);
        if (this.level < 0) this.level = this.goal;
        this.pour();
      }
    }
    const { name, namespace = "" } = this.claim.metadata;
    this.write(LOOKS.ink, 0.45, 0.246, 0.04, name, 0.54);
    this.write(LOOKS.ink, 0.37, 0.246, 0.034, namespace, 0.54);
    this.write(LOOKS.ink, 0.19, 0.246, 0.11, picture.size, 0.5);
  }

  private write(
    look: Material,
    y: number,
    z: number,
    size: number,
    text: string,
    width: number,
  ): void {
    const label = new Label(this.world.stage, roomOf("storage"), look, this.pose, [0, y, z], size, {
      width,
      middle: true,
    });
    label.write(text);
    this.labels.push(label);
  }

  private pour(): void {
    this.liquid?.set(this.pose, 0, FOOT, 0, 0.21, this.level * TALL, 0.21);
  }

  update(dt: number): void {
    const off = this.goal - this.level;
    if (!this.liquid || off === 0 || !this.world.near(this.pose)) return;
    const step = dt * 0.15;
    this.level = Math.abs(off) <= step ? this.goal : this.level + Math.sign(off) * step;
    this.pour();
  }

  remove(): void {
    this.group.remove();
    for (const label of this.labels) label.remove();
    this.labels = [];
  }
}

export function createTanks(world: World): Section {
  const { view, things } = world;
  const tanks = new Map<Ref, Tank>();
  const all: Tank[] = [];
  let places = new Map<Ref, number>();
  const refresh = (): void => {
    const claims = new Map(view.list("persistentvolumeclaim").map((c) => [refOf(c), c]));
    places = placeClaims(
      places,
      [...claims].map(([ref, c]) => ({ ref, namespace: c.metadata.namespace ?? "" })),
    );
    for (const [ref, tank] of tanks)
      if (places.get(ref) !== tank.place) {
        tank.remove();
        tanks.delete(ref);
        all.splice(all.indexOf(tank), 1);
        things.delete(`tank ${ref}`);
      }
    for (const [ref, place] of places) {
      const claim = claims.get(ref)!;
      let tank = tanks.get(ref);
      if (!tank) {
        const { x, z, yaw } = PLACES[place]!;
        const made = new Tank(world, new Pose(x, 0, z, yaw), place, claim);
        tanks.set(ref, (tank = made));
        all.push(made);
        things.set(`tank ${ref}`, {
          pose: made.pose,
          min: [-0.29, 0, -0.27],
          max: [0.29, 1.95, 0.27],
          describe: () => ({
            ref,
            title: claim.metadata.name,
            kind: "PersistentVolumeClaim",
            namespace: claim.metadata.namespace ?? "",
            state: made.picture.state,
            skill: "pvc",
            bad: made.picture.bad,
          }),
        });
      }
      tank.show(claimPicture(claim, world.gauges.disks[ref]));
    }
  };
  return {
    change: refresh,
    traffic(traffic) {
      if (traffic.gauges) refresh();
    },
    update(dt) {
      for (let i = 0; i < all.length; i++) all[i]!.update(dt);
    },
  };
}
