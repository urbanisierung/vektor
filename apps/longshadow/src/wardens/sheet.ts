/** Draws pose sheets, see sheet.mjs. */
import { bring } from "./act";
import { planOf } from "./index";
import { machineOf, MACHINES } from "./machines";
import { MAX_BONES, SKINS } from "./rig";

const COLOURS = { metal: [196, 132, 84], dull: [168, 160, 146], glow: [255, 220, 120] } as const;

export function drawSheet(q: URLSearchParams, width: number, rowHigh: number) {
  const n = (key: string, or: number): number => Number(q.get(key) ?? or);
  const [foe, extra, strip, size] = [n("foe", 1), n("extra", 0), n("strip", 6), n("size", 4)];
  const rows = (q.get("rows") ?? `${n("act", 0)}:${n("since", 0)}:${n("gap", 12)}`)
    .split(",")
    .map((r) => r.split(":").map(Number));
  const entry = MACHINES[machineOf(foe, extra)]!;
  const clock = performance.now();
  const plan = planOf(entry, !q.has("coarse"));
  const skins = plan.kit.finish();
  const built = performance.now() - clock;
  const high = rowHigh * rows.length;
  const pixels = new Uint8Array(width * high * 3).fill(232);
  const depth = new Float32Array(width * high).fill(1e9);
  const [az, el] = (
    { front: [0.35, 0.18], side: [1.45, 0.1], back: [2.85, 0.2], above: [0.4, 0.95] } as Record<
      string,
      [number, number]
    >
  )[q.get("view") ?? "front"]!;
  // Seen from in front of it (-z) and a little from its right.
  const eye = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)] as const;
  const right = [-Math.cos(az), 0, -Math.sin(az)] as const;
  const up = [-Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)] as const;
  const cell = width / strip;
  const scale = Math.min(cell, rowHigh) / size;
  const m = new Float32Array(MAX_BONES * 16);
  rows.forEach(([act = 0, since = 0, gap = 12], r) => {
    for (let i = 0; i < strip; i++) {
      const puppet = bring(
        plan,
        {
          foe,
          extra,
          act,
          since: (since + i * gap) / 60,
          v: n("v", 0),
          lead: n("t", 2),
          aim: [n("ax", 0), n("ay", 0), n("az", -3)],
        },
        n("own", 0),
      );
      puppet.write(m);
      const [cx, cy] = [cell * (i + 0.5), rowHigh * (r + 1) - rowHigh * 0.12];
      const line = Math.round(cy);
      for (let x = Math.ceil(cell * i) + 4; x < cell * (i + 1) - 4; x++)
        pixels.fill(150, (line * width + x) * 3, (line * width + x) * 3 + 3);
      for (const name of SKINS) {
        const skin = skins[name];
        if (!skin) continue;
        const { vertices: v, indices } = skin.mesh;
        const count = v.length / 8;
        const p = new Float32Array(count * 3);
        for (let k = 0; k < count; k++) {
          for (let j = 0; j < 2; j++) {
            const w = skin.weights[k * 4 + j]! / 255;
            if (!w) continue;
            const b = skin.joints[k * 4 + j]! * 16;
            for (let a = 0; a < 3; a++)
              p[k * 3 + a]! +=
                w *
                (m[b + a]! * v[k * 8]! +
                  m[b + 4 + a]! * v[k * 8 + 1]! +
                  m[b + 8 + a]! * v[k * 8 + 2]! +
                  m[b + 12 + a]!);
          }
        }
        for (let t = 0; t < indices.length; t += 3) {
          const w = [0, 1, 2].map((j) => {
            const o = indices[t + j]! * 3;
            const [x, y, z] = [p[o]!, p[o + 1]!, p[o + 2]!];
            return [
              cx + (x * right[0] + z * right[2]) * scale,
              cy - (x * up[0] + y * up[1] + z * up[2]) * scale,
              -(x * eye[0] + y * eye[1] + z * eye[2]),
              x,
              y,
              z,
            ];
          }) as [number[], number[], number[]];
          const [a, b, c] = w;
          const area = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (c[0]! - a[0]!) * (b[1]! - a[1]!);
          // Faces that look away are not drawn, like on the real screen.
          if (area >= 0) continue;
          const e = [3, 4, 5].map((k) => b[k]! - a[k]!) as [number, number, number];
          const f = [3, 4, 5].map((k) => c[k]! - a[k]!) as [number, number, number];
          const g = [
            e[1] * f[2] - e[2] * f[1],
            e[2] * f[0] - e[0] * f[2],
            e[0] * f[1] - e[1] * f[0],
          ] as const;
          const l = Math.hypot(...g) || 1;
          const light = 0.38 + 0.62 * Math.max(0, (0.45 * g[0] + 0.75 * g[1] - 0.48 * g[2]) / l);
          const [x0, x1] = [
            Math.max(Math.ceil(cell * i), Math.floor(Math.min(a[0]!, b[0]!, c[0]!))),
            Math.min(cell * (i + 1) - 1, Math.max(a[0]!, b[0]!, c[0]!)),
          ];
          const [y0, y1] = [
            Math.max(rowHigh * r, Math.floor(Math.min(a[1]!, b[1]!, c[1]!))),
            Math.min(rowHigh * (r + 1) - 1, Math.max(a[1]!, b[1]!, c[1]!)),
          ];
          for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) {
              const [px, py] = [x + 0.5, y + 0.5];
              const u = ((b[0]! - px) * (c[1]! - py) - (c[0]! - px) * (b[1]! - py)) / area;
              const s = ((c[0]! - px) * (a[1]! - py) - (a[0]! - px) * (c[1]! - py)) / area;
              if (u < 0 || s < 0 || u + s > 1) continue;
              const d = u * a[2]! + s * b[2]! + (1 - u - s) * c[2]!;
              const o = y * width + x;
              if (d >= depth[o]!) continue;
              depth[o] = d;
              for (let k = 0; k < 3; k++) pixels[o * 3 + k] = COLOURS[name][k]! * light;
            }
        }
      }
    }
  });
  const coarse = planOf(entry, false).kit.triangles;
  return {
    pixels,
    high,
    notes: `${entry.name}: ${plan.kit.triangles} triangles (coarse ${coarse}), ${plan.kit.names.length} bones, built in ${built.toFixed(0)} ms`,
  };
}
