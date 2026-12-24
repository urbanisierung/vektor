/** Writes packages/newyork/data/landmarks.bin from the models: `node src/landmarks/solids.mjs` in apps/hudson. */
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createServer } from "vite-plus";

const server = await createServer({ appType: "custom", server: { middlewareMode: true } });
const { MODELS } = await server.ssrLoadModule("/src/landmarks/models.ts");
const { solidsOf } = await server.ssrLoadModule("/src/landmarks/kit/solids.ts");
const bytes = solidsOf(MODELS);
const to = new URL("../../../../packages/newyork/data/landmarks.bin", import.meta.url);
await writeFile(to, gzipSync(bytes, { level: 9 }));
console.log(`${new DataView(bytes.buffer).getUint32(4, true)} solids`);
await server.close();
