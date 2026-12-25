// Builds the page and the games into dist/, for a server on another host.
// GAME_SERVER=ws://localhost:8080/ws replaces the address from fly.toml; GAME_SERVER=none builds a page
// that offers solo play only.
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gameServer, root } from "./server.mjs";

const here = join(import.meta.dirname, "..");
const dist = join(here, "dist");
const given = process.env.GAME_SERVER || gameServer();
const env = { ...process.env, PUBLIC_GAME_SERVER: given === "none" ? "" : given };
console.log(`game server: ${given}`);
// Each game's build adds it if it is missing. They run side by side and would get in each other's way.
execFileSync("rustup", ["target", "add", "wasm32-unknown-unknown"], {
  cwd: root,
  stdio: "inherit",
});
execFileSync("pnpm", ["--filter", "@vektor/landing...", "run", "build"], {
  cwd: root,
  env,
  stdio: "inherit",
});
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, "apps/landing/dist"), dist, { recursive: true });
// Without a 404.html Pages answers every unknown address with the start page.
for (const file of ["_headers", "404.html"]) copyFileSync(join(here, file), join(dist, file));
// The games know the server without being told in the address, so that a link into a private room is short.
if (env.PUBLIC_GAME_SERVER) {
  const meta = `<head><meta name="game-server" content="${env.PUBLIC_GAME_SERVER}">`;
  for (const game of ["", "tag/", "heist/"]) {
    const file = join(dist, `${game}play/index.html`);
    const html = readFileSync(file, "utf8");
    if (!html.includes("<head>")) throw new Error(`${file} has no <head>`);
    writeFileSync(file, html.replace("<head>", meta));
  }
}
