/** What is in the air of a country, around the camera: snow, birch leaves, petals, fireflies. Cubes full of it that fall for ever. */
import type { Place, Weather } from "../core/goods";
import { type Kit, Model } from "./kit";
import { dice } from "./noise";

const SIDE = 15;
const ACROSS = 3;
const COUNT = ACROSS * ACROSS * 2;
type Kind = "snow" | "leaf" | "petal" | "fly";
/** Pieces in a cube, metres across, metres a second downwards and with the wind. */
const KINDS: Readonly<
  Record<Kind, readonly [many: number, size: number, down: number, wind: number]>
> = {
  // prettier-ignore
  snow: [150, 0.045, 1.1, 0.9],
  leaf: [7, 0.085, 0.75, 1.3],
  petal: [14, 0.045, 0.4, 0.9],
  fly: [5, 0.026, 0.02, 0.06],
};
const NAMES = Object.keys(KINDS) as Kind[];
const kindAt = (place: Place, weather: Weather, hour: number): Kind | null =>
  place === "snow" ? "snow" : place === "birch" ? "leaf" : place === "coast" ? "petal" : (place === "marsh" || place === "lake") && hour > 19.6 && weather !== "rain" ? "fly" : null; // prettier-ignore

export interface Drift {
  update(place: Place, weather: Weather, hour: number, time: number, eye: ArrayLike<number>): void;
}
const wrap = (v: number, by: number, i: number): number => (Math.floor((v - by) / SIDE) + i) * SIDE + by; // prettier-ignore
export function createDrift(kit: Kit): Drift {
  const first = {} as Record<Kind, number>;
  NAMES.forEach((kind, k) => {
    const [many, size] = KINDS[kind];
    const roll = dice(k + 60);
    const m = new Model();
    const look =
      kind === "snow"
        ? kit.plain(0xf4f8ff, 0.9)
        : kind === "leaf"
          ? kit.of("leaf", 0xe0a52c, { translucency: 1 })
          : kind === "petal"
            ? kit.of("leaf", 0xf6d3dc, { translucency: 1 })
            : kit.glow(0xc8ff6a, 3);
    const out = m.round(look);
    for (let i = 0; i < Math.ceil(many * (kit.lean ? 0.5 : 1)); i++) {
      const [x, y, z] = [roll(0, SIDE), roll(0, SIDE), roll(0, SIDE)];
      const [r, a, b] = [size * roll(0.7, 1.3), roll(0, 6.28), roll(-1, 1)];
      const [s, c] = [Math.sin(a) * r, Math.cos(a) * r];
      const thin = kind === "leaf" || kind === "petal" ? 0.6 : 0.95;
      // Two crossed diamonds: seen from everywhere, twelve corners at most.
      const up = [-s * b * thin, r * thin, c * b * thin] as const;
      const faces = [[x + c, y, z + s], [x + up[0], y + up[1], z + up[2]], [x - c, y, z - s], [x - up[0], y - up[1], z - up[2]]] as const; // prettier-ignore
      out.tri(faces[0], faces[1], faces[2]);
      out.tri(faces[0], faces[2], faces[3]);
      out.tri(faces[2], faces[1], faces[0]);
      out.tri(faces[3], faces[2], faces[0]);
    }
    first[kind] = kit.mover(m, COUNT, false, "land");
  });
  let shown: Kind | null = null;
  return {
    update(place, weather, hour, time, eye) {
      const kind = kindAt(place, weather, hour);
      if (kind !== shown) {
        if (shown) for (let i = 0; i < COUNT; i++) kit.hide(first[shown] + i);
        shown = kind;
      }
      if (!kind) return;
      const [, , down, wind] = KINDS[kind];
      const more = weather === "rain" ? 1.7 : 1;
      const bx = (time * wind * more + 0.6 * Math.sin(time * 0.6)) % SIDE;
      const by = (-time * down * more + (kind === "fly" ? 0.5 * Math.sin(time * 0.5) : 0)) % SIDE;
      const bz = (time * wind * 0.6 + 0.6 * Math.cos(time * 0.45)) % SIDE;
      for (let i = 0; i < COUNT; i++) {
        const [ix, iy, iz] = [i % ACROSS, Math.floor(i / 9), Math.floor(i / ACROSS) % ACROSS];
        kit.put(first[kind] + i, wrap(eye[0]!, bx, ix - 1), wrap(eye[1]!, by, iy - 1), wrap(eye[2]!, bz, iz - 1), 0, 0, 0, 1); // prettier-ignore
      }
    },
  };
}
