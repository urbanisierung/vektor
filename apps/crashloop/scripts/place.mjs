// Finds a place for every prop in the finished rooms and writes src/props/places.gen.ts.
//   node scripts/place.mjs                     all areas
//   node scripts/place.mjs --area kitchen,noc  only these: the lines of the others stay
//   --dry                                      writes nothing
//   --area noc --probe -25.2,1.2,8.1           only says what is around a point (y above the floor)
// Prints what is wrong: problems (furniture in the way, no way to a spot) and guesses (props whose rules
// found no place and which are now where there was room).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";

const root = fileURLToPath(new URL("..", import.meta.url));
const file = `${root}src/props/places.gen.ts`;
const flag = process.argv.indexOf("--area");
const only = flag > 0 ? process.argv[flag + 1].split(",") : undefined;

const server = await createServer({
  root,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
  logLevel: "error",
});
try {
  const load = (path) => server.ssrLoadModule(`/src/props/${path}.ts`);
  const { layout } = await load("layout");
  const { sources } = await load("place");
  const { write, patched } = await load("table");
  const { AREAS } = await server.ssrLoadModule("/src/building/plan.ts");
  for (const id of only ?? [])
    if (!AREAS.some((a) => a.id === id)) throw new Error(`no area ${id}`);
  const probe = process.argv.indexOf("--probe");
  if (probe > 0) {
    const { sceneryOf } = await load("scenery");
    const area = AREAS.find((a) => a.id === only[0]);
    const [x, y, z] = process.argv[probe + 1].split(",").map(Number);
    const soup = sceneryOf(area);
    for (const [name, ray] of [
      ["down", [0, -1, 0]],
      ["up", [0, 1, 0]],
      ["west", [-1, 0, 0]],
      ["east", [1, 0, 0]],
      ["north", [0, 0, -1]],
      ["south", [0, 0, 1]],
    ]) {
      const hit = soup.ray([x, area.min[1] + y, z], ray, 50);
      const at = hit && [x, y, z].map((v, k) => (v + ray[k] * hit.far).toFixed(3)).join(" ");
      console.log(name.padEnd(6), hit ? `${at}${hit.back ? "  from inside" : ""}` : "nothing");
    }
    await server.close();
    process.exit(0);
  }
  const start = performance.now();
  const { placed, stands, problems, guesses } = layout(sources(), only);
  for (const line of problems) console.log(`problem  ${line}`);
  for (const line of guesses) console.log(`guess    ${line}`);
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  console.log(
    `${placed.length} placed, ${problems.length} problems, ${guesses.length} guesses, ${seconds} s`,
  );
  if (!process.argv.includes("--dry")) {
    // Read last: somebody else may have placed another area meanwhile.
    const before = /`([^`]*)`/.exec(readFileSync(file, "utf8"))?.[1] ?? "";
    const now = write(placed, stands);
    const text = only ? patched(before, only, now) : now;
    if (/[`\\$]/.test(text)) throw new Error("a text that needs escapes");
    writeFileSync(
      file,
      `/** Written by scripts/place.mjs, read by table.ts. Do not edit. */\nexport const PLACES = \`${text}\`;\n`,
    );
  }
} finally {
  await server.close();
}
