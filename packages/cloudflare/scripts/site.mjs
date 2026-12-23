// Takes the built page and game out of the server's image into dist/web. One build makes both, so the
// game and the server always speak the same protocol version, and no Rust is needed here.
import { execFileSync } from "node:child_process";
import { copyFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const here = dirname(import.meta.dirname);
const root = join(here, "../..");
const dist = join(here, "dist");
const docker = process.env.WRANGLER_DOCKER_BIN || "docker";

rmSync(dist, { recursive: true, force: true });
const file = join(root, "crates/server/Dockerfile");
const args = [
  "build",
  "--platform",
  "linux/amd64",
  "-f",
  file,
  "--output",
  `type=local,dest=${dist}`,
];
execFileSync(docker, [...args, root], { stdio: "inherit" });
for (const name of ["_headers", ".assetsignore"])
  copyFileSync(join(here, name), join(dist, "web", name));
