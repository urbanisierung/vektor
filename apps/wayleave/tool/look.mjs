/**
 * A quick look at models without a graphics card, in seconds: `node tool/look.mjs out.png stadium,pool [turn] [up] [level] [x,y,z,distance]` in apps/wayleave.
 * turn: degrees around from the road, 0 from the front, 90 from +x; up: degrees over the horizon; level: fine (all), near or far; the last looks closely
 * at a place. `time=3` and other words set `Now`. Sun with shadows, flat colours, windows from `Stuff.windows`; no textures: a true picture is a still.
 * Prints triangles at 0 m, 300 m and 1 km.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { createServer } from "vite-plus";

const words = process.argv.slice(2);
const [out, names, turn = 30, up = 25, level = "fine", spot] = words.filter(
  (w) => !w.includes("="),
);
const server = await createServer({
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false },
  logLevel: "error",
});
const { MODELS } = await server.ssrLoadModule("/src/civic/models/index.ts");
const { make, triangles } = await server.ssrLoadModule("/src/civic/kit/model.ts");
const { STUFFS } = await server.ssrLoadModule("/src/civic/kit/stuffs.ts");
const { siteOf } = await server.ssrLoadModule("/src/civic/site.ts");
const { SIZES } = await server.ssrLoadModule("/src/civic/sizes.ts");
const { ITEMS } = await server.ssrLoadModule("@vektor/wayleave-wasm");

const now = {
  time: 3,
  seed: 0.3,
  hour: 10.17,
  lamps: 0,
  windTurn: 0.5,
  wind: 5,
  sun: new Float32Array([0.5, 0.6, -0.62]),
  open: 0,
};
for (const w of words) if (w.includes("=")) now[w.split("=")[0]] = Number(w.split("=")[1]);

const list = names === "all" ? ITEMS.filter((_, i) => MODELS[i]) : names.split(",");
const many = list.length > 1;
const [W, H] = many ? [480, 360] : [1100, 760];
const columns = Math.min(4, list.length);
const rows = Math.ceil(list.length / columns);
const sheet = new Uint8Array(columns * W * rows * H * 3);
const YARD = {
  grass: [0.1, 0.17, 0.05],
  wood: [0.06, 0.1, 0.04],
  paved: [0.36, 0.35, 0.33],
  sand: [0.45, 0.38, 0.26],
  pitch: [0.1, 0.24, 0.05],
  parking: [0.1, 0.1, 0.1],
  water: [0.03, 0.09, 0.12],
  pool: [0.05, 0.4, 0.5],
  tennis: [0.35, 0.12, 0.06],
  basketball: [0.3, 0.13, 0.08],
  town: [0.25, 0.24, 0.22],
  pier: [0.35, 0.33, 0.3],
  rail: [0.2, 0.17, 0.15],
  rock: [0.3, 0.3, 0.3],
  marsh: [0.14, 0.17, 0.08],
  cemetery: [0.12, 0.2, 0.07],
  runway: [0.12, 0.12, 0.12],
  farm: [0.3, 0.26, 0.1],
  heath: [0.2, 0.18, 0.1],
  baseball: [0.4, 0.25, 0.12],
};
const inside = (ring, x, z) => {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    if (
      ring[i][1] > z !== ring[j][1] > z &&
      x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]
    )
      odd = !odd;
  return odd;
};

/** Triangles as [a, b, c, na, nb, nc, colour, stuff, uvs]. */
function gather(model) {
  const tris = [];
  const m = new Float32Array(16);
  const parts = make(model, false);
  console.log(model.item, "triangles", triangles(parts).join(" / "));
  parts.forEach((pieces, k) => {
    m.fill(0);
    m[0] = m[5] = m[10] = m[15] = 1;
    if (k) model.moving[k - 1].move(m, now);
    const at = (x, y, z, w) =>
      [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w);
    for (const p of pieces) {
      const seen =
        p.level === "both" ||
        (level === "far"
          ? p.level === "far"
          : p.level === "near" || (level === "fine" && p.level === "fine"));
      if (!seen) continue;
      const stuff = STUFFS[p.stuff];
      const v = p.vertices;
      for (let i = 0; i < p.indices.length; i += 3) {
        const t = [0, 1, 2].map((j) => p.indices[i + j] * 8);
        tris.push({
          p: t.map((o) => at(v[o], v[o + 1], v[o + 2], 1)),
          n: t.map((o) => at(v[o + 3], v[o + 4], v[o + 5], 0)),
          uv: t.map((o) => [v[o + 6], v[o + 7]]),
          stuff,
        });
      }
    }
  });
  return tris;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => a.map((x) => x / Math.hypot(...a));

function raster(tris, w, h, place, shade) {
  const depth = new Float32Array(w * h).fill(-1e9);
  for (const t of tris) {
    const [a, b, c] = t.p.map(place);
    if (a[2] <= -1e8 || b[2] <= -1e8 || c[2] <= -1e8) continue;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    // Counter-clockwise on a screen whose y points down is a negative area.
    if (area > 0 && !(t.stuff?.opacity < 1)) continue;
    const [x0, x1] = [
      Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))),
      Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))),
    ];
    const [y0, y1] = [
      Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))),
      Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))),
    ];
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
        const v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
        const q = 1 - u - v;
        if (u < 0 || v < 0 || q < 0) continue;
        const d = u * a[2] + v * b[2] + q * c[2];
        const o = y * w + x;
        if (d <= depth[o]) continue;
        if (t.stuff?.opacity < 1 && (x + y) % 3) continue;
        depth[o] = d;
        shade?.(o, t, u, v, q, d);
      }
  }
  return depth;
}

