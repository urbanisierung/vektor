/** The city's life: traffic, parked cars, trees and boats around the camera, birds and steam. */
import type { Crowd, CrowdPatch, Engine } from "@vektor/engine";
import { COLUMNS, HALF, TILE } from "@vektor/newyork";
import type { Part } from "../game";
import { HERE } from "../places";
import type { Weather } from "../weather";
import { boatRecords, wakes } from "./boats";
import { windAt } from "../weather";
import { flocks } from "./birds";
import { cranes, createSteam } from "./places";
import { lifeOf } from "./lives";
import type { Records } from "./records";
import { buildShapes } from "./shapes";
import { leavesOn } from "./seasons";
import { LANES, things } from "./table";
import type { Delivery, Layer, Order } from "./worker";

/** Up to this distance from the camera to a tile's middle, each layer is loaded. */
const REACH: Readonly<Record<Layer, number>> = { traffic: 2600, major: 8600, trees: 3700 };
/** Of it on a phone: the records there take 7 MB instead of 15. */
const NEAR = 0.65;
const LAYERS = Object.keys(REACH) as Layer[];
const SLACK = 400;
const BUSY = 4;

interface Held {
  patch: CrowdPatch | null;
  state: "none" | "ordered" | "held";
}

/** `still`: tiles are loaded by `settle` alone, for the view it is called in. */
export function createLife(engine: Engine, weather: Weather, still: boolean) {
  const own = lifeOf(HERE.sim);
  const near = engine.context.quality.tier === "phone" ? NEAR : 1;
  const crowd: Crowd = engine.addCrowd({
    // Of the fewer things seen from near by, fewer are drawn.
    shapes: buildShapes(own?.looks.barges).map((s) => ({
      ...s,
      capacity: Math.ceil(s.capacity * near),
    })),
    things: things(leavesOn(weather.day), near, own?.looks),
    lanes: LANES,
  });
  const add = ({ data, min, max }: Records): CrowdPatch | null =>
    data.length ? crowd.add(data, min, max) : null;
  add(boatRecords(own?.waters));
  add(wakes(own?.waters));
  add(flocks(own?.flocks));
  add(cranes(own?.quays));
  const blown: [number, number] = [0, 0];
  // Only New York's streets steam.
  const steam = own ? null : createSteam(engine, () => windAt(weather, 15, blown));

  const held = Object.fromEntries(
    LAYERS.map((layer) => [
      layer,
      Array.from({ length: COLUMNS * COLUMNS }, (): Held => ({ patch: null, state: "none" })),
    ]),
  ) as Record<Layer, Held[]>;
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  let busy = 0;
  let frame = 0;

  worker.addEventListener("message", ({ data }: MessageEvent<Delivery>) => {
    busy--;
    if (data.error) return console.error(`life: ${data.error}`);
    const tile = held[data.layer][data.id]!;
    if (tile.state !== "ordered") return;
    tile.patch = add(data.records!);
    tile.state = "held";
  });

  /** Orders the nearest tile and layer that is missing, and drops the far ones. False: none missing. */
  const next = (): boolean => {
    const [x = 0, , z = 0] = engine.camera.position;
    let best = -1;
    let layer: Layer = "traffic";
    let nearest = Infinity;
    for (let id = 0; id < COLUMNS * COLUMNS; id++) {
      const column = id % COLUMNS;
      const dx = (column + 0.5) * TILE - HALF - x;
      const dz = ((id - column) / COLUMNS + 0.5) * TILE - HALF - z;
      const distance = Math.hypot(dx, dz);
      for (let l = 0; l < LAYERS.length; l++) {
        const name = LAYERS[l]!;
        const tile = held[name][id]!;
        // Where all traffic is shown, the large roads are part of it.
        const covered = name === "major" && held.traffic[id]!.state === "held";
        const wanted =
          !covered && distance < REACH[name] * near + (tile.state === "none" ? 0 : SLACK);
        if (tile.state !== "none" && !wanted) {
          tile.patch?.remove();
          tile.patch = null;
          tile.state = "none";
        }
        if (tile.state === "none" && wanted && distance < nearest) {
          nearest = distance;
          best = id;
          layer = name;
        }
      }
    }
    if (best < 0) return false;
    held[layer][best]!.state = "ordered";
    const column = best % COLUMNS;
    const order: Order = {
      id: best,
      layer,
      column,
      city: HERE.sim,
      row: (best - column) / COLUMNS,
      base: new URL(HERE.base, document.baseURI).href,
      packs: HERE.base !== "",
    };
    worker.postMessage(order, []);
    busy++;
    return true;
  };

  const fill = (): void => {
    for (let i = busy; i < BUSY; i++) if (!next()) break;
  };

  const part: Part = {
    update(dt, time) {
      steam?.update(dt, time);
      crowd.night = weather.lamps;
      // Looking through all tiles costs a little: not in every frame.
      if (!still && frame++ % 6 === 0) fill();
    },
  };
  return {
    ...part,
    /** For stills: loads all around the camera. */
    async settle(): Promise<void> {
      for (;;) {
        fill();
        if (busy === 0) return;
        await new Promise((done) => setTimeout(done, 20));
      }
    },
  };
}
