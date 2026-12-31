/** The buildings with a name. Roofs over halls into which one drives are models of their own: they vanish while one is under them. */
import type { Batch, MaterialId } from "@vektor/engine";
import { breathe, glyphs, textWidth } from "@vektor/shell";
import type { Building, City } from "../core/city";
import { block, Frame, gable, hip, type Palette, walls } from "./houses";
import { type Kit, Model } from "./kit";

type V3 = [number, number, number];
export interface Places {
  /** Which roof lies over which cover. */
  roofs: Map<number, Batch[]>;
  /** What turns and swings: first slots. */
  wheel: number;
  gondolas: number;
  beacon: number;
  crane: number;
  brushes: number;
  /** Where signs shine at night: x, y, z, r, g, b. */
  signs: number[];
}
/** Letters on a plane: `o` is where the text's middle stands, u to its right and v up it. */
export function letters(
  m: Model,
  what: MaterialId,
  text: string,
  size: number,
  o: V3,
  u: V3,
  v: V3,
): void {
  // prettier-ignore
  const half = textWidth(text, size) / 2;
  // On a roof that slopes to the north it would stand on its head for the camera: it leans the other way.
  if (u[0] < -0.3 && v[1] > 0.3 && v[2] > 0.3)
    [u, v] = [
      [-u[0], u[1], -u[2]],
      [-v[0], v[1], -v[2]],
    ];
  const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const mesher = m.flat(what);
  for (const poly of glyphs(text, size)) {
    const at = poly.map(([x, y]): V3 => [o[0] + u[0] * (x - half) + v[0] * y, o[1] + u[1] * (x - half) + v[1] * y, o[2] + u[2] * (x - half) + v[2] * y]); // prettier-ignore
    mesher.face(at, n);
  }
}
/** Flat on a roof, to be read from above with north up whichever way the house stands. */
export function roofText(
  m: Model,
  what: MaterialId,
  f: Frame,
  text: string,
  size: number,
  x: number,
  y: number,
  z: number,
): void {
  // prettier-ignore
  let u = f.out(1, 0, 0);
  if (u[0] < -0.3 || (Math.abs(u[0]) <= 0.3 && u[2] > 0)) u = [-u[0], 0, -u[2]];
  const v: V3 = [u[2], 0, -u[0]];
  const at = f.at(x, y, z);
  letters(m, what, text, size, [at[0] - v[0] * size * 0.5, at[1], at[2] - v[2] * size * 0.5], u, v);
}
const TAU = Math.PI * 2;

