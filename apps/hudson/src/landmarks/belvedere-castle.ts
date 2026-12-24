/**
 * Belvedere Castle, 1872, on Vista Rock in Central Park: a little castle of dark stone with battlements, a round turret under a
 * pointed roof, and open wooden pavilions with steep roofs on its terrace over Turtle Pond.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type P2, rect, type V3 } from "./kit/shape";

/** The rock is this high; the castle stands on it. */
const G = 5;

/** A ledge of rock: a ragged ring `r` times around, narrowing upwards. */
function rock(kit: Kit): void {
  const jag = [1, 0.82, 1.12, 0.9, 1.05, 0.78, 1.18, 0.93, 1.02, 0.85, 1.1, 0.95, 0.88, 1.08];
  const ring = (rx: number, rz: number, turn: number): P2[] =>
    jag.map((_, i): P2 => {
      const a = (i / jag.length) * Math.PI * 2;
      const k = jag[(i + turn) % jag.length]!;
      return [1 + Math.cos(a) * rx * k, 1 + Math.sin(a) * rz * k];
    });
  for (const level of ["near", "far"] as const) {
    const stone = kit[level]("graniteGrey");
    stone.walls(ring(24, 19, 0), { from: -3, to: 2.4, into: ring(20, 15, 3), top: true });
    stone.walls(ring(17, 12.5, 5), { from: 2.3, to: G, into: ring(14, 10.5, 8) });
  }
}

/** Battlements along the walls of a rectangle at height `y`. */
function crenels(kit: Kit, x: number, z: number, w: number, d: number, y: number): void {
  for (const [len, turned] of [
    [w, false],
    [d, true],
  ] as const)
    for (const s of [-1, 1]) {
      const n = Math.max(2, Math.round(len / 1.6));
      for (let i = 0; i < n; i++) {
        const a = -len / 2 + (len * (i + 0.5)) / n;
        const [cx, cz] = turned ? [x + s * (w / 2 - 0.25), z + a] : [x + a, z + s * (d / 2 - 0.25)];
        kit
          .near("graniteGrey")
          .box([cx, y + 0.45, cz], turned ? [0.5, 0.9, len / n / 1.8] : [len / n / 1.8, 0.9, 0.5]);
      }
    }
}

/** A wooden pavilion: posts, a railing and a steep roof. */
function pavilion(kit: Kit, x: number, z: number, w: number, d: number, from: number): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      kit
        .near("wood")
        .box([x + sx * (w / 2 - 0.2), from + 1.6, z + sz * (d / 2 - 0.2)], [0.3, 3.2, 0.3]);
  kit
    .near("wood")
    .walls(rect(x, z, w + 0.2, d + 0.2), { from: from + 3.2, to: from + 3.6, bottom: true });
  for (const level of ["near", "far"] as const)
    kit[level]("steelGreen").walls(rect(x, z, w + 0.9, d + 0.9), {
      from: from + 3.6,
      to: from + 7,
      into: rect(x, z, w > d ? w - d : 0.2, d > w ? d - w : 0.2),
    });
  for (const s of [-1, 1]) {
    kit.near("lineDark").line(
      [
        [x - w / 2, from + 1, z + (s * d) / 2],
        [x + w / 2, from + 1, z + (s * d) / 2],
      ],
      0.06,
    );
    kit.near("lineDark").line(
      [
        [x + (s * w) / 2, from + 1, z - d / 2],
        [x + (s * w) / 2, from + 1, z + d / 2],
      ],
      0.06,
    );
  }
  kit.near("gold").box([x, from + 7.4, z], [0.3, 0.8, 0.3]);
}

/** A tall arched window on the face at `z` looking to -z. */
function slit(kit: Kit, x: number, y: number, z: number, out: number): void {
  kit.near("warmWindow").facing(
    arch(x, y, 1, y + 1.6, y + 2.3, 3).map(([a, b]): V3 => [a, b, z + out * 0.08]),
    [0, 0, out],
  );
}

export const belvedereCastle: Model = {
  id: "belvedere-castle",
  marks: [52],
  at: [94, 33.1, -5478],
  bearing: 29,
  build(kit) {
    rock(kit);
    const stone = (x: number, z: number, w: number, d: number, from: number, to: number): void => {
      kit.both("graniteGrey").walls(rect(x, z, w, d), { from, to });
    };
    // The terrace with its parapet, the hall and the higher room behind it.
    stone(-3, 0, 17, 13, G - 1, G + 1.2);
    crenels(kit, -3, 0, 17, 13, G + 1.2);
    stone(3.5, 2.5, 8, 9, G, G + 8);
    crenels(kit, 3.5, 2.5, 8, 9, G + 8);
    kit.near("floodStoneMid").walls(rect(3.5, 2.5, 8.4, 9.4), {
      from: G + 7.1,
      to: G + 7.6,
      bottom: true,
    });
    for (const x of [1.5, 3.5, 5.5]) {
      slit(kit, x, G + 1.6, -2, -1);
      slit(kit, x, G + 4.4, -2, -1);
      slit(kit, x, G + 1.6, 7, 1);
    }
    // The turret: eight sides, a corbelled crown and a tall cone.
    const [x, z] = [8, 5];
    for (const level of ["near", "far"] as const) {
      const n = level === "near" ? 12 : 6;
      kit[level]("graniteGrey").lathe(
        [x, G, z],
        [
          [-1, 2.9],
          [11.4, 2.6],
          [12.2, 3.2],
          [13.6, 3.2],
          [13.6, 2.6],
        ],
        n,
      );
      kit[level]("steelDark").lathe(
        [x, G, z],
        [
          [13.5, 2.9],
          [19.6, 0.05],
        ],
        n,
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      kit
        .near("warmWindow")
        .box([x + Math.cos(a) * 2.75, G + 10.2, z + Math.sin(a) * 2.75], [0.5, 1.2, 0.5]);
    }
    kit.near("lineDark").line(
      [
        [x, G + 19.4, z],
        [x, G + 22.5, z],
      ],
      0.08,
    );
    // A second, slim turret.
    kit.both("graniteGrey").walls(circle(0, 6, 1.3, 8), { from: G, to: G + 10.6 });
    kit.near("steelDark").lathe(
      [0, G, 6],
      [
        [10.6, 1.5],
        [13, 0.05],
      ],
      8,
    );
    pavilion(kit, -8, -2.6, 5.4, 5.4, G + 1.2);
    pavilion(kit, -2, 3, 4.2, 5.6, G + 1.2);
    kit.solid([x, G, z], [x, G + 19, z], 5);
  },
};
