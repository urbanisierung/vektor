import { expect, test } from "vite-plus/test";
import { bare } from "./bare";
import { createPilot } from "./pilot";
import { ROUTES } from "./routes";

const LOUD = true;
for (const [name, route] of Object.entries(ROUTES))
  test.concurrent(`played to the end: ${name}`, async () => {
    const host = await bare(LOUD);
    const pilot = createPilot(host, host.nav);
    for (const part of Array.isArray(route) ? route : [route]) await part(pilot);
    expect(host.busy()).toBe(false);
  }, 900_000);