export async function places(kit: Kit, city: City, p: Palette): Promise<Places> {
  const out: Places = { roofs: new Map(), wheel: 0, gondolas: 0, beacon: 0, crane: 0, brushes: 0, signs: [] }; // prettier-ignore
  const paper = kit.plain(0xfff4dc, 0.6);
  const neon = [0xff4f6d, 0xffb02e, 0x35d6c8, 0x8a7bff, 0xff7a3c].map((c) => kit.glow(c, 7, { atNight: true, baseColor: [0.5, 0.45, 0.4] })); // prettier-ignore
  const stone = kit.of("slabs", 0xd8cdb6);
  const floor = kit.of("slabs", 0x9f968a);
  const bronze = kit.plain(0x9a6a3a, 0.35, { metallic: 1 });
  const red = kit.plain(0xc9402f, 0.6);
  const yellow = kit.plain(0xf0b429, 0.55);
  const dark = p.dark;
  const m = new Model();
  const sign = (at: V3, c: number): void => {
    const rgb = [[1, 0.2, 0.3], [1, 0.6, 0.15], [0.15, 0.85, 0.75], [0.45, 0.4, 1], [1, 0.42, 0.18]][c]!; // prettier-ignore
    out.signs.push(...at, ...rgb);
  };

  const hall = (b: Building, f: Frame, colour: MaterialId, back: boolean): void => {
    const { hw, hd, high } = b;
    for (const s of [-1, 1]) block(m, colour, f, s * (hw - 0.35), high / 2, 0, 0.35, high / 2, hd);
    if (back) block(m, colour, f, 0, high / 2, -hd + 0.35, hw, high / 2, 0.35);
    block(m, floor, f, 0, -0.42, 0, hw, 0.5, hd);
  };
  const cover = (id: string, make: (r: Model) => void): void => {
    const r = new Model();
    make(r);
    out.roofs.set(city.place(id).cover, kit.place(r));
  };
  for (const b of city.buildings) {
    if (b.style !== "place" || !b.place) continue;
    await breathe();
    const id = b.place;
    const place = city.place(id);
    const f = new Frame(b.x, city.land(b.x, b.z), b.z, b.yaw);
    const { hw, hd, high, seed } = b;
    const flat = (
      r: Model,
      y: number,
      w = hw,
      d = hd,
      tar = p.tar[0]!,
      rim = p.parapet[0]!,
      x = 0,
      z = 0,
    ): void => {
      // prettier-ignore
      block(r, tar, f, x, y, z, w - 0.2, 0.12, d - 0.2);
      for (const s of [-1, 1]) {
        block(r, rim, f, x + s * (w - 0.16), y + 0.25, z, 0.18, 0.42, d);
        block(r, rim, f, x, y + 0.25, z + s * (d - 0.16), w, 0.42, 0.18);
      }
    };
    switch (place.kind) {
      case "spray": {
        const c = kit.of("plaster", [0xe9785a, 0x5a9fb0, 0xe0b04a, 0x8fae5c, 0xc97fae][seed % 5]!);
        hall(b, f, c, true);
        cover(id, (r) => {
          flat(r, high, hw, hd, p.tar[1]!, c);
          // A fan of colours, as on the lid of a paint box.
          const hues = [0xc62a1e, 0xe8741a, 0xf2bf27, 0x2f7d4a, 0x2867a8, 0x6f4a98, 0xf08ca8];
          for (let i = 0; i < 7; i++) {
            const [a, e] = [(i / 7) * Math.PI, ((i + 0.86) / 7) * Math.PI];
            const mat = kit.plain(hues[i]!, 0.6);
            const at = (t: number, rad: number): V3 => f.at(Math.cos(t) * rad, high + 0.16, -hd * 0.45 + Math.sin(t) * rad); // prettier-ignore
            r.flat(mat).face([at(a, 1.3), at(a, 3.6), at((a + e) / 2, 3.7), at(e, 3.6), at(e, 1.3)], [0, 1, 0]); // prettier-ignore
          }
          roofText(r, paper, f, "SPRAY", 2, 0, high + 0.17, hd * 0.66);
          block(r, c, f, 0, high - 0.3, hd + 0.05, hw, 0.6, 0.12);
        });
        sign(f.at(0, high + 1, hd), 1);
        for (let i = 0; i < 6; i++) m.round(kit.plain([0xc62a1e, 0xf2bf27, 0x2867a8, 0x2f7d4a, 0xf3efe2, 0xe8741a][i]!, 0.4)).lathe([[0, 0], [0, 0.26], [0.6, 0.26], [0.6, 0]], 10, f.at(-hw + 1.3 + (i % 3) * 0.7, 0.05, -hd + 1.3 + Math.floor(i / 3) * 0.7), "y"); // prettier-ignore
        break;
      }
      case "wash": {
        const c = kit.of("plaster", 0x7fc3cf);
        hall(b, f, c, true);
        cover(id, (r) => {
          flat(r, high, hw, hd, kit.of("tar", 0x79b7c4), p.white);
          for (let i = 0; i < 4; i++) {
            const x = -hw * 0.6 + i * hw * 0.4;
            const drop: V3[] = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * TAU; const t = Math.max(0, -Math.cos(a)); return f.at(x + Math.sin(a) * 0.62 * (1 - t * 0.55), high + 0.16, -hd * 0.4 + Math.cos(a) * 0.62 - t ** 3 * 0.8); }); // prettier-ignore
            r.flat(paper).face(drop, [0, 1, 0]);
          }
          roofText(r, paper, f, "WASH", 2.2, 0, high + 0.17, hd * 0.45);
        });
        sign(f.at(0, high + 1, hd), 2);
        break;
      }
      case "hall": {
        hall(b, f, p.brick, false);
        cover(id, (r) => {
          for (const s of [-1, 1]) {
            const g = new Frame(...f.at(0, 0, (s * hd) / 2), f.yaw);
            gable(r, p.metal, p.brick, g, hw, hd / 2, high, hd * 0.3, "x", 0.5);
            block(r, p.glass, g, 0, high + hd * 0.3 + 0.35, 0, hw * 0.8, 0.45, 0.9);
            block(r, p.metal, g, 0, high + hd * 0.3 + 0.85, 0, hw * 0.82, 0.07, 1.15);
          }
          roofText(r, paper, f, "FISH", 3.4, 0, high + 0.4, 0);
        });
        const ice = kit.plain(0xe8f2f4, 0.25);
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
          const x = s * (4 + i * 3.6);
          block(m, p.wood, f, x, 0.5, s * 6, 1.3, 0.45, 0.9);
          block(m, ice, f, x, 0.98, s * 6, 1.2, 0.06, 0.8);
          for (let k = 0; k < 5; k++) m.round(kit.plain(k % 2 ? 0x8fa3ad : 0xd98b73, 0.3)).lathe([[-0.32, 0.02], [-0.22, 0.11], [0, 0.07], [0.16, 0.1], [0.3, 0]], 6, f.at(x - 0.9 + k * 0.45, 1.1, s * 6), "x"); // prettier-ignore
        } // prettier-ignore
        break;
      }
      case "garage": {
        hall(b, f, stone, true);
        cover(id, (r) => {
          walls(r, p.front("office", 0xd9cfbb), f, hw, hd, high - 5, high, 3, 4, seed);
          flat(r, high, hw, hd, p.tar[3]!, stone);
          for (let i = 0; i < 4; i++) for (const s of [-1, 1]) block(r, kit.plain(0xf2efe4, 0.8), f, -hw * 0.75 + i * hw * 0.5, high + 0.14, s * hd * 0.62, 0.07, 0.01, hd * 0.26); // prettier-ignore
          roofText(r, paper, f, "GARAGE", 2.8, 0, high + 0.17, 0);
        });
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) block(m, stone, f, s * hw * 0.42, 2.4, -hd * 0.5 + i * hd * 0.5, 0.3, 2.4, 0.3); // prettier-ignore
        break;
      }
      case "coat": {
        const c = [0xc7566b, 0x5f86a8, 0x7a9a6a, 0x9a6a9c, 0xd9a24a][seed % 5]!;
        walls(m, p.front("town", c), f, hw, hd, 0, high, 2.2, 3.4, seed);
        flat(m, high, hw, hd, p.tar[1]!, p.parapet[0]!);
        // A coat on its hanger.
        const cloth = kit.of("cloth", c);
        const top = high + 0.18;
        m.flat(cloth).face([f.at(-0.7, top, -1.5), f.at(0.7, top, -1.5), f.at(1.9, top, 0.2), f.at(1.3, top, 0.7), f.at(0.95, top, 0.2), f.at(1.1, top, 2.6), f.at(-1.1, top, 2.6), f.at(-0.95, top, 0.2), f.at(-1.3, top, 0.7), f.at(-1.9, top, 0.2)], [0, 1, 0]); // prettier-ignore
        for (let i = 0; i < 3; i++) m.flat(paper).box(f.at(0.12, top + 0.02, -0.4 + i * 1), [0.12, 0.02, 0.12], 0); // prettier-ignore
        m.round(p.metal).pipe([f.at(-1.2, top + 0.1, -1.35), f.at(0, top + 0.1, -1.9), f.at(1.2, top + 0.1, -1.35)], 0.07, 6); // prettier-ignore
        block(m, p.awnings[seed % 5]!, f, 0, 2.8, hd + 0.7, hw - 0.6, 0.1, 0.8);
        letters(m, neon[seed % 5]!, "COATS", 1.1, f.at(0, high + 0.5, hd - 0.2), f.out(1, 0, 0), f.out(0, 0.75, -0.66)); // prettier-ignore
        sign(f.at(0, high + 0.6, hd + 0.6), seed % 5);
        break;
      }
      case "police": {
        walls(m, p.front("office", 0x9fb0bd), f, hw, hd, 0, high, 2.2, 3.6, seed);
        flat(m, high, hw, hd, p.tar[1]!, stone);
        block(m, kit.plain(0x27466b, 0.6), f, 0, 3.4, hd + 0.8, 3, 0.18, 1.1);
        for (const s of [-1, 1]) {
          block(m, stone, f, s * 2.6, 1.7, hd + 1.6, 0.25, 1.7, 0.25);
          m.round(kit.glow(0x5fa8ff, 9, { atNight: true })).lathe([[-0.3, 0], [0, 0.3], [0.3, 0]], 10, f.at(s * 2.6, 3.95, hd + 1.6), "y"); // prettier-ignore
        }
        roofText(m, paper, f, "POLICE", 2.7, 0, high + 0.17, 1.6);
        block(m, p.metal, f, -hw * 0.5, high + 1, -hd * 0.45, 1.8, 0.9, 1.5);
        m.round(dark).pipe([f.at(hw * 0.6, high, -hd * 0.5), f.at(hw * 0.6, high + 7, -hd * 0.5)], 0.09, 6); // prettier-ignore
        for (let i = 0; i < 4; i++) block(m, dark, f, hw * 0.6, high + 3 + i * 1.1, -hd * 0.5, 0.9 - i * 0.18, 0.04, 0.04); // prettier-ignore
        break;
      }
      case "home": {
        // The Studio: glass to the north, a garden of easels on the roof.
        walls(m, p.front("ware", 0xd08a5c), f, hw, hd, 0, high, 2.6, 4, seed);
        flat(m, high, hw, hd, p.tar[3]!, p.parapet[0]!);
        for (let i = 0; i < 3; i++) {
          const x = -hw + 2 + i * 4.3;
          m.flat(p.glass).face([f.at(x, high + 0.1, 1), f.at(x + 3.8, high + 0.1, 1), f.at(x + 3.8, high + 2.4, -hd + 1.4), f.at(x, high + 2.4, -hd + 1.4)], f.out(0, 1, 0.4)); // prettier-ignore
          m.flat(p.metal).face([f.at(x, high + 0.1, -hd + 1.2), f.at(x + 3.8, high + 0.1, -hd + 1.2), f.at(x + 3.8, high + 2.4, -hd + 1.4), f.at(x, high + 2.4, -hd + 1.4)], f.out(0, 0, -1)); // prettier-ignore
          for (const s of [0, 3.8]) m.flat(p.brick).face([f.at(x + s, high, 1), f.at(x + s, high, -hd + 1.2), f.at(x + s, high + 2.4, -hd + 1.4)], f.out(s ? 1 : -1, 0, 0)); // prettier-ignore
        }
        // A palette, as large as a car.
        const at = (a: number, r: number): V3 => f.at(-hw * 0.45 + Math.cos(a) * r * 1.35, high + 0.17, hd * 0.52 + Math.sin(a) * r); // prettier-ignore
        m.flat(kit.of("wood", 0xd9a86a)).face(Array.from({ length: 22 }, (_, i) => at((i / 22) * TAU, 2.35)), [0, 1, 0]); // prettier-ignore
        for (let i = 0; i < 6; i++) {
          const a = 2.4 + i * 0.75;
          const [cx, , cz] = at(a, 1.55);
          m.round(kit.plain([0xc62a1e, 0xe8741a, 0xf2bf27, 0x2f7d4a, 0x2867a8, 0x6f4a98][i]!, 0.35)).lathe([[0, 0.42], [0.1, 0.34], [0.14, 0]], 12, [cx, f.y + high + 0.17, cz], "y"); // prettier-ignore
        }
        roofText(m, paper, f, "STUDIO", 1.7, hw * 0.42, high + 0.17, hd * 0.55);
        break;
      }
      case "dock": {
        // A crane over four legs, with rails to the water.
        const paint = kit.of("sheet", 0xe2913a);
        for (const [x, z] of [
          [-9, 4],
          [9, 4],
          [-9, -8],
          [9, -8],
        ] as const) {
          block(m, stone, f, x, 0.3, z, 1.4, 0.45, 1.4);
          m.flat(paint).pipe([f.at(x, 0.6, z), f.at(x * 0.72, 13, z * 0.6 - 1)], 0.45, 4);
        }
        for (const z of [1.4, -5.8]) m.flat(paint).pipe([f.at(-6.6, 13, z), f.at(6.6, 13, z)], 0.5, 4); // prettier-ignore
        for (const x of [-6.6, 6.6]) m.flat(paint).pipe([f.at(x, 13, 1.4), f.at(x, 13, -5.8)], 0.5, 4); // prettier-ignore
        for (const z of [-8, 4]) block(m, dark, f, 0, 0.06, z, 13, 0.05, 0.12);
        const arm = new Model();
        crane(arm, paint, dark, p.glass, 26);
        out.crane = kit.mover(arm);
        kit.stand(out.crane, ...f.at(0, 13.4, -2.2), 2.4);
        const boards = kit.plain(0xf3efe2, 0.7);
        for (const s of [-1, 1]) block(m, boards, f, s * 5, 0.07, 8.6, 0.12, 0.01, 2.4);
        block(m, boards, f, 0, 0.07, 6.2, 5, 0.01, 0.12);
        break;
      }
      default:
        sight(id, b, f);
    }
  }
  function sight(id: string, b: Building, f: Frame): void {
    const { hw, hd, high, seed } = b;
    const flat = (y: number, w = hw, d = hd, tar = p.tar[0]!, rim = stone, z = 0): void => {
      block(m, tar, f, 0, y, z, w - 0.2, 0.12, d - 0.2);
      for (const s of [-1, 1]) {
        block(m, rim, f, s * (w - 0.16), y + 0.25, z, 0.18, 0.42, d);
        block(m, rim, f, 0, y + 0.25, z + s * (d - 0.16), w, 0.42, 0.18);
      }
    };
    const columns = (n: number, w: number, h: number, z: number): void => {
      for (let i = 0; i < n; i++) m.round(stone).lathe([[0, 0.55], [0.3, 0.42], [h - 0.3, 0.36], [h, 0.55]], 10, f.at(-w + (i * 2 * w) / (n - 1), 0, z), "y"); // prettier-ignore
    };
    switch (id) {
      case "theatre": {
        walls(m, p.front("deco", 0xe4b6a0), f, hw, hd, 0, high - 5, 2.6, 4, seed);
        flat(high - 5, hw, hd, p.tar[2]!);
        // The dome over the stalls, the tower of the stage behind.
        m.round(p.copper).lathe([[0, 8.4], [1.2, 8.2], [3.4, 6.7], [5, 4], [5.7, 1.2], [6.4, 1], [7, 0]], 28, f.at(0, high - 4.8, 2.5), "y"); // prettier-ignore
        for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; m.round(p.parapet[0]!).pipe([[0, 8.45], [3.4, 6.8], [5, 4.1], [5.7, 1.3]].map(([y, r]) => f.at(Math.cos(a) * r!, high - 4.8 + y!, 2.5 + Math.sin(a) * r!)), 0.1, 4); } // prettier-ignore
        block(m, p.brick, f, 0, high - 1, -hd * 0.72, hw * 0.8, 4, hd * 0.24);
        block(m, p.tar[1]!, f, 0, high + 3.05, -hd * 0.72, hw * 0.82, 0.12, hd * 0.26);
        columns(6, hw * 0.75, 7, hd + 1.4);
        block(m, stone, f, 0, 7.4, hd + 1, hw * 0.85, 0.5, 1.4);
        block(m, red, f, 0, 3.4, hd + 2.4, hw * 0.7, 0.14, 1.2);
        letters(m, neon[0]!, "ROYAL", 2.4, f.at(0, 8.1, hd + 1.6), f.out(1, 0, 0), f.out(0, 0.8, -0.6)); // prettier-ignore
        sign(f.at(0, 8, hd + 3), 0);
        break;
      }
      case "paper": {
        walls(m, p.front("office", 0xc7ab85), f, hw, hd, 0, high, 1.9, 3.6, seed);
        flat(high);
        block(m, p.metal, f, -hw * 0.5, high + 1.2, -hd * 0.4, 2.6, 1.1, 1.8);
        // An open hand on its roof, as large as a bus, in light.
        const ink = neon[1]!;
        const finger = (x: number, z: number, a: number, l: number): void => m.round(ink).pipe([f.at(x, high + 2.6, z), f.at(x + Math.sin(a) * l, high + 2.6, z - Math.cos(a) * l)], 0.5, 8); // prettier-ignore
        m.round(ink).lathe([[-0.45, 0], [-0.4, 1.75], [0, 2], [0.4, 1.75], [0.45, 0]], 18, f.at(3, high + 2.6, 2.4), "y"); // prettier-ignore
        for (const [i, l] of [2.7, 3.6, 3.9, 3.3].entries()) finger(1.7 + i * 0.86, 1.2, (i - 1.5) * 0.16, l); // prettier-ignore
        finger(4.6, 3, 0.95, 2.2);
        for (const [x, z] of [[1.6, 3], [4.4, 3], [3, 0.6]] as const) block(m, dark, f, x, high + 1.2, z, 0.08, 1.2, 0.08); // prettier-ignore
        sign(f.at(3, high + 4, 1), 1);
        break;
      }
      case "hotel": {
        walls(m, p.front("deco", 0xf2e3c2), f, hw, hd, 0, high - 4, 2.1, 3.3, seed);
        flat(high - 4, hw, hd, p.tar[3]!);
        for (const s of [-1, 1]) {
          const g = new Frame(...f.at(s * hw * 0.74, 0, 0), f.yaw);
          walls(
            m,
            p.front("deco", 0xf2e3c2),
            g,
            hw * 0.24,
            hd * 0.86,
            high - 4,
            high,
            2.1,
            3.3,
            seed,
          );
          hip(m, p.copper, g, hw * 0.24, hd * 0.86, high, 4, 0.5);
        }
        // Palms and a pool on the terrace between the towers.
        block(
          m,
          kit.plain(0x57bcc7, 0.06, { clearcoat: 1 }),
          f,
          0,
          high - 3.82,
          -1,
          5.4,
          0.06,
          2.4,
        );
        block(m, stone, f, 0, high - 3.86, -1, 6, 0.06, 3);
        for (const x of [-7, 7]) palm(m, p, f.at(x, high - 3.9, 2.6), 3);
        for (let i = 0; i < 4; i++) parasol(m, p.awnings[i % 5]!, p.white, f.at(-4.8 + i * 3.2, high - 3.9, 4.4), 1.25); // prettier-ignore
        letters(m, neon[1]!, "GRAND HOTEL", 2.2, f.at(0, high - 3, hd - 0.3), f.out(1, 0, 0), f.out(0, 0.75, -0.66)); // prettier-ignore
        block(m, red, f, 0, 3.2, hd + 1.5, 3.4, 0.14, 1.9);
        block(m, red, f, 0, 0.02, hd + 1.7, 1.4, 0.03, 1.7);
        sign(f.at(-5, high - 2, hd + 1), 1);
        sign(f.at(5, high - 2, hd + 1), 1);
        break;
      }
      case "townhall": {
        walls(m, p.front("town", 0xe6dcc6), f, hw, hd, 0, high - 4, 2.6, 4, seed);
        hip(m, p.tiles[4]!, f, hw, hd, high - 4, 4.5);
        columns(8, hw * 0.55, 8, hd + 1.8);
        gable(m, stone, stone, new Frame(...f.at(0, 0, hd + 0.8), f.yaw), hw * 0.62, 1.6, 8.3, 0.1, "x", 0.2); // prettier-ignore
        const g = new Frame(...f.at(0, 0, 3), f.yaw);
        block(m, stone, g, 0, high + 2, 0, 2.8, 5, 2.8);
        for (const [x, z] of [
          [0, 2.85],
          [0, -2.85],
          [2.85, 0],
          [-2.85, 0],
        ] as const) {
          const a = Math.atan2(x, z);
          const face = (r: number, y: number, dx = 0): V3 => g.at(x * (1 + r) + Math.cos(a) * dx, high + 4.4 + y, z * (1 + r) - Math.sin(a) * dx); // prettier-ignore
          m.flat(kit.plain(0xfaf3dc, 0.5, { emissive: [2.4, 2, 1.2], atNight: true })).face(Array.from({ length: 20 }, (_, i) => face(0.01, Math.sin((i / 20) * TAU) * 1.9, Math.cos((i / 20) * TAU) * 1.9)), g.out(x, 0, z)); // prettier-ignore
          m.flat(dark).face([face(0.02, 0, -0.1), face(0.02, 0, 0.1), face(0.02, 1.6, 0.05), face(0.02, 1.6, -0.05)], g.out(x, 0, z)); // prettier-ignore
          m.flat(dark).face([face(0.02, -0.1, 0), face(0.02, 0.1, 0), face(0.02, 0.35, 1), face(0.02, 0.25, 1.05)], g.out(x, 0, z)); // prettier-ignore
        }
        hip(m, p.copper, g, 2.8, 2.8, high + 7, 5, 0.5);
        m.round(bronze).pipe([g.at(0, high + 11.8, 0), g.at(0, high + 14.6, 0)], 0.09, 6);
        break;
      }
      case "museum": {
        walls(m, p.front("deco", 0xd8c39c), f, hw, hd, 0, high - 2, 3, 5, seed);
        flat(high - 2, hw, hd, p.tar[3]!);
        columns(9, hw * 0.8, 9, hd + 1.4);
        block(m, stone, f, 0, 9.4, hd + 0.8, hw * 0.9, 0.5, 1.6);
        for (let i = 0; i < 4; i++) block(m, stone, f, 0, 0.12 + i * 0.12, hd + 3.4 - i * 0.55, hw * 0.8 - i * 0.3, 0.12, 0.5); // prettier-ignore
        // Glass over the great hall, a pyramid.
        hip(m, p.glass, f, hw * 0.42, hd * 0.5, high - 1.8, 4, 0);
        for (const s of [-1, 1]) block(m, p.glass, f, s * hw * 0.72, high - 1.6, 0, hw * 0.14, 0.3, hd * 0.6); // prettier-ignore
        break;
      }
      case "customs": {
        walls(m, p.front("town", 0xcbb893), f, hw, hd, 0, high - 3, 2.6, 4, seed);
        hip(m, p.copper, f, hw, hd, high - 3, 4.6);
        m.round(stone).lathe([[0, 3.2], [5, 3], [5.2, 3.6], [5.8, 3.6], [6, 0]], 16, f.at(0, high - 1, 0), "y"); // prettier-ignore
        m.round(p.copper).lathe([[0, 3.3], [1.6, 2.9], [2.8, 1.8], [3.4, 0.4], [4.6, 0.1], [4.6, 0]], 16, f.at(0, high + 4.8, 0), "y"); // prettier-ignore
        break;
      }
      case "firehouse": {
        walls(m, p.front("ware", 0xb9402f), f, hw, hd, 0, high, 4, 4.5, seed);
        flat(high, hw, hd, p.tar[1]!, p.white);
        block(m, p.brick, f, hw * 0.7, high + 3, -hd * 0.6, 1.5, 3, 1.5);
        hip(m, p.tiles[1]!, new Frame(...f.at(hw * 0.7, 0, -hd * 0.6), f.yaw), 1.5, 1.5, high + 6, 2, 0.4); // prettier-ignore
        roofText(m, paper, f, "FIRE", 2.8, -1.6, high + 0.17, 0.8);
        for (const x of [-1, 0, 1]) block(m, p.white, f, x * hw * 0.6, 2, hd + 0.06, hw * 0.24, 2, 0.06); // prettier-ignore
        break;
      }
      case "dairy": {
        walls(m, p.front("town", 0xeaf0ec), f, hw, hd, 0, high, 2.6, 3.8, seed);
        flat(high, hw, hd, p.tar[0]!, kit.of("plaster", 0x7fb2c8));
        m.round(p.white).lathe([[0, 1.5], [2.4, 1.5], [3.2, 0.7], [4.2, 0.62], [4.3, 0]], 18, f.at(hw * 0.55, high + 0.1, -1.4), "y"); // prettier-ignore
        roofText(m, paper, f, "MILK", 2.6, -hw * 0.25, high + 0.17, 0.4);
        break;
      }
      case "depot": {
        walls(m, p.front("ware", 0xc08a58), f, hw, hd, 0, high, 3.4, 4.5, seed);
        for (const s of [-1, 0, 1]) gable(m, p.metal, p.brick, new Frame(...f.at((s * hw * 2) / 3, 0, 0), f.yaw), hw / 3, hd, high, 2.4, "z", 0.2); // prettier-ignore
        roofText(m, paper, f, "TRAMS", 2.6, 0, high + 2.7, 0);
        for (const s of [-1, 0, 1]) block(m, dark, f, (s * hw * 2) / 3, 2.2, hd + 0.05, hw / 4.4, 2.2, 0.05); // prettier-ignore
        break;
      }
      case "railway": {
        walls(m, p.front("town", 0xd6a878), f, hw * 0.5, hd, 0, high - 4, 2.6, 4, seed);
        hip(m, p.tiles[4]!, new Frame(f.x, f.y, f.z, f.yaw), hw * 0.5, hd, high - 4, 4.2);
        // Two halls of glass on ribs.
        for (const s of [-1, 1]) {
          const w = hw * 0.25;
          walls(m, p.front("ware", 0xd6a878), f, w, hd, 0, 5, 3, 5, seed, s * hw * 0.75);
          const n = 10;
          for (let i = 0; i < n; i++) {
            const at = (k: number, z: number): V3 => { const a = (k / n) * Math.PI; return f.at(s * hw * 0.75 - Math.cos(a) * w, 5 + Math.sin(a) * w * 0.8, z); }; // prettier-ignore
            const a = ((i + 0.5) / n) * Math.PI;
            m.flat(i % 5 === 2 || i % 5 === 3 ? p.glass : p.metal).face([at(i, hd), at(i + 1, hd), at(i + 1, -hd), at(i, -hd)], f.out(-Math.cos(a), Math.sin(a), 0)); // prettier-ignore
          }
          for (const z of [-hd, 0, hd]) m.flat(dark).pipe(Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * Math.PI; return f.at(s * hw * 0.75 - Math.cos(a) * (w + 0.08), 5 + Math.sin(a) * (w * 0.8 + 0.08), z); }), 0.16, 4); // prettier-ignore
        }
        letters(m, neon[2]!, "CUFF STATION", 2, f.at(0, high - 3.2, hd - 0.2), f.out(1, 0, 0), f.out(0, 0.75, -0.66)); // prettier-ignore
        sign(f.at(0, high - 2, hd + 1), 2);
        break;
      }
      case "observatory": {
        walls(m, p.front("town", 0xe5ddca), f, hw, hd, 0, 5, 2.6, 5, seed);
        flat(5);
        m.round(stone).lathe(
          [
            [0, 5.6],
            [3, 5.6],
            [3, 0],
          ],
          24,
          f.at(0, 5, 0),
          "y",
        );
        const dome: [number, number][] = [
          [0, 5.7],
          [1.6, 5.4],
          [3.4, 4.3],
          [4.8, 2.4],
          [5.4, 0],
        ];
        m.round(kit.plain(0xe8ecec, 0.35, { metallic: 0.6 })).lathe(dome, 28, f.at(0, 8, 0), "y");
        for (let i = 0; i + 1 < dome.length; i++) {
          const [a, c] = [dome[i]!, dome[i + 1]!];
          const at = ([y, r]: [number, number], x: number): V3 => f.at(x, 8 + y + 0.06, Math.sqrt(Math.max(0, r * r - x * x)) + 0.05); // prettier-ignore
          m.flat(dark).face([at(a, -0.8), at(a, 0.8), at(c, 0.8), at(c, -0.8)], f.out(0, 1, 1));
        }
        m.round(bronze).pipe([f.at(0, 11, 2.4), f.at(0, 13.6, 6)], 0.4, 10);
        break;
      }
      case "villa": {
        walls(m, p.front("town", 0xf6eedd), f, hw, hd, 0, high, 2.6, 4, seed);
        hip(m, p.tiles[0]!, f, hw, hd, high, 4.6, 0.7);
        columns(4, 3, 4, hd + 1.8);
        block(m, stone, f, 0, 4.2, hd + 1.1, 3.8, 0.25, 1.4);
        block(m, p.brick, f, hw * 0.5, high + 3, -1, 0.6, 2, 0.6);
        // His head in stone, twice.
        for (const s of [-1, 1]) {
          block(m, stone, f, s * 5.4, 0.9, hd + 2, 0.5, 0.9, 0.5);
          m.round(stone).lathe([[0, 0.5], [0.4, 0.3], [0.7, 0.42], [1.1, 0.4], [1.4, 0]], 10, f.at(s * 5.4, 1.8, hd + 2), "y"); // prettier-ignore
        }
        break;
      }
      case "school": {
        walls(m, p.front("town", 0xc98f6a), f, hw, hd, 0, high, 2.6, 3.7, seed);
        flat(high, hw, hd, p.tar[3]!, p.white);
        // A pencil across its roof.
        const y = high + 0.9;
        m.flat(yellow).pipe([f.at(-8, y, 1), f.at(5.4, y, -1.4)], 0.62, 6);
        m.round(kit.of("wood", 0xe3bd8a)).pipe([f.at(5.3, y, -1.38), f.at(6.2, y, -1.54)], 0.5, 8);
        m.round(dark).pipe([f.at(6.1, y, -1.52), f.at(7.1, y, -1.7)], 0.2, 8);
        m.round(red).pipe([f.at(-9, y, 1.18), f.at(-8, y, 1)], 0.62, 10);
        block(m, p.wood, f, -5, high + 0.35, 0.5, 0.2, 0.35, 0.9);
        block(m, p.wood, f, 3, high + 0.35, -1, 0.2, 0.35, 0.9);
        break;
      }
      case "works": {
        const grey = kit.of("plaster", 0x9a9c9e);
        walls(m, p.front("office", 0x97999b), f, hw, hd, 0, high, 3, 4, seed);
        flat(high, hw, hd, kit.of("tar", 0x8c8f91), grey);
        for (const x of [-9, -3]) {
          m.round(kit.of("sheet", 0xa9acae)).lathe([[0, 2.3], [4.2, 2.3], [5.4, 0.7], [5.6, 0]], 20, f.at(x, high, -3), "y"); // prettier-ignore
          m.round(dark).lathe(
            [
              [4.3, 2.36],
              [4.5, 2.36],
            ],
            20,
            f.at(x, high, -3),
            "y",
          );
        }
        for (const x of [5, 9]) m.round(p.brick).lathe([[0, 1], [11, 0.7], [11.3, 0.85], [11.8, 0.85], [11.8, 0.5]], 14, f.at(x, high, -5.5), "y"); // prettier-ignore
        roofText(m, dark, f, "GREY SONS", 2.3, 0, high + 0.17, 4.6);
        break;
      }
      case "lighthouse": {
        for (let i = 0; i < 5; i++) {
          m.round(i % 2 ? red : p.white).lathe([[i * 4, 3.4 - i * 0.3], [i * 4 + 4, 3.1 - i * 0.3]], 24, f.at(0, 0, 0), "y"); // prettier-ignore
        }
        m.round(stone).lathe(
          [
            [-1, 5],
            [0.6, 4.6],
            [0.6, 0],
          ],
          24,
          f.at(0, 0, 0),
          "y",
        );
        m.round(dark).lathe(
          [
            [20, 0],
            [20, 2.9],
            [20.4, 2.9],
            [20.4, 0],
          ],
          24,
          f.at(0, 0, 0),
          "y",
        );
        m.round(kit.plain(0xbfe6ea, 0.05, { emissive: [14, 11, 6], atNight: true })).lathe([[20.4, 1.4], [23, 1.4]], 16, f.at(0, 0, 0), "y"); // prettier-ignore
        m.round(red).lathe([[23, 0], [23, 2], [24.4, 1], [25, 0.2], [26, 0]], 20, f.at(0, 0, 0), "y"); // prettier-ignore
        const light = new Model();
        const glow = kit.plain(0xfff0c8, 0.5, { emissive: [2.4, 1.9, 1.1], atNight: true, opacity: 0.12 }); // prettier-ignore
        for (const s of [-1, 1]) light.flat(glow).face([[0, 0, 0], [s * 60, 0, -5], [s * 60, 0, 5]], [0, 1, 0]); // prettier-ignore
        out.beacon = kit.mover(light, 1, false);
        break;
      }
      case "wheel": {
        const paint = kit.plain(0xf2ede0, 0.5);
        const R = 14;
        for (const s of [-1, 1]) for (const x of [-5.5, 5.5]) m.flat(red).pipe([f.at(x, 0, s * 3.2), f.at(0, R + 2.6, s * 1.4)], 0.32, 6); // prettier-ignore
        m.round(bronze).pipe([f.at(0, R + 2.6, -1.8), f.at(0, R + 2.6, 1.8)], 0.6, 12);
        const rim = new Model();
        for (const s of [-0.9, 0.9]) {
          for (const r of [R, R - 1.6]) rim.round(paint).pipe(Array.from({ length: 41 }, (_, i): V3 => [Math.cos((i / 40) * TAU) * r, Math.sin((i / 40) * TAU) * r, s]), 0.13, 5); // prettier-ignore
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            rim.flat(i % 2 ? red : yellow).pipe(
              [
                [0, 0, s],
                [Math.cos(a) * R, Math.sin(a) * R, s],
              ],
              0.09,
              4,
            );
          }
        }
        const bulbs = kit.glow(0xffd98a, 9, { atNight: true });
        for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; rim.flat(bulbs).box([Math.cos(a) * (R + 0.25), Math.sin(a) * (R + 0.25), 0], [0.13, 0.13, 0.13], 0); } // prettier-ignore
        out.wheel = kit.mover(rim);
        const cabin = new Model();
        cabin.round(p.awnings[1]!).lathe([[-1.5, 0], [-1.5, 0.9], [-0.6, 1.05], [-0.6, 0]], 10, [0, 0, 0], "y"); // prettier-ignore
        cabin.round(p.white).lathe(
          [
            [-0.1, 1.25],
            [0.3, 0.5],
            [0.45, 0],
          ],
          10,
          [0, 0, 0],
          "y",
        );
        cabin.flat(dark).box([0, -0.4, 0], [0.05, 0.4, 0.9], 0);
        out.gondolas = kit.mover(cabin, 12);
        sign(f.at(0, 6, 4), 1);
        sign(f.at(-6, 14, 2), 0);
        break;
      }
      default:
        walls(m, p.front("town", 0xd9c39c), f, hw, hd, 0, high, 2.4, 3.6, seed);
        flat(high);
    }
  }
  // The brushes of the car washes turn.
  const brush = new Model();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    brush.flat(i % 2 ? red : kit.plain(0x3f7fb5, 0.8)).box([Math.cos(a) * 0.42, 1.3, Math.sin(a) * 0.42], [0.42, 1.2, 0.05], 0, -a); // prettier-ignore
  }
  out.brushes = kit.mover(brush, 4);
  // Phone boxes, and a sign at every door that matters.
  const box = kit.of("lacquer", 0xc4301f, { clearcoat: 0.7 });
  for (const q of city.places.values()) {
    if (q.kind !== "phone") continue;
    const f = new Frame(q.x, city.land(q.x, q.z), q.z, q.yaw);
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) block(m, box, f, x, 1.25, z, 0.07, 1.25, 0.07); // prettier-ignore
    block(m, p.glass, f, 0, 1.2, 0, 0.47, 0.95, 0.47);
    block(m, box, f, 0, 0.18, 0, 0.55, 0.18, 0.55);
    m.round(box).box(f.at(0, 2.5, 0), [0.62, 0.16, 0.62], 0.1, f.yaw);
    m.round(box).lathe(
      [
        [0, 0.5],
        [0.12, 0.42],
        [0.22, 0.2],
        [0.24, 0],
      ],
      14,
      f.at(0, 2.64, 0),
      "y",
    );
    block(m, kit.plain(0xfff2cf, 0.4, { emissive: [5, 3.8, 2], atNight: true }), f, 0, 2.3, 0, 0.5, 0.09, 0.56); // prettier-ignore
  }
  kit.place(m);
  await tunnels(kit, city, p, out);
  return out;
}
/** A lattice arm with its cabin, turning around y. +x is where it reaches. */
export function crane(
  m: Model,
  paint: MaterialId,
  dark: MaterialId,
  glass: MaterialId,
  long: number,
): void {
  // prettier-ignore
  m.flat(paint).box([-0.6, 1.4, 0], [2.6, 1.4, 1.6], 0.08);
  m.flat(glass).box([2.05, 1.5, 0.5], [0.12, 0.8, 0.9], 0);
  m.flat(dark).box([-3.6, 1.6, 0], [1, 1, 1.4], 0.05);
  const tip = [long, long * 0.42 + 2.6] as const;
  for (const s of [-1, 1]) {
    m.flat(paint).pipe(
      [
        [1.4, 2.4, s * 1.1],
        [tip[0], tip[1], s * 0.25],
      ],
      0.17,
      4,
    );
    m.flat(paint).pipe(
      [
        [0.4, 3.8, s * 1.1],
        [tip[0], tip[1] + 0.7, s * 0.25],
      ],
      0.13,
      4,
    );
    for (let i = 0; i < 12; i++) {
      const at = (t: number, up: number): V3 => [1.4 + (tip[0] - 1.4) * t, (up ? 3.8 : 2.4) + (tip[1] + up * 0.7 - (up ? 3.8 : 2.4)) * t, s * (1.1 - 0.85 * t)]; // prettier-ignore
      m.flat(paint).pipe([at(i / 12, 0), at((i + 0.5) / 12, 1), at((i + 1) / 12, 0)], 0.07, 4);
    }
  }
  m.flat(dark).pipe(
    [
      [tip[0], tip[1], 0],
      [tip[0], tip[1] - 9, 0],
    ],
    0.05,
    4,
  );
  m.flat(dark).pipe(
    [
      [-1.6, 5.4, 0],
      [tip[0], tip[1] + 0.7, 0],
    ],
    0.05,
    4,
  );
  m.flat(paint).pipe(
    [
      [-1.6, 2.6, 0],
      [-1.6, 5.4, 0],
    ],
    0.14,
    4,
  );
  m.flat(dark).box([tip[0], tip[1] - 9.4, 0], [0.3, 0.4, 0.3], 0.05);
}
export function palm(m: Model, p: Palette, at: V3, high: number): void {
  m.round(p.wood).pipe([at, [at[0] + 0.3, at[1] + high * 0.6, at[2]], [at[0] + 0.5, at[1] + high, at[2] + 0.1]], 0.12, 6); // prettier-ignore
  const [x, y, z] = [at[0] + 0.5, at[1] + high, at[2] + 0.1];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const q = (r: number, h: number, w: number): V3 => [
      x + c * r - s * w,
      y + h,
      z + s * r + c * w,
    ];
    for (const [r0, h0, w0, r1, h1, w1] of [
      [0, 0, 0.05, 0.8, 0.35, 0.32],
      [0.8, 0.35, 0.32, 1.7, 0.05, 0.28],
      [1.7, 0.05, 0.28, 2.3, -0.6, 0.02],
    ] as const) {
      // prettier-ignore
      m.flat(p.leaf).face([q(r0, h0, -w0), q(r0, h0, w0), q(r1, h1, w1), q(r1, h1, -w1)], [0, 1, 0]);
      m.flat(p.leaf).face([q(r0, h0, -w0), q(r0, h0, w0), q(r1, h1, w1), q(r1, h1, -w1)], [0, -1, 0]); // prettier-ignore
    }
  }
}
export function parasol(m: Model, a: MaterialId, b: MaterialId, at: V3, r: number): void {
  for (let i = 0; i < 8; i++) {
    const [t, u] = [(i / 8) * TAU, ((i + 1) / 8) * TAU];
    m.flat(i % 2 ? a : b).face([[at[0], at[1] + 2.5, at[2]], [at[0] + Math.cos(t) * r, at[1] + 2, at[2] + Math.sin(t) * r], [at[0] + Math.cos(u) * r, at[1] + 2, at[2] + Math.sin(u) * r]], [0, 1, 0]); // prettier-ignore
  }
  m.flat(b).pipe([at, [at[0], at[1] + 2.5, at[2]]], 0.04, 5);
}

