// Compiles crates/<name>-wasm to dist/sim.wasm of the calling package: `buildWasm("tag")`.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const target = "wasm32-unknown-unknown";
/** Flags of their own need a target folder of their own, or every other build would start anew. */
const folder = "target/simd";
/**
 * One unit, linked as a whole, without names: 5 to 12 % less to download than the profile of the workspace, and a little
 * faster. Every browser with WebGPU has SIMD. The bits stay those of the server: the soak test of each module proves it.
 */
const env = {
  ...process.env,
  RUSTFLAGS: "-Ctarget-feature=+simd128",
  CARGO_PROFILE_RELEASE_LTO: "fat",
  CARGO_PROFILE_RELEASE_CODEGEN_UNITS: "1",
  CARGO_PROFILE_RELEASE_STRIP: "true",
};

/** Compiles `args` for the browser and copies `file` to `to`. */
export function compileWasm(args, file, to) {
  const root = resolve(import.meta.dirname, "../..");
  const run = (cmd, ...rest) => execFileSync(cmd, rest, { cwd: root, stdio: "inherit", env });
  run("rustup", "target", "add", target);
  const build = ["build", "--release", "--locked", "--target", target, "--target-dir", folder];
  run("cargo", ...build, ...args);
  mkdirSync(resolve(to, ".."), { recursive: true });
  copyFileSync(join(root, folder, target, "release", file), to);
  console.log(`${file}: ${(statSync(to).size / 1024).toFixed(1)} KiB`);
}

export function buildWasm(name) {
  const out = resolve(import.meta.dirname, `../${name}-wasm/dist/sim.wasm`);
  compileWasm(["-p", `${name}-wasm`], `${name}_wasm.wasm`, out);
}
