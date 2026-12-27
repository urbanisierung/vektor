/** Sculptures: the Smithsonian's scans, unpacked from the streams that scripts/assets/scans.mjs writes. */
import type { MeshData } from "@vektor/engine";

/** Low bytes first, then the high ones. */
function joined(bytes: Uint8Array, at: number, count: number, size: 2 | 4): Uint32Array {
  const out = new Uint32Array(count);
  for (let b = 0; b < size; b++)
    for (let i = 0; i < count; i++) out[i]! += bytes[at + b * count + i]! * 2 ** (8 * b);
  return out;
}

/** `at`, `yaw`: where it stands. `size` 1 is life-size. */
export function unpack(
  bytes: Uint8Array,
  [ax, ay, az]: readonly [number, number, number],
  yaw: number,
  size = 1,
): MeshData {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(0, true);
  const corners = view.getUint32(4, true);
  const min = [8, 12, 16].map((o) => view.getFloat32(o, true) * size);
  const extent = view.getFloat32(20, true) * size;
  let o = 24;
  const streams = Array.from({ length: 5 }, () => {
    const s = joined(bytes, o, count, 2);
    for (let i = 1; i < count; i++) s[i] = (s[i]! + s[i - 1]!) & 0xffff;
    o += count * 2;
    return s;
  });
  const oct = [0, 1].map(() => {
    const s = bytes.slice(o, o + count);
    for (let i = 1; i < count; i++) s[i] = s[i]! + s[i - 1]!;
    o += count;
    return s;
  });
  const steps = joined(bytes, o, corners, 4);
  const indices = new Uint32Array(corners);
  for (let i = 0, last = 0; i < corners; i++)
    indices[i] = last += (steps[i]! >>> 1) ^ -(steps[i]! & 1);
  const vertices = new Float32Array(count * 8);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => min[k]! + (streams[k]![i]! / 65535) * extent) as [
      number,
      number,
      number,
    ];
    let nx = oct[0]![i]! / 127.5 - 1;
    let ny = oct[1]![i]! / 127.5 - 1;
    const nz = 1 - Math.abs(nx) - Math.abs(ny);
    if (nz < 0) {
      const t = nx;
      nx = (1 - Math.abs(ny)) * (t < 0 ? -1 : 1);
      ny = (1 - Math.abs(t)) * (ny < 0 ? -1 : 1);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    vertices.set(
      [
        ax + c * x + s * z,
        ay + y,
        az - s * x + c * z,
        (c * nx + s * nz) / l,
        ny / l,
        (-s * nx + c * nz) / l,
        streams[3]![i]! / 65535,
        streams[4]![i]! / 65535,
      ],
      i * 8,
    );
  }
  return { vertices, indices };
}

/** The files are gzipped by themselves, because not every host packs unknown types. */
export async function fetchScan(id: string): Promise<Uint8Array> {
  const response = await fetch(`./art/${id}.bin`);
  if (!response.ok || !response.body) throw new Error(`${id}: ${response.status}`);
  const plain = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(plain).arrayBuffer());
}
