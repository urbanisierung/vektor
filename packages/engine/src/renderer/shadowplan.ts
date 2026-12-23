/** The CPU half of the shadow atlases that needs no GPU: projections, tiles, who gets a map. */
import { LIGHT_FLOATS, LightKind, type Lights, MAX_LIGHTS } from "../api";
import { type Mat4 } from "../math";

/** Spots narrower than this cosine of the outer angle get one tile, wider ones a cube. */
const MIN_SPOT_COS = 0.45;
export const isCube = (kind: number, shape: number): boolean =>
  kind !== LightKind.spot || shape < MIN_SPOT_COS;

/** Cube faces keep two texels beyond 90 degrees on each side, so that filtering crosses edges. */
export const cubeScale = (size: number): number => 1 - 4 / size;

/** +X, -X, +Y, -Y, +Z, -Z; common.wgsl picks the same. */
export function faceOf(x: number, y: number, z: number): number {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  if (ax >= ay && ax >= az) return x >= 0 ? 0 : 1;
  if (ay >= az) return y >= 0 ? 2 : 3;
  return z >= 0 ? 4 : 5;
}

// right, up, forward per face, with right x up = -forward.
const FACE_BASES = [
  [0, 0, 1, 0, 1, 0, 1, 0, 0],
  [0, 0, -1, 0, 1, 0, -1, 0, 0],
  [1, 0, 0, 0, 0, 1, 0, 1, 0],
  [1, 0, 0, 0, 0, -1, 0, -1, 0],
  [-1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, -1],
];

/** Writes right, up and forward of a cube face. */
export function basisFor(out: Float32Array, face: number): void {
  out.set(FACE_BASES[face]!);
}

/** The basis of a spot looking along the unit vector (x, y, z); common.wgsl builds the same. */
export function spotBasis(out: Float32Array, x: number, y: number, z: number): void {
  // right = forward x helper
  const flat = Math.abs(y) < 0.99;
  let rx = flat ? -z : 0;
  let ry = flat ? 0 : z;
  let rz = flat ? x : -y;
  const length = Math.hypot(rx, ry, rz) || 1;
  rx /= length;
  ry /= length;
  rz /= length;
  out[0] = rx;
  out[1] = ry;
  out[2] = rz;
  out[3] = ry * z - rz * y;
  out[4] = rz * x - rx * z;
  out[5] = rx * y - ry * x;
  out[6] = x;
  out[7] = y;
  out[8] = z;
}

/** Where the offset `v` from the light lands in its tile (0..1, y down), and its axial distance. */
export function project(
  basis: Float32Array,
  scale: number,
  v: readonly number[],
): [number, number, number] {
  const dot = (o: number): number =>
    basis[o]! * v[0]! + basis[o + 1]! * v[1]! + basis[o + 2]! * v[2]!;
  const w = dot(6);
  return [0.5 + (0.5 * scale * dot(0)) / w, 0.5 - (0.5 * scale * dot(3)) / w, w];
}

/** The same projection as a view_proj ending at `far`, for culling. */
export function cullMatrix(
  out: Mat4,
  eye: ArrayLike<number>,
  basis: Float32Array,
  scale: number,
  near: number,
  far: number,
): Mat4 {
  // Reversed depth: 1 at near, 0 at far.
  const a = near / (far - near);
  for (let c = 0; c < 3; c++) {
    out[c * 4] = basis[c]! * scale;
    out[c * 4 + 1] = basis[3 + c]! * scale;
    out[c * 4 + 2] = -a * basis[6 + c]!;
    out[c * 4 + 3] = basis[6 + c]!;
  }
  for (let r = 0; r < 4; r++) {
    out[12 + r] = -(out[r]! * eye[0]! + out[4 + r]! * eye[1]! + out[8 + r]! * eye[2]!);
  }
  out[14]! += a * far;
  return out;
}

/** Square tiles of 1, 2 or 4 cells, aligned to their size. A tile is x | y << 16 in cells. */
export function createTileAllocator(side: number) {
  const used = new Uint8Array(side * side);
  const fill = (x: number, y: number, span: number, value: number): void => {
    for (let j = y; j < y + span; j++) used.fill(value, j * side + x, j * side + x + span);
  };
  const vacant = (x: number, y: number, span: number): boolean => {
    for (let j = y; j < y + span; j++) {
      for (let i = x; i < x + span; i++) if (used[j * side + i]) return false;
    }
    return true;
  };
  return {
    alloc(span: number): number {
      for (let y = 0; y + span <= side; y += span) {
        for (let x = 0; x + span <= side; x += span) {
          if (!vacant(x, y, span)) continue;
          fill(x, y, span, 1);
          return x | (y << 16);
        }
      }
      return -1;
    },
    free(tile: number, span: number): void {
      fill(tile & 0xffff, tile >>> 16, span, 0);
    },
    reset(): void {
      used.fill(0);
    },
  };
}

/** The largest face tile (a power of two) such that all cubes and all spots, twice as wide, fit. */
export function chooseFaceSize(atlas: number, cubes: number, spots: number): number {
  const units = cubes * 6 + spots * 4;
  let size = atlas / 32;
  while (size > 16 && units * size * size > atlas * atlas) size /= 2;
  return size;
}

