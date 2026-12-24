/**
 * Street lamps: posts along all roads, a glow at every head that draws the city from high up, and real pools of
 * light for those nearest to where the player looks.
 */
import { type CrowdPatch, isLean, LIGHT_FLOATS, MAX_LIGHTS, type Rgb } from "@vektor/engine";
import { Stat } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import { glowMesh, type Lamp, LAMP_STYLE, placeLamps, postMesh } from "./lamps_place";
import type { Living } from "./part";

/** `CROWD_RECORD_FLOATS` of the engine. */
const RECORD = 8;
/** `sky.lamps` over which the groups come on, one after another through the dusk. */
const ON = [0.2, 0.38, 0.56, 0.74];
/** By `like` of `LAMP_STYLE`, sRGB: warm in the streets, whiter on avenues, sodium on the highway. */
const TINTS: readonly Rgb[] = [
  [1, 0.72, 0.4],
  [1, 0.85, 0.62],
  [1, 0.6, 0.22],
];
/** How large a glow is, by `like`. */
const BRIGHT = [2.2, 3.2, 3];
/** Candela of a pool's light, and its reach in metres. */
const POWER = 32;
const RANGE = 24;
/** Metres from the camera to where it looks: the pools fade between these. */
const NEAR = 450;
const FAR = 750;
/** Metres of the rings by which the nearest lamps are picked. */
const RING = 8;
const RINGS = 160;

const box = (lamps: readonly Lamp[]): [Rgb, Rgb] => {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const l of lamps) {
    min[0] = Math.min(min[0], l.x - 4);
    min[1] = Math.min(min[1], l.y);
    min[2] = Math.min(min[2], l.z - 4);
    max[0] = Math.max(max[0], l.x + 4);
    max[1] = Math.max(max[1], l.hy + 1);
    max[2] = Math.max(max[2], l.z + 4);
  }
  return [min, max];
};

/** Which ring around a place a lamp's head is in. */
const ringOf = (l: Lamp, x: number, z: number): number =>
  Math.floor(Math.sqrt((l.hx - x) ** 2 + (l.hz - z) ** 2) / RING);

