/** A set that will be known for months stands in the sky as a constellation. */
import type { Batch, Engine } from "@vektor/engine";
import { Mesher, type V3, unit } from "@vektor/shell";
import { dice } from "./noise";

const FAR = 1500;
const STARS = 9;

/** Stars as directions, and which of them are joined. Drawn from the set's id: every set has a figure of its own. */
export function figure(id: string, place: number): { stars: V3[]; lines: [number, number][] } {
  const roll = dice([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  const around = place * 2.4 + 0.9;
  const up = 0.5 + 0.16 * (place % 3);
  const stars: V3[] = [];
  let [u, v, way] = [-0.2, roll(-0.05, 0.05), roll(-0.4, 0.4)];
  for (let i = 0; i < STARS; i++) {
    const a = around + u;
    const h = up + v;
    stars.push([Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)]);
    // A line that wanders, and turns back before it leaves its piece of the sky.
    way = way * 0.4 + roll(-1.3, 1.3) - v * 4;
    const step = roll(0.05, 0.085);
    u += Math.cos(way) * step;
    v += Math.sin(way) * step;
  }
  const lines = stars.slice(1).map((_, i): [number, number] => [i, i + 1]);
  lines.push([1, 4 + Math.floor(roll(0, 3))]);
  return { stars, lines };
}

export interface Stars {
  /** The sets that are known for good, in their order. */
  show(ids: readonly string[]): void;
  update(): void;
}

export function createStars(engine: Engine): Stars {
  const transforms = engine.createTransforms(1);
  const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const star = engine.addMaterial({ baseColor: [0, 0, 0], emissive: [2.4, 2.1, 1.5] });
  const thread = engine.addMaterial({ baseColor: [0, 0, 0], emissive: [0.16, 0.2, 0.3] });
  const shown = new Map<string, Batch[]>();
  const instances = new Uint32Array(1);
  return {
    show(ids) {
      for (const [id, batches] of shown)
        if (!ids.includes(id)) {
          for (const b of batches) engine.removeBatch(b);
          shown.delete(id);
        }
      ids.forEach((id, place) => {
        if (shown.has(id)) return;
        const { stars, lines } = figure(id, place);
        const at = stars.map((s): V3 => [s[0] * FAR, s[1] * FAR, s[2] * FAR]);
        const [dots, threads] = [new Mesher(), new Mesher()];
        at.forEach((p, i) =>
          dots.box(p, [1, 1, 1].map((e) => e * (i % 3 ? 3.2 : 4.6)) as unknown as V3, 1.2, i),
        );
        for (const [a, b] of lines) {
          const [p, q] = [at[a]!, at[b]!];
          const d = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
          const gap = 16;
          threads.pipe(
            [
              [p[0] + d[0] * gap, p[1] + d[1] * gap, p[2] + d[2] * gap],
              [q[0] - d[0] * gap, q[1] - d[1] * gap, q[2] - d[2] * gap],
            ],
            0.75,
            4,
          );
        }
        shown.set(
          id,
          (
            [
              [dots, star],
              [threads, thread],
            ] as const
          ).map(([m, material]) =>
            engine.addBatch({
              mesh: engine.addMesh(m.build(0)),
              material,
              transforms,
              instances,
              castsShadow: false,
            }),
          ),
        );
      });
    },
    update() {
      if (!shown.size) return;
      const { position } = engine.camera;
      for (let c = 0; c < 3; c++) matrix[12 + c] = position[c]!;
      transforms.write(matrix);
    },
  };
}
