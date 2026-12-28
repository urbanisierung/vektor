/** Where every model stands: from the circuit's data to matrices. */
import type { Road } from "@vektor/formula-wasm";
import type { Ground } from "../part";
import { bowlsIn, shellsOf } from "./bowl";
import { groupsIn, heightAt } from "./ground";
import { mastsOf } from "./masts";
import { PADDOCK_LAYOUT } from "./models/paddock";
import { BAY, behindWall, outOf, sign, type Spot, spotAt, START_LIGHT, type Venue } from "./plan";

/** What the light panels at the marshal posts can show. */
export const FLAGS = ["yellow", "green", "red", "blue"] as const;

/** Spots per model. */
export type Places = Map<string, Spot[]>;

export function arrange(road: Road, ground: Ground, venue: Venue): Places {
  const places: Places = new Map();
  const put = (model: string, spot: Spot): void => {
    const list = places.get(model);
    if (list) list.push(spot);
    else places.set(model, [spot]);
  };
  const { pits } = venue;
  const out = sign(pits.side);

  for (const group of groupsIn(ground)) {
    const { kind } = group.tribune;
    const sails = venue.sails && kind === "main";
    const stand = `tribune-${sails ? "bare" : kind}`;
    for (let b = 0; b < group.bays; b++) {
      const [x, z] = outOf(group, (b + 0.5 - group.bays / 2) * BAY, 0);
      put(stand, { ...group, x, z });
      if (sails && b % 2) {
        const [px, pz] = outOf(group, (b - group.bays / 2) * BAY, 0);
        put("sail", { ...group, x: px, z: pz });
      }
      if (venue.tents && kind !== "open") put(`tent-${kind}`, { ...group, x, z });
    }
    for (const [side, name] of [
      [-1, "left"],
      [1, "right"],
    ] as const) {
      const [x, z] = outOf(group, (side * group.bays * BAY) / 2, 0);
      put(`${stand}-${name}`, { ...group, x, z });
    }
  }

  for (const mast of mastsOf(road, ground, venue)) put("light-mast", mast);

  // Garages: their origin is the middle of the doors.
  for (let i = 0; i < 10; i++)
    put(`garage-${i}`, spotAt(road, pits.first + i * pits.bay, out * pits.doors));
  if (pits.roof)
    for (let i = 0; i < 10; i++)
      put(`pits-${pits.roof}`, spotAt(road, pits.first + i * pits.bay, out * pits.doors));
  if (venue.tents)
    for (let i = 0; i < 10; i++)
      put("tent-pits", spotAt(road, pits.first + i * pits.bay, out * pits.doors));
  const last = pits.first + 9.5 * pits.bay;
  put("control-tower", spotAt(road, last, out * pits.doors));
  put("pits-end", spotAt(road, pits.first - 0.5 * pits.bay, out * pits.doors));
  for (let i = 0; i < 10; i++)
    put(`pit-stand-${i}`, spotAt(road, pits.first + i * pits.bay, out * (pits.lane - 3.95)));
  // Over the road, just after the line, seen by those who stand on the grid. Its origin is the road's middle; the front looks back at them.
  const gantry = spotAt(road, 14, 0.01);
  put("start-gantry", { ...gantry, yaw: gantry.yaw + Math.PI / 2 });

  const turned = { ...gantry, yaw: gantry.yaw + Math.PI / 2 };
  for (let i = 0; i < 5; i++) {
    const [x, z] = outOf(turned, START_LIGHT.x(i), 0);
    put("start-light", { ...turned, x, z, y: turned.y + START_LIGHT.y });
  }

  for (const { model, s, side, behind, turn } of venue.things) {
    const spot = behindWall(road, s, side, behind, turn);
    put(model, { ...spot, y: heightAt(ground, spot.x, spot.z) });
  }
  for (const [model, x, z, yaw] of venue.placed ?? [])
    put(model, { x, z, yaw, y: heightAt(ground, x, z) });
  for (const bowl of bowlsIn(ground)) for (const spot of shellsOf(bowl)) put("shell", spot);
  const planes = venue.runway ? [[...venue.runway.at, 0] as const, ...venue.runway.parked] : [];
  // The first one flies, see planes.ts.
  for (const [x, z, bearing] of planes)
    put("airliner", { x, y: heightAt(ground, x, z), z, yaw: (-bearing * Math.PI) / 180 });
  venue.posts.forEach(([s, side], i) => {
    const spot = behindWall(road, s, side, 1.2);
    put("marshal-post", spot);
    put(`post-number-${i + 1}`, spot);
    // One picture of light per flag; signals.ts shows the one that holds.
    for (const flag of FLAGS) put(`panel-${flag}`, spot);
  });
  for (const { s, model } of venue.bridges) {
    const spot = spotAt(road, s, 0.01);
    put(model, { ...spot, yaw: spot.yaw + Math.PI / 2 });
  }
  // Boards stand in a row, 5 m each, a little turned to the cars that come.
  for (const { from, to, side, brand } of venue.boards)
    for (let s = from; s < to; s += 5.1)
      put(`board-${brand}`, behindWall(road, s, side, 1, sign(side) * 0.12));
  const pad = behindWall(road, venue.helipad.s, venue.helipad.side, venue.helipad.behind);
  const waiting = { ...pad, y: heightAt(ground, pad.x, pad.z) };
  put("helipad", waiting);
  // The first one stays there; helicopter.ts flies the second.
  put("helicopter", { ...waiting, y: waiting.y + 0.04, yaw: pad.yaw + 0.6 });
  put("helicopter", waiting);
  const middle = spotAt(road, pits.first + 4.5 * pits.bay, out * pits.doors);
  const narrow = pits.back < 90;
  for (const { model, right, back, turn } of PADDOCK_LAYOUT) {
    // The paved ground has the road's slope along it and none across: outOf's right runs with s or against it.
    const s = pits.first + 4.5 * pits.bay + out * right;
    // Where the hill falls behind the pits there is room only for what the teams fetch by hand.
    if (narrow && (back + 6 > pits.back - pits.doors || s < pits.from + 8 || s > pits.to - 8))
      continue;
    const [x, z] = outOf(middle, right, back);
    const y = spotAt(road, s, out * (pits.lane - 4)).y;
    put(model, { x, y, z, yaw: middle.yaw + turn });
  }
  return places;
}

export function matrixOf({ x, y, z, yaw }: Spot, out: Float32Array, at: number): void {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  out.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1], at);
}
