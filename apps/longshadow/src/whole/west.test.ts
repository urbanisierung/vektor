import { expect, test } from "vite-plus/test";
import { bare } from "./bare";
import { createPilot, LOUD } from "./pilot";
import type { Route } from "./moves";
import { opening } from "./routes";
import * as west from "./west";

const { six, dusk, wall, lampsWest, warning } = west;
const all: readonly Route[] = [...six, ...dusk, ...wall, lampsWest, ...warning];
const parts: Readonly<Record<string, Route | readonly Route[]>> = { ...west, all };
for (const [name, route] of Object.entries(parts))
  test.concurrent(`in the west: ${name}`, async () => {
    const host = await bare(LOUD > 0);
    const say = host.say;
    host.say = (what) => say(`${name}: ${what}`);
    const pilot = createPilot(host, host.nav);
    await opening(pilot);
    for (const part of [route].flat()) await part(pilot);
    expect(host.busy()).toBe(false);
    host.say(`done, ${(pilot.ticks / 3600).toFixed(1)} min, ${pilot.falls} falls`);
  }, 900_000);
