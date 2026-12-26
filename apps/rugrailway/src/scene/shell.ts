/** Walls, floor, window, curtains and door: the room itself. */
import type { V3 } from "@vektor/shell";
import { ROOM } from "../core/room";
import { type Kit, Model, random } from "../look/kit";
import { ball, sheet } from "./forms";

const [X0, , Z0] = ROOM.min;
const [X1, TOP, Z1] = ROOM.max;
/** The opening of the window. */
export const WINDOW = { min: [-2.2, 8.6], max: [9.2, 20.4] } as const;
/** How thick the outer wall is. */
const THICK = 2.6;

/** A picture that a child has painted, on a canvas of 256 x 192. */
type Painter = (c: OffscreenCanvasRenderingContext2D) => void;
const crayon = (c: OffscreenCanvasRenderingContext2D, colour: string, wide = 7): void => {
  c.strokeStyle = c.fillStyle = colour;
  c.lineWidth = wide;
  c.lineCap = c.lineJoin = "round";
};
const line = (c: OffscreenCanvasRenderingContext2D, ...p: number[]): void => {
  c.beginPath();
  c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
};
const ring = (
  c: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill = false,
): void => {
  c.beginPath();
  c.arc(x, y, r, 0.2, 6.6);
  if (fill) c.fill();
  c.stroke();
};
const DRAWINGS: readonly Painter[] = [
  (c) => {
    crayon(c, "#4f8f4a", 9);
    line(c, 6, 160, 60, 152, 130, 160, 250, 150);
    crayon(c, "#d4402f");
    c.fillRect(40, 92, 74, 42);
    c.fillRect(40, 62, 30, 34);
    crayon(c, "#2f62a8");
    c.fillRect(126, 100, 50, 34);
    crayon(c, "#e8a32c");
    c.fillRect(188, 100, 50, 34);
    crayon(c, "#2c2c34", 6);
    for (const x of [56, 96, 138, 166, 200, 228]) ring(c, x, 140, 9);
    line(c, 114, 122, 126, 122);
    line(c, 176, 122, 188, 122);
    line(c, 98, 92, 98, 70);
    crayon(c, "#8b8f98", 5);
    ring(c, 104, 50, 9);
    ring(c, 122, 34, 13);
    ring(c, 150, 24, 16);
    crayon(c, "#f0b429", 6);
    ring(c, 222, 34, 16, true);
  },
  (c) => {
    crayon(c, "#5aa05a", 10);
    line(c, 8, 170, 248, 168);
    crayon(c, "#c79a3a", 8);
    line(c, 50, 160, 160, 160, 186, 130, 190, 96);
    crayon(c, "#b5532f", 8);
    for (const r of [52, 38, 24, 10]) ring(c, 104, 108, r);
    crayon(c, "#2c2c34", 5);
    line(c, 188, 96, 180, 74);
    line(c, 192, 96, 204, 76);
    ring(c, 194, 112, 2);
    crayon(c, "#d4402f", 5);
    line(c, 200, 124, 206, 128, 212, 124);
  },
  (c) => {
    c.fillStyle = "#24365e";
    c.fillRect(0, 0, 256, 192);
    crayon(c, "#f4d35e", 6);
    ring(c, 196, 50, 24, true);
    c.fillStyle = "#24365e";
    c.beginPath();
    c.arc(208, 44, 22, 0, 7);
    c.fill();
    for (const [x, y] of [
      [40, 36],
      [96, 24],
      [140, 60],
      [66, 84],
      [226, 104],
    ] as const) {
      line(c, x - 6, y, x + 6, y);
      line(c, x, y - 6, x, y + 6);
    }
    crayon(c, "#a9785a", 8);
    line(c, 60, 190, 60, 120, 110, 96, 160, 120, 160, 190);
    crayon(c, "#ffd98a");
    c.fillRect(82, 132, 22, 22);
    c.fillRect(120, 132, 22, 22);
  },
];

