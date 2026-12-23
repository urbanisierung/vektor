import { Hero } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { bare } from "./bare";
import * as east from "./east";
import type { Route } from "./moves";
import { createPilot, LOUD } from "./pilot";
import { opening } from "./routes";

const { noon, midnight, tarn, road, lamps, sallow } = east;
const PARTS: Record<string, readonly Route[]> = {
  noon: [noon],
  midnight: [midnight],
  tarn: [tarn],
  road: [road],
  lamps: [lamps],
  sallow: [sallow],
  "one after another": [midnight, road, lamps, tarn, noon, sallow],
};
for (const [name, parts] of Object.entries(PARTS))
  test.concurrent(`east, after the opening: ${name}`, async () => {
    const host = await bare(LOUD > 0);
    const say = host.say;
    host.say = (what) => say(`${name}: ${what}`);
    const pilot = createPilot(host, host.nav);
    await opening(pilot);
    for (const part of parts) await part(pilot);
    pilot.host.say(
      `${(pilot.ticks / 3600).toFixed(1)} min, ${pilot.f[Hero.embers]} embers, ${pilot.falls} falls`,
    );
    expect(host.busy()).toBe(false);
  }, 900_000);