export function createLamps({ engine, city }: Setup, sky: Sky): Living {
  const lean = isLean(engine.context.quality.tier);
  const most = lean ? 4096 : 16384;
  const pools = lean ? 32 : 96;
  const crowd = engine.addCrowd({
    shapes: [
      { ...postMesh(), capacity: most / 2 },
      { ...glowMesh(), capacity: most, form: "lamp" },
    ],
    things: [
      { levels: [{ shape: 0, to: lean ? 450 : 900 }], tints: [[1, 1, 1]] },
      ...TINTS.map((tint) => ({ levels: [{ shape: 1, to: 9500 }], tints: [tint] })),
    ],
    // Nothing drives here, but the engine cannot bind an empty table.
    lanes: [{ speed: 0, gap: 1, density: 0, stop: 0, things: [{ thing: 0, share: 1 }] }],
  });

  const patches: CrowdPatch[] = [];
  const glows: (CrowdPatch | null)[] = ON.map(() => null);
  let lamps: Lamp[] = [];
  let version = -1;

  /** Records of standing things: one per lamp. */
  const add = (
    list: readonly Lamp[],
    write: (data: Float32Array, at: number, l: Lamp) => number,
  ): CrowdPatch | null => {
    if (!list.length) return null;
    const data = new Float32Array(list.length * RECORD);
    const bits = new Uint32Array(data.buffer);
    for (let i = 0; i < list.length; i++) {
      const id = write(data, i * RECORD, list[i]!);
      bits[i * RECORD + 7] = ((id << 16) | (1 << 24)) >>> 0;
    }
    const patch = crowd.add(data, ...box(list));
    patches.push(patch);
    return patch;
  };

  const build = (): void => {
    for (const patch of patches) patch.remove();
    patches.length = 0;
    // A copy: asking for a height ends the answer's life.
    lamps = placeLamps(city.roads().words.slice(), city.height);
    add(lamps, (data, at, l) => {
      data.set([l.x, l.y, l.z, l.seed, l.heading, LAMP_STYLE[l.kind]!.scale], at);
      return 0;
    });
    for (let g = 0; g < ON.length; g++) {
      const group = lamps.filter(
        (l) => Math.min(ON.length - 1, Math.floor(l.turn * ON.length)) === g,
      );
      glows[g] = add(group, (data, at, l) => {
        const size = BRIGHT[LAMP_STYLE[l.kind]!.like]! * (0.75 + 0.5 * l.seed);
        data.set([l.hx, l.hy - 0.15, l.hz, l.seed, 0, size], at);
        return 1 + LAMP_STYLE[l.kind]!.like;
      });
    }
    picked.x = Infinity;
  };

  // The pools: chosen anew only when the player looks elsewhere, then copied every frame.
  const held = new Float32Array(pools * LIGHT_FLOATS);
  const turns = new Float32Array(pools);
  const counts = new Int32Array(RINGS);
  const picked = { x: Infinity, z: 0, count: 0 };

  const pick = (x: number, z: number): void => {
    picked.x = x;
    picked.z = z;
    counts.fill(0);
    for (let i = 0; i < lamps.length; i++) {
      const ring = ringOf(lamps[i]!, x, z);
      if (ring < RINGS) counts[ring]!++;
    }
    // The rings that fit whole, and as much of the next as there is room for.
    let last = 0;
    let sum = 0;
    while (last < RINGS - 1 && sum + counts[last]! <= pools) sum += counts[last++]!;
    let room = pools - sum;
    const edge = (last + 1) * RING;
    let n = 0;
    for (let i = 0; i < lamps.length && n < pools; i++) {
      const l = lamps[i]!;
      const ring = ringOf(l, x, z);
      if (ring > last || (ring === last && room-- <= 0)) continue;
      // Weaker towards the edge of what is lit, so that none pops.
      const d = Math.hypot(l.hx - x, l.hz - z);
      const power = POWER * Math.min(1, Math.max(0.15, (edge - d) / (edge * 0.3)));
      const at = n * LIGHT_FLOATS;
      const { like, scale } = LAMP_STYLE[l.kind]!;
      const tint = TINTS[like]!;
      const more = like === 0 ? 1 : 1.5;
      held[at] = l.hx;
      held[at + 1] = l.hy - 0.4;
      held[at + 2] = l.hz;
      held[at + 3] = RANGE * scale;
      held[at + 4] = tint[0] ** 2.2 * power * more;
      held[at + 5] = tint[1] ** 2.2 * power * more;
      held[at + 6] = tint[2] ** 2.2 * power * more;
      // A point light: no direction, no cone, no shadow, and the fog stays dark.
      held.fill(0, at + 7, at + LIGHT_FLOATS);
      held[at + 15] = 1;
      turns[n++] = ON[Math.min(ON.length - 1, Math.floor(l.turn * ON.length))]!;
    }
    picked.count = n;
  };

  const light = (): void => {
    const { camera, lights } = engine;
    if (sky.lamps <= ON[0]!) return;
    const [px, py, pz] = [camera.position[0]!, camera.position[1]!, camera.position[2]!];
    const [tx, ty, tz] = [camera.target[0]!, camera.target[1]!, camera.target[2]!];
    const away = Math.sqrt((px - tx) ** 2 + (py - ty) ** 2 + (pz - tz) ** 2);
    const share = Math.min(1, (FAR - away) / (FAR - NEAR));
    if (share <= 0) return;
    if (Math.abs(tx - picked.x) + Math.abs(tz - picked.z) > 12) pick(tx, tz);
    const { data } = lights;
    let count = lights.count;
    for (let i = 0; i < picked.count && count < MAX_LIGHTS; i++) {
      if (sky.lamps <= turns[i]!) continue;
      const from = i * LIGHT_FLOATS;
      const to = count++ * LIGHT_FLOATS;
      for (let k = 0; k < LIGHT_FLOATS; k++) data[to + k] = held[from + k]!;
      for (let k = 4; k < 7; k++) data[to + k]! *= share;
    }
    lights.count = count;
  };

  const update = (): void => {
    const roads = city.stats[Stat.roads]!;
    if (roads !== version) {
      version = roads;
      build();
    }
    for (let g = 0; g < ON.length; g++) {
      const glow = glows[g];
      if (glow) glow.visible = sky.lamps > ON[g]!;
    }
    crowd.night = sky.lamps;
    light();
  };

  return {
    update,
    async settle() {
      city.refresh();
      update();
    },
  };
}
