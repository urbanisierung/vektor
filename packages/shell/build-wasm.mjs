// Compiles crates/<name>-wasm to dist/sim.wasm of the calling package: `buildWasm("tag")`.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export function buildWasm(name) {
  const root = resolve(import.meta.dirname, "../..");
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
  const target = "wasm32-unknown-unknown";
  run("rustup", "target", "add", target);
  run("cargo", "build", "--release", "--locked", "--target", target, "-p", `${name}-wasm`);
  const out = join(root, `packages/${name}-wasm/dist`);
  mkdirSync(out, { recursive: true });
  copyFileSync(join(root, `target/${target}/release/${name}_wasm.wasm`), join(out, "sim.wasm"));
  console.log(`sim.wasm: ${(statSync(join(out, "sim.wasm")).size / 1024).toFixed(1)} KiB`);
}
