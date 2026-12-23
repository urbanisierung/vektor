/** What is worn: apron, shirt, cardigan and jacket, hung over a chair or a hook. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { toastMark } from "../paper/stock";
import { curve, cyl, dot, fill, posed, soft, thing, write, TAU } from "./kit";
import { along, card, drape, lerp, smooth } from "./props-kit";
import type { Makers } from "./types";

/** A plain wooden chair, its back top at 1.08 m: cheaper in triangles than the office one. */
function woodChair(b: Build): void {
  const oak = b.of("oak");
  soft(oak, [0, 0.475, 0.01], 0.46, 0.035, 0.48, 0.03, 0.006);
  for (const x of [-0.2, 0.2]) {
    cyl(oak, [x, 0, 0.22], 0.019, 0.48, 10);
    oak.pipe(
      [
        [x, 0, -0.24],
        [x, 0.5, -0.23],
        [x, 1.07, -0.285],
      ],
      0.019,
      10,
    );
    oak.pipe(
      [
        [x, 0.2, -0.23],
        [x, 0.2, 0.22],
      ],
      0.01,
      6,
    );
  }
  for (const [y, z] of [
    [1.06, -0.285],
    [0.82, -0.262],
  ] as const)
    soft(oak, [0, y - 0.03, z], 0.4, 0.06, 0.022, 0.008, 0.004);
}

/**
 * Over the back of the office chair: from a short end behind, over the top edge and down the front.
 * `halves` is the half width down the front, from 0 at the top edge to 1 at the hem.
 */
function overChair(t: number, behind: number): [number, number, number] {
  // [height, depth] along the cloth.
  if (t < behind) {
    const k = t / behind;
    return [lerp(0.86, 1.09, k), lerp(-0.34, -0.318, k), 0];
  }
  const k = (t - behind) / (1 - behind);
  if (k < 0.08) {
    const a = (k / 0.08) * Math.PI;
    return [1.09 + Math.sin(a) * 0.022, -0.28 - Math.cos(a) * 0.038, 0];
  }
  const down = (k - 0.08) / 0.92;
  return [
    along(down, [
      [0, 1.09],
      [0.55, 0.6],
      [0.68, 0.53],
      [0.8, 0.528],
      [0.86, 0.524],
      [1, 0.4],
    ]),
    along(down, [
      [0, -0.242],
      [0.45, -0.2],
      [0.62, -0.13],
      [0.8, 0.245],
      [0.86, 0.272],
      [1, 0.278],
    ]),
    down,
  ];
}

const apronAt = (s: number, t: number): V3 => {
  const [y, z, down] = overChair(t, 0.18);
  // A narrow bib on top, a wide skirt below.
  const half = along(down, [
    [0, 0.15],
    [0.35, 0.15],
    [0.55, 0.23],
    [1, 0.24],
  ]);
  const fold = Math.sin(s * TAU * 3) * 0.008 * smooth(Math.min(1, down * 2));
  return [(s - 0.5) * 2 * half, y + (down > 0.7 ? Math.abs(fold) * 0.4 : 0), z + fold * 0.6];
};

function apron(b: Build): void {
  const at = apronAt;
  woodChair(b);
  drape(b, {
    at,
    color: "#efece3",
    columns: 18,
    width: 0.48,
    height: 1.1,
    paint: (c, _r, w, h) => {
      c.strokeStyle = "#b8b2a2";
      c.setLineDash([5, 4]);
      c.lineWidth = 1.6;
      c.strokeRect(12, 8, w - 24, h - 16);
      // The pocket with its bread.
      const [x, y] = [w / 2, h * 0.53];
      c.strokeRect(x - 85, y - 55, 170, 150);
      c.setLineDash([]);
      toastMark(c, x - 65, y - 52, 130);
      write(c, "HYPERLOAF", x, y + 72, 24, "#7a4213", "center", "bold serif");
    },
  });
  // Neck strap and ties.
  const strap = b.of("whitePlastic");
  strap.pipe(
    curve(
      [at(0.36, 0.2), [-0.1, 1.0, -0.36], [0, 0.9, -0.38], [0.1, 1.0, -0.36], at(0.64, 0.2)],
      8,
    ),
    0.008,
    6,
  );
  for (const side of [-1, 1])
    strap.pipe(
      curve(
        [
          [side * 0.2, 0.66, -0.2],
          [side * 0.29, 0.55, -0.1],
          [side * 0.3, 0.38, -0.06],
          [side * 0.32, 0.25, -0.1],
        ],
        8,
      ),
      0.007,
      6,
    );
}

