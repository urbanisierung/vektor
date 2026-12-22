// Puts the built game under /play/, where the page loads it when somebody presses a play button.
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../../client/dist", import.meta.url));
const to = fileURLToPath(new URL("../public/play", import.meta.url));
if (!existsSync(from)) {
  console.error("The game is not built: pnpm --filter '@vektor/client...' build");
  process.exit(1);
}
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
