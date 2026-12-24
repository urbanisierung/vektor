import { CommandKind, Flag, Hour } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { WHERE } from "../story/where";
import { bare } from "./bare";
import { createPilot } from "./pilot";

test("everybody and everything to read outdoors can be walked to from home", async () => {
  const host = await bare();
  const lost: string[] = [];
  for (const [name, spot] of Object.entries(WHERE)) {
    if ("y" in spot) continue;
    host.start(spot.place);
    for (let t = 0; t < 3; t++) host.valley.command(CommandKind.setFlag, Flag.TOOLS + t);
    const pilot = createPilot(host, host.nav);
    try {
      await pilot.walk(spot.at[0], spot.at[1], 2);
    } catch (e) {
      lost.push(`${name}: ${(e as Error).message}`);
    }
  }
  void Hour;
  expect(lost).toEqual([]);
}, 600_000);