function toastShirt(b: Build, text: string): void {
  woodChair(b);
  drape(b, {
    at: (s, t) => {
      const [y, z, down] = overChair(t * 0.8, 0.3);
      const half = along(down, [
        [0, 0.2],
        [0.1, 0.33],
        [0.22, 0.32],
        [0.26, 0.23],
        [1, 0.23],
      ]);
      const x = (s - 0.5) * 2 * half;
      // Short sleeves droop past the frame.
      const sleeve = Math.max(0, Math.abs(x) - 0.22);
      return [x, y - sleeve * 0.7, z + Math.sin(s * 17) * 0.006 * Math.min(1, down * 3)];
    },
    color: "#1f2430",
    width: 0.6,
    height: 0.8,
    paint: (c, _r, w, h) => {
      const x = w / 2;
      toastMark(c, x - 60, h * 0.34, 120, "#3a2208");
      const [first = "", ...rest] = text.split(/ (?=TOAST)/);
      write(c, first, x, h * 0.54, 54, "#f4ead2", "center", "bold sans-serif", 420);
      write(c, rest.join(" "), x, h * 0.62, 66, "#ffb13b", "center", "bold sans-serif", 420);
    },
  });
}

/** A wall hook, its plate at z 0, the peg out to `reach`. */
function hook(b: Build, y: number, reach: number): void {
  soft(b.of("oak"), [0, y - 0.05, 0.008], 0.12, 0.1, 0.016, 0.006, 0.003);
  b.of("brass").pipe(
    curve(
      [
        [0, y - 0.01, 0.016],
        [0, y - 0.015, reach],
        [0, y + 0.025, reach + 0.012],
      ],
      6,
    ),
    0.008,
    10,
  );
}

interface Coat {
  color: string;
  /** Height of the collar. */
  top: number;
  z: number;
  paint?: (c: OffscreenCanvasRenderingContext2D, w: number, h: number) => void;
}

/** A jacket or cardigan hung by its collar: body, two sleeves and lapels. */
function coat(b: Build, { color, top, z, paint }: Coat): void {
  const body = (s: number, t: number): V3 => {
    const half = along(t, [
      [0, 0.045],
      [0.14, 0.24],
      [0.6, 0.2],
      [1, 0.23],
    ]);
    const folds = Math.sin(s * 21 + t * 2) * 0.012 * smooth(Math.min(1, t * 2));
    const bulge = Math.sin(s * Math.PI) * 0.09 * smooth(Math.min(1, t * 4));
    const drop = along(t, [
      [0, 0],
      [0.14, 0.09],
      [1, 0.78],
    ]);
    return [(s - 0.5) * 2 * half, top - drop - Math.abs(s - 0.5) * 0.05, z + bulge + folds];
  };
  drape(b, {
    at: body,
    color,
    width: 0.46,
    height: 0.78,
    paint: (c, _r, w, h) => {
      c.strokeStyle = "rgba(0,0,0,.5)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(w / 2, h * 0.3);
      c.lineTo(w / 2, h);
      c.moveTo(w * 0.34, 20);
      c.lineTo(w / 2, h * 0.3);
      c.lineTo(w * 0.66, 20);
      c.stroke();
      for (let i = 0; i < 4; i++) dot(c, "#2b1c10", w / 2 + 16, h * (0.38 + i * 0.14), 9);
      for (const x of [0.12, 0.64]) c.strokeRect(w * x, h * 0.68, w * 0.24, h * 0.14);
      paint?.(c, w, h);
    },
  });
  for (const side of [-1, 1])
    drape(b, {
      at: (s, t) => {
        const cx =
          side *
          along(t, [
            [0, 0.17],
            [0.3, 0.265],
            [1, 0.27],
          ]);
        const a = (s - 0.5) * 2.6;
        const r = lerp(0.06, 0.04, t);
        return [cx + Math.sin(a) * r, top - 0.08 - t * 0.62, z + 0.02 + Math.cos(a) * r];
      },
      color,
      width: 0.18,
      height: 0.62,
      columns: 10,
      rows: 14,
      paint: (c, _r, w, h) => fill(c, "rgba(0,0,0,.35)", 0, h - 22, w, 4),
    });
}

