// Puts each built game under its play/ path, where the page loads it when somebody presses play.
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GAMES } from "../src/lib/game.ts";

for (const { dir, path } of Object.values(GAMES)) {
  const from = fileURLToPath(new URL(`../../${dir}/dist`, import.meta.url));
  const to = fileURLToPath(new URL(`../public/${path}play`, import.meta.url));
  if (!existsSync(from)) {
    console.error(`The game is not built: pnpm --filter '@vektor/${dir}...' build`);
    process.exit(1);
  }
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}
