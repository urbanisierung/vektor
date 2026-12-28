/** Writes `landmarks.bin` of New York and Karlsruhe from the models: `node src/landmarks/solids.mjs` in apps/hudson. */
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createServer } from "vite-plus";

const server = await createServer({ appType: "custom", server: { middlewareMode: true } });
const { solidsOf } = await server.ssrLoadModule("/src/landmarks/kit/solids.ts");
for (const [models, data] of [
  ["models.ts", "newyork/data"],
  ["karlsruhe/models.ts", "cities/data/karlsruhe"],
]) {
  const { MODELS } = await server.ssrLoadModule(`/src/landmarks/${models}`);
  const bytes = solidsOf(MODELS);
  const to = new URL(`../../../../packages/${data}/landmarks.bin`, import.meta.url);
  await writeFile(to, gzipSync(bytes, { level: 9 }));
  console.log(`${data}: ${new DataView(bytes.buffer).getUint32(4, true)} solids`);
}
await server.close();
