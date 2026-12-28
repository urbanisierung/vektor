// Turns the Smithsonian's scans (CC0) into what the gallery loads: <id>.bin.gz, <id>-albedo.avif, <id>-surface.avif.
//   node scans.mjs <folder with the .glb files>
// Needs, in a scratch folder's node_modules (NODE_PATH does not work for modules, so run it there):
//   @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf meshoptimizer sharp
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

// Low and high halves apart compress better.
const halves = (a) => {
  const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const n = a.BYTES_PER_ELEMENT;
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < a.length; i++)
    for (let b = 0; b < n; b++) out[b * a.length + i] = bytes[i * n + b];
  return out;
};

const from = resolve(process.argv[2]);
const load = (name) => import(pathToFileURL(createRequire(`${process.cwd()}/x.js`).resolve(name)));
const { NodeIO } = await load("@gltf-transform/core");
const { ALL_EXTENSIONS } = await load("@gltf-transform/extensions");
const { MeshoptSimplifier } = await load("meshoptimizer");
const { default: draco } = await load("draco3dgltf");
const { default: sharp } = await load("sharp");

const OUT = new URL("../../public/art/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

/**
 * Metres per unit, triangles; `tilt`: quarter turns about x; `frame`: scanned in the same place as that file; `color`: sRGB, for scans
 * without one of their own; `cut`: what lies below this part of its height is left out, boards and blocks it was mounted on.
 */
const SCANS = {
  washington: { scale: 0.001, triangles: 120_000 },
  monster: { scale: 0.001, triangles: 70_000 },
  buddha: { scale: 0.001, triangles: 100_000 },
  bust: { scale: 0.001, triangles: 60_000, file: "bust-b", frame: "bust" },
  socle: { scale: 0.001, triangles: 12_000, file: "bust", frame: "bust" },
  jackson: { scale: 0.001, triangles: 60_000 },
  garfield: { scale: 0.001, triangles: 60_000, tilt: -1 },
  gong: { scale: 1, triangles: 60_000, file: "gong-b", frame: "gong-b" },
  lid: { scale: 1, triangles: 50_000, file: "gong-a", frame: "gong-b" },
  // The Reef. Corals are drawn many times.
  palmata: { scale: 1, triangles: 16_000, tilt: -1 },
  hyacinthus: { scale: 1, triangles: 18_000, tilt: -1 },
  secale: { scale: 1, triangles: 18_000, tilt: -1 },
  seriatopora: { scale: 0.001, triangles: 18_000 },
  pocillopora: { scale: 0.001, triangles: 14_000 },
  diploria: { scale: 1, triangles: 12_000 },
  tridacna: { scale: 1, triangles: 12_000, tilt: -1 },
  starfish: { scale: 0.001, triangles: 5_000 },
  lobster: { scale: 1, triangles: 24_000, tilt: -1, cut: 0.16 },
  hand: { scale: 0.0254, triangles: 60_000 },
  mask: { scale: 0.001, triangles: 60_000, tilt: 1 },
  keller: { scale: 0.0254, triangles: 60_000, color: [206, 200, 188] },
  kylix: { scale: 0.001, triangles: 24_000 },
  // The Ring.
  "apollo-shell": { scale: 0.01, triangles: 70_000, frame: "apollo-shell" },
  "apollo-top": { scale: 0.01, triangles: 60_000, frame: "apollo-shell" },
  x1: { scale: 0.001, triangles: 80_000 },
  discovery: { scale: 1, triangles: 100_000 },
  "wright-wings": { scale: 0.01, triangles: 49_000, frame: "wright-wings", color: [222, 211, 184] },
  "wright-filler": { scale: 0.01, triangles: 48_000, frame: "wright-wings", color: [150, 116, 78] },
  "wright-engine": { scale: 0.01, triangles: 40_000, frame: "wright-wings", color: [96, 92, 88] },
  cassiopeia: { scale: 0.01, triangles: 50_000 },
  // The Collector's Desk.
  key: { scale: 0.001, triangles: 80_000 },
  cassis: { scale: 0.001, triangles: 40_000 },
  baseball: { scale: 0.001, triangles: 40_000 },
  opener: { scale: 0.001, triangles: 40_000, tilt: -1 },
  tin: { scale: 1, triangles: 24_000, tilt: -1 },
};
const SIZE = 1024;
/** Only the shapes again, not the pictures: ONLY=shapes. */
const shapes = process.env.ONLY === "shapes";

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await draco.createDecoderModule(),
});
await MeshoptSimplifier.ready;

const read = async (file) => {
  const root = (await io.read(`${from}/${file}.glb`)).getRoot();
  const primitive = root.listMeshes()[0].listPrimitives()[0];
  const [positions, normals, uvs] = ["POSITION", "NORMAL", "TEXCOORD_0"].map((name) =>
    Float32Array.from(primitive.getAttribute(name).getArray()),
  );
  const accessor = primitive.getAttribute("NORMAL");
  if (accessor.getNormalized())
    for (let i = 0, e = []; i < normals.length; i += 3) {
      accessor.getElement(i / 3, e);
      normals.set(e, i);
    }
  return {
    positions,
    normals,
    uvs,
    indices: Uint32Array.from(primitive.getIndices().getArray()),
    material: root.listMaterials()[0],
  };
};
const boundsOf = (p) => {
  const min = [1e9, 1e9, 1e9],
    max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i++) {
    min[i % 3] = Math.min(min[i % 3], p[i]);
    max[i % 3] = Math.max(max[i % 3], p[i]);
  }
  return { min, max };
};
const tilted = (v, tilt) => {
  if (!tilt) return;
  for (let i = 0; i < v.length; i += 3) {
    const y = v[i + 1];
    v[i + 1] = -tilt * v[i + 2];
    v[i + 2] = tilt * y;
  }
};
const wrap16 = (v) => v & 0xffff;

