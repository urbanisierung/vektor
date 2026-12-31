/**
 * What the boats and the ball run into: a tub with round corners whose walls curve up out of the floor, a pipe through each end, and a dome of
 * soap film over the rim that lets nothing out. All of it is one distance function, which paint.wgsl has once more.
 * x runs from goal to goal, z across, y up; the still water lies at 0.
 */

export interface TubShape {
  /** Half length and half width, wall to wall. */
  long: number;
  wide: number;
  /** Radius of the corners seen from above: at least `curve`, or the floor gets an edge. */
  corner: number;
  /** Radius with which the floor turns into the wall. */
  curve: number;
  /** Of the water in the middle. */
  deep: number;
  /** Height of the rim, and of the film above it. */
  rim: number;
  top: number;
}
/** A goal: a round pipe through the end wall, its middle this high above the water. */
export const PIPE = { radius: 3.55, high: 0.75, long: 5 } as const;
/** How gently wall and pipe run into each other. */
const LIP = 1.1;

/** What `probe` found: how far inside, and which way in is. Reused. */
export const hit = { d: 0, x: 0, y: 1, z: 0, film: false };

/** Distance to the nearest wall from a point inside; below 0 it is in the wall. The answer is in `hit`. */
export function probe(t: TubShape, x: number, y: number, z: number): number {
  const ax = x < 0 ? -x : x;
  const az = z < 0 ? -z : z;
  const qx = ax - (t.long - t.corner);
  const qz = az - (t.wide - t.corner);
  // How far inside the outline, and the way in, seen from above.
  let u: number;
  let ix: number;
  let iz: number;
  if (qx > 0 && qz > 0) {
    const l = Math.sqrt(qx * qx + qz * qz) || 1e-9;
    u = t.corner - l;
    ix = -qx / l;
    iz = -qz / l;
  } else if (qx > qz) {
    u = t.corner - qx;
    ix = -1;
    iz = 0;
  } else {
    u = t.corner - qz;
    ix = 0;
    iz = -1;
  }
  if (x < 0) ix = -ix;
  if (z < 0) iz = -iz;
  let d: number;
  let nx: number;
  let ny: number;
  let nz: number;
  const c = t.curve;
  const turn = c - t.deep;
  const bend = t.top - c;
  hit.film = y > t.rim;
  if (y < turn && u < c) {
    const a = c - u;
    const b = turn - y;
    const l = Math.sqrt(a * a + b * b) || 1e-9;
    d = c - l;
    nx = (ix * a) / l;
    ny = b / l;
    nz = (iz * a) / l;
  } else if (y > bend && u < c) {
    const a = c - u;
    const b = y - bend;
    const l = Math.sqrt(a * a + b * b) || 1e-9;
    d = c - l;
    nx = (ix * a) / l;
    ny = -b / l;
    nz = (iz * a) / l;
  } else {
    const floor = y + t.deep;
    const roof = t.top - y;
    d = u;
    nx = ix;
    ny = 0;
    nz = iz;
    if (floor < d || roof < d) {
      nx = nz = 0;
      ny = floor < roof ? 1 : -1;
      d = floor < roof ? floor : roof;
    }
  }
  if (ax > t.long - c - 3) {
    const py = y - PIPE.high;
    const l = Math.sqrt(py * py + z * z) || 1e-9;
    let e = PIPE.radius - l;
    let ex = 0;
    let ey = -py / l;
    let ez = -z / l;
    const floor = y + t.deep;
    if (floor < e) {
      e = floor;
      ey = 1;
      ez = 0;
    }
    const end = t.long + PIPE.long - ax;
    if (end < e) {
      e = end;
      ex = x < 0 ? 1 : -1;
      ey = ez = 0;
    }
    if (e > d - LIP) {
      const w = e - d;
      const h = w > LIP ? 1 : 0.5 + (0.5 * w) / LIP;
      d = d + (e - d) * h + LIP * h * (1 - h);
      nx += (ex - nx) * h;
      ny += (ey - ny) * h;
      nz += (ez - nz) * h;
      const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= n;
      ny /= n;
      nz /= n;
    }
  }
  hit.d = d;
  hit.x = nx;
  hit.y = ny;
  hit.z = nz;
  return d;
}
/** Where the water ends at the wall, metres in from the wall's upright part. */
export function shore(t: TubShape): number {
  const b = t.curve - t.deep;
  return t.curve - Math.sqrt(t.curve * t.curve - b * b);
}