function pictures(kit: Kit): void {
  const { engine, m } = kit;
  const frame = new Model();
  const hang = (i: number, at: V3, wide: number, side: "far" | "left", tilt: number): void => {
    const picture = engine.createPicture(256, 192);
    const canvas = new OffscreenCanvas(256, 192);
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#f7f2e6";
    c.fillRect(0, 0, 256, 192);
    DRAWINGS[i]!(c);
    picture.update(canvas);
    const material = engine.addMaterial({ baseColor: [0.9, 0.87, 0.8], roughness: 0.85, picture });
    const [w, h] = [wide / 2, wide * 0.375];
    const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
    const put = (a: number, b: number, out: number): V3 => {
      const [x, y] = [a * ct - b * st, a * st + b * ct];
      return side === "far"
        ? [at[0] + x, at[1] + y, at[2] + out]
        : [at[0] + out, at[1] + y, at[2] - x];
    };
    const n: V3 = side === "far" ? [0, 0, 1] : [1, 0, 0];
    const vertices: number[] = [];
    for (const [a, b, u, v] of [
      [-w, -h, 0, 1],
      [w, -h, 1, 1],
      [w, h, 1, 0],
      [-w, h, 0, 0],
    ] as const)
      vertices.push(...put(a, b, 0.05), ...n, u, v);
    kit.raw(
      material,
      { vertices: new Float32Array(vertices), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) },
      false,
    );
    // Strips of coloured tape hold it.
    for (const [a, b] of [
      [-w, h],
      [w, h],
    ] as const)
      frame
        .flat(i % 2 ? m.paperBlue : m.paperRed)
        .face(
          [
            put(a - 0.3, b - 0.12, 0.06),
            put(a + 0.3, b - 0.12, 0.06),
            put(a + 0.3, b + 0.12, 0.06),
            put(a - 0.3, b + 0.12, 0.06),
          ],
          n,
        );
  };
  hang(0, [-7.2, 13.4, Z0], 4.2, "far", 0.03);
  hang(1, [X0, 14.6, -3.4], 4, "left", -0.04);
  hang(2, [X0, 13.2, -9.2], 4, "left", 0.05);
  kit.place(frame, false);
}

/** Little flags on a string from wall to wall, along the far wall and the left one. */
function flags(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const colours = [m.paperRed, m.paper, m.paperBlue, m.paper];
  const run = (a: V3, b: V3, sag: number, n: number, out: V3): void => {
    const at = (t: number): V3 => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
    model.round(m.cream).pipe(
      Array.from({ length: 25 }, (_, i) => at(i / 24)),
      0.035,
      5,
    );
    const along = [b[0] - a[0], b[2] - a[2]];
    const l = Math.hypot(...along);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i + 0.5) / n);
      const [ux, uz] = [along[0]! / l, along[1]! / l];
      const sway = 0.1 * Math.sin(i * 2.3);
      const p: V3[] = [
        [x - ux * 0.62, y, z - uz * 0.62],
        [x + ux * 0.62, y, z + uz * 0.62],
        [x + out[0] * (0.12 + sway), y - 1.5, z + out[2] * (0.12 + sway)],
      ];
      const part = model.flat(colours[i % 4]!);
      part.face(p, out);
      part.face(p, [-out[0], 0, -out[2]]);
    }
  };
  run([X0 + 0.2, 21.5, Z0 + 0.3], [-3.4, 22.2, Z0 + 0.3], 1.3, 9, [0, 0, 1]);
  run([X0 + 0.25, 21.5, Z0 + 0.4], [X0 + 0.25, 21.8, 6], 1.7, 13, [1, 0, 0]);
  kit.place(model);
}

