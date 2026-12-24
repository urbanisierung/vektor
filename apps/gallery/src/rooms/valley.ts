/**
 * Bierstadt's valley as a place. The painting was cut into layers and folded into space (scripts/assets/diorama.py);
 * from the bench it looks like the painting, and from inside like the place it never was.
 */
import { isLean, type MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Block } from "../build/things";
import type { Kit } from "../look/kit";

/** The frame: its plane, and how wide and high the picture in it is. As in diorama.py. */
export const FRAME = { z: -32.5, width: 7, height: 4.178 } as const;
const EYE = 1.65;
const DISTANCE = 5;
const SHORE = 592 / 768;
/** Where the meadow ends in the painting: x of 1280 and y of 768. */
const LINE = [
  [0, 592],
  [760, 592],
  [870, 603],
  [1000, 600],
  [1150, 585],
  [1220, 560],
  [1280, 535],
] as const;

/** Height of the ground, `d` metres behind the frame. */
export function groundAt(x: number, d: number): number {
  const s = (DISTANCE + d) / DISTANCE;
  const u = (x / s / FRAME.width + 0.5) * 1280;
  let shore: number = LINE[0][1];
  for (let i = 1; i < LINE.length; i++) {
    const [a, b] = [LINE[i - 1]!, LINE[i]!];
    if (u >= a[0]) shore = a[1] + (b[1] - a[1]) * Math.min(1, (u - a[0]) / (b[0] - a[0]));
  }
  const low = EYE - EYE / s;
  const t = low / FRAME.height / (1 - SHORE);
  return Math.max(0, EYE + (t * (1 - shore / 768) * FRAME.height - EYE) * s);
}

/** What one can walk on in there, and where it ends. */
export function valleyBlocks(): Block[] {
  const z = FRAME.z;
  const [west, east, north] = [-3.3, 3.6, z - 4.7];
  const cell = 0.4;
  const steps: Block[] = [];
  for (let x = 0.4; x < east; x += cell)
    for (let d = 0; d < 4.6; d += cell) {
      const h = groundAt(x + cell / 2, d + cell / 2);
      if (h > 0.03) steps.push({ min: [x, -0.1, z - d - cell], max: [x + cell, h, z - d] });
    }
  return [
    ...steps,
    { min: [west - 0.3, 0, z - 6], max: [west, 5, z] },
    { min: [east, 0, z - 6], max: [east + 0.3, 5, z] },
    { min: [west - 0.3, 0, north - 1.2], max: [east, 5, north] },
  ];
}

const LAYERS = ["sky", "hills", "cliff", "forest", "ground", "trees", "deer"] as const;
/** Triangles that a mesh with a picture may have. */
const MOST = 4096;

/** Cuts a mesh into pieces of at most `most` triangles, each with its own vertices, moved by `at`. */
function pieces(vertices: Float32Array, indices: Uint32Array, at: V3, most = MOST): MeshData[] {
  const out: MeshData[] = [];
  for (let from = 0; from < indices.length; from += most * 3) {
    const part = indices.subarray(from, from + most * 3);
    const seen = new Map<number, number>();
    const data: number[] = [];
    const list = new Uint32Array(part.length);
    part.forEach((v, i) => {
      let k = seen.get(v);
      if (k === undefined) {
        k = seen.size;
        seen.set(v, k);
        const [x, y, z, s, t] = vertices.subarray(v * 5, v * 5 + 5) as unknown as number[];
        data.push(x! + at[0], y! + at[1], z! + at[2], 0, 0, 1, s!, t!);
      }
      list[i] = k;
    });
    out.push({ vertices: new Float32Array(data), indices: list });
  }
  return out;
}

export async function buildValley(kit: Kit, room: number): Promise<void> {
  const { engine } = kit;
  const response = await fetch("./art/valley.bin");
  if (!response.ok || !response.body) throw new Error(`valley: ${response.status}`);
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  let o = 0;
  const meshes = LAYERS.map(() => {
    const [count, triangles] = new Uint32Array(bytes, o, 2) as unknown as [number, number];
    const vertices = new Float32Array(bytes, o + 8, count * 5);
    const indices = new Uint32Array(bytes, o + 8 + count * 20, triangles * 3);
    o += 8 + count * 20 + triangles * 12;
    return { vertices, indices };
  });
  await Promise.all(
    LAYERS.map(async (name, i) => {
      const image = await fetch(`./art/valley-${name}.avif`);
      if (!image.ok) throw new Error(`valley-${name}: ${image.status}`);
      let bitmap = await createImageBitmap(await image.blob());
      if (isLean(engine.context.quality.tier)) {
        const whole = bitmap;
        bitmap = await createImageBitmap(whole, {
          resizeWidth: whole.width >> 1,
          resizeHeight: whole.height >> 1,
          resizeQuality: "high",
        });
        whole.close();
      }
      const picture = engine.createPicture(bitmap.width, bitmap.height);
      picture.update(bitmap);
      bitmap.close();
      const material = engine.addMaterial({
        baseColor: [0, 0, 0],
        roughness: 1,
        emissive: [1.05, 1.05, 1.05],
        picture,
      });
      const { vertices, indices } = meshes[i]!;
      for (const mesh of pieces(vertices, indices, [0, 0.012, FRAME.z]))
        kit.raw(mesh, material, room, false);
    }),
  );
}
