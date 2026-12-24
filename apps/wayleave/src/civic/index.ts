/**
 * The buildings that the player places. They come from the sim's table of buildings; what they look like is in models/, how it works in
 * README.md. While one is built it rises out of the ground behind a fence.
 */
import { isLean, type MaterialId, ParticleKind } from "@vektor/engine";
import { Building, CHUNK, CHUNKS, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import type { ShowModel } from "../play/tools";
import { SURFACES } from "../surfaces";
import type { Sky } from "../view/sky";
import { type Crew, createCrew, type Standing } from "./crew";
import type { Now } from "./kit/model";
import { type StuffName, STUFFS } from "./kit/stuffs";
import { MODELS } from "./models";
import { siteOf } from "./site";
import { SIZES } from "./sizes";
import type { Made, Order } from "./worker";

/** Metres from the camera to which smoke, water and light are worth it. */
const SMOKE = 1800;
const LIGHT = 260;
const MOST_LIGHTS = 24;
/** Seconds that a gate stays open. */
const OPEN = 7;

export interface Civic extends Part {
  /** All near the camera are there. */
  settle(): Promise<void>;
  /** Opens the gates of a building for a vehicle. */
  open(id: number): void;
  /** The model of an item where it would stand, while the hand moves it; null: no more. */
  ghost: ShowModel;
}

export function createCivic({ engine, city }: Setup, sky: Sky): Civic {
  const lean = isLean(engine.context.quality.tier);
  const { environment } = engine;
  const materials = new Map<StuffName, MaterialId>();
  const material = (name: StuffName): MaterialId => {
    let id = materials.get(name);
    if (id === undefined) {
      const { surface, repeat: _, ...stuff } = STUFFS[name];
      const layer = surface === undefined ? -1 : SURFACES[surface];
      if (layer === undefined) throw new Error(`no surface ${surface}`);
      materials.set(name, (id = engine.addMaterial({ ...stuff, layer })));
    }
    return id;
  };

  /** By 2 * item, and one more for the building site: made when the first of them stands. */
  const crews = new Map<number, Crew>();
  let busy = 0;
  let worker: Worker | null = null;
  const crewOf = (key: number): Crew | null => {
    const made = crews.get(key);
    if (made) return made;
    const model = MODELS[key >> 1];
    if (!model) return null;
    const [wide, deep] = SIZES[key >> 1]!;
    const { moving = [] } = key & 1 ? siteOf(model, wide * 8, deep * 8) : model;
    const crew = createCrew(engine, moving, material, lean);
    crews.set(key, crew);
    if (!worker) {
      worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      worker.addEventListener("message", ({ data }: MessageEvent<Made>) => {
        busy--;
        crews.get(data.key)!.deliver(data);
      });
      worker.addEventListener("error", (e) => {
        busy = 0;
        console.error(`civic: ${e.message}`);
      });
    }
    busy++;
    const order: Order = { key, lean };
    worker.postMessage(order, []);
    return crew;
  };

  /** By chunk: which of its versions we have seen, and what stands there. */
  const seen = new Uint32Array(CHUNKS * CHUNKS);
  const there: (Standing[] | null)[] = Array.from({ length: CHUNKS * CHUNKS }, () => null);
  let growing = false;
  let ghost: Standing | null = null;
  const read = (chunk: number): boolean => {
    const { words, floats } = city.buildings(chunk);
    let found: Standing[] | null = null;
    const before = there[chunk];
    for (let at = 0; at < words.length; at += Building.words) {
      const item = (words[at + Building.size]! >> 16) & 0xff;
      if (item === 0) continue;
      const id = words[at + Building.id]!;
      const old = before?.find((s) => s.id === id);
      (found ??= []).push({
        id,
        item: item - 1,
        x: floats[at + Building.xF]!,
        y: floats[at + Building.yF]!,
        z: floats[at + Building.zF]!,
        bx: floats[at + Building.backF]!,
        bz: floats[at + Building.backF + 1]!,
        built: floats[at + Building.builtF]!,
        seed: (words[at + Building.look]! >>> 16) / 65536,
        open: old?.open ?? 0,
        until: old?.until ?? 0,
      });
    }
    if (!found && !before) return false;
    there[chunk] = found;
    return true;
  };
  const deal = (): void => {
    const lists = new Map<number, Standing[]>();
    const put = (key: number, s: Standing): void => {
      const list = lists.get(key);
      if (list) list.push(s);
      else lists.set(key, [s]);
    };
    growing = false;
    for (const some of there)
      for (const s of some ?? []) {
        const model = MODELS[s.item];
        if (!model) continue;
        if (s.built >= 1) {
          put(s.item * 2, s);
          continue;
        }
        growing = true;
        put(s.item * 2 + 1, s);
        // The first tenth is digging.
        const up = Math.max(0, (s.built - 0.1) / 0.9);
        if (up > 0) put(s.item * 2, { ...s, y: s.y - (1 - up) * (model.high + 1) });
      }
    if (ghost) put(ghost.item * 2, ghost);
    for (const [key, crew] of crews) if (!lists.has(key) && crew.list.length) crew.stand([]);
    for (const [key, list] of lists) crewOf(key)?.stand(list);
  };
  const working = (): boolean => busy > 0;
  const look = (again: boolean): void => {
    let changed = false;
    for (let chunk = 0; chunk < seen.length; chunk++) {
      const version = city.versions[chunk]!;
      if (version === seen[chunk] && !(again && there[chunk]?.some((s) => s.built < 1))) continue;
      seen[chunk] = version;
      if (read(chunk)) changed = true;
    }
    if (changed) deal();
  };

  const now: Now = {
    time: 0,
    seed: 0,
    hour: 12,
    lamps: 0,
    windTurn: 0,
    wind: 0,
    sun: new Float32Array([0, 1, 0]),
    open: 0,
  };
  const set = (to: Now, s: Standing): void => {
    const [wx, wz] = environment.wind;
    to.seed = s.seed;
    to.open = s.open;
    to.windTurn = Math.atan2(s.bz * wx - s.bx * wz, s.bx * wx + s.bz * wz);
    const [x, y, z] = [sky.sun[0]!, sky.sun[1]!, sky.sun[2]!];
    to.sun[0] = s.bz * x - s.bx * z;
    to.sun[1] = y;
    to.sun[2] = s.bx * x + s.bz * z;
  };

  const { data } = engine.lights;
  const surroundings = (dt: number): void => {
    const [cx = 0, cy = 0, cz = 0] = engine.camera.position;
    const [wx, wz] = environment.wind;
    let lights = 0;
    for (let chunk = 0; chunk < there.length; chunk++) {
      const some = there[chunk];
      if (!some) continue;
      const dx = ((chunk % CHUNKS) + 0.5) * CHUNK - WORLD - cx;
      const dz = (Math.floor(chunk / CHUNKS) + 0.5) * CHUNK - WORLD - cz;
      if (dx * dx + dz * dz > (SMOKE + CHUNK) ** 2) continue;
      for (let k = 0; k < some.length; k++) {
        const s = some[k]!;
        const model = MODELS[s.item];
        if (!model || s.built < 1) continue;
        const away = Math.hypot(s.x - cx, s.y - cy, s.z - cz);
        if (model.smoke && away < SMOKE)
          for (let i = 0; i < model.smoke.length; i++) {
            const p = model.smoke[i]!;
            const water = p.kind === "splash";
            if (water && away > 400) continue;
            engine.effects.emit(
              water ? ParticleKind.splash : ParticleKind.smoke,
              s.x + s.bz * p.at[0] + s.bx * p.at[2],
              s.y + p.at[1],
              s.z + s.bz * p.at[2] - s.bx * p.at[0],
              water ? 0 : wx * 0.6,
              p.up,
              water ? 0 : wz * 0.6,
              p.rate * dt,
            );
          }
        if (!model.lamps || now.lamps < 0.05 || away > LIGHT) continue;
        for (let i = 0; i < model.lamps.length && lights < MOST_LIGHTS; i++, lights++) {
          const lamp = model.lamps[i]!;
          const o = engine.lights.count++ * 16;
          light(o, s, lamp.at, lamp.range, lamp.color);
        }
      }
    }
  };
  /** A point light, as `Light` in common.wgsl has it: place, range, colour, and zeros. */
  const light = (
    o: number,
    s: Standing,
    at: readonly number[],
    range: number,
    color: readonly number[],
  ): void => {
    data.fill(0, o, o + 16);
    data[o] = s.x + s.bz * at[0]! + s.bx * at[2]!;
    data[o + 1] = s.y + at[1]!;
    data[o + 2] = s.z + s.bz * at[2]! - s.bx * at[0]!;
    data[o + 3] = range;
    for (let i = 0; i < 3; i++) data[o + 4 + i] = color[i]! * now.lamps;
  };

  let frame = 0;
  return {
    update(dt, time) {
      look(growing && ++frame % 30 === 0);
      now.time = time;
      now.hour = sky.hour;
      now.lamps = sky.lamps;
      now.wind = Math.hypot(environment.wind[0], environment.wind[1]);
      // What the hand holds is loaded before what stands anywhere, and in a fifth of a second: it has up to a hundred meshes.
      const held = ghost && crews.get(ghost.item * 2);
      let taken = held?.waits ?? false;
      for (let n = 0; n < 8; n++) if (held?.waits) held.take();
      for (const crew of crews.values()) {
        if (!taken && crew.waits) {
          crew.take();
          taken = true;
        }
        for (const s of crew.list) {
          const to = time < s.until ? 1 : 0;
          if (s.open !== to)
            s.open = Math.min(1, Math.max(0, s.open + Math.sign(to - s.open) * dt));
        }
        crew.update(now, set);
      }
      surroundings(dt);
    },
    async settle() {
      city.refresh();
      look(true);
      while (working()) await new Promise((done) => setTimeout(done, 20));
      for (const crew of crews.values()) while (crew.waits) crew.take();
      for (const crew of crews.values()) crew.update(now, set);
    },
    ghost(item, site) {
      const [x, z] = site?.at ?? [0, 0];
      ghost = site && {
        id: -1,
        item,
        x,
        y: Math.max(city.height(x, z), 0),
        z,
        bx: site.back[0],
        bz: site.back[1],
        built: 1,
        seed: 0,
        open: 0,
        until: 0,
      };
      deal();
    },
    open(id) {
      for (const some of there)
        for (const s of some ?? []) if (s.id === id) s.until = now.time + OPEN;
    },
  };
}
