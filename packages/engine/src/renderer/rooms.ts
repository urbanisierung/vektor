import {
  LIGHT_FLOATS,
  LightKind,
  type Lights,
  MAX_ROOMS,
  type Mirror,
  type Portal,
  type Room,
  type Rooms,
} from "../api";

/** Potentially visible rooms by portals. A set of rooms is a bit per room. */
export const ALL_ROOMS = 0xffffffff;
// The eye this close to a box counts as in it, so a closing door or a doorway never flashes.
const SLACK = 0.3;
// Widens portal rectangles (NDC) against rounding and jitter.
const PAD = 0.02;
const BEHIND = 1e-4;

const holds = (
  box: Float64Array,
  o: number,
  x: number,
  y: number,
  z: number,
  slack: number,
): boolean =>
  x >= box[o]! - slack &&
  x <= box[o + 3]! + slack &&
  y >= box[o + 1]! - slack &&
  y <= box[o + 4]! + slack &&
  z >= box[o + 2]! - slack &&
  z <= box[o + 5]! + slack;

export function createRooms() {
  let count = 0;
  let span = 0;
  // Boxes are six numbers: min, max.
  const boxes = new Float64Array(MAX_ROOMS * 6);
  let gaps = new Float64Array(0);
  let sides = new Uint8Array(0);
  let open = new Uint8Array(0);

  // The walk: each found room's NDC window (x0, y0, x1, y1), and a ring of rooms to go on from.
  const windows = new Float64Array(MAX_ROOMS * 4);
  const queue = new Uint8Array(MAX_ROOMS);
  const queued = new Uint8Array(MAX_ROOMS);
  let head = 0;
  let waiting = 0;
  let found = 0;
  const rect = new Float64Array(4);
  const patch = new Float64Array(6);

  const holding = (x: number, y: number, z: number, slack: number): number => {
    let mask = 0;
    for (let r = 0; r < count; r++) if (holds(boxes, r * 6, x, y, z, slack)) mask |= 1 << r;
    return mask;
  };

  /** The rooms of a thing that may be let into a wall or a ceiling. */
  const home = (x: number, y: number, z: number): number =>
    holding(x, y, z, 0) || holding(x, y, z, SLACK);

  /** 0: the box is behind the eye. 1: partly, so it has no rectangle. 2: its rectangle is in `rect`. */
  const project = (m: ArrayLike<number>, box: Float64Array, o: number): 0 | 1 | 2 => {
    let behind = 0;
    rect[0] = rect[1] = Infinity;
    rect[2] = rect[3] = -Infinity;
    for (let c = 0; c < 8; c++) {
      const x = box[o + (c & 1 ? 3 : 0)]!;
      const y = box[o + (c & 2 ? 4 : 1)]!;
      const z = box[o + (c & 4 ? 5 : 2)]!;
      const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
      if (w <= BEHIND) {
        behind++;
        continue;
      }
      const u = (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w;
      const v = (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w;
      rect[0] = Math.min(rect[0]!, u);
      rect[1] = Math.min(rect[1]!, v);
      rect[2] = Math.max(rect[2]!, u);
      rect[3] = Math.max(rect[3]!, v);
    }
    return behind === 8 ? 0 : behind > 0 ? 1 : 2;
  };

  /** Lets `room` be seen through the part of a box inside the window. */
  const pass = (
    m: ArrayLike<number>,
    box: Float64Array,
    o: number,
    room: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void => {
    const hit = project(m, box, o);
    if (hit === 0) return;
    if (hit === 2) {
      x0 = Math.max(x0, rect[0]! - PAD);
      y0 = Math.max(y0, rect[1]! - PAD);
      x1 = Math.min(x1, rect[2]! + PAD);
      y1 = Math.min(y1, rect[3]! + PAD);
      if (x0 >= x1 || y0 >= y1) return;
    }
    const w = room * 4;
    if (found & (1 << room)) {
      // Only a window that grows is walked again, which also ends cycles.
      const a = windows[w]!;
      const b = windows[w + 1]!;
      const c = windows[w + 2]!;
      const d = windows[w + 3]!;
      if (x0 >= a && y0 >= b && x1 <= c && y1 <= d) return;
      x0 = Math.min(x0, a);
      y0 = Math.min(y0, b);
      x1 = Math.max(x1, c);
      y1 = Math.max(y1, d);
    }
    found |= 1 << room;
    windows[w] = x0;
    windows[w + 1] = y0;
    windows[w + 2] = x1;
    windows[w + 3] = y1;
    if (!queued[room]) {
      queued[room] = 1;
      queue[(head + waiting++) % MAX_ROOMS] = room;
    }
  };

  const walk = (m: ArrayLike<number>): number => {
    while (waiting > 0) {
      const room = queue[head]!;
      head = (head + 1) % MAX_ROOMS;
      waiting--;
      queued[room] = 0;
      const w = room * 4;
      for (let p = 0; p < open.length; p++) {
        const a = sides[p * 2]!;
        const b = sides[p * 2 + 1]!;
        if (!open[p] || (a !== room && b !== room)) continue;
        const next = a === room ? b : a;
        pass(m, gaps, p * 6, next, windows[w]!, windows[w + 1]!, windows[w + 2]!, windows[w + 3]!);
      }
    }
    return found >>> 0;
  };

  const reach = (x: number, y: number, z: number, range: number): number => {
    let mask = home(x, y, z);
    if (!mask) return ALL_ROOMS;
    for (let grew = true; grew;) {
      grew = false;
      for (let p = 0, o = 0; p < open.length; p++, o += 6) {
        const a = 1 << sides[p * 2]!;
        const b = 1 << sides[p * 2 + 1]!;
        // Nothing to add unless exactly one side is in.
        if (!open[p] || !(mask & a) === !(mask & b)) continue;
        const dx = Math.max(gaps[o]! - x, 0, x - gaps[o + 3]!);
        const dy = Math.max(gaps[o + 1]! - y, 0, y - gaps[o + 4]!);
        const dz = Math.max(gaps[o + 2]! - z, 0, z - gaps[o + 5]!);
        if (dx * dx + dy * dy + dz * dz > range * range) continue;
        mask |= a | b;
        grew = true;
      }
    }
    return mask >>> 0;
  };

  return {
    /** Validates (at most MAX_ROOMS rooms, portal indices in range: RangeError), copies the boxes, returns `open` all 1. `set([], [])` turns it off. */
    set(rooms: readonly Room[], portals: readonly Portal[]): Rooms {
      if (rooms.length > MAX_ROOMS)
        throw new RangeError(`${rooms.length} rooms are over MAX_ROOMS`);
      for (const portal of portals) {
        if (portal.rooms.some((r) => !Number.isInteger(r) || r < 0 || r >= rooms.length)) {
          throw new RangeError(`portal between unknown rooms ${portal.rooms.join(", ")}`);
        }
      }
      count = rooms.length;
      rooms.forEach(({ min, max }, r) => {
        boxes.set(min, r * 6);
        boxes.set(max, r * 6 + 3);
      });
      const across = [0, 1, 2].map(
        (i) =>
          Math.max(...rooms.map(({ max }) => max[i]!)) -
          Math.min(...rooms.map(({ min }) => min[i]!)),
      );
      span = count > 0 ? Math.hypot(...across) : 0;
      gaps = new Float64Array(portals.length * 6);
      sides = new Uint8Array(portals.length * 2);
      portals.forEach(({ rooms: between, min, max }, p) => {
        sides.set(between, p * 2);
        gaps.set(min, p * 6);
        gaps.set(max, p * 6 + 3);
      });
      open = new Uint8Array(portals.length).fill(1);
      return { open };
    },

    get count(): number {
      return count;
    },

    /** Diagonal of the box around all rooms, metres; 0 without rooms. */
    get span(): number {
      return span;
    },

    /** Bit per room seen from the camera, as unsigned 32 bit. ALL_ROOMS without rooms or with the eye outside all of them. */
    look(viewProj: ArrayLike<number>, eye: ArrayLike<number>): number {
      const x = eye[0]!;
      const y = eye[1]!;
      const z = eye[2]!;
      let start = holding(x, y, z, SLACK);
      for (let p = 0; p < open.length; p++) {
        if (holds(gaps, p * 6, x, y, z, SLACK)) {
          start |= (1 << sides[p * 2]!) | (1 << sides[p * 2 + 1]!);
        }
      }
      if (!start) return ALL_ROOMS;
      found = 0;
      for (let r = 0; r < count; r++) {
        if (!(start & (1 << r))) continue;
        found |= 1 << r;
        windows[r * 4] = windows[r * 4 + 1] = -1;
        windows[r * 4 + 2] = windows[r * 4 + 3] = 1;
        queued[r] = 1;
        queue[(head + waiting++) % MAX_ROOMS] = r;
      }
      return walk(viewProj);
    },

    /** Rooms seen in the mirror, a horizontal floor: `mirrored` is the camera's view_proj times the reflection at the floor, `seen` the result of `look`. */
    reflect(mirrored: ArrayLike<number>, seen: number, mirror: Mirror): number {
      if (!count || seen === ALL_ROOMS) return ALL_ROOMS;
      found = 0;
      const { height, min, max } = mirror;
      for (let r = 0, o = 0; r < count; r++, o += 6) {
        if (!(seen & (1 << r))) continue;
        if (height < boxes[o + 1]! - SLACK || height > boxes[o + 4]!) continue;
        patch[0] = Math.max(boxes[o]!, min[0]);
        patch[2] = Math.max(boxes[o + 2]!, min[1]);
        patch[3] = Math.min(boxes[o + 3]!, max[0]);
        patch[5] = Math.min(boxes[o + 5]!, max[1]);
        if (patch[0] > patch[3] || patch[2] > patch[5]) continue;
        patch[1] = patch[4] = height;
        pass(mirrored, patch, 0, r, -1, -1, 1, 1);
      }
      return walk(mirrored);
    },

    /** Rooms that light at `position` with this reach can get into (its room, then through open portals whose box is within `range` of it). ALL_ROOMS outside all rooms. */
    reach,

    /** Writes 1 for each light that can reach a room of `rooms`, else 0; returns how many are 1. Dark ones (range <= 0 or black) are 0. Tube: range + halfLength. */
    lamps(out: Uint8Array, lights: Lights, rooms: number): number {
      const { data } = lights;
      let lit = 0;
      for (let l = 0, o = 0; l < lights.count; l++, o += LIGHT_FLOATS) {
        const x = data[o]!;
        const y = data[o + 1]!;
        const z = data[o + 2]!;
        let range = data[o + 3]!;
        let on = range > 0 && (data[o + 4]! > 0 || data[o + 5]! > 0 || data[o + 6]! > 0);
        if (on && rooms !== ALL_ROOMS && !(home(x, y, z) & rooms)) {
          if (data[o + 7] === LightKind.tube) range += data[o + 11]!;
          on = (reach(x, y, z, range) & rooms) !== 0;
        }
        out[l] = on ? 1 : 0;
        if (on) lit++;
      }
      return lit;
    },

    /** The rooms holding a point and those one open portal away. ALL_ROOMS outside. */
    around(point: ArrayLike<number>): number {
      const here = home(point[0]!, point[1]!, point[2]!);
      if (!here) return ALL_ROOMS;
      let mask = here;
      for (let p = 0; p < open.length; p++) {
        const a = 1 << sides[p * 2]!;
        const b = 1 << sides[p * 2 + 1]!;
        if (open[p] && here & (a | b)) mask |= a | b;
      }
      return mask >>> 0;
    },
  };
}