function cardigan(b: Build, text: string): void {
  hook(b, 0.82, 0.05);
  coat(b, {
    color: "#77787c",
    top: 0.83,
    z: 0.03,
    paint: (c, w) => {
      // Ribbed knit, and the two labels in the open collar.
      for (let x = 6; x < w; x += 11) fill(c, "rgba(0,0,0,.09)", x, 0, 3, 2000);
      fill(c, "#f3efe4", w / 2 - 75, 55, 150, 40);
      write(c, "K. WECK", w / 2, 76, 28, "#8c1c14", "center", "italic serif");
    },
  });
  card(b, 0.1, 0.035, text || "please call me W.", {
    at: [0, 0.71, 0.128],
    color: "#f3efe4",
    family: "serif",
  });
}

function kevinJacket(b: Build, text: string): void {
  const wood = b.of("darkWood");
  cyl(wood, [0, 0, -0.04], 0.022, 1.72, 14);
  for (let i = 0; i < 4; i++)
    posed(wood, { ry: (i / 4) * TAU + 0.4 }, (m) =>
      m.pipe(
        curve(
          [
            [0, 0.22, -0.02],
            [0, 0.06, 0.12],
            [0, 0.012, 0.26],
          ],
          5,
        ),
        0.016,
        8,
      ),
    );
  cyl(wood, [0, 1.72, -0.04], 0.035, 0.05, 14);
  for (const side of [-1, 1])
    wood.pipe(
      curve(
        [
          [0, 1.6, -0.04],
          [side * 0.12, 1.62, -0.02],
          [side * 0.15, 1.68, -0.01],
        ],
        6,
      ),
      0.01,
      8,
    );
  coat(b, {
    color: "#8a5f35",
    top: 1.62,
    z: 0,
    paint: (c, w, h) => {
      for (let x = 4; x < w; x += 8) fill(c, "rgba(40,20,0,.22)", x, 0, 3, h);
      // Dust on the shoulders.
      for (let i = 0; i < 1400; i++)
        dot(c, "rgba(220,215,200,.45)", ((i * 97.3) % 1) * w + ((i * 37) % w), (i * i) % 110, 1.3);
    },
  });
  card(b, 0.11, 0.085, text || "back in 5 min", {
    at: [-0.09, 1.35, 0.11],
    rz: 0.07,
    ry: -0.2,
    color: "#ffe45c",
    italic: true,
    finish: "yellowPaper",
  });
  b.of("steel").pipe(
    [
      [-0.09, 1.385, 0.108],
      [-0.09, 1.388, 0.117],
    ],
    0.005,
    8,
  );
}

export const GARMENTS: Makers = {
  apronchair: thing(["apron"], (b) => apron(b)),
  toastshirt: thing(["t-shirt"], (b, { text }) => toastShirt(b, text ?? "I SURVIVED TOAST DAY")),
  cardigan: thing(["cardigan"], (b, { text }) => cardigan(b, text ?? ""), { hangs: true }),
  kevinjacket: thing(["jacket"], (b, { text }) => kevinJacket(b, text ?? "")),
};