for (const [id, scan] of Object.entries(SCANS)) {
  if (process.argv[3] && !process.argv.slice(3).includes(id)) continue;
  const m = await read(scan.file ?? id);
  tilted(m.positions, scan.tilt);
  tilted(m.normals, scan.tilt);
  let all = m.indices;
  if (scan.cut) {
    const { min, max } = boundsOf(m.positions);
    const low = min[1] + scan.cut * (max[1] - min[1]);
    all = all.filter((_, i) => m.positions[all[i - (i % 3)] * 3 + 1] > low);
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    all,
    m.positions,
    3,
    m.normals,
    3,
    [0.4, 0.4, 0.4],
    null,
    Math.min(scan.triangles * 3, all.length),
    1,
  );
  const [remap, count] = MeshoptSimplifier.compactMesh(indices);
  // Where it stands: the middle of its frame at 0, its foot on the ground.
  const box = boundsOf(m.positions);
  let other = scan.frame && scan.frame !== (scan.file ?? id) ? await read(scan.frame) : null;
  const frame = other ? boundsOf(other.positions) : box;
  if (id === "bust") frame.min[1] = Math.min(frame.min[1], box.min[1]);
  const middle = [
    (frame.min[0] + frame.max[0]) / 2,
    frame.min[1],
    (frame.min[2] + frame.max[2]) / 2,
  ];
  const extent = Math.max(...box.max.map((v, i) => v - box.min[i]));
  // Streams: x, y, z, u, v as 16 bit, normals as two octahedral bytes, indices; each as differences.
  const streams = Array.from({ length: 5 }, () => new Uint16Array(count));
  const oct = [new Uint8Array(count), new Uint8Array(count)];
  for (let v = 0; v < remap.length; v++) {
    const to = remap[v];
    if (to === 0xffffffff) continue;
    for (let c = 0; c < 3; c++)
      streams[c][to] = Math.round(((m.positions[v * 3 + c] - box.min[c]) / extent) * 65535);
    for (let c = 0; c < 2; c++)
      streams[3 + c][to] = Math.round(Math.min(1, Math.max(0, m.uvs[v * 2 + c])) * 65535);
    let [x, y, z] = m.normals.subarray(v * 3, v * 3 + 3);
    const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    [x, y, z] = [x / l, y / l, z / l];
    if (z < 0)
      [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    oct[0][to] = Math.round((x * 0.5 + 0.5) * 255);
    oct[1][to] = Math.round((y * 0.5 + 0.5) * 255);
  }
  for (const s of [...streams, ...oct])
    for (let i = s.length - 1; i > 0; i--) s[i] = wrap16(s[i] - s[i - 1]);
  const steps = new Int32Array(indices.length);
  for (let i = 0, last = 0; i < indices.length; i++) {
    const d = indices[i] - last;
    steps[i] = (d << 1) ^ (d >> 31);
    last = indices[i];
  }
  const head = new ArrayBuffer(24);
  new Uint32Array(head, 0, 2).set([count, indices.length]);
  new Float32Array(head, 8, 4).set([
    ...box.min.map((v, i) => (v - middle[i]) * scan.scale),
    extent * scan.scale,
  ]);
  const packed = gzipSync(
    Buffer.concat([new Uint8Array(head), ...streams.map(halves), ...oct, halves(steps)]),
    { level: 9 },
  );
  writeFileSync(`${OUT}${id}.bin`, packed);
  console.log(
    id,
    count,
    indices.length / 3,
    `${packed.length >> 10} kB`,
    box.max.map((v, i) => ((v - box.min[i]) * scan.scale).toFixed(3)).join(" x "),
  );
  if (shapes) continue;

  const image = (texture, options = {}) =>
    sharp(texture.getImage(), { limitInputPixels: false })
      .resize(SIZE, SIZE, { kernel: "lanczos3" })
      .removeAlpha()
      .raw(options)
      .toBuffer();
  const color = m.material.getBaseColorTexture();
  if (color)
    await sharp(color.getImage())
      .resize(SIZE, SIZE)
      .removeAlpha()
      .avif({ quality: 62 })
      .toFile(`${OUT}${id}-albedo.avif`);
  else if (scan.color)
    await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: scan.color[0], g: scan.color[1], b: scan.color[2] },
      },
    })
      .avif()
      .toFile(`${OUT}${id}-albedo.avif`);
  const normal = await image(m.material.getNormalTexture());
  const occlusion = await image(m.material.getOcclusionTexture());
  const channels = occlusion.length / SIZE / SIZE;
  for (let i = 0; i < SIZE * SIZE; i++) normal[i * 3 + 2] = occlusion[i * channels];
  await sharp(normal, { raw: { width: SIZE, height: SIZE, channels: 3 } })
    .avif({ quality: 72, chromaSubsampling: "4:4:4" })
    .toFile(`${OUT}${id}-surface.avif`);
}
