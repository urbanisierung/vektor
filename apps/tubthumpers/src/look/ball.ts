/** The balls: one of striped rubber, one of soap, and those that one can unlock. Radius 1. */
import type { V3 } from "@vektor/shell";
import type { Kit, Model } from "./kit";
import { Model as Shape } from "./kit";

export type BallLook = "stripes" | "harbour" | "melon" | "marble" | "gold";
const COATS: Readonly<Record<BallLook | "soap", readonly number[]>> = {
  stripes: [0xe5321f, 0xfff4dc, 0xf5b51c, 0xfff4dc, 0x1f7fc4, 0xfff4dc],
  harbour: [0x14325c, 0xf7f3e6, 0x14325c, 0xf7f3e6, 0xd63a2a, 0xf7f3e6],
  melon: [0x2f7a34, 0x8fc04a, 0x2f7a34, 0x8fc04a, 0x2f7a34, 0x8fc04a],
  marble: [0x5a2fa0, 0xe9d9ff, 0x2c6fd0, 0xe9d9ff, 0x9a2f8a, 0xe9d9ff],
  gold: [0xe0a020, 0xffd76a, 0xe0a020, 0xffd76a, 0xe0a020, 0xffd76a],
  soap: [0xf2a8c4, 0xf7bfd4, 0xf2a8c4, 0xf7bfd4, 0xf2a8c4, 0xf7bfd4],
};
const at = (a: number, h: number, r = 1): V3 => {
  const [s, c] = [Math.sin(h), Math.cos(h)];
  return [Math.cos(a) * s * r, c * r, Math.sin(a) * s * r];
};
export function ball(kit: Kit, look: BallLook | "soap"): Model {
  const model = new Shape();
  const coats = COATS[look];
  const parts = 12;
  const sides = 4;
  const cap = 0.24;
  coats.forEach((colour, i) => {
    const mesh = model.round(kit.of("toy", colour, { tiling: 0, roughness: 0.9, clearcoat: look === "soap" ? 0.2 : 0.7, ...(look === "gold" && { metallic: 0.8 }) })); // prettier-ignore
    const [from, to] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2];
    const rows: V3[][] = [];
    for (let k = 0; k <= parts * 2; k++) {
      const h = cap + ((Math.PI - 2 * cap) * k) / (parts * 2);
      // Swelling panels with a seam between them.
      rows.push(
        Array.from({ length: sides * 2 + 1 }, (_, s) => {
          const f = s / (sides * 2);
          return at(from + (to - from) * f, h, 0.985 + 0.015 * Math.sin(f * Math.PI));
        }),
      );
    }
    mesh.grid(rows);
  });
  const button = model.round(kit.of("toy", look === "soap" ? 0xffdbe8 : 0xfff4dc, { tiling: 0, clearcoat: 0.7 })); // prettier-ignore
  for (const side of [0, 1]) {
    const rows: V3[][] = [];
    for (let k = 0; k <= 4; k++) {
      const h = 0.001 + ((cap + 0.03) * k) / 4;
      rows.push(Array.from({ length: 25 }, (_, s) => at((s / 24) * Math.PI * 2, side ? Math.PI - h : h, 1.012 - 0.02 * (k / 4) ** 3))); // prettier-ignore
    }
    button.grid(side ? rows.toReversed() : rows);
  }
  return model;
}
