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
const PAD = 0.004;
// Boxes are cut off this far in front of the eye, closer than any near plane.
const FRONT = 1e-3;
// Rooms may reach this far past the middle of a portal, metres.
const EDGE = 0.01;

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
  // Per portal the axis through it, and for each of its rooms the side it lies on: -1, 1, 0 unclear.
  let axes = new Uint8Array(0);
  let facing = new Int8Array(0);
  const from = new Float64Array(3); // the eye of the walk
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

  /** The rooms of a thing that may be let into a wall or a ceiling, or be in a doorway. */
  const home = (x: number, y: number, z: number): number => {
    let mask = holding(x, y, z, 0);
    if (mask) return mask;
    for (let p = 0; p < open.length; p++) {
      if (holds(gaps, p * 6, x, y, z, 0)) mask |= (1 << sides[p * 2]!) | (1 << sides[p * 2 + 1]!);
    }
    return mask || holding(x, y, z, SLACK);
  };

  const corners = new Float64Array(8 * 3); // clip x, y, w
  const widen = (x: number, y: number, w: number): void => {
    rect[0] = Math.min(rect[0]!, x / w);
    rect[1] = Math.min(rect[1]!, y / w);
    rect[2] = Math.max(rect[2]!, x / w);
    rect[3] = Math.max(rect[3]!, y / w);
  };

  /** The box on screen into `rect`, cut off in front of the eye; false if it is all behind. */
  const project = (m: ArrayLike<number>, box: Float64Array, o: number): boolean => {
    rect[0] = rect[1] = Infinity;
    rect[2] = rect[3] = -Infinity;
    for (let c = 0; c < 8; c++) {
      const x = box[o + (c & 1 ? 3 : 0)]!;
      const y = box[o + (c & 2 ? 4 : 1)]!;
      const z = box[o + (c & 4 ? 5 : 2)]!;
      const at = c * 3;
      const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
      corners[at] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
      corners[at + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
      corners[at + 2] = w;
      if (w > FRONT) widen(corners[at]!, corners[at + 1]!, w);
    }
    // Where edges cross the plane in front of the eye.
    for (let c = 0; c < 8; c++) {
      for (let bit = 1; bit < 8; bit <<= 1) {
        if (c & bit) continue;
        const a = c * 3;
        const b = (c | bit) * 3;
        const wa = corners[a + 2]!;
        const wb = corners[b + 2]!;
        if (wa > FRONT === wb > FRONT) continue;
        const t = (FRONT - wa) / (wb - wa);
        widen(
          corners[a]! + (corners[b]! - corners[a]!) * t,
          corners[a + 1]! + (corners[b + 1]! - corners[a + 1]!) * t,
          FRONT,
        );
      }
    }
    return rect[0]! <= rect[2]!;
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
    if (!project(m, box, o)) return;
    x0 = Math.max(x0, rect[0]! - PAD);
    y0 = Math.max(y0, rect[1]! - PAD);
    x1 = Math.min(x1, rect[2]! + PAD);
    y1 = Math.min(y1, rect[3]! + PAD);
    if (x0 >= x1 || y0 >= y1) return;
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
        // A ray crosses the opening's plane once, away from the eye: no way back through it.
        const side = facing[p * 2 + (a === room ? 0 : 1)]!;
        const axis = axes[p]!;
        if (side > 0 && from[axis]! < gaps[p * 6 + axis]!) continue;
        if (side < 0 && from[axis]! > gaps[p * 6 + 3 + axis]!) continue;
        pass(m, gaps, p * 6, next, windows[w]!, windows[w + 1]!, windows[w + 2]!, windows[w + 3]!);
      }
    }
    return found >>> 0;
  };

  /** The mirror's part of a box's floor into `patch`. */
  const footprint = (box: Float64Array, o: number, { height, min, max }: Mirror): boolean => {
    if (height < box[o + 1]! - SLACK || height > box[o + 4]!) return false;
    patch[0] = Math.max(box[o]!, min[0]);
    patch[2] = Math.max(box[o + 2]!, min[1]);
    patch[3] = Math.min(box[o + 3]!, max[0]);
    patch[5] = Math.min(box[o + 5]!, max[1]);
    patch[1] = patch[4] = height;
    return patch[0] <= patch[3] && patch[2] <= patch[5];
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
      axes = new Uint8Array(portals.length);
      facing = new Int8Array(portals.length * 2);
      portals.forEach(({ rooms: between, min, max }, p) => {
        sides.set(between, p * 2);
        gaps.set(min, p * 6);
        gaps.set(max, p * 6 + 3);
        const size = max.map((v, i) => v - min[i]!);
        const axis = size.indexOf(Math.min(...size));
        const middle = (min[axis]! + max[axis]!) / 2;
        axes[p] = axis;
        between.forEach((r, i) => {
          const { min: low, max: high } = rooms[r]!;
          facing[p * 2 + i] =
            low[axis]! >= middle - EDGE ? 1 : high[axis]! <= middle + EDGE ? -1 : 0;
        });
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
      from.set(eye);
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
    reflect(
      mirrored: ArrayLike<number>,
      eye: ArrayLike<number>,
      seen: number,
      mirror: Mirror,
    ): number {
      if (!count || seen === ALL_ROOMS) return ALL_ROOMS;
      found = 0;
      from.set(eye);
      from[1] = 2 * mirror.height - eye[1]!;
      for (let r = 0; r < count; r++) {
        if (seen & (1 << r) && footprint(boxes, r * 6, mirror))
          pass(mirrored, patch, 0, r, -1, -1, 1, 1);
      }
      // The floor within a deep doorway lies in neither room and mirrors both.
      for (let p = 0; p < open.length; p++) {
        const a = sides[p * 2]!;
        const b = sides[p * 2 + 1]!;
        if (!(seen & ((1 << a) | (1 << b))) || !footprint(gaps, p * 6, mirror)) continue;
        if (open[p] || seen & (1 << a)) pass(mirrored, patch, 0, a, -1, -1, 1, 1);
        if (open[p] || seen & (1 << b)) pass(mirrored, patch, 0, b, -1, -1, 1, 1);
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

    /**
     * What a probe captured at a point may show: its rooms and those up to two portals away, shut or
     * not, as a door that moves is not in the capture. ALL_ROOMS outside.
     */
    around(point: ArrayLike<number>): number {
      let mask = home(point[0]!, point[1]!, point[2]!);
      if (!mask) return ALL_ROOMS;
      for (let step = 0; step < 2; step++) {
        const here = mask;
        for (let p = 0; p < open.length; p++) {
          const both = (1 << sides[p * 2]!) | (1 << sides[p * 2 + 1]!);
          if (here & both) mask |= both;
        }
      }
      return mask >>> 0;
    },
  };
}
