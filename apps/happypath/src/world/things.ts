/** What one carries, as things: some 40 cm, around the origin, their face towards +z. */
import { ball, turned } from "../look/forms";
import { drawIcon } from "../look/icons";
import { type Kit, Model } from "../look/kit";
import { boardMesh, type Prints } from "./plates";
import type { V3 } from "@vektor/shell";

/** Sheets of paper with something on them. */
const PAPERS: Readonly<Record<string, readonly [string, string]>> = {
  proof: ["#f7efda", "#b3311a"],
  signature: ["#f7efda", "#1d3a6b"],
  anna: ["#f2ead8", "#2b4f7a"],
  ben: ["#f2ead8", "#2b6a4a"],
  photo: ["#fbf7ee", "#4a3a2a"],
  letter: ["#efe0bd", "#7a3a22"],
  stamp: ["#e8dcc0", "#a5321c"],
};

/** Makes the shape of a thing as `count` movers, and returns the first slot. */
export function thing(kit: Kit, prints: Prints, item: string, count: number): number {
  const { of, brass } = kit.stuff;
  const m = new Model();
  const paper = PAPERS[item];
  if (paper || !SHAPES[item]) {
    const [ground, ink] = paper ?? ["#f7efda", "#1d3a36"];
    const small = item === "stamp";
    const [w, h] = small ? [0.34, 0.4] : item === "letter" ? [0.56, 0.38] : [0.4, 0.52];
    const material = prints.make(
      small ? 160 : 224,
      Math.round(((small ? 160 : 224) * h) / w / 4) * 4,
      (c, cw, ch) => {
        c.fillStyle = ground;
        c.fillRect(0, 0, cw, ch);
        for (let i = 0; i < 400; i++) {
          c.fillStyle = i % 2 ? "rgba(120,90,40,.07)" : "rgba(255,255,255,.15)";
          c.fillRect((i * 71.3) % cw, (i * 37.7) % ch, 3, 2);
        }
        c.strokeStyle = ink;
        c.lineWidth = 5;
        if (item === "letter") {
          c.beginPath();
          c.moveTo(4, 6);
          c.lineTo(cw / 2, ch * 0.56);
          c.lineTo(cw - 4, 6);
          c.stroke();
          c.fillStyle = "#b3311a";
          c.beginPath();
          c.arc(cw / 2, ch * 0.54, 17, 0, 7);
          c.fill();
          c.strokeRect(3, 3, cw - 6, ch - 6);
        } else {
          c.strokeRect(9, 9, cw - 18, ch - 18);
          drawIcon(c, item, cw / 2, ch * 0.5, Math.min(cw, ch) * 0.72, false, 4.5);
        }
      },
      0.8,
    );
    return kit.moverRaw(boardMesh(w, h, small ? 0.03 : 0.035), material, count);
  }
  SHAPES[item]!(m, of, brass);
  return kit.mover(m, count);
}

const SHAPES: Readonly<
  Record<string, (m: Model, of: Kit["stuff"]["of"], brass: Kit["stuff"]["brass"]) => void>
> = {
  key(m, of) {
    const red = m.round(of("lacquer", 0xd23a22, { clearcoat: 1 }));
    const bow: V3[] = Array.from({ length: 25 }, (_, i): V3 => {
      const a = (i / 24) * Math.PI * 2;
      return [Math.sin(a) * 0.12, 0.17 + Math.cos(a) * 0.12, 0];
    });
    red.pipe(bow, 0.035, 10);
    red.pipe(
      [
        [0, 0.05, 0],
        [0, -0.34, 0],
      ],
      0.035,
      10,
    );
    for (const y of [-0.3, -0.2])
      m.flat(of("lacquer", 0xd23a22, { clearcoat: 1 })).box(
        [0.07, y, 0],
        [0.07, 0.025, 0.025],
        0.008,
      );
  },
  pension(m, of, brass) {
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 5 - k; i++)
        turned(
          m.round(brass),
          [(k - 1) * 0.17, -0.16 + i * 0.05, (k % 2) * 0.09],
          [
            [0, 0],
            [0, 0.1],
            [0.04, 0.1],
            [0.045, 0.085],
            [0.045, 0],
          ],
          22,
        );
    m.flat(of("cloth", 0x9fb98c)).box([0, -0.19, 0], [0.3, 0.02, 0.17], 0.01);
  },
  tape(m, of, brass) {
    m.flat(of("lacquer", 0x2a2d30, { clearcoat: 0.5 })).box([0, 0, 0], [0.27, 0.17, 0.035], 0.02);
    m.flat(of("cloth", 0xf6ecd2)).box([0, 0.035, 0], [0.23, 0.095, 0.039], 0.01);
    m.flat(of("cloth", 0xd2492e)).box([0, 0.105, 0], [0.23, 0.015, 0.041], 0.004);
    for (const s of [-1, 1]) {
      const reel = m.flat(brass);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        reel.box(
          [s * 0.1 + Math.cos(a) * 0.035, 0.01 + Math.sin(a) * 0.035, 0],
          [0.014, 0.014, 0.046],
          0.004,
          0,
        );
      }
    }
  },
  whistle(m, _of, brass) {
    const b = m.round(brass);
    ball(b, [0, 0, 0], [0.15, 0.15, 0.09], 24, 0.8);
    m.flat(brass).box([0.2, 0.085, 0], [0.18, 0.05, 0.07], 0.02);
    b.pipe(
      [
        [-0.15, 0.08, 0],
        [-0.23, 0.16, 0],
        [-0.17, 0.24, 0],
        [-0.1, 0.14, 0],
      ],
      0.018,
      8,
    );
  },
  sausage(m, of) {
    const skin = m.round(of("lacquer", 0xa5432a, { clearcoat: 0.8 }));
    ball(skin, [0, 0, 0], [0.32, 0.095, 0.095], 26, 1, ([x, y, z]) => [
      x,
      y + x * x * 1.1 - 0.05,
      z,
    ]);
    for (const s of [-1, 1]) ball(skin, [s * 0.335, 0.07, 0], [0.03, 0.03, 0.03], 8);
  },
  dog(m, of) {
    // A bone, while he himself comes running.
    const bone = m.round(of("cloth", 0xf4ead2));
    bone.pipe(
      [
        [-0.2, 0, 0],
        [0.2, 0, 0],
      ],
      0.055,
      12,
    );
    for (const x of [-1, 1])
      for (const y of [-1, 1]) ball(bone, [x * 0.24, y * 0.06, 0], [0.08, 0.08, 0.07], 14);
  },
};
