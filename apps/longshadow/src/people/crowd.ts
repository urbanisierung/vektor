/** Everybody but Tam: who stands where now, who is held, and whose body is needed. */
import type { Engine } from "@vektor/engine";
import { Hour, type Valley } from "@vektor/longshadow-wasm";
import { holds, spotOf, type World } from "../story/runner";
import type { Talk } from "../story/types";
import type { Materials } from "./actor";
import { figure, type Name, NAMES } from "./cast";
import { mouldFigure } from "./figures";
import { type Around, type Built, Villager } from "./villager";

/** Far away people are left out, and moulded only when Tam comes this near. */
const SHOWS = 260;
const NEEDED = 420;
const LEVELS = [0.36, 0.18] as const;
/**
 * All fine bodies together take 36 MB. So phones have them for the nearest `FINE` within `CLOSE` alone, show less far,
 * and give back what is not needed any more, once it is a little further away than that.
 */
const PHONE = { shows: 160, needed: 240, levels: [0.36, 0.13] } as const;
export const FINE = 6;
/** Bytes for all of them in one place, as in the last scene, and for their bent bodies. */
export const CROWD_BYTES = 11_500_000;
const CLOSE = 26;

/** The name in `cast.ts` of whoever a talk is with. */
export const nameOf = (person: string): Name | undefined =>
  person
    .toLowerCase()
    .split(" ")
    .find((word): word is Name => (NAMES as string[]).includes(word));

/** How near one has to be to belong to the nearest `FINE` within `CLOSE`. No garbage: it runs every frame. */
const nearest = new Float32Array(FINE);
export function closest(all: readonly { spot: unknown; far: number }[]): number {
  nearest.fill(CLOSE);
  for (const { spot, far } of all) {
    if (!spot || far >= nearest[FINE - 1]!) continue;
    let i = FINE - 1;
    for (; i > 0 && nearest[i - 1]! > far; i--) nearest[i] = nearest[i - 1]!;
    nearest[i] = far;
  }
  return nearest[FINE - 1]!;
}

export function groundOf({ heights, side, spacing, ray }: Valley) {
  const half = ((side - 1) * spacing) / 2;
  const land = (x: number, z: number): number => {
    const fx = Math.min(side - 1.001, Math.max(0, (x + half) / spacing));
    const fz = Math.min(side - 1.001, Math.max(0, (z + half) / spacing));
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - j];
    const h = (a: number, b: number): number => heights[b * side + a]!;
    return u > v
      ? h(i, j) + u * (h(i + 1, j) - h(i, j)) + v * (h(i + 1, j + 1) - h(i + 1, j))
      : h(i, j) + v * (h(i, j + 1) - h(i, j)) + u * (h(i + 1, j + 1) - h(i, j + 1));
  };
  return {
    /** The floor under a point near it. Over an edge: the level of the point itself. */
    under(x: number, y: number, z: number): number {
      const far = ray(x, y + 0.6, z, 0, -1, 0, 1.6);
      return far >= 1.6 ? y : y + 0.6 - far;
    },
    /** Where somebody stands: on the ground or on a floor a little above it. */
    floor(x: number, z: number): number {
      const y = land(x, z) + 1.9;
      const far = ray(x, y, z, 0, -1, 0, 3);
      return far >= 3 ? y - 1.9 : y - far;
    },
  };
}

interface Place {
  name: Name;
  talk: Talk;
  who: Villager | null;
  asked: [boolean, boolean];
  /** Metres to the camera. */
  far: number;
  spot: ReturnType<typeof spotOf>;
  held: boolean;
}

export function createCrowd(
  engine: Engine,
  materials: Materials,
  valley: Valley,
  talks: readonly Talk[],
  world: World,
  /** Moulds at once instead of beside the game: for stills. */
  atOnce: boolean,
) {
  const { under, floor } = groundOf(valley);
  const phone = engine.context.quality.tier === "phone";
  const { shows, needed, levels } = phone
    ? PHONE
    : { shows: SHOWS, needed: NEEDED, levels: LEVELS };
  const places: Place[] = talks.flatMap((talk) => {
    const name = nameOf(talk.person);
    return name
      ? [
          {
            name,
            talk,
            who: null,
            asked: [false, false],
            far: Infinity,
            spot: undefined,
            held: false,
          },
        ]
      : [];
  });
  const byName = new Map(places.map((p) => [p.name, p]));
  const settle = (p: Place): void => {
    const { who, spot } = p;
    if (!who || !spot) return;
    let y = spot.y ?? floor(...spot.at);
    // Veit sits on his mother's arm until he is home.
    const frida = byName.get("frida");
    who.carried = p.name === "veit" && p.held && frida?.held === true;
    const seat = frida?.spot;
    if (who.carried && seat) y = floor(...seat.at) + 0.42;
    who.put(spot.at[0], y, spot.at[1], spot.yaw);
  };
  const add = (p: Place, level: number, built: Built): void => {
    p.asked[level] = false;
    if (!p.who) {
      p.who = new Villager(engine, materials, p.name, built, under);
      settle(p);
    }
    p.who.dress(level, built);
  };
  const worker = atOnce
    ? null
    : new Worker(new URL("cast.worker.ts", import.meta.url), { type: "module" });
  worker?.addEventListener(
    "message",
    ({ data }: MessageEvent<{ name: Name; level: number; built: Built }>) =>
      add(byName.get(data.name)!, data.level, data.built),
  );
  const ask = (p: Place, level: 0 | 1): void => {
    const fine = levels[level];
    p.asked[level] = true;
    if (worker) worker.postMessage({ name: p.name, level, fine }, []);
    else add(p, level, mouldFigure(figure(p.name), fine));
  };
  /** Asks for a body, or gives it back. */
  const want = (p: Place, level: 0 | 1, within: number, slack: number): void => {
    if (!p.who?.has(level)) {
      if (!p.asked[level] && p.far < within) ask(p, level);
    } else if (phone && p.far > within + slack) p.who.undress(level);
  };
  let turn = 0;

  return {
    places,
    update(a: Around): void {
      const { position } = engine.camera;
      // The story moves on slowly: one of them a frame is looked up.
      const all = turn === 0;
      for (let i = all ? 0 : turn % places.length; i < places.length; i++) {
        const p = places[i]!;
        const spot = spotOf(p.talk, world);
        const held = p.talk.held !== undefined && holds(p.talk.held, world);
        if (spot !== p.spot || held !== p.held) {
          if (!spot) p.who?.hide();
          p.spot = spot;
          p.held = held;
          settle(p);
        }
        if (!all) break;
      }
      turn++;
      a.midnight = world.hour === Hour.midnight;
      for (const p of places) {
        const at = p.spot?.at;
        p.far = at ? Math.hypot(at[0] - position[0]!, at[1] - position[2]!) : Infinity;
      }
      const close = phone ? closest(places) : needed;
      for (const p of places) {
        // First what shows them from afar.
        want(p, 1, needed, 40);
        want(p, 0, close + 0.01, 3);
        if (!p.spot) continue;
        if (p.far < shows) p.who?.update(a, p.held, p.far);
        else p.who?.hide();
      }
    },
  };
}
