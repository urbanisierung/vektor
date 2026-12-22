// Compiles crates/sim-wasm to dist/sim.wasm. Plain cargo: the module has no generated glue.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
const target = "wasm32-unknown-unknown";

run("rustup", "target", "add", target);
run("cargo", "build", "--release", "--locked", "--target", target, "-p", "sim-wasm");

const out = fileURLToPath(new URL("dist/", import.meta.url));
mkdirSync(out, { recursive: true });
copyFileSync(`${root}target/${target}/release/sim_wasm.wasm`, `${out}sim.wasm`);
console.log(`sim.wasm: ${(statSync(`${out}sim.wasm`).size / 1024).toFixed(1)} KiB`);
