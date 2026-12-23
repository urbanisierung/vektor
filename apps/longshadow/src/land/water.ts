import type { MeshData } from "@vektor/engine";
import { STREAM_STRIDE } from "@vektor/longshadow-wasm";

/** A drop of more than this from one point to the next is a waterfall. */
const DROP = 1;
/** Rows of a waterfall from its lip to its foot. */
const ROWS = 10;
/** Metres the water reaches into its banks, so that they cut its edge. */
const UNDER = 1.6;

interface Point {
  x: number;
  z: number;
  level: number;
  half: number;
  depth: number;
  first: boolean;
}

/** Rows of three vertices: left bank, middle, right bank. */
class Ribbon {
  #vertices: number[] = [];
  #indices: number[] = [];
  row(p: Point, y: number, dir: [number, number], normal: number[], speed: number, wide = UNDER) {
    const from = this.#vertices.length / 8;
    const reach = p.half + wide;
    for (const side of [-1, 0, 1]) {
      // Fast in the middle, slow at the banks.
      const v = speed * (side === 0 ? 1 : 0.3);
      this.#vertices.push(p.x - dir[1] * side * reach, y, p.z + dir[0] * side * reach);
      this.#vertices.push(...normal, dir[0] * v, dir[1] * v);
    }
    if (from === 0) return;
    for (const i of [from - 3, from - 2]) this.#indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
  }
  build(): MeshData {
    return {
      vertices: new Float32Array(this.#vertices),
      indices: new Uint32Array(this.#indices),
    };
  }
  get rows(): number {
    return this.#vertices.length / 24;
  }
}

const points = (streams: Float32Array): Point[] =>
  Array.from({ length: streams.length / STREAM_STRIDE }, (_, i) => {
    const [x, z, level, half, depth, first] = streams.subarray(i * STREAM_STRIDE) as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    return { x, z, level, half, depth, first: first === 1 };
  });

/** The surfaces of the river and the brook, cut at the waterfalls between them. */
export function streamMeshes(streams: Float32Array): { rivers: MeshData[]; falls: MeshData[] } {
  const all = points(streams);
  const rivers: MeshData[] = [];
  const falls: MeshData[] = [];
  let ribbon = new Ribbon();
  const end = () => {
    if (ribbon.rows > 1) rivers.push(ribbon.build());
    ribbon = new Ribbon();
  };
  all.forEach((p, i) => {
    if (p.first) end();
    const before = p.first ? p : all[i - 1]!;
    const next = all[i + 1] && !all[i + 1]!.first ? all[i + 1]! : p;
    const length = Math.hypot(next.x - before.x, next.z - before.z) || 1;
    const dir: [number, number] = [(next.x - before.x) / length, (next.z - before.z) / length];
    const grade = Math.min(Math.max((before.level - next.level) / length, 0), 0.4);
    // Shallow and steep water is quick.
    const speed = Math.min(0.5 + 9 * Math.sqrt(grade) * Math.sqrt(p.depth), 4);
    ribbon.row(p, p.level, dir, [0, 1, 0], speed);
    const drop = p.level - next.level;
    if (drop < DROP) return;
    end();
    const fall = new Ribbon();
    for (let r = 0; r <= ROWS; r++) {
      // Thrown out level at the lip, then free fall into the pool.
      const t = r / ROWS;
      const out = t * Math.min(2 + 0.12 * drop, 3.6);
      const steep = Math.atan2(2 * t * drop, 3);
      const at = { ...p, x: p.x + dir[0] * out, z: p.z + dir[1] * out };
      const normal = [dir[0] * Math.sin(steep), Math.cos(steep), dir[1] * Math.sin(steep)];
      fall.row(at, p.level - drop * t * t, dir, normal, 1.5 + 4 * t, 0.3);
    }
    falls.push(fall.build());
  });
  end();
  return { rivers, falls };
}
