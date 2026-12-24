import { expect, test } from "vite-plus/test";
import { bare } from "./bare";
import { createPilot, LONG, LOUD } from "./pilot";
import { ROUTES } from "./routes";

const QUICK = ["short", "half"];
for (const [name, route] of Object.entries(ROUTES))
  test.runIf(LONG || QUICK.includes(name)).concurrent(
    `played to the end: ${name}`,
    async () => {
      const host = await bare(LOUD > 0);
      const pilot = createPilot(host, host.nav);
      for (const part of Array.isArray(route) ? route : [route]) await part(pilot);
      expect(host.busy()).toBe(false);
    },
    900_000,
  );
