// Which large parts of the engine a game uses (packages/engine/src/parts.ts), read from all the code that its main.ts
// reaches, against `parts` in that file. A part that is missing breaks the game, one too many is downloaded for nothing.
//   node scripts/engine-parts.mjs          prints the list of every game and fails if one is wrong
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(import.meta.dirname, "..");
/** What needs a part, as code: calls and settings. */
const USES = {
  land: /\.(setTerrain|reshapeTerrain|setGrass|addWater)\(/,
  town: /\.(addCityBlock|setCityFronts|addStreetTile|raiseWater)\(/,
  crowd: /\.addCrowd\(/,
  fans: /\.addFans\(/,
  pitch: /\.(setTurf|addNet|addFigures)\(/,
  track: /\.setTrack\(/,
  clouds: /\bhazeDepth\b/, // of the type `Air`
  panes: /\.addPane\(/,
  overlay: /\.addOverlay\(|\.overlayField\b/,
};
/** Also as `const { addPane } = engine`. */
const TAKEN = /\{([^{}]*)\} = (?:\w+\.)*engine\b/g;

const packages = new Map();
for (const group of ["packages", "apps"])
  for (const name of readdirSync(join(root, group))) {
    const file = join(root, group, name, "package.json");
    if (!existsSync(file)) continue;
    const json = JSON.parse(readFileSync(file, "utf8"));
    packages.set(json.name, { dir: dirname(file), exports: json.exports ?? {} });
  }

function find(from, wanted) {
  const path = wanted.replace(/\?.*$/, "");
  let base;
  if (path.startsWith(".")) base = resolve(dirname(from), path);
  else {
    const [scope, name, ...rest] = path.split("/");
    const found = packages.get(`${scope}/${name}`);
    if (!found) return;
    const key = rest.length > 0 ? `./${rest.join("/")}` : ".";
    let target = found.exports[key];
    if (!target)
      for (const [pattern, to] of Object.entries(found.exports)) {
        const [before, after] = pattern.split("*");
        if (after !== undefined && key.startsWith(before) && key.endsWith(after))
          target = String(to).replace("*", key.slice(before.length, key.length - after.length));
      }
    if (typeof target !== "string") return;
    base = join(found.dir, target);
  }
  for (const end of ["", ".ts", "/index.ts"])
    if (existsSync(base + end) && statSync(base + end).isFile()) return base + end;
}

function partsOf(main) {
  const seen = new Set();
  const uses = new Set();
  const waiting = [main];
  for (let file; (file = waiting.pop());) {
    if (seen.has(file) || !/\.m?ts$/.test(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf8").replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const [part, use] of Object.entries(USES)) if (use.test(code)) uses.add(part);
    for (const [, names] of code.matchAll(TAKEN))
      for (const name of names.split(","))
        for (const [part, use] of Object.entries(USES))
          if (use.test(`.${name.trim().split(":")[0]}(`)) uses.add(part);
    for (const [, path] of code.matchAll(/(?:from|import|import\(|URL\()\s*"([^"]+)"/g)) {
      const next = find(file, path);
      if (next) waiting.push(next);
    }
  }
  if (uses.has("town")) uses.delete("land"); // comes with it
  return Object.keys(USES).filter((part) => uses.has(part));
}

export function check() {
  const wrong = [];
  for (const app of readdirSync(join(root, "apps")).toSorted()) {
    const main = join(root, "apps", app, "src/main.ts");
    if (!existsSync(main)) continue;
    const code = readFileSync(main, "utf8");
    if (!/\b(runGame|createEngine)\(/.test(code)) continue;
    const used = partsOf(main);
    const found = /\bparts: \[([^\]]*)\]/.exec(code);
    const said = found && (found[1].match(/\w+/g) ?? []);
    const list = `parts: [${used.map((p) => `"${p}"`).join(", ")}]`;
    const same = said !== null && said.toSorted().join() === used.toSorted().join();
    console.log(`${same ? "ok   " : "WRONG"} ${app}: ${list}`);
    if (!same) wrong.push(app);
  }
  return wrong;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wrong = check();
  if (wrong.length > 0) {
    console.error(`Set the lists above in main.ts of: ${wrong.join(", ")}`);
    process.exit(1);
  }
}
