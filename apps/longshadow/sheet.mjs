// Pose sheets of wardens in two seconds, drawn on the CPU in plain colours: for shapes and movement, not for the look.
//   node sheet.mjs out.png "foe=1&act=16&since=0&gap=12&strip=6&view=front" 1200x400
// The same numbers as in src/wardens/lab.ts. `view`: front, side, back, above. `rows=16:0:12,7:0:14` draws several rows, each
// act:since:gap. `coarse` the model for afar, `v` metres a second, `size` metres shown per figure (default 4).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { createServer } from "vite-plus";

const [out = "sheet.png", query = "", size = "1200x400"] = process.argv.slice(2);
const [width, rowHigh] = size.split("x").map(Number);
const server = await createServer({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: "error",
});
try {
  const { drawSheet } = await server.ssrLoadModule("/src/wardens/sheet.ts");
  const { pixels, high, notes } = drawSheet(new URLSearchParams(query), width, rowHigh);
  console.log(notes);
  const raw = Buffer.alloc((width * 3 + 1) * high);
  for (let y = 0; y < high; y++)
    raw.set(pixels.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data]);
    let c = 0xffffffff;
    for (const b of body) c = table[(c ^ b) & 255] ^ (c >>> 8);
    const all = Buffer.alloc(body.length + 8);
    all.writeUInt32BE(data.length, 0);
    body.copy(all, 4);
    all.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
    return all;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(high, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(
    out,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", head),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
} finally {
  await server.close();
}