/** The hill over a tunnel, its mouths, and the walls that one sees when the hill is taken away. */
async function tunnels(kit: Kit, city: City, p: Palette, out: Places): Promise<void> {
  const rock = kit.of("setts", 0x8a8070);
  const lining = kit.of("plaster", 0xe0c998);
  const grass = kit.of("grass", 0x5f7d34, { translucency: 0.3 });
  for (const e of city.edges) {
    if (!e.tunnel) continue;
    await breathe();
    const a = city.nodes[e.a]!;
    const [from, to] = [e.tunnel[0] * e.long, e.tunnel[1] * e.long];
    const wide = e.half + e.pave;
    const at = (s: number, d: number, up: number): V3 => {
      const [x, z] = [a.x + e.dx * s - e.dz * d, a.z + e.dz * s + e.dx * d];
      return [x, city.land(x, z) + up, z];
    };
    const m = new Model();
    const n = Math.ceil((to - from) / 5);
    const inner = 5.2;
    for (let i = 0; i < n; i++) {
      const [s, t] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
      for (const side of [-1, 1]) {
        m.flat(lining).face([at(s, side * wide, 0), at(t, side * wide, 0), at(t, side * wide, inner), at(s, side * wide, inner)], [e.dz * side, 0, -e.dx * side]); // prettier-ignore
        m.flat(kit.plain(0xffe2a8, 0.5, { emissive: [6, 4.4, 2] })).box(at((s + t) / 2, side * (wide - 0.12), 3.9), [0.6, 0.12, 0.08], 0.02, -Math.atan2(e.dz, e.dx)); // prettier-ignore
      }
    }
    kit.place(m);
    const hill = new Model();
    const foot = wide + 15;
    const steps = 9;
    /** Across the hill: how far out and how high, by a share from 0, the crown, to 1, its foot. */
    const row = (s: number, k: number, side: number): V3 => {
      const u = k / steps;
      const end = Math.min(1, Math.min(s - from, to - s) / 26);
      const crown =
        inner + 0.8 + 5 * Math.sin((end * Math.PI) / 2) * (1 + 0.16 * Math.sin(s * 0.21 + side));
      const d = u * foot;
      const h = d < wide ? 1 : 0.5 + 0.5 * Math.cos(((d - wide) / (foot - wide)) * Math.PI);
      return at(s, side * d, crown * h + 0.05);
    };
    const m2 = Math.ceil((to - from) / 4);
    for (let i = 0; i < m2; i++)
      for (let k = 0; k < steps; k++)
        for (const side of [-1, 1]) {
          const [s, t] = [from + ((to - from) * i) / m2, from + ((to - from) * (i + 1)) / m2];
          hill.round(grass).face([row(s, k, side), row(t, k, side), row(t, k + 1, side), row(s, k + 1, side)], [0, 1, 0]); // prettier-ignore
        }
    for (const [s, dir] of [
      [from, -1],
      [to, 1],
    ] as const) {
      const face: V3 = [e.dx * dir, 0, e.dz * dir];
      for (const side of [-1, 1]) {
        for (let k = 0; k < steps; k++) {
          const [q, r] = [row(s, k, side), row(s, k + 1, side)];
          const base = (v: V3): V3 => [v[0], city.land(v[0], v[2]) + (k * foot < wide * steps - 1 ? inner - 0.4 : -0.3), v[2]]; // prettier-ignore
          hill.flat(rock).face([q, r, base(r), base(q)], face);
        }
        hill.flat(rock).box(at(s, side * (wide + 0.7), 2.8), [0.7, 3.2, 0.7], 0.1, -Math.atan2(e.dz, e.dx)); // prettier-ignore
      }
      hill.flat(rock).box(at(s, 0, inner + 0.7), [0.6, 0.6, wide + 1.6], 0.1, -Math.atan2(e.dz, e.dx)); // prettier-ignore
    }
    for (let i = 0; i < 26; i++) {
      const s = from + 4 + (((i * 37) % 100) / 100) * (to - from - 8);
      const side = i % 2 ? 1 : -1;
      const q = row(s, 1 + ((i * 5) % 7), side);
      hill.round(p.leaf).lathe(
        [
          [-0.4, 0],
          [0.2, 1.3],
          [1.1, 1.5],
          [2, 0.9],
          [2.4, 0],
        ],
        9,
        q,
        "y",
      );
    }
    out.roofs.set(city.coverAt(...((): [number, number] => { const q = at((from + to) / 2, 0, 0); return [q[0], q[2]]; })()), kit.place(hill)); // prettier-ignore
  }
}
