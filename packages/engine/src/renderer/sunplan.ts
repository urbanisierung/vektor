/** Where the sun's shadow cascades lie. Pure, so that it can be tested. */

/** Smallest sphere around the part of the view cone between two distances. */
export function sliceSphere(
  near: number,
  far: number,
  /** Squared tangent of half the view's diagonal. */
  k2: number,
): { distance: number; radius: number } {
  const distance = Math.min(far, 0.5 * (near + far) * (1 + k2));
  const radius = Math.sqrt((far - distance) ** 2 + far * far * k2);
  return { distance, radius: Math.ceil(radius * 16) / 16 };
}

/** Unit right, up and towards-the-sun vectors, nine numbers. */
export function sunBasis(out: Float32Array, direction: ArrayLike<number>): void {
  const length = Math.hypot(direction[0]!, direction[1]!, direction[2]!) || 1;
  const x = direction[0]! / length;
  const y = direction[1]! / length;
  const z = direction[2]! / length;
  // right = helper x sun
  const flat = Math.abs(y) < 0.999;
  let rx = flat ? z : 1;
  let ry = 0;
  let rz = flat ? -x : 0;
  if (!flat) {
    ry = -x * y;
    rz = -x * z;
    rx = 1 - x * x;
  }
  const rl = Math.hypot(rx, ry, rz);
  rx /= rl;
  ry /= rl;
  rz /= rl;
  out[0] = rx;
  out[1] = ry;
  out[2] = rz;
  out[3] = y * rz - z * ry;
  out[4] = z * rx - x * rz;
  out[5] = x * ry - y * rx;
  out[6] = x;
  out[7] = y;
  out[8] = z;
}

/** Extent of a world box along a unit axis: `out` gets the least and the greatest. */
export function extent(
  out: Float32Array,
  at: number,
  box: ArrayLike<number>,
  basis: ArrayLike<number>,
  axis: number,
): void {
  let low = 0;
  let high = 0;
  for (let c = 0; c < 3; c++) {
    const a = basis[axis * 3 + c]! * box[c]!;
    const b = basis[axis * 3 + c]! * box[c + 3]!;
    low += Math.min(a, b);
    high += Math.max(a, b);
  }
  out[at] = low;
  out[at + 1] = high;
}

/** Moves a map's centre in whole texels only, so that edges stand still while the camera moves. */
export const snap = (centre: number, texel: number): number => Math.round(centre / texel) * texel;

/** Part of a map's reach that the camera may move before the map no longer waits for its turn. */
const STRAYED = 0.05;

/** Whose turn it is among the maps around the camera, and when the land's shade is swept again. */
export function createTurns(every: readonly number[]) {
  const count = every.length;
  const due = new Uint8Array(count);
  const age = new Float32Array(count);
  const stale = new Uint8Array(count);
  const at = new Float64Array(count * 3);
  let first = true;
  let swept = 0; // frames since the last sweep
  let late = true; // the sun has moved since then
  const self = {
    /** Which maps to draw now. */
    due,
    sweep: true,
    reset(): void {
      first = true;
      late = true;
    },
    /**
     * Once per frame. `moved`: sun or scene differ from the last frame. `racing`: at 80 m/s a map of four frames ago shows a
     * car's shadow 5 m behind it, so the nearest is drawn in every frame and one of the others in every second.
     */
    next(eye: ArrayLike<number>, moved: boolean, reach: readonly number[], racing = false): void {
      due.fill(0);
      let best = -1;
      let most = 1;
      for (let i = 0; i < count; i++) {
        age[i]!++;
        if (moved) stale[i] = 1;
        const away = Math.hypot(
          eye[0]! - at[i * 3]!,
          eye[1]! - at[i * 3 + 1]!,
          eye[2]! - at[i * 3 + 2]!,
        );
        const strayed = away / (STRAYED * reach[i]!);
        const gap = racing ? 2 : every[i]!;
        const score = Math.max(age[i]! / (stale[i] ? 1 : gap), strayed);
        if (first || strayed > 4 || (racing && i === 0)) {
          due[i] = 1;
        } else if (score >= most) {
          most = score;
          best = i;
        }
      }
      if (best >= 0) due[best] = 1;
      for (let i = 0; i < count; i++) {
        if (!due[i]) continue;
        age[i] = 0;
        stale[i] = 0;
        for (let c = 0; c < 3; c++) at[i * 3 + c] = eye[c]!;
      }
      swept++;
      late ||= moved;
      self.sweep = first || (late && swept >= 2);
      if (self.sweep) {
        swept = 0;
        late = false;
      }
      first = false;
    },
  };
  return self;
}

/** How many parts a picture from above is drawn in, one per frame. */
export const STRIPS = 8;

/**
 * When to draw a picture from above again, and which strips of it now. All at once the first time and when the camera
 * was placed elsewhere, else a strip per frame. `stray`: metres the centre may move, `gap`: least frames between two.
 */
export function createStrips(stray: number, gap: number) {
  let first = true;
  let drawing = -1; // the next strip
  let drawn = -1; // the version in the picture
  let version = -1; // the one being drawn
  let waited = 0;
  const self = {
    /** Centre of the picture that is being drawn or was drawn last. */
    x: 0,
    z: 0,
    /** Strips to draw in this frame: the first, and how many. */
    from: 0,
    count: 0,
    /** The picture is whole after this frame's strips. */
    finished: false,
    /** Frames since then, for work that takes `STRIPS` of them; -1 when done, `STRIPS`: do all of it now. */
    after: -1,
    next(x: number, z: number, wanted: number): void {
      self.count = 0;
      self.finished = false;
      if (self.after >= 0) self.after = self.after >= STRIPS - 1 ? -1 : self.after + 1;
      waited++;
      const moved = Math.max(Math.abs(x - self.x), Math.abs(z - self.z));
      if (first || moved > 4 * stray) {
        first = false;
        self.x = x;
        self.z = z;
        self.from = 0;
        self.count = STRIPS;
        self.finished = true;
        self.after = STRIPS;
        drawn = wanted;
        drawing = -1;
        waited = 0;
        return;
      }
      if (drawing < 0 && self.after < 0 && waited >= gap && (wanted !== drawn || moved > stray)) {
        self.x = x;
        self.z = z;
        version = wanted;
        drawing = 0;
      }
      if (drawing < 0) return;
      self.from = drawing;
      self.count = 1;
      if (++drawing < STRIPS) return;
      drawing = -1;
      drawn = version;
      waited = 0;
      self.finished = true;
      self.after = 0;
    },
  };
  return self;
}