export function buildShell(kit: Kit): void {
  const { m } = kit;
  const room = new Model();
  const wall = room.flat(m.wall);
  const [wx0, wy0] = WINDOW.min;
  const [wx1, wy1] = WINDOW.max;
  const far = (x0: number, y0: number, x1: number, y1: number): void =>
    wall.face(
      [
        [x0, y0, Z0],
        [x1, y0, Z0],
        [x1, y1, Z0],
        [x0, y1, Z0],
      ],
      [0, 0, 1],
    );
  far(X0, 0, wx0, TOP);
  far(wx1, 0, X1, TOP);
  far(wx0, 0, wx1, wy0);
  far(wx0, wy1, wx1, TOP);
  wall.face(
    [
      [X0, 0, Z0],
      [X0, 0, Z1],
      [X0, TOP, Z1],
      [X0, TOP, Z0],
    ],
    [1, 0, 0],
  );
  wall.face(
    [
      [X1, 0, Z0],
      [X1, 0, Z1],
      [X1, TOP, Z1],
      [X1, TOP, Z0],
    ],
    [-1, 0, 0],
  );
  wall.face(
    [
      [X0, 0, Z1],
      [X1, 0, Z1],
      [X1, TOP, Z1],
      [X0, TOP, Z1],
    ],
    [0, 0, -1],
  );
  room.flat(m.plaster).face(
    [
      [X0, TOP, Z0],
      [X1, TOP, Z0],
      [X1, TOP, Z1],
      [X0, TOP, Z1],
    ],
    [0, -1, 0],
  );
  room.flat(m.floor).face(
    [
      [X0, 0, Z0],
      [X1, 0, Z0],
      [X1, 0, Z1],
      [X0, 0, Z1],
    ],
    [0, 1, 0],
  );

  // Skirting and a rail where the paper ends at the ceiling.
  const trim = room.flat(m.trim);
  for (const [y, h, d] of [
    [0.55, 0.55, 0.09],
    [TOP - 0.45, 0.45, 0.14],
  ] as const) {
    trim.box([0, y, Z0 + d], [X1, h, d], 0.05);
    trim.box([X0 + d, y, 3], [d, h, 19], 0.05);
    trim.box([X1 - d, y, 3], [d, h, 19], 0.05);
    trim.box([0, y, Z1 - d], [X1, h, d], 0.05);
  }

  // The window: reveal, sill, frame with a cross.
  const cx = (wx0 + wx1) / 2;
  const cy = (wy0 + wy1) / 2;
  const [hx, hy] = [(wx1 - wx0) / 2, (wy1 - wy0) / 2];
  const back = Z0 - THICK;
  const reveal = room.flat(m.plaster);
  reveal.face(
    [
      [wx0, wy0, Z0],
      [wx0, wy1, Z0],
      [wx0, wy1, back],
      [wx0, wy0, back],
    ],
    [1, 0, 0],
  );
  reveal.face(
    [
      [wx1, wy0, Z0],
      [wx1, wy1, Z0],
      [wx1, wy1, back],
      [wx1, wy0, back],
    ],
    [-1, 0, 0],
  );
  reveal.face(
    [
      [wx0, wy1, Z0],
      [wx1, wy1, Z0],
      [wx1, wy1, back],
      [wx0, wy1, back],
    ],
    [0, -1, 0],
  );
  trim.box([cx, wy0 - 0.12, Z0 - THICK / 2 + 0.5], [hx + 0.5, 0.16, THICK / 2 + 0.5], 0.05);
  const z = Z0 - 1.7;
  for (const s of [-1, 1]) {
    trim.box([cx + s * (hx - 0.3), cy, z], [0.3, hy, 0.25], 0.05);
    trim.box([cx, cy + s * (hy - 0.3), z], [hx, 0.3, 0.25], 0.05);
    // Wings that meet in the middle.
    trim.box([cx + s * 0.34, cy, z + 0.1], [0.3, hy - 0.5, 0.22], 0.05);
    trim.box([cx + s * hx * 0.5, cy + hy * 0.36, z + 0.05], [hx * 0.5 - 0.4, 0.14, 0.14], 0.03);
  }
  room.round(m.brass).box([cx + 0.2, cy - 0.6, z + 0.42], [0.1, 0.5, 0.1], 0.05);
  kit.place(room);
  // The wall has a thickness for the sun: a box around the room that lets nothing through.
  const outer = new Model();
  const skin = outer.flat(m.trim);
  const t = 0.4;
  skin.box([X0 - t, TOP / 2, 3], [t - 0.02, TOP / 2 + 1, 22]);
  skin.box([X1 + t, TOP / 2, 3], [t - 0.02, TOP / 2 + 1, 22]);
  skin.box([0, TOP / 2, Z1 + t], [X1 + 1, TOP / 2 + 1, t - 0.02]);
  skin.box([0, TOP + t, 3], [X1 + 1, t - 0.02, 22]);
  const zb = Z0 - THICK / 2;
  const d = THICK / 2 - 0.02;
  skin.box([(X0 - 1 + wx0) / 2, TOP / 2, zb], [(wx0 - X0 + 1) / 2 - 0.02, TOP / 2 + 1, d]);
  skin.box([(X1 + 1 + wx1) / 2, TOP / 2, zb], [(X1 + 1 - wx1) / 2 - 0.02, TOP / 2 + 1, d]);
  skin.box([cx, wy0 / 2 - 0.3, zb], [hx + 0.02, wy0 / 2 - 0.02, d]);
  skin.box([cx, (wy1 + TOP) / 2 + 0.3, zb], [hx + 0.02, (TOP - wy1) / 2 + 0.28, d]);
  kit.place(outer);

  curtains(kit);
  door(kit);
  pictures(kit);
  flags(kit);
  outside(kit);
}

