/** Houses beside the road, by country. Small on purpose: she looks in at the upper windows. */
import type { V3 } from "@vektor/shell";
import type { Place } from "../core/goods";
import { type Kit, Model } from "./kit";

interface Style {
  wall: number;
  texture: "plaster" | "planks";
  frame: number;
  roof: number;
  /** Rise of the roof to its half width; 0 is flat. */
  pitch: number;
  snow?: boolean;
  stilts?: number;
}
const STYLES: Readonly<Record<Place, Style>> = {
  marsh: { wall: 0x9d8f74, texture: "planks", frame: 0x4a3b2a, roof: 0xb59a5c, pitch: 1.05, stilts: 1.7 }, // prettier-ignore
  birch: { wall: 0xe8dfc6, texture: "plaster", frame: 0x5b4128, roof: 0x9a5a38, pitch: 1.1 },
  canyon: { wall: 0xc98a5c, texture: "plaster", frame: 0x5c3a22, roof: 0xb8774c, pitch: 0 },
  snow: { wall: 0x7a5a3c, texture: "planks", frame: 0x3c2a1a, roof: 0x57483c, pitch: 1.45, snow: true }, // prettier-ignore
  lake: { wall: 0x54707a, texture: "planks", frame: 0xdcd3bd, roof: 0x3f4d5c, pitch: 0.95, stilts: 2.2 }, // prettier-ignore
  coast: { wall: 0xf2ead8, texture: "plaster", frame: 0x5f7d86, roof: 0xc06a44, pitch: 0.62 },
};
/** 0 a cottage, 1 a narrow one with a floor more, 2 the hall with its bell. The door is towards z. */
export function houseModel(kit: Kit, place: Place, kind: number): Model {
  const style = STYLES[place];
  const m = new Model();
  const wall = kit.of(style.texture, style.wall);
  const frame = kit.of("wood", style.frame);
  const roof = kit.of(place === "canyon" ? "plaster" : "shingle", style.roof);
  const pane = kit.glow(0xffc46a, 2.6, true);
  const [w, d, h] = kind === 0 ? [2.9, 3.6, 3] : kind === 1 ? [2.3, 2.9, 5.2] : [3.7, 5.2, 4.6];
  const base = style.stilts ?? 0;
  if (base)
    for (const x of [-1, 1]) for (const z of [-1, 0, 1]) m.flat(frame).box([x * (w - 0.2), base / 2 - 0.8, z * (d - 0.2)], [0.16, base / 2 + 0.8, 0.16]); // prettier-ignore
  else m.flat(kit.of("limestone", 0xb5ab9a)).box([0, 0, 0], [w + 0.12, 0.45, d + 0.12], 0.08);
  m.flat(wall).box([0, base + h / 2, 0], [w, h / 2, d], place === "canyon" ? 0.25 : 0.03);
  if (style.pitch === 0) {
    m.flat(wall).box([0, base + h + 0.2, 0], [w + 0.1, 0.32, d + 0.1], 0.12);
    m.flat(kit.of("trodden", 0xffffff)).box([0, base + h + 0.42, 0], [w - 0.35, 0.12, d - 0.35]);
    for (const x of [-1, 0, 1]) m.flat(frame).box([x * w * 0.62, base + h - 0.35, 0], [0.11, 0.11, d + 0.5]); // prettier-ignore
    if (kind !== 1) m.flat(wall).box([-w * 0.4, base + h + 1.3, -d * 0.45], [w * 0.55, 1.2, d * 0.45], 0.2); // prettier-ignore
  } else {
    const rise = w * style.pitch;
    const over = 0.5;
    const eave = base + h - over * style.pitch;
    // Two slabs that meet, gables under them.
    for (const s of [-1, 1]) {
      const slab = (out: number, t: number, more: number): V3[] => [
        [0, base + h + rise + t, out],
        [s * (w + over + more), eave + t - more * style.pitch, out],
      ];
      const [a, b] = [slab(d + over, 0.2, 0), slab(-d - over, 0.2, 0)];
      const [c, e] = [slab(d + over, 0, 0), slab(-d - over, 0, 0)];
      const r = m.flat(roof);
      r.face([a[0]!, a[1]!, b[1]!, b[0]!], [s * style.pitch, 1, 0]);
      r.face([c[0]!, c[1]!, e[1]!, e[0]!], [-s * style.pitch, -1, 0]);
      r.face([a[0]!, a[1]!, c[1]!, c[0]!], [0, 0, 1]);
      r.face([b[0]!, b[1]!, e[1]!, e[0]!], [0, 0, -1]);
      r.face([a[1]!, b[1]!, e[1]!, c[1]!], [s, 0, 0]);
      if (style.snow) {
        const [f, g] = [slab(d + over - 0.1, 0.52, -0.15), slab(-d - over + 0.1, 0.52, -0.15)];
        const n = m.round(kit.of("snow", 0xffffff));
        n.face([f[0]!, f[1]!, g[1]!, g[0]!], [s * style.pitch, 1, 0]);
        n.face([f[0]!, f[1]!, a[1]!, a[0]!], [0, 0, 1]);
        n.face([g[0]!, g[1]!, b[1]!, b[0]!], [0, 0, -1]);
        n.face([f[1]!, g[1]!, b[1]!, a[1]!], [s, 0, 0]);
      }
    }
    for (const s of [-1, 1])
      m.flat(wall).face([[-w, base + h, s * d], [w, base + h, s * d], [0, base + h + rise, s * d]], [0, 0, s]); // prettier-ignore
    if (place === "birch" || place === "snow")
      for (const s of [-1, 1]) {
        for (const y of [h * 0.5, h - 0.1]) m.flat(frame).box([0, base + y, s * (d + 0.03)], [w + 0.04, 0.11, 0.06]); // prettier-ignore
        for (const x of [-1, -0.33, 0.33, 1]) m.flat(frame).box([x * (w - 0.1), base + h / 2, s * (d + 0.03)], [0.1, h / 2, 0.06]); // prettier-ignore
      }
    const top = base + h + rise * 0.55;
    m.flat(kit.of("limestone", 0xa89c8c)).box([w * 0.5, top + 0.75, -d * 0.45], [0.36, 1.35, 0.36], 0.04); // prettier-ignore
  }
  // Door and windows, in frames.
  m.flat(frame).box([0, base + 1.12, d + 0.04], [0.62, 1.14, 0.08]);
  m.flat(kit.of("planks", place === "lake" ? 0xb5533c : place === "coast" ? 0x4c7f8c : 0x7c5534)).box([0, base + 1.05, d + 0.1], [0.5, 1.03, 0.06]); // prettier-ignore
  if (base) for (let i = 0; i < 4; i++) m.flat(frame).box([0, base - 0.1 - i * 0.45, d + 0.5 + i * 0.4], [0.7, 0.07, 0.24]); // prettier-ignore
  const window = (x: number, y: number, z: number, side: boolean): void => {
    const half = (a: number, b: number): V3 => (side ? [0.07, b, a] : [a, b, 0.07]);
    m.flat(frame).box([x, y, z], half(0.5, 0.62));
    const out: V3 = side ? [x + Math.sign(x) * 0.03, y, z] : [x, y, z + Math.sign(z) * 0.03];
    for (const a of [-0.2, 0.2]) m.flat(pane).box(side ? [out[0], y, z + a] : [x + a, y, out[2]], half(0.16, 0.48)); // prettier-ignore
  };
  for (let y = 1.7; y < h; y += 2.3) {
    for (const s of [-1, 1]) {
      for (const z of [-0.5, 0.5]) window(s * w, base + y, z * d, true);
      if (y > 2 || s < 0) window(0, base + y, s * d, false);
      if (w > 2.5) for (const x of [-0.66, 0.66]) window(x * w, base + y, s * d, false);
    }
  }
  if (kind === 2) {
    // A bell in a small tower.
    const y = base + h + (style.pitch ? w * style.pitch : 0.5);
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.flat(frame).box([x * 0.7, y + 1.1, d * 0.4 + z * 0.7], [0.12, 1.5, 0.12]); // prettier-ignore
    m.flat(wall).box([0, y - 0.2, d * 0.4], [0.95, 0.7, 0.95]);
    m.flat(kit.of(style.snow ? "snow" : "shingle", style.snow ? 0xffffff : style.roof)).lathe([[y + 2.5, 1.45], [y + 4.3, 0.05]], 4, [0, 0, d * 0.4], "y"); // prettier-ignore
    m.round(kit.of("metal", 0xb98a3a)).lathe([[y + 1, 0.5], [y + 1.25, 0.4], [y + 1.75, 0.3], [y + 1.95, 0.05]], 14, [0, 0, d * 0.4], "y"); // prettier-ignore
  }
  return m;
}
