import { expect, test } from "vite-plus/test";
import { BOATS } from "../core/tuning";
import type { BoatName } from "../core/tuning";
import { ball } from "./ball";
import { boat, windKey } from "./boats";
import type { Kit, Model } from "./kit";

let next = 0;
const kit = { of: () => next++, glow: () => next++ } as unknown as Kit;
/** Shoots rays at a thing from all sides: the share of hits that see the back of a face, which is not drawn. */
function backs(model: Model): number {
  const soup: number[] = [];
  for (const [, { vertices, indices }] of model.each())
    for (const i of indices!)
      soup.push(vertices[i * 8]!, vertices[i * 8 + 1]!, vertices[i * 8 + 2]!);
  let [hits, wrong] = [0, 0];
  for (let r = 0; r < 260; r++) {
    // From a sphere of radius 9 to a point near the middle.
    const h = 1 - (2 * (r + 0.5)) / 260;
    const a = r * 2.39996;
    const s = Math.sqrt(1 - h * h);
    const from = [Math.cos(a) * s * 9, h * 9, Math.sin(a) * s * 9];
    const to = [Math.sin(r * 1.3) * 0.9, 0.3 + 0.35 * Math.sin(r * 2.1), Math.cos(r * 1.9) * 0.4];
    const d = [to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!];
    let [near, front] = [Infinity, true];
    for (let o = 0; o < soup.length; o += 9) {
      const [ax, ay, az] = [soup[o]!, soup[o + 1]!, soup[o + 2]!];
      const [ux, uy, uz] = [soup[o + 3]! - ax, soup[o + 4]! - ay, soup[o + 5]! - az];
      const [vx, vy, vz] = [soup[o + 6]! - ax, soup[o + 7]! - ay, soup[o + 8]! - az];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const down = nx * d[0]! + ny * d[1]! + nz * d[2]!;
      if (Math.abs(down) < 1e-12) continue;
      const [px, py, pz] = [ax - from[0]!, ay - from[1]!, az - from[2]!];
      const t = (nx * px + ny * py + nz * pz) / down;
      if (t < 0 || t >= near) continue;
      const [qx, qy, qz] = [d[0]! * t - px, d[1]! * t - py, d[2]! * t - pz];
      const n2 = nx * nx + ny * ny + nz * nz;
      const v = ((uy * qz - uz * qy) * nx + (uz * qx - ux * qz) * ny + (ux * qy - uy * qx) * nz) / n2; // prettier-ignore
      const u = ((qy * vz - qz * vy) * nx + (qz * vx - qx * vz) * ny + (qx * vy - qy * vx) * nz) / n2; // prettier-ignore
      if (u < 0 || v < 0 || u + v > 1) continue;
      near = t;
      front = down < 0;
    }
    if (near === Infinity) continue;
    hits++;
    if (!front) wrong++;
  }
  expect(hits).toBeGreaterThan(20);
  return wrong / hits;
}

test("nothing is inside out", () => {
  const coat = { hull: 0xff0000, trim: 0xffffff };
  const seen: Record<string, number> = { key: 0 };
  for (const name of Object.keys(BOATS) as BoatName[]) seen[name] = backs(boat(kit, name, coat));
  seen["ball"] = backs(ball(kit, "stripes"));
  seen["key"] = backs(windKey(kit));
  expect(Object.entries(seen).filter(([, share]) => share > 0.02)).toEqual([]);
}, 60_000);
