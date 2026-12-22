// @ts-expect-error the client has no Node types, the test runs in Node
import { readFile } from "node:fs/promises";
import { loadSim } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { garageKit, type GarageMaterials } from "./garage";
import { levelBoxes, STOREY } from "./garage-kit";
import { cross, dot, sub, unit, type V3 } from "./mesh";
import { streetKit } from "./street";

type P2 = readonly [number, number];
interface Face {
  material: string;
  points: readonly [P2, P2, P2];
  from: P2;
  to: P2;
}

/** Every material is its own name. */
const LISTS = new Set(["bands", "sky", "walls", "tones", "ceilings", "shades"]);
const names = (): unknown =>
  new Proxy(
    {},
    {
      get: (_, key) =>
        LISTS.has(String(key))
          ? Array.from({ length: 8 }, (_v, i) => `${String(key)} ${i}`)
          : String(key),
    },
  );

const area = (polygon: readonly P2[]): number =>
  polygon.reduce((sum, [x, y], i) => {
    const [u, v] = polygon[(i + 1) % polygon.length] as P2;
    return sum + (x * v - u * y) / 2;
  }, 0);

/** Area shared by two counter-clockwise triangles. */
function shared(a: Face, b: Face): number {
  let left: P2[] = [...a.points];
  for (let i = 0; i < 3; i++) {
    const [p, q] = [b.points[i] as P2, b.points[(i + 1) % 3] as P2];
    const side = (at: P2): number =>
      (q[0] - p[0]) * (at[1] - p[1]) - (q[1] - p[1]) * (at[0] - p[0]);
    left = left.flatMap((at, k) => {
      const next = left[(k + 1) % left.length] as P2;
      const [s, t] = [side(at), side(next)];
      const cut: P2 = [
        at[0] + ((next[0] - at[0]) * s) / (s - t),
        at[1] + ((next[1] - at[1]) * s) / (s - t),
      ];
      return [...(s >= 0 ? [at] : []), ...(s >= 0 !== t >= 0 ? [cut] : [])];
    });
  }
  return area(left);
}

test("no two materials share a plane, which would flicker", async () => {
  const wasm = new URL("../../../../packages/sim-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(wasm));
  const boxes = levelBoxes(sim.boxes, sim.boxCount);
  const planes = new Map<string, Face[]>();
  for (const kit of [
    garageKit(boxes, names() as GarageMaterials),
    streetKit(names() as Parameters<typeof streetKit>[0]),
  ]) {
    for (const { material, data } of kit.meshes()) {
      const { vertices: v, indices } = data;
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k): V3 => {
          const o = (indices[i + k] ?? 0) * 8;
          return [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
        }) as [V3, V3, V3];
        const n = unit(cross(sub(b, a), sub(c, a)));
        const height = dot(n, a);
        // Undersides standing on a deck are never seen.
        if (Math.hypot(...n) < 0.5 || (n[1] < -0.99 && Math.abs(height % STOREY) < 0.001)) continue;
        const key = [...n.map((x) => Math.round(x * 500)), Math.round(height * 2000)].join();
        const drop = [0, 1, 2].reduce((m, k) => (Math.abs(n[k]!) > Math.abs(n[m]!) ? k : m), 0);
        const points = [a, b, c].map((p) => p.filter((_, k) => k !== drop)) as unknown as P2[];
        if (area(points) < 0) points.reverse();
        const face: Face = {
          material: String(material),
          points: points as unknown as Face["points"],
          from: [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))],
          to: [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))],
        };
        const faces = planes.get(key);
        if (faces) faces.push(face);
        else planes.set(key, [face]);
      }
    }
  }
  const overlaps = new Map<string, number>();
  for (const [plane, faces] of planes) {
    faces.sort((a, b) => a.from[0] - b.from[0]);
    for (const [i, a] of faces.entries()) {
      for (let j = i + 1; j < faces.length; j++) {
        const b = faces[j] as Face;
        if (b.from[0] >= a.to[0]) break;
        if (a.material === b.material || a.from[1] >= b.to[1] || b.from[1] >= a.to[1]) continue;
        const key = `${[a.material, b.material].toSorted().join(" on ")} at ${plane}`;
        overlaps.set(key, (overlaps.get(key) ?? 0) + shared(a, b));
      }
    }
  }
  // The backs of clips against a pillar: a few square centimetres, hidden.
  expect([...overlaps].filter(([, m2]) => m2 > 0.005)).toEqual([]);
}, 60_000);
