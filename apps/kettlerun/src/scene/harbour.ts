/** The harbour on a rainy night: granite that mirrors the lanterns, ships with lit portholes, a lighthouse in the haze. */
import { breathe } from "@vektor/shell";
import type { MeshData } from "@vektor/engine";
import type { Level } from "../core/level";
import { type Kit, Model } from "../look/kit";
import { dice } from "../look/noise";
import { afloat, buoys } from "./harbour/afloat";
import { grating, kegs } from "./harbour/break";
import { gantry, loose, stack, stretched } from "./harbour/cargo";
import { galley } from "./harbour/galley";
import { buildLight } from "./harbour/light";
import {
  BACK,
  coil,
  createPalette,
  DECKS,
  FOOT,
  type Palette,
  SEA,
  slab,
  slack,
  stumps,
} from "./harbour/plan";
import { bollard, isHung, jetty, pile, quay, slip } from "./harbour/quay";
import { deck, Lines, type Moored, rigging, vessel } from "./harbour/ships";
import { crane, town } from "./harbour/town";
import type { Theme } from "./types";

const water = (x0: number, x1: number, z0: number, z1: number): MeshData => ({
  vertices: new Float32Array(
    [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ].flatMap(([x, z]) => [x!, SEA, z!, 0, 1, 0, 0.012, 0.01]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

const MOORED: readonly Moored[] = [
  { x: 2, z: -44, long: 46, kind: "schooner", hull: "bottle" },
  { x: 62, z: -58, long: 62, kind: "steamer", hull: "tar" },
  { x: 118, z: -46, long: 50, kind: "ship", hull: "blue" },
  { x: 176, z: -56, long: 44, kind: "schooner", hull: "oxblood" },
  { x: 226, z: -60, long: 60, kind: "steamer", hull: "tar" },
  { x: 292, z: -52, long: 56, kind: "ship", hull: "bottle" },
];

/** Between back edge and way: what waits to be loaded. */
function clutter(at: (x: number) => Model, p: Palette, level: Level): void {
  const r = dice(19);
  for (const s of level.solids) {
    if (s.stuff !== "quay") continue;
    const top = s.y + s.h;
    const aboard = DECKS.has(s.x);
    for (let x = s.x + 2.4; x < s.x + s.w - 2.4; x += r(4.4, 7.4)) {
      const m = at(x);
      const kind = r();
      if (stumps(s).some((l) => l > x - 1.5 && l < x + (kind < 0.3 ? 3.4 : 1.5))) continue;
      const busy = level.candles.some(([c, y]) => y === top && Math.abs(c - x) < 2);
      if (Math.abs(x - level.goal[0]) < 5 && top === level.goal[1]) continue;
      if (kind < 0.42) {
        const w = r(1.5, 2.3);
        loose(m, p, x, top, BACK + (aboard ? 1.7 : 1.2), w, Math.floor(r(0, 90)));
        if (kind < 0.22)
          loose(
            m,
            p,
            x + 0.2,
            top + w * 0.86,
            BACK + (aboard ? 1.7 : 1.2),
            w * 0.8,
            Math.floor(r(0, 90)),
          );
        if (kind < 0.3)
          loose(
            m,
            p,
            x + w * 1.05,
            top,
            BACK + (aboard ? 1.9 : 1.5),
            w * 0.85,
            Math.floor(r(0, 90)),
          );
      } else if (kind < 0.78 && !busy && !aboard) {
        bollard(m, p, x, top, BACK + 2.2);
        slack(
          m,
          p.rope,
          [x, top + 0.4, BACK + 1.9],
          [x + r(-3, 3), SEA + 0.2, BACK - 9],
          0.6,
          0.07,
        );
      } else coil(m, p, [x, top, BACK + 2.1], 0.5, 4);
    }
  }
  // Tea, home at last.
  const [gx, gy] = level.goal;
  const m = at(gx);
  for (const [x, w, y, seed] of [
    [gx + 4.2, 2.5, 0, 3],
    [gx + 6.7, 2.2, 0, 0],
    [gx + 5.2, 1.9, 2.15, 6],
    [gx - 4.4, 2.3, 0, 9],
    [gx - 4.1, 1.7, 1.98, 12],
  ] as const)
    loose(m, p, x, gy + y, BACK + 1.8, w, seed);
}

export const harbour: Theme = {
  // Drawn by `afloat`, which can tilt them.
  carrier: () => new Model(),
  parts: { springs: afloat, pads: buoys, pots: kegs, gates: grating, stove: galley },
  async build(kit: Kit, level) {
    const p = createPalette(kit);
    // In pieces along the way, so that what is out of the picture costs nothing.
    const models: Model[] = [];
    const at = (x: number): Model =>
      (models[Math.max(0, Math.floor((x + 12) / 36))] ??= new Model());
    level.solids.forEach((s, i) => {
      const m = at(s.x);
      if (s.stuff === "cargo") stack(m, p, s, i);
      else if (DECKS.has(s.x)) deck(m, p, s.x, s.x + s.w, s.y + s.h, i);
      else quay(m, p, s.x, s.x + s.w, s.y + s.h, i);
    });
    level.ramps.forEach((r, i) => slip(at(r.x), p, r, i + 50));
    level.ledges.forEach((l, i) => {
      if (l.stuff === "jetty") jetty(at(l.x), p, l, i, isHung(level, l));
      else stretched(at(l.x), p, l, level, i);
    });
    for (const g of level.gates) {
      const over = level.solids.find((s) => s.y >= g.y + g.h && g.x > s.x && g.x < s.x + s.w);
      if (over) gantry(at(over.x), p, over, g.y);
    }
    await breathe();
    clutter(at, p, level);
    await breathe();
    // Piles near the eye in the gaps, out of focus.
    const near = new Model();
    for (const x of [27.5, 45, 83.6, 98, 134, 148.6, 188.4, 201.6, 232]) {
      pile(near, p, x, 4.4, 1.25 + 0.2 * Math.sin(x), 0.3);
      pile(near, p, x + 0.8, 4.1, 0.85 + 0.2 * Math.cos(x), 0.27);
    }
    kit.place(near);
    for (const m of models) {
      if (m) await kit.settle(m);
    }

    const lines = new Lines(0.045);
    const home = new Model();
    rigging(home, lines, p, level.goal[0] + 8.5, level.goal[1]);
    kit.place(home);
    for (const [i, ship] of MOORED.entries()) {
      await breathe();
      vessel(kit, p, ship, i * 7 + 3);
    }
    await breathe();
    const cranes = new Model();
    for (const [x, y, z, tall, way] of [
      [80, 1.6, -24, 36, -1],
      [131, 1.6, -29, 38, 1],
      [230, 1.6, -27, 40, 1],
      [34, 1.4, -82, 38, 1],
      [186, 1.4, -84, 40, -1],
      [250, 1.4, -80, 38, 1],
      [104, 1.4, -84, 38, -1],
    ] as const) {
      crane(cranes, lines, p, [x, y, z], tall, way);
      // Those near us have a pier of their own.
      if (z < -40) continue;
      const w = tall * 0.16;
      slab(cranes, p.granite[1]!, [x - w, x + w], [FOOT, y], [z - w * 0.8, z + w * 0.8], 0.06);
    }
    kit.place(cranes, false);
    await breathe();
    lines.place(kit);
    await breathe();
    const lamps = town(kit, p, -130, 400);
    await breathe();
    // The engine draws water only over land: the bed of the basin, out of sight.
    const side = 65;
    kit.engine.setTerrain({
      side,
      spacing: 15,
      min: [-330, -700],
      heights: new Float32Array(side * side).fill(SEA - 9),
      cover: new Uint8Array(side * side),
      halved: true,
      layers: [kit.stuff.of("own_granite", 0x1c2422)],
    });
    kit.engine.addWater({
      mesh: water(-320, 600, -330, 40),
      kind: "still",
      clarity: [0.16, 0.26, 0.25],
    });
    const light = buildLight(kit, level, p, lamps, MOORED);
    return {
      update(_dt, time, x, y) {
        light(time, x, y);
      },
    };
  },
};
