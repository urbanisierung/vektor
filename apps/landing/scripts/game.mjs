// Puts each built game under its play/ path, where the page loads it when somebody presses play.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GAMES } from "../src/lib/game.ts";
import { ICONS, injectHome, manifest } from "../src/lib/phone.ts";

for (const [game, { name, dir, path }] of Object.entries(GAMES)) {
  const from = fileURLToPath(new URL(`../../${dir}/dist`, import.meta.url));
  const to = fileURLToPath(new URL(`../public/${path}play`, import.meta.url));
  if (!existsSync(from)) {
    console.error(`The game is not built: pnpm --filter '@vektor/${dir}...' build`);
    process.exit(1);
  }
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });

  // For the home screen: a manifest, icons and Apple's tags.
  writeFileSync(`${to}/manifest.webmanifest`, JSON.stringify(manifest(game, name)));
  for (const side of ICONS) {
    const icon = new URL(`../src/icons/${game}-${side}.png`, import.meta.url);
    cpSync(fileURLToPath(icon), `${to}/icon-${side}.png`);
  }
  const page = `${to}/index.html`;
  writeFileSync(page, injectHome(readFileSync(page, "utf8"), name));
}
