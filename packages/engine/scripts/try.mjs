// Tries the package as a stranger gets it: packs it, installs it with npm into an empty project outside the repository,
// checks the types of all code in the README and the guides, builds it with Vite and runs it in headless Chromium.
//   pnpm --filter vektor-engine try [out/]      pictures go to out/, default: the project
// Needs the network. TYPESCRIPT=6 tries another version, PICTURES=0 leaves out the browser (and Playwright, which is
// not a dependency of this repository; PLAYWRIGHT is its path if it lies elsewhere). ONLY=light runs one page.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const project = mkdtempSync(join(tmpdir(), "vektor-try-"));
const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? project);
const run = (command, args, cwd = project) =>
  execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const step = (text) => console.log(`- ${text}`);

run("pnpm", ["run", "build"], root);
run("pnpm", ["pack", "--pack-destination", project], root);
const tarball = readdirSync(project).find((name) => name.endsWith(".tgz"));
step(`packed ${tarball}`);
for (const [tool, ...args] of [
  ["publint", "--strict", join(project, tarball)],
  ["attw", "--profile", "esm-only", join(project, tarball)],
])
  run("pnpm", ["exec", tool, ...args], root);
step("publint and attw have no complaint");

/** The fenced blocks of a file in one language. */
const blocks = (file, language) =>
  [...readFileSync(join(root, file), "utf8").matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)]
    .filter(([, found]) => found === language)
    .map(([, , code]) => code);

const write = (name, text) => {
  mkdirSync(resolve(project, name, ".."), { recursive: true });
  writeFileSync(join(project, name), text);
};
write("package.json", JSON.stringify({ name: "stranger", private: true, type: "module" }));
write(
  "tsconfig.json",
  JSON.stringify({
    compilerOptions: {
      target: "ES2023",
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "bundler",
      types: [],
      strict: true,
      noEmit: true,
    },
    include: ["*.ts", "blocks"],
  }),
);

// The README's first scene is a project of its own. Every other block may use `engine` and `canvas`, and runs in a page
// for its file, except those that make an engine or a loop themselves: they are only checked.
const [first, ...rest] = blocks("README.md", "ts");
write("index.html", blocks("README.md", "html")[0]);
write("main.ts", first);
write(
  "globals.d.ts",
  `declare const engine: import("vektor-engine").Engine;\ndeclare const canvas: HTMLCanvasElement;\n`,
);
rest.forEach((code, i) => write(`blocks/readme-${i}.ts`, `${code}\nexport {};\n`));
const pages = ["index"];
for (const file of readdirSync(join(root, "docs"))) {
  const name = file.replace(".md", "");
  const runs = blocks(`docs/${file}`, "ts").flatMap((code, i) => {
    const path = `blocks/${name}-${i}.ts`;
    write(path, `${code}\nexport {};\n`);
    return /createEngine\(|startLoop\(|dataset\.ready/.test(code) ? [] : [path];
  });
  if (runs.length === 0) continue;
  pages.push(name);
  write(`${name}.html`, blocks("README.md", "html")[0].replace("/main.ts", `/${name}.ts`));
  write(
    `${name}.ts`,
    `import { createEngine } from "vektor-engine";
import { startLoop } from "vektor-engine/loop";
import { box, plane } from "vektor-engine/meshes";
const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const engine = await createEngine({ canvas, quality: { tier: "medium" } });
Object.assign(globalThis, { canvas, engine });
engine.environment.sun = { direction: [0.48, 0.6, 0.64], color: [3, 2.8, 2.5] };
engine.environment.sky = 3.2;
engine.camera.position.set([0, 2, 6]);
const transforms = engine.createTransforms(1);
transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
const material = engine.addMaterial({ baseColor: [0.4, 0.4, 0.4] });
const instances = new Uint32Array([0]);
if (${name !== "outdoors"})
  engine.addBatch({ mesh: engine.addMesh(plane(60, 60)), material, transforms, instances });
engine.addBatch({ mesh: engine.addMesh(box(1, 2, 1)), material, transforms, instances });
${runs.map((path) => `await import("./${path.replace(".ts", "")}");`).join("\n")}
startLoop(engine, canvas, () => {}, { adaptive: false });
`,
  );
}
write(
  "vite.config.mjs",
  `import { defineConfig } from "vite";
export default defineConfig({ build: { target: "es2023", rollupOptions: { input: ${JSON.stringify(pages.map((p) => `${p}.html`))} } } });\n`,
);

const typescript = `typescript@${process.env.TYPESCRIPT ?? "latest"}`;
run("npm", ["install", "--no-audit", "--no-fund", `./${tarball}`, "vite", typescript]);
step(`installed with npm, ${typescript}`);
try {
  run("npx", ["tsc"]);
} catch (error) {
  console.error(error.stdout);
  process.exit(1);
}
step("the types of all examples are right");
run("npx", ["vite", "build", "--logLevel", "warn"]);
step("built with Vite");
if (process.env.PICTURES === "0") process.exit(0);

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const { preview } = await import(
  createRequire(join(project, "package.json"))
    .resolve("vite")
    .replace("index.cjs", "dist/node/index.js")
);
mkdirSync(out, { recursive: true });
const server = await preview({ root: project, preview: { port: 0 } });
const browser = await chromium.launch({
  // This exact set, see docs/testing.md.
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
let failed = false;
const waiting = pages.filter((p) => !process.env.ONLY || p === process.env.ONLY);
const look = async (name) => {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // Counts the pictures that the page has sent to the GPU.
  await page.addInitScript(() => {
    globalThis.shown = 0;
    const configure = GPUCanvasContext.prototype.getCurrentTexture;
    GPUCanvasContext.prototype.getCurrentTexture = function () {
      globalThis.shown++;
      return configure.call(this);
    };
  });
  const began = performance.now();
  await page.goto(`${server.resolvedUrls.local[0]}${name}.html`);
  await page
    .waitForFunction(() => globalThis.shown > 7, null, { timeout: 600_000, polling: 200 })
    .catch((e) => errors.push(String(e)));
  await page.screenshot({ path: join(out, `${name}.png`), timeout: 300_000 });
  await page.close();
  if (errors.length > 0) {
    failed = true;
    console.error(`${name}: ${errors.slice(0, 5).join("\n")}`);
  } else {
    const seconds = Math.round((performance.now() - began) / 1000);
    step(`${name} runs, ${seconds} s: ${join(out, `${name}.png`)}`);
  }
};
// Two at a time: drawing in software keeps all processors busy.
await Promise.all(
  [0, 1].map(async () => {
    for (let name; (name = waiting.shift());) await look(name);
  }),
);
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
