// What a tick costs in Wasm: `node packages/wayleave-wasm/speed.mjs <file>`, the file written by the example `ticks` of crates/wayleave.
import { readFileSync } from "node:fs";
import { loadCity } from "./src/index.ts";

const city = await loadCity(readFileSync(new URL("./dist/sim.wasm", import.meta.url)));
if (!city.load(readFileSync(process.argv[2]))) throw new Error("not a city of this version");
const took = [];
for (let tick = 0; tick < 1500; tick++) {
  const start = performance.now();
  city.step();
  // The compiler gets five days to warm up.
  if (tick >= 300) took.push(performance.now() - start);
}
const mean = took.reduce((sum, t) => sum + t, 0) / took.length;
console.log(`mean ${mean.toFixed(3)} ms, worst ${Math.max(...took).toFixed(2)} ms`);
