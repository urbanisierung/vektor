// Compiles crates/physics to dist/physics.wasm. Every browser with WebGPU has SIMD, so it is used; it computes the
// same bits. A target folder of its own: with other flags the games' modules would be compiled again each time.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const target = "wasm32-unknown-unknown";
const env = {
  ...process.env,
  RUSTFLAGS: "-Ctarget-feature=+simd128",
  CARGO_PROFILE_RELEASE_LTO: "fat",
  CARGO_PROFILE_RELEASE_CODEGEN_UNITS: "1",
  CARGO_PROFILE_RELEASE_STRIP: "true",
};
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit", env });
run("rustup", "target", "add", target);
const own = "target/simd";
const build = ["build", "--release", "--locked", "--lib", "-p", "physics"];
run("cargo", ...build, "--target", target, "--target-dir", own);
const out = join(import.meta.dirname, "dist");
mkdirSync(out, { recursive: true });
copyFileSync(join(root, own, target, "release/physics.wasm"), join(out, "physics.wasm"));
console.log(`physics.wasm: ${(statSync(join(out, "physics.wasm")).size / 1024).toFixed(1)} KiB`);
