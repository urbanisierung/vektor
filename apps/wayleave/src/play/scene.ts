/** What the sound hears of the city: the chunks around the place looked at, and the tools as they act. */
import { Building, CHUNK, CHUNKS, type City, Fault, WORLD, Zone } from "@vektor/wayleave-wasm";
import type { Kind, Scene } from "../sound/sound";

/** Place in `ITEMS` plus one, as the building tables have it. */
const PARK = 3;

const chunkAlong = (v: number): number =>
  Math.min(CHUNKS - 1, Math.max(0, Math.floor((v + WORLD) / CHUNK)));

/** `height`: the camera's distance, metres. */
export function sceneOf(city: City, x: number, z: number, height: number, rain: number): Scene {
  let [people, works, parks, all] = [0, 0, 0, 0];
  const [cx, cz] = [chunkAlong(x), chunkAlong(z)];
  for (let j = Math.max(0, cz - 1); j <= Math.min(CHUNKS - 1, cz + 1); j++) {
    for (let i = Math.max(0, cx - 1); i <= Math.min(CHUNKS - 1, cx + 1); i++) {
      const { words } = city.buildings(j * CHUNKS + i);
      for (let o = 0; o + Building.words <= words.length; o += Building.words) {
        const size = words[o + Building.size]!;
        all++;
        people += words[o + Building.people]! & 0xffff;
        if (size >>> 24 === Zone.industry) works++;
        if (((size >> 16) & 255) === PARK) parks++;
      }
    }
  }
  let wet = 0;
  for (const [dx, dz] of [
    [0, 0],
    [150, 0],
    [-150, 0],
    [0, 150],
    [0, -150],
  ] as const) {
    if (city.height(x + dx, z + dz) <= 0.5) wet++;
  }
  return {
    height,
    people,
    industry: Math.min(1, works / 20),
    green: Math.min(1, Math.max(0, 1 - all / 120) + parks / 4),
    water: wet / 5,
    traffic: Math.min(1, people / 2000),
    night: 0,
    rain,
  };
}

const BUILT: Partial<Record<string, Kind>> = {
  road: "road",
  zone: "zone",
  place: "build",
  remove: "remove",
};

/** Wraps `city.act`, so that every tool sounds, wherever it is called from. */
export function heard(city: City, play: (kind: Kind) => void): void {
  const act = city.act;
  city.act = (command) => {
    const fault = act(command);
    const kind = BUILT[command.do];
    // A brush dragged over what is zoned already is no mistake.
    if (kind && !(command.do === "zone" && fault === Fault.nothing)) {
      play(fault === Fault.none ? kind : "refuse");
    }
    return fault;
  };
}
