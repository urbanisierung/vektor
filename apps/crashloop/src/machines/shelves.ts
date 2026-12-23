/** ConfigMaps and Secrets: binders and sealed envelopes, with threads to the pods that use them. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { Material } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { AREAS, areaOf, DOORS } from "../building/plan";
import { refOf } from "../cluster/view";
import { Cable } from "./cable";
import { fit, printable } from "./lettering";
import { LOOKS } from "./looks";
import { homeOf, inRow, roomOfHome, type Home, type Row } from "./places";
import { COMPANIONS, seatAt, type Stand } from "./seating";
import { BALL, boxes, CUBE, type Engraved, engrave, sculpt } from "./shapes";
import { Group, type Pose } from "./stage";
import type { Section, World } from "./world";

export type PaperKind = "ConfigMap" | "Secret";
export interface Use {
  kind: PaperKind;
  name: string;
  optional: boolean;
}

/** Every ConfigMap and Secret that a pod names in its spec. */
export function usesOf(pod: Manifest): Use[] {
  const out: Use[] = [];
  const add = (kind: PaperKind, name: string | undefined, optional: unknown): void => {
    if (name && name !== "kube-root-ca.crt") out.push({ kind, name, optional: optional === true });
  };
  const { spec = {} } = pod;
  for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) {
    for (const e of c.env ?? []) {
      const map = e.valueFrom?.configMapKeyRef;
      const secret = e.valueFrom?.secretKeyRef;
      add("ConfigMap", map?.name, map?.optional);
      add("Secret", secret?.name, secret?.optional);
    }
    for (const e of c.envFrom ?? []) {
      add("ConfigMap", e.configMapRef?.name, e.configMapRef?.optional);
      add("Secret", e.secretRef?.name, e.secretRef?.optional);
    }
  }
  for (const v of spec.volumes ?? []) {
    add("ConfigMap", v.configMap?.name, v.configMap?.optional);
    add("Secret", v.secret?.secretName, v.secret?.optional);
    for (const s of v.projected?.sources ?? []) {
      add("ConfigMap", s.configMap?.name, s.configMap?.optional);
      add("Secret", s.secret?.name, s.secret?.optional);
    }
  }
  return out;
}

/** What stands on a shelf, or should. */
export interface Item {
  kind: PaperKind;
  name: string;
  namespace: string;
  keys: number;
  tls: boolean;
  missing: boolean;
  /** To tell whether it has changed. Never shown. */
  data: string;
  users: Ref[];
}