/** Frames without a change after which a moving light counts as still again. */
const REST_FRAMES = 30;

/** Which lights are on the move: position or direction changed on consecutive frames. */
export function createMotion() {
  const before = new Float32Array(MAX_LIGHTS * 6).fill(NaN);
  const changes = new Uint8Array(MAX_LIGHTS);
  const rest = new Uint8Array(MAX_LIGHTS);
  const moving = new Uint8Array(MAX_LIGHTS);
  return {
    moving,
    update({ data, count }: Lights): void {
      for (let l = 0; l < count; l++) {
        let changed = false;
        for (let i = 0; i < 6; i++) {
          const value = data[l * LIGHT_FLOATS + (i < 3 ? i : i + 5)]!;
          // NaN, the first sighting, is no change.
          if (Math.abs(value - before[l * 6 + i]!) > 1e-3) changed = true;
          before[l * 6 + i] = value;
        }
        if (changed) {
          rest[l] = 0;
          if (changes[l]! < 2) changes[l]!++;
          if (changes[l] === 2) moving[l] = 1;
        } else {
          changes[l] = 0;
          if (moving[l] && ++rest[l]! >= REST_FRAMES) moving[l] = 0;
        }
      }
    },
  };
}

/** Position, direction, range, shape and kind of a light, as offsets into its floats. */
const DRAWN_FIELDS = [0, 1, 2, 8, 9, 10, 3, 11, 7];
/** What a light may stray before its static map is redrawn: more than motion takes for standing. */
const REDRAW = 2e-3;

/**
 * What each static map was last drawn for. Comparing with that, and not with the frame before, lets
 * a parked car's lamps tremble and still notices a slow drift.
 */
export function createDrawn() {
  const drawn = new Float32Array(MAX_LIGHTS * DRAWN_FIELDS.length);
  return {
    changed({ data }: Lights, l: number): boolean {
      for (let i = 0; i < DRAWN_FIELDS.length; i++) {
        const value = data[l * LIGHT_FLOATS + DRAWN_FIELDS[i]!]!;
        if (Math.abs(value - drawn[l * DRAWN_FIELDS.length + i]!) > REDRAW) return true;
      }
      return false;
    },
    record({ data }: Lights, l: number): void {
      for (let i = 0; i < DRAWN_FIELDS.length; i++) {
        drawn[l * DRAWN_FIELDS.length + i] = data[l * LIGHT_FLOATS + DRAWN_FIELDS[i]!]!;
      }
    },
  };
}

/** What a light already chosen counts for, so that near equals do not take turns. */
const KEEP = 1.3;

/**
 * The lights that get a sharp per-frame map: flagged ones by how much they matter on screen, then
 * unflagged tubes, under which cars should stand on a shadow too.
 */
export function createSelection(capacity: number) {
  const chosen = new Uint16Array(capacity);
  const kept = new Uint8Array(MAX_LIGHTS);
  const score = new Float32Array(MAX_LIGHTS);
  const order = new Uint16Array(MAX_LIGHTS);
  const selection = {
    chosen,
    count: 0,
    /** `shown` is 0 for lights that reach nothing on screen. */
    update(
      { data, count }: Lights,
      eye: ArrayLike<number>,
      target: ArrayLike<number>,
      shown?: Uint8Array,
    ): void {
      let fx = target[0]! - eye[0]!;
      let fy = target[1]! - eye[1]!;
      let fz = target[2]! - eye[2]!;
      const length = Math.hypot(fx, fy, fz) || 1;
      fx /= length;
      fy /= length;
      fz /= length;
      let n = 0;
      for (let l = 0, o = 0; l < count; l++, o += LIGHT_FLOATS) {
        const range = data[o + 3]!;
        const luminance = 0.2126 * data[o + 4]! + 0.7152 * data[o + 5]! + 0.0722 * data[o + 6]!;
        const dx = data[o]! - eye[0]!;
        const dy = data[o + 1]! - eye[1]!;
        const dz = data[o + 2]! - eye[2]!;
        const distance = Math.hypot(dx, dy, dz);
        const flagged = data[o + 13]! > 0;
        const wanted =
          shown?.[l] !== 0 &&
          range > 0.5 &&
          luminance > 0 &&
          distance < 1.5 * range + 10 &&
          (flagged || data[o + 7] === LightKind.tube);
        if (!wanted) continue;
        const ahead = dx * fx + dy * fy + dz * fz > -0.5 * range;
        let s = ((luminance * range) / (distance + 4)) * (ahead ? 1 : 0.3);
        if (kept[l]) s *= KEEP;
        // Any flagged light beats any tube.
        score[l] = flagged ? 1e6 + s : s;
        // Insertion sort, best first, without allocating.
        let at = n++;
        while (at > 0 && score[order[at - 1]!]! < score[l]!) {
          order[at] = order[at - 1]!;
          at--;
        }
        order[at] = l;
      }
      kept.fill(0);
      selection.count = Math.min(n, capacity);
      for (let i = 0; i < selection.count; i++) {
        chosen[i] = order[i]!;
        kept[order[i]!] = 1;
      }
    },
  };
  return selection;
}