/** Heavy linen, gathered at a rod, to the floor. The right one hides somebody. */
function curtains(kit: Kit): void {
  const { m } = kit;
  const cloth = new Model();
  const hang = (x0: number, x1: number, seed: number): void => {
    const r = random(seed);
    const folds = Math.round((x1 - x0) / 0.62);
    const phase = r() * 6;
    const wide = Array.from({ length: folds + 2 }, () => 0.7 + 0.6 * r());
    sheet(
      cloth.round(m.curtain),
      folds * 10,
      26,
      // From the right to the left, so that it faces the room. Cloth that light comes through needs no other side.
      (back, v) => {
        const u = 1 - back;
        const y = 22.3 - v * 22.1;
        const f = u * folds;
        const k = Math.floor(f);
        const amp = 0.34 * (wide[k]! * (1 - (f - k)) + wide[k + 1]! * (f - k));
        const loose = 0.35 + 0.65 * Math.min(1, v * 2.4);
        const a = f * Math.PI * 2 + phase + 0.4 * Math.sin(v * 3 + f * 0.7);
        return [
          // More than this, and a fold would lie over itself with its back to the room, which is black.
          x0 +
            (x1 - x0) * u +
            0.035 * Math.sin(a * 2) * loose +
            0.25 * Math.sin(v * 2.2 + seed) * v,
          y,
          Z0 + 0.95 + amp * Math.sin(a) * loose + 0.1 * Math.sin(v * 9 + f),
        ];
      },
    );
  };
  // Mind the shelf on the left.
  hang(-4.2, -2.25, 3);
  hang(9.4, 12.1, 8);
  kit.place(cloth, true, 80);
  const rod = new Model();
  rod.round(m.walnut).pipe(
    [
      [-4.6, 22.5, Z0 + 0.95],
      [12.3, 22.5, Z0 + 0.95],
    ],
    0.2,
    14,
  );
  for (const x of [-4.7, 12.4])
    ball(rod.round(m.walnut), [x, 22.5, Z0 + 0.95], [0.42, 0.42, 0.42], 16);
  for (const x of [-4.4, 3.5, 12.1])
    rod.round(m.walnut).box([x, 22.5, Z0 + 0.45], [0.14, 0.3, 0.45], 0.05);
  kit.place(rod);
}

function door(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const w = model.flat(m.trim);
  const z = Z1 - 0.1;
  const x = -9;
  w.box([x, 10.1, z], [4.2, 10.1, 0.12], 0.03);
  for (const s of [-1, 1]) w.box([x + s * 4.6, 10.5, z], [0.45, 10.5, 0.3], 0.08);
  w.box([x, 20.7, z], [5.05, 0.45, 0.3], 0.08);
  for (const [y, h] of [
    [4.6, 3],
    [13.4, 4.8],
  ] as const)
    for (const s of [-1, 1]) w.box([x + s * 1.9, y, z - 0.12], [1.5, h, 0.06], 0.05);
  model.round(m.brass).pipe(
    [
      [x + 3.5, 10, z - 0.2],
      [x + 3.5, 10, z - 0.75],
      [x + 2.4, 10, z - 0.8],
    ],
    0.12,
    10,
  );
  kit.place(model);
}

/** What the window shows: a tree and the roof of a neighbour, out of focus. */
function outside(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const r = random(21);
  const at = (x: number, y: number, z: number, s: number, material = m.leaf): void =>
    ball(model.round(material), [x, y, z], [s, s * 0.9, s], 9);
  model.round(m.walnut).pipe(
    [
      [-16, -40, -90],
      [-15, 0, -90],
      [-17, 20, -92],
    ],
    3,
    8,
  );
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28;
    const d = r() ** 0.6 * 17;
    at(-15 + Math.cos(a) * d, 24 + (r() - 0.4) * 22, -92 + Math.sin(a) * d, 3 + 4 * r());
  }
  const house = model.flat(m.plaster);
  house.box([52, -20, -170], [34, 40, 20]);
  model.flat(m.red).prism(
    [
      [-38, 20],
      [38, 20],
      [0, 44],
    ],
    [52, 0, -170],
    [1, 0, 0],
    [0, 1, 0],
    22,
  );
  model.flat(m.leaf).box([0, -42, -160], [260, 2, 130]);
  kit.place(model, false);
}