/** By namespace: binders first, then envelopes, each by name. */
export function itemsOf(
  configMaps: readonly Manifest[],
  secrets: readonly Manifest[],
  pods: readonly Manifest[],
): Map<string, Item[]> {
  const all = new Map<string, Item>();
  for (const m of [...configMaps, ...secrets]) {
    const { name, namespace = "default" } = m.metadata;
    if (name === "kube-root-ca.crt" || m["type"] === "kubernetes.io/service-account-token")
      continue;
    const data = { ...m["data"], ...m["binaryData"] };
    all.set(`${namespace} ${m.kind} ${name}`, {
      kind: m.kind as PaperKind,
      name,
      namespace,
      keys: Object.keys(data).length,
      tls: m["type"] === "kubernetes.io/tls",
      missing: false,
      data: JSON.stringify(data),
      users: [],
    });
  }
  for (const pod of pods) {
    const namespace = pod.metadata.namespace ?? "default";
    const ref = refOf(pod);
    for (const { kind, name, optional } of usesOf(pod)) {
      const key = `${namespace} ${kind} ${name}`;
      let item = all.get(key);
      if (!item) {
        if (optional) continue;
        const gap = { kind, name, namespace, keys: 0, tls: false, missing: true, data: "" };
        all.set(key, (item = { ...gap, users: [] }));
      }
      if (!item.users.includes(ref)) item.users.push(ref);
    }
  }
  const out = new Map<string, Item[]>();
  const order = [...all.values()].toSorted(
    (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name),
  );
  for (const item of order) {
    const list = out.get(item.namespace);
    if (list) list.push(item);
    else out.set(item.namespace, [item]);
  }
  return out;
}

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? "" : "s"}`;
export function stateOfItem({ kind, keys, users, missing, tls }: Item): string {
  if (missing) return `missing ${kind}, wanted by ${count(users.length, "pod")}`;
  const type = tls ? "TLS Secret" : kind;
  return `${type}, ${count(keys, "key")}, used by ${count(users.length, "pod")}`;
}

export const SHELF = { width: 0.9, depth: 0.35, height: 1.9 } as const;

/** Inside its room, and away from doors, furniture and the places where people stand. */
function clear([x, y, z]: V3, home: Home): boolean {
  const { min, max, spots, furniture = [] } = areaOf(home.place);
  const margin = 0.15;
  if (x < min[0] + margin || x > max[0] - margin || z < min[2] + margin || z > max[2] - margin)
    return false;
  const level = (at: V3): boolean => Math.abs(at[1] - y) < 1;
  return (
    !spots.some((s) => level(s.at) && Math.hypot(x - s.at[0], z - s.at[2]) < 0.8) &&
    !DOORS.some((d) => level(d.at) && Math.hypot(x - d.at[0], z - d.at[2]) < 1.3) &&
    !furniture.some(
      (f) => x > f.min[0] - 0.3 && x < f.max[0] + 0.3 && z > f.min[2] - 0.3 && z < f.max[2] + 0.3,
    )
  );
}

/** Nothing stands where the shelf would: rows of different namespaces run into one another. */
function alone(pose: Pose, things: Iterable<readonly [Pose, number]>): boolean {
  for (const [other, width] of things) {
    const dx = other.x - pose.x;
    const dz = other.z - pose.z;
    if (Math.abs(other.y - pose.y) > 0.5) continue;
    if (Math.abs(dx * pose.sin + dz * pose.cos) > 0.6) continue;
    if (Math.abs(dx * pose.cos - dz * pose.sin) < (width + SHELF.width) / 2 + 0.1) return false;
  }
  return true;
}

export interface ShelfPlace {
  pose: Pose;
  room: number;
}

/** A free place for each namespace: at the right end of its last row, or else of another. */
export function shelfPlaces(
  namespaces: readonly string[],
  stands: readonly Stand[],
): Map<string, ShelfPlace> {
  const out = new Map<string, ShelfPlace>();
  const taken = new Map<Row, number>();
  const standing: (readonly [Pose, number])[] = stands.flatMap((s) => [
    [s.pose, s.width] as const,
    ...(s.companion ? [[s.companion.pose, COMPANIONS[s.companion.kind]] as const] : []),
  ]);
  for (const namespace of namespaces.toSorted()) {
    const homes = [homeOf(namespace), homeOf("")];
    const rows = homes.flatMap((home) =>
      home.rows.map((row) => {
        const origin = inRow(home, row, 0);
        let end = taken.get(row) ?? 0;
        let mine = false;
        for (const stand of stands) {
          for (const [pose, width] of [
            [stand.pose, stand.width],
            ...(stand.companion
              ? [[stand.companion.pose, COMPANIONS[stand.companion.kind]] as const]
              : []),
          ] as const) {
            const dx = pose.x - origin.x;
            const dz = pose.z - origin.z;
            const along = dx * origin.cos - dz * origin.sin;
            const off = dx * origin.sin + dz * origin.cos;
            if (Math.abs(off) > 0.05 || Math.abs(pose.y - origin.y) > 0.5) continue;
            if (along < 0 || along > row.length) continue;
            end = Math.max(end, along + width / 2);
            if (stand.namespace === namespace) mine = true;
          }
        }
        return { home, row, end, mine };
      }),
    );
    const own = rows.filter((r) => r.mine).toReversed();
    const order = [...own, ...rows.filter((r) => !r.mine)];
    const at = (home: Home, row: Row, left: number): boolean => {
      const half = SHELF.width / 2;
      const pose = inRow(home, row, left + half);
      if (![-half, 0, half].every((x) => clear(pose.point(x, 0, 0), home))) return false;
      if (!alone(pose, standing)) return false;
      standing.push([pose, SHELF.width]);
      out.set(namespace, { pose, room: roomOfHome(home) });
      return true;
    };
    const right = ({ home, row, end }: (typeof rows)[number]): boolean => {
      // Further along while something from the next row is in the way.
      for (let left = end > 0 ? end + 0.3 : 0; left + SHELF.width <= row.length + 1.2; left += 0.3)
        if (at(home, row, left)) {
          taken.set(row, left + SHELF.width);
          return true;
        }
      return false;
    };
    // Better before the row, in the same room, than in another one.
    const near = order.filter((r) => r.home === homes[0]);
    void (
      near.some(right) ||
      near.some(({ home, row }) => at(home, row, -SHELF.width - 0.3)) ||
      order.filter((r) => r.home !== homes[0]).some(right)
    );
  }
  return out;
}

/** Floors of the compartments, from the top. */
const BINDER_ROWS = [1.4, 0.52] as const;
const BOX_ROWS = [0.96, 0.08] as const;
const PITCH = 0.101;
const BOX_PITCH = 0.28;
const BINDERS_IN_ROW = 8;
const BOXES_IN_ROW = 3;

export interface Slot {
  item: Item;
  /** Middle of its foot, as seen from the shelf. */
  x: number;
  y: number;
  width: number;
}

/** What gets a place: gaps first, so that they are seen. A gap in the binders is twice as wide. */
export function arrange(items: readonly Item[]): Slot[] {
  const out: Slot[] = [];
  const used = { ConfigMap: 0, Secret: 0 };
  for (const item of items.toSorted((a, b) => Number(b.missing) - Number(a.missing))) {
    const binder = item.kind === "ConfigMap";
    const inRow_ = binder ? BINDERS_IN_ROW : BOXES_IN_ROW;
    const wide = binder && item.missing ? 2 : 1;
    let at = used[item.kind];
    if ((at % inRow_) + wide > inRow_) at += inRow_ - (at % inRow_);
    const y = (binder ? BINDER_ROWS : BOX_ROWS)[Math.floor(at / inRow_)];
    if (y === undefined) continue;
    used[item.kind] = at + wide;
    const pitch = binder ? PITCH : BOX_PITCH;
    const x = ((at % inRow_) + wide / 2 - inRow_ / 2) * pitch;
    out.push({ item, x, y, width: wide * pitch });
  }
  return out;
}

const QUIET = { castsShadow: false } as const;
const HALF = SHELF.width / 2;
const DEEP = SHELF.depth / 2;
const SIDES = boxes(
  [[-HALF + 0.015, 0.95, 0], [0.015, 0.95, DEEP], 0.006],
  [[HALF - 0.015, 0.95, 0], [0.015, 0.95, DEEP], 0.006],
  [[0, 1.87, 0], [HALF + 0.012, 0.035, DEEP + 0.012], 0.008],
);
const BOARDS = boxes(
  ...[0.06, 0.5, 0.94, 1.38].map(
    (y) => [[0, y, 0], [HALF - 0.03, 0.02, DEEP - 0.005], 0.004] as [V3, V3, number],
  ),
);
const BACK = boxes([
  [0, 0.95, -DEEP + 0.008],
  [HALF - 0.025, 0.92, 0.006],
]);
/** Brass lips along the boards. */
const LIPS = boxes(
  ...[0.06, 0.5, 0.94, 1.38].map(
    (y) =>
      [
        [0, y, DEEP],
        [HALF - 0.03, 0.012, 0.006],
      ] as [V3, V3],
  ),
);

const BINDER = { width: 0.088, height: 0.37, depth: 0.25 } as const;
const FOLDER = boxes([
  [0, BINDER.height / 2, 0],
  [BINDER.width / 2, BINDER.height / 2, 0.125],
  0.008,
]);
const STRIP = boxes([
  [0, 0.215, 0.1265],
  [0.031, 0.15, 0.001],
]);
/** The hole for a finger. */
const RING = sculpt((m) =>
  m.pipe(
    Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.cos(a) * 0.017, 0.042 + Math.sin(a) * 0.017, 0.127] as V3;
    }),
    0.004,
    6,
  ),
);
const BINDER_LOOKS: readonly Material[] = [LOOKS.mint, LOOKS.blue, LOOKS.green, LOOKS.yellow];

/** A key box: a frame of brass with a glass front. */
const CASE = boxes(
  [[-0.12, 0.155, 0], [0.008, 0.155, 0.07], 0.003],
  [[0.12, 0.155, 0], [0.008, 0.155, 0.07], 0.003],
  [[0, 0.302, 0], [0.128, 0.008, 0.07], 0.003],
  [[0, 0.008, 0], [0.128, 0.008, 0.07], 0.003],
  [
    [0, 0.155, -0.064],
    [0.115, 0.145, 0.004],
  ],
);
const PANE = boxes([
  [0, 0.155, 0.068],
  [0.112, 0.14, 0.002],
]);
const ENVELOPE = boxes([[0, 0.165, 0], [0.098, 0.072, 0.008], 0.002]);
/** The edges of the flap. */
const FLAP = sculpt((m) =>
  m.pipe(
    [
      [-0.096, 0.235, 0.009],
      [0, 0.158, 0.009],
      [0.096, 0.235, 0.009],
    ],
    0.0022,
    5,
  ),
);
const SEAL = sculpt((m) =>
  m.pipe(
    [
      [0, 0, 0],
      [0, 0, 0.011],
    ],
    0.026,
    11,
  ),
);
const RIBBON = boxes(
  [
    [0, 0.12, 0.011],
    [0.099, 0.009, 0.002],
  ],
  [
    [0.055, 0.165, 0.011],
    [0.009, 0.073, 0.002],
  ],
);
/** Where a binder or an envelope is missing: an outline in red. */
const gapOutline = (w: number, h: number) =>
  boxes(
    [
      [0, 0.004, 0],
      [w / 2, 0.004, 0.004],
    ],
    [
      [0, h, 0],
      [w / 2, 0.004, 0.004],
    ],
    [
      [-w / 2, h / 2, 0],
      [0.004, h / 2, 0.004],
    ],
    [
      [w / 2, h / 2, 0],
      [0.004, h / 2, 0.004],
    ],
  );
const BINDER_GAP = gapOutline(0.19, 0.37);
const BOX_GAP = gapOutline(0.25, 0.3);

const hash = (text: string): number => {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) >>> 0;
  return sum;
};

/** Seconds that a changed binder sticks out, and how fast it moves, in metres per second. */
const OUT = 5;
const PULL = 0.13;

/** The pieces of one item that move together. */
interface Moving {
  key: string;
  parts: Engraved[];
  pose: Pose;
  out: number;
}

const keyOf = ({ namespace, kind, name }: Item): string => `${namespace} ${kind} ${name}`;
const fitted = (text: string, size: number, width: number): string =>
  printable(fit(text, size, width));

/** A shelf with all that stands on it. */
function build(
  world: World,
  namespace: string,
  { pose, room }: ShelfPlace,
  slots: readonly Slot[],
): { group: Group; moving: Moving[] } {
  const group = new Group(world.stage, room);
  group.put([SIDES, LOOKS.oak], pose, 0, 0, 0);
  group.put([BOARDS, LOOKS.oak], pose, 0, 0, 0);
  group.put([BACK, LOOKS.graphite, QUIET], pose, 0, 0, 0);
  group.put([LIPS, LOOKS.brass, QUIET], pose, 0, 0, 0);
  engrave(group, LOOKS.white, pose, fitted(namespace, 0.042, 0.8), 0.042, [0, 1.87, DEEP + 0.016]);
  const moving: Moving[] = [];
  for (const { item, x, y, width } of slots) {
    const binder = item.kind === "ConfigMap";
    if (item.missing) {
      group.put([binder ? BINDER_GAP : BOX_GAP, LOOKS.bad, QUIET], pose, x, y + 0.02, 0.15);
      const lamp = y + (binder ? 0.3 : 0.25);
      group.put([BALL, LOOKS.bad, QUIET], pose, x, lamp, 0.13, 0.022);
      // The tag hangs in the gap.
      const w = width - 0.025;
      group.put([CUBE, LOOKS.white, QUIET], pose, x, y + 0.14, 0.158, w, 0.13, 0.004);
      engrave(group, LOOKS.red, pose, "MISSING", 0.028, [x, y + 0.175, 0.162]);
      const size = binder ? 0.019 : 0.022;
      engrave(group, LOOKS.ink, pose, fitted(item.name, size, w - 0.01), size, [
        x,
        y + 0.11,
        0.162,
      ]);
      continue;
    }
    const parts: Moving["parts"] = [];
    const put = (
      mesh: typeof CUBE,
      look: Material,
      dx: number,
      dy: number,
      dz: number,
      s = 1,
    ): void => {
      const piece = group.put([mesh, look, QUIET], pose, x + dx, y + 0.02 + dy, dz, s);
      parts.push({ piece, x: x + dx, y: y + 0.02 + dy, z: dz, sx: s, sy: s, sz: s, rz: 0 });
    };
    if (binder) {
      const look = BINDER_LOOKS[hash(item.name) % BINDER_LOOKS.length]!;
      put(FOLDER, look, 0, 0, 0);
      put(STRIP, LOOKS.paper, 0, 0, 0);
      put(RING, LOOKS.chrome, 0, 0, 0);
      const name = engrave(
        group,
        LOOKS.ink,
        pose,
        fitted(item.name, 0.025, 0.3),
        0.025,
        [x, y + 0.23, 0.1285],
        Math.PI / 2,
      );
      parts.push(...name);
    } else {
      put(CASE, LOOKS.brass, 0, 0, 0);
      put(PANE, LOOKS.glass, 0, 0, 0);
      put(ENVELOPE, LOOKS.paper, 0, 0, 0.02);
      put(FLAP, LOOKS.cardboard, 0, 0, 0.02);
      put(SEAL, LOOKS.red, 0, 0.158, 0.029);
      if (item.tls) put(RIBBON, LOOKS.blue, 0, 0, 0.02);
      group.put([CUBE, LOOKS.brass, QUIET], pose, x, y + 0.05, 0.072 + 0.02, 0.24, 0.05, 0.004);
      engrave(group, LOOKS.ink, pose, fitted(item.name, 0.022, 0.23), 0.022, [x, y + 0.05, 0.095]);
    }
    moving.push({ key: keyOf(item), parts, pose, out: 0 });
  }
  return { group, moving };
}

/** At most so many threads at a time. */
const THREADS = 24;
const THREAD = 0.003;
/** Metres from which the threads of a thing are shown. */
const CLOSE = 2.5;
/** Seconds that looking at it keeps them. */
const LOOKED = 1.5;
/** A thread longer than this is hung up on the way, or it would drag over the floor. */
const HOP = 2.8;
const WAY = 2.5;

interface Thread {
  from: V3;
  to: V3;
  front: V3;
  room: number;
  /** Of the item. */
  key: string;
  missing: boolean;
  look: Material;
  cables: Cable[] | null;
  wanted: boolean;
}

/** From the shelf to a seat, over hooks high up when it is far. */
export function wayOf(from: V3, to: V3): V3[] {
  const hops = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / HOP));
  return Array.from({ length: hops + 1 }, (_, i): V3 => {
    if (i === 0) return from;
    if (i === hops) return to;
    const t = i / hops;
    return [from[0] + (to[0] - from[0]) * t, from[1] + WAY, from[2] + (to[2] - from[2]) * t];
  });
}

export function createShelves(world: World): Section {
  const { view, seating, things, stage } = world;
  const shelves = new Map<
    string,
    { signature: string; group: Group; moving: Moving[]; keys: string[] }
  >();
  /** By item: what was in it, where it stands, until when it was looked at, and how long it is out. */
  const known = new Map<string, string>();
  const spots = new Map<string, { at: V3; looked: number }>();
  const pulled = new Map<string, number>();
  let threads: Thread[] = [];

  const drop = (namespace: string): void => {
    const shelf = shelves.get(namespace);
    if (!shelf) return;
    shelf.group.remove();
    for (const key of shelf.keys) things.delete(`paper ${key}`);
    shelves.delete(namespace);
  };

  const describe = (pose: Pose, { item, x, y, width }: Slot): void => {
    const key = keyOf(item);
    things.set(`paper ${key}`, {
      pose,
      min: [x - width / 2, y, -DEEP],
      max: [x + width / 2, y + 0.4, DEEP + 0.03],
      describe() {
        const spot = spots.get(key);
        if (spot) spot.looked = world.time + LOOKED;
        return {
          ref: `${item.namespace}/${item.kind.toLowerCase()}/${item.name}`,
          title: item.name,
          kind: item.kind,
          namespace: item.namespace,
          state: stateOfItem(item),
          skill: item.kind.toLowerCase(),
          bad: item.missing,
        };
      },
    });
  };

  const change = (): void => {
    const items = itemsOf(view.list("configmap"), view.list("secret"), view.list("pod"));
    const places = shelfPlaces([...items.keys()], [...seating.stands.values()]);
    for (const namespace of shelves.keys()) if (!places.has(namespace)) drop(namespace);
    const next: Thread[] = [];
    for (const [namespace, place] of places) {
      const slots = arrange(items.get(namespace)!);
      const { pose } = place;
      const signature = JSON.stringify([
        pose.x,
        pose.z,
        slots.map((s) => [keyOf(s.item), s.item.missing, s.item.tls]),
      ]);
      let shelf = shelves.get(namespace);
      if (shelf?.signature !== signature) {
        drop(namespace);
        const made = build(world, namespace, place, slots);
        shelf = { signature, ...made, keys: slots.map((s) => keyOf(s.item)) };
        shelves.set(namespace, shelf);
      }
      const [fx, , fz] = [pose.sin, 0, pose.cos];
      for (const slot of slots) {
        const { item, x, y } = slot;
        const key = keyOf(item);
        describe(pose, slot);
        const was = known.get(key);
        if (was !== undefined && was !== item.data && !item.missing) pulled.set(key, OUT);
        known.set(key, item.data);
        const from = pose.point(x, y + 0.015, DEEP + 0.012);
        const spot = spots.get(key);
        if (spot) spot.at = from;
        else spots.set(key, { at: from, looked: 0 });
        for (const user of item.users) {
          const seat = seating.seats.get(user);
          if (!seat) continue;
          const at = [0, 0, 0];
          seatAt(seat.stand.columns, seat.seat, at);
          const to = seat.stand.pose.point(at[0]! + 0.18, at[1]! - 0.075, 0.385);
          const look = item.missing
            ? LOOKS.alarm
            : item.kind === "Secret"
              ? LOOKS.waiting
              : LOOKS.idle;
          next.push({
            from,
            to,
            front: [fx, 0, fz],
            room: place.room,
            key,
            missing: item.missing,
            look,
            cables: null,
            wanted: false,
          });
        }
      }
    }
    // Those that stay keep their cables.
    const old = new Map(threads.map((t) => [`${t.key} ${t.from} ${t.to} ${t.missing}`, t]));
    for (const thread of next) {
      const same = old.get(`${thread.key} ${thread.from} ${thread.to} ${thread.missing}`);
      if (!same) continue;
      thread.cables = same.cables;
      same.cables = null;
    }
    for (const thread of threads) for (const cable of thread.cables ?? []) cable.remove();
    threads = next;
  };

  /** Which threads are to be seen: missing ones, then what is looked at, then what is near. */
  const choose = (): void => {
    const eye = world.eye;
    let left = THREADS;
    for (let i = 0; i < threads.length; i++) threads[i]!.wanted = false;
    for (let pass = 0; pass < 3; pass++)
      for (let i = 0; i < threads.length && left > 0; i++) {
        const thread = threads[i]!;
        if (thread.wanted) continue;
        const spot = spots.get(thread.key)!;
        const wanted =
          pass === 0
            ? thread.missing
            : pass === 1
              ? spot.looked > world.time
              : eye !== undefined &&
                Math.hypot(eye[0]! - spot.at[0], eye[1]! - spot.at[1], eye[2]! - spot.at[2]) <
                  CLOSE;
        if (!wanted) continue;
        thread.wanted = true;
        left--;
      }
    for (let i = 0; i < threads.length; i++) {
      const thread = threads[i]!;
      if (thread.wanted && !thread.cables) {
        const way = wayOf(thread.from, thread.to);
        thread.cables = way
          .slice(1)
          .map(
            (to, k) =>
              new Cable(stage, thread.room, thread.look, way[k]!, to, thread.front, THREAD),
          );
      } else if (!thread.wanted && thread.cables) {
        for (const cable of thread.cables) cable.remove();
        thread.cables = null;
      }
    }
  };

  return {
    change,
    update(dt) {
      for (const [key, left] of pulled) pulled.set(key, left - dt);
      for (const shelf of shelves.values())
        for (let i = 0; i < shelf.moving.length; i++) {
          const binder = shelf.moving[i]!;
          const left = pulled.get(binder.key) ?? 0;
          if (left <= 0 && binder.out === 0) continue;
          const goal = left > 0 ? PULL : 0;
          const step = dt * 0.4;
          if (goal === binder.out) continue;
          binder.out += Math.max(-step, Math.min(step, goal - binder.out));
          for (let k = 0; k < binder.parts.length; k++) {
            const p = binder.parts[k]!;
            p.piece.set(binder.pose, p.x, p.y, p.z + binder.out, p.sx, p.sy, p.sz, 0, 0, p.rz);
          }
        }
      choose();
    },
  };
}
