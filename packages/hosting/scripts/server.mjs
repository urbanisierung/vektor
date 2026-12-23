import { readFileSync } from "node:fs";
import { join } from "node:path";

export const root = join(import.meta.dirname, "../../..");

/** The game server's address, from the app name in fly.toml. */
export function gameServer() {
  const app = /^app = "([a-z0-9-]+)"$/m.exec(readFileSync(join(root, "fly.toml"), "utf8"))?.[1];
  if (!app) throw new Error("no app name in fly.toml");
  return `wss://${app}.fly.dev/ws`;
}
