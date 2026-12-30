// Compiles crates/physics to dist/physics.wasm. Every browser with WebGPU has SIMD, so it is used; it computes the
// same bits. A target folder of its own: with other flags the games' modules would be compiled again each time.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";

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

// What is in it goes to every player, and its licences ask for their text to go along: a game ships this file.
const ask = (...args) =>
  execFileSync("cargo", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const only = ["--target", target, "-p", "physics", "-e", "normal,no-proc-macro"];
const names = ask("tree", "--locked", ...only, "--prefix", "none", "--format", "{p}");
const inside = new Set(names.split("\n").map((line) => line.split(" ").slice(0, 2).join(" ")));
const { packages } = JSON.parse(ask("metadata", "--locked", "--format-version", "1"));
// The same text once, under all the names that it is for.
const texts = new Map();
for (const { name, version, license, source, manifest_path: at } of packages) {
  if (!source || !inside.has(`${name} v${version}`)) continue;
  const files = readdirSync(dirname(at)).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f));
  // Rapier and its relatives have no file of their own: the Apache License, as others bring it.
  if (files.length === 0)
    texts.set("", [...(texts.get("") ?? []), `${name} ${version} (${license})`]);
  for (const file of files) {
    const text = readFileSync(join(dirname(at), file), "utf8").trim();
    texts.set(text, [...(texts.get(text) ?? []), `${name} ${version} (${license})`]);
  }
}
const apache = [...texts.keys()].find(
  (t) => /Apache License\s+Version 2\.0/.test(t) && /APPENDIX/.test(t),
);
if (!apache) throw new Error("no crate brings the Apache License");
const bare = texts.get("") ?? [];
const odd = bare.filter((name) => !name.includes("Apache-2.0"));
if (odd.length > 0) throw new Error(`no licence text: ${odd.join(", ")}`);
texts.set(apache, [...bare, ...texts.get(apache)]);
texts.delete("");
const line = "=".repeat(80);
writeFileSync(
  join(out, "LICENSES.txt"),
  `physics.wasm contains Rapier (https://rapier.rs, Copyright Dimforge, Apache License 2.0), unchanged, and these libraries.
${[...texts].map(([text, who]) => `\n${line}\n${who.join("\n")}\n${line}\n\n${text}\n`).join("")}`,
);