for (const [index, name] of list.entries()) {
  const site = name.startsWith("site:");
  const id = ITEMS.indexOf(name.replace("site:", ""));
  let model = MODELS[id];
  const [wide, deep] = SIZES[id].map((n) => n * 8);
  if (site) model = siteOf(model, wide, deep);
  const tris = gather(model);
  const [cx, cy, cz, far] = spot ? spot.split(",").map(Number) : [0, model.high * 0.42, 0, 0];
  const size = Math.hypot(wide, deep, model.high * 1.25);
  const away = far || size * 1.75;
  const [yaw, tilt] = [(Number(turn) * Math.PI) / 180, (Number(up) * Math.PI) / 180];
  const back = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)];
  const eye = [cx + back[0] * away, cy + back[1] * away, cz + back[2] * away];
  const right = unit(cross([0, 1, 0], back));
  const head = cross(back, right);
  const zoom = H * (far ? 1.1 : 1.45);
  const S = 2;
  const [w, h] = [W * S, H * S];
  const place = (p) => {
    const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const z = -dot(d, back);
    return z < 0.3
      ? [0, 0, -1e9]
      : [w / 2 + (dot(d, right) / z) * zoom * S, h / 2 - (dot(d, head) / z) * zoom * S, 1 / z];
  };
  const sun = unit([...now.sun]);
  const sx = unit(cross([0, 1, 0], sun));
  const sy = cross(sun, sx);
  const M = 1400;
  const k = M / (size * 1.5);
  const cast = (p) => [
    M / 2 + dot(p, sx) * k,
    M / 2 - (dot(p, sy) - model.high * 0.3) * k,
    dot(p, sun),
  ];
  const shadow = raster(tris, M, M, cast);
  const lit = (p) => {
    const [x, y, d] = cast(p);
    let sum = 0;
    for (const [i, j] of [
      [0, 0],
      [1.3, 0.4],
      [-0.5, 1.2],
      [-1.2, -0.7],
    ]) {
      const [u, v] = [Math.round(x + i), Math.round(y + j)];
      sum += u < 0 || v < 0 || u >= M || v >= M || shadow[v * M + u] < d + 0.35 ? 0.25 : 0;
    }
    return sum;
  };
  const pixels = new Float32Array(w * h * 3);
  const colour = (o, base, n, p) => {
    const l = Math.max(0, dot(n, sun)) * lit(p) * 2.1;
    const sky = 0.55 + 0.3 * n[1];
    for (let i = 0; i < 3; i++)
      pixels[o * 3 + i] = base[i] * (l * [1, 0.93, 0.82][i] + sky * [0.8, 0.95, 1.15][i]);
  };
  const depth = raster(tris, w, h, place, (o, t, u, v, q, d) => {
    // Straight in the world: weights divided by the depth of each corner.
    const [za, zb, zc] = (t.z ??= t.p.map((p) => place(p)[2]));
    const [a, b, c] = [(u * za) / d, (v * zb) / d, (q * zc) / d];
    const of = (at) => at[0].map((_, i) => a * at[0][i] + b * at[1][i] + c * at[2][i]);
    const p = of(t.p);
    const n = unit(of(t.n));
    let base = t.stuff.baseColor;
    if (t.stuff.windows) {
      const [x, y] = of(t.uv).map((r, i) => (((r * t.stuff.windows[i]) % 1) + 1) % 1);
      base = x > 0.26 && x < 0.74 && y > 0.18 && y < 0.8 ? [0.035, 0.045, 0.06] : base;
    } else if (t.stuff.surface === "cv-signs") base = [0.55, 0.5, 0.42];
    if (t.stuff.emissive && !t.stuff.lit && now.lamps) base = t.stuff.emissive;
    colour(o, base, n, p);
  });
  // The painted ground, and grass around the plot.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [(x - w / 2) / (zoom * S), -(y - h / 2) / (zoom * S)];
      const ray = [0, 1, 2].map((i) => right[i] * u + head[i] * v - back[i]);
      const o = y * w + x;
      const t = -eye[1] / ray[1];
      if (ray[1] < 0 && 1 / t > depth[o]) {
        const p = [eye[0] + ray[0] * t, 0, eye[2] + ray[2] * t];
        const on = Math.abs(p[0]) <= wide / 2 && Math.abs(p[2]) <= deep / 2;
        let kind = on
          ? model.ground
          : p[2] < -deep / 2 - 3 && p[2] > -deep / 2 - 12
            ? "parking"
            : p[2] < -deep / 2
              ? "paved"
              : "heath";
        if (on)
          for (const yard of model.yard ?? []) if (inside(yard.ring, p[0], p[2])) kind = yard.kind;
        colour(o, YARD[kind], [0, 1, 0], p);
        for (const [a, b] of model.trees ?? [])
          if (Math.hypot(p[0] - a, p[2] - b) < 1.2) pixels.set([0.05, 0.3, 0.05], o * 3);
      } else if (depth[o] < -1e8) pixels.set([0.45, 0.6, 0.8], o * 3);
    }
  const [ox, oy] = [(index % columns) * W, Math.floor(index / columns) * H];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let i = 0; i < 3; i++) {
        let sum = 0;
        for (let j = 0; j < S * S; j++)
          sum += pixels[((y * S + (j >> 1)) * w + x * S + (j & 1)) * 3 + i];
        const c = 1 - Math.exp((-sum / 4) * 1.25);
        sheet[((oy + y) * columns * W + ox + x) * 3 + i] = 255 * Math.min(1, c) ** (1 / 2.2);
      }
}
await server.close();

const table = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const all = Buffer.alloc(body.length + 8);
  all.writeUInt32BE(data.length, 0);
  body.copy(all, 4);
  let crc = 0xffffffff;
  for (const x of body) crc = table[(crc ^ x) & 255] ^ (crc >>> 8);
  all.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return all;
};
const [sw, sh] = [columns * W, rows * H];
const raw = Buffer.alloc((sw * 3 + 1) * sh);
for (let y = 0; y < sh; y++)
  raw.set(sheet.subarray(y * sw * 3, (y + 1) * sw * 3), y * (sw * 3 + 1) + 1);
const head = Buffer.alloc(13);
head.writeUInt32BE(sw, 0);
head.writeUInt32BE(sh, 4);
head.set([8, 2, 0, 0, 0], 8);
writeFileSync(
  out,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw, { level: 1 })),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
process.exit(0);
