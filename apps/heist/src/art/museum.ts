/**
 * The museum after midnight: the building, what stands in it, its doors and lamps, and the air and
 * reflections they are seen through.
 */
import type { Engine, ReflectionProbe, Rgb } from "@vektor/engine";
import { portals, rooms } from "@vektor/heist-wasm";
import type { Sim } from "@vektor/shell";
import { createDoors } from "./doors";
import { furnish } from "./furniture";
import type { Kit, Part } from "./kit";
import { createLamps } from "./lamps";
import { buildShell, createPalette } from "./rooms";
import { buildSigns } from "./signs";

function probe(room: number, position: Rgb): ReflectionProbe {
  const { min, max } = rooms[room]!;
  return { position, min, max };
}

function atmosphere(engine: Engine): void {
  const { environment } = engine;
  environment.ambient = [0.026, 0.031, 0.046];
  environment.fogColor = [0.005, 0.007, 0.012];
  environment.fogDensity = 0.009;
  environment.exposure = 1.25;
  environment.rain = environment.wetness = 0;
  // Eight at most: the vault, the corridor and the mezzanine go without.
  engine.setReflectionProbes([
    probe(0, [1.5, 3, 7]),
    probe(1, [-12, 1.8, 5]),
    probe(2, [11, 1.8, 7]),
    probe(3, [-12, 2, -5.6]),
    probe(6, [-12, 6, 7]),
    probe(7, [15, 6, 3]),
    probe(8, [-12, 6, -6]),
    probe(9, [12, 6, -6]),
  ]);
  engine.setMirror({ height: 0, min: [-20, -15], max: [20, 15] });
}

export function createMuseum(kit: Kit, sim: Sim): Part {
  const palette = createPalette(kit);
  buildShell(kit, palette, sim);
  buildSigns(kit, palette);
  atmosphere(kit.engine);
  const parts = [
    furnish(kit, palette, sim),
    createDoors(kit, palette, kit.engine.setRooms(rooms, portals)),
    createLamps(kit, palette),
  ];
  return {
    update(frame) {
      for (let i = 0; i < parts.length; i++) parts[i]!.update(frame);
    },
  };
}
