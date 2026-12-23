/** Around the operator: the desk floor, the parlour, the crown, the tin and the eraser. */
import type { V3 } from "@vektor/shell";
import { write as pen } from "../paper/hand";
import type { Build } from "../shapes";
import type { Random } from "../types";
import {
  ball,
  band,
  curve,
  cyl,
  dot,
  drawing,
  fill,
  label,
  loft,
  posed,
  soft,
  thing,
  tint,
  turned,
  TAU,
  write,
} from "./kit";
import { card, cushion, drape, flat } from "./props-kit";
import type { Makers } from "./types";

/** Lines written by hand on a card of the given size. */
function handwritten(
  b: Build,
  width: number,
  height: number,
  lines: readonly string[],
  size: number,
  pose: { at: V3; rx?: number; ry?: number; rz?: number },
  ground = "#b98d57",
): void {
  label(
    b,
    width,
    height,
    (c, random, w, h) => {
      fill(c, ground, 0, 0, w, h);
      const step = h / lines.length;
      lines.forEach((text, i) =>
        pen(c, text, {
          hand: "marker",
          random,
          x: w / 2,
          y: i * step + step * 0.1,
          size,
          align: "center",
        }),
      );
    },
    { ...pose, finish: ground === "#b98d57" ? "cardboard" : "paper" },
  );
}

function underDesk(b: Build): void {
  // A blanket that has been slept in.
  drape(b, {
    at: (s, t) => [
      (s - 0.5) * 0.8,
      0.05 +
        Math.sin(s * 9 + t * 4) * 0.025 +
        Math.sin(t * 13 - s * 5) * 0.015 -
        (t - 0.5) ** 2 * 0.16,
      (t - 0.5) * 0.5,
    ],
    color: "#3d5a80",
    width: 0.8,
    height: 0.5,
    paint: (c, _r, w, h) => {
      for (let x = 40; x < w; x += 120) fill(c, "rgba(240,230,200,.3)", x, 0, 30, h);
      for (let y = 40; y < h; y += 120) fill(c, "rgba(240,230,200,.3)", 0, y, w, 30);
    },
  });
  // Charger, coiled badly.
  soft(b.of("whitePlastic"), [0.5, 0, 0.08], 0.075, 0.03, 0.075, 0.012, 0.004);
  b.of("whitePlastic").pipe(
    curve(
      [
        [0.5, 0.012, 0.12],
        [0.56, 0.006, 0.2],
        [0.46, 0.006, 0.26],
        [0.4, 0.008, 0.19],
        [0.5, 0.012, 0.17],
        [0.62, 0.006, 0.12],
        [0.6, 0.006, -0.05],
      ],
      8,
    ),
    0.004,
    6,
  );
  // Half a sandwich, bitten.
  const wedge: [number, number][] = [
    [0, 0],
    [0.12, 0],
    [0.1, 0.03],
    [0.075, 0.035],
    [0.065, 0.06],
    [0, 0.12],
  ];
  for (const [y, finish] of [
    [0.008, "toast"],
    [0.02, "leaf"],
    [0.027, "redCeramic"],
    [0.038, "toast"],
  ] as const)
    b.of(finish).prism(
      wedge,
      [-0.16, y, 0.38],
      [1, 0, 0],
      [0, 0, -1],
      finish === "toast" ? 0.008 : 0.0035,
    );
  posed(b.of("cardboard"), { at: [0.15, 0.1, 0.3], rx: -0.3 }, (m) =>
    m.box([0, 0, -0.004], [0.17, 0.1, 0.003], 0.001),
  );
  handwritten(
    b,
    0.33,
    0.19,
    ["I am sorry about", "everything.  – Marvin.", "(List on request.)"],
    21,
    { at: [0.15, 0.1, 0.3], rx: -0.3 },
  );
}

/** Where an armchair was: four dents and a clock that goes on. */
function parlour(b: Build): void {
  turned(
    b.of("redFabric"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.78],
      [0.008, 0.775],
      [0.01, 0],
    ],
    48,
  );
  label(
    b,
    1.52,
    1.52,
    (c, random, w) => {
      const m = w / 2;
      dot(c, "#7b2430", m, m, m);
      for (const [r, color] of [
        [700, "#d9b77a"],
        [660, "#1f3a52"],
        [560, "#d9b77a"],
        [535, "#7b2430"],
      ] as const)
        dot(c, color, m, m, r);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        dot(c, "#d9b77a", m + Math.cos(a) * 610, m + Math.sin(a) * 610, 26, 16, a);
      }
      for (let i = 0; i < 2500; i++)
        fill(
          c,
          i % 2 ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.12)",
          random() * w,
          random() * w,
          14,
          4,
        );
      // The paler square where no light came, and the four dents.
      fill(c, "rgba(255,225,205,.16)", m - 340, m - 320, 680, 640);
      for (const x of [-300, 300])
        for (const y of [-280, 280]) {
          dot(c, "rgba(255,220,200,.35)", m + x + 9, m + y + 12, 62);
          dot(c, "rgba(30,5,10,.62)", m + x, m + y, 54);
          dot(c, "rgba(30,5,10,.5)", m + x - 7, m + y - 9, 36);
        }
    },
    { at: [0, 0.0108, 0], rx: flat, round: true, finish: "redFabric", density: 0.6 },
  );
  // A mantel clock, left on the floor.
  const [x, z] = [0.52, -0.42];
  soft(b.of("darkWood"), [x, 0.01, z], 0.2, 0.17, 0.09, 0.05, 0.006);
  label(
    b,
    0.12,
    0.12,
    (c, _r, w) => {
      const m = w / 2;
      dot(c, "#f4efde", m, m, m);
      for (let i = 0; i < 12; i++)
        dot(
          c,
          "#222",
          m + Math.sin((i / 6) * Math.PI) * 50,
          m - Math.cos((i / 6) * Math.PI) * 50,
          3,
        );
      c.strokeStyle = "#222";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(m - 28, m - 16);
      c.lineTo(m, m);
      c.lineTo(m + 4, m - 44);
      c.stroke();
    },
    { at: [x, 0.1, z + 0.046], round: true },
  );
  card(b, 0.17, 0.07, "armchair: {}", {
    at: [-0.04, 0.012, 0.06],
    rx: flat,
    ry: 0.2,
    family: "monospace",
  });
}

/** Height of the crown's edge: eight points, every other one the taller. */
const rise = (i: number): number => (i % 4 === 2 ? 0.11 : i % 2 ? 0.082 : 0.056);

function crown(b: Build): void {
  cushion(b, [0, 0, 0], 0.3, 0.3, 0.07);
  // A band of card with eight points, shiny from the laminator.
  const [r, base] = [0.085, 0.064];
  const ringAt = (i: number, y: number): V3 => {
    const a = (i / 32) * TAU;
    return [Math.sin(a) * r, base + y, Math.cos(a) * r];
  };
  const gold = b.of("yellowPaper");
  for (let i = 0; i < 32; i++) {
    const [p, q, s, t] = [
      ringAt(i, 0),
      ringAt(i + 1, 0),
      ringAt(i + 1, rise(i + 1)),
      ringAt(i, rise(i)),
    ];
    const out: V3 = [p[0] + q[0], 0, p[2] + q[2]];
    gold.face([p, q, s, t], out);
    gold.face([t, s, q, p], [-out[0], 0, -out[2]]);
  }
  for (let i = 2; i < 32; i += 4)
    ball(b.of(i % 8 === 2 ? "redCeramic" : "blueCeramic"), ringAt(i, 0.112), 0.008);
  for (let i = 0; i < 32; i += 4) ball(b.of("redCeramic"), ringAt(i, 0.028), 0.007);
  label(
    b,
    0.2,
    0.09,
    (c, random, w, h) => {
      fill(c, "#f6f2e4", 0, 0, w, h);
      write(c, "cluster-admin.", w / 2, 16, 19, "#1c1c20", "center", "bold monospace", w - 16);
      write(c, "ONE HOUR.  – Bob", w / 2, 42, 17, "#1c1c20", "center", "bold serif", w - 24);
      // Nine people, nine strokes, nine inks.
      const inks = ["#c7271c", "#1d3f9e", "#1b1c20", "#19713a", "#6a2a8a", "#b06a10"];
      for (let i = 0; i < 9; i++) {
        c.strokeStyle = inks[i % 6]!;
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(30 + random() * 14, 36 + random() * 12);
        c.lineTo(100 + random() * 20, 36 + random() * 12);
        c.stroke();
      }
      pen(c, "~3 weeks?", {
        hand: "hurried",
        random,
        x: w / 2 + 20,
        y: 58,
        size: 17,
        color: "#c7271c",
        align: "center",
      });
    },
    { at: [0, 0.047, 0.19], rx: -0.95 },
  );
}

/** A tin of round butter biscuits, of which there are none. */
function cookieTin(b: Build): void {
  const [r, h] = [0.11, 0.085];
  turned(
    b.of("blueCeramic"),
    [0, 0, 0],
    [
      [0, 0],
      [0, r - 0.004],
      [0.004, r],
      [h, r],
      [h, r - 0.004],
      [0.006, r - 0.004],
      [0.006, 0],
    ],
    48,
  );
  turned(
    b.of("brass"),
    [0, h - 0.006, 0],
    [
      [0, r + 0.0015],
      [0.006, r + 0.0015],
      [0.006, r - 0.004],
    ],
    48,
  );
  // The paper band round the front.
  b.sheets.push({
    mesh: band(r + 0.0006, 0.011, 0.062, 1.9),
    finish: "blueCeramic",
    drawing: drawing((r + 0.0006) * 1.9, 0.062, (c, _r, w, h2) => {
      fill(c, "#12306e", 0, 0, w, h2);
      for (const y of [4, h2 - 6]) fill(c, "#d8b354", 0, y, w, 2);
      write(c, "Butter Rounds", w / 2, 25, 24, "#f4e2b0", "center", "italic serif", w - 16);
      write(c, "assorted*", w / 2, 45, 10, "#f4e2b0", "center", "sans-serif");
    }),
  });
  // Full of recipe cards, standing and leaning.
  ["Grandma's rye", "Jam, the slow way", "Sourdough (ask her)", "Crumble", "Toast: 3 ways"].forEach(
    (name, i) =>
      card(b, 0.13, 0.085, name, {
        at: [((i % 3) - 1) * 0.012, 0.088 + (i % 2) * 0.006, -0.055 + i * 0.022],
        rx: -0.22 + i * 0.07,
        rz: ((i * 7) % 5) * 0.035 - 0.07,
        color: i % 2 ? "#f4ecd2" : "#fbf7ea",
        family: "serif",
        most: 12,
      }),
  );
  // The lid leans against it.
  posed(b.of("blueCeramic"), { at: [-r - 0.045, 0.108, 0], rz: -1.2 }, (m) =>
    cyl(m, [0, -0.008, 0], r + 0.004, 0.016, 48, 0.004),
  );
  posed(b.of("brass"), { at: [-r - 0.0525, 0.1108, 0], rz: -1.2 }, (m) =>
    cyl(m, [0, -0.0015, 0], 0.062, 0.003, 40),
  );
  tint(b, "#d9cfb2", (m) =>
    m.pipe(
      [
        [r, 0.07, 0.01],
        [r + 0.03, 0.05, 0.05],
        [r + 0.02, 0.012, 0.09],
      ],
      0.0015,
      5,
    ),
  );
  handwritten(
    b,
    0.15,
    0.1,
    ["vol-cookie-tin", "reserved for: recipes", "(uid of a claim that", "no longer exists)"],
    9,
    { at: [r + 0.01, 0.004, 0.13], rx: flat, ry: 0.35 },
    "#f1e8c8",
  );
}

function eraser(b: Build, random: Random): void {
  // Worn round at the business end, still in what is left of its sleeve.
  tint(b, "#e98a96", (m) =>
    loft(
      m,
      [0, 0, 0],
      [
        [0, 0.012, 0.008, 0.006],
        [0.004, 0.019, 0.011, 0.008],
        [0.014, 0.019, 0.011, 0.005],
        [0.018, 0.015, 0.009, 0.004],
      ],
    ),
  );
  soft(b.of("blueCeramic"), [0.012, -0.0002, 0], 0.02, 0.019, 0.0235, 0.003, 0.001);
  label(
    b,
    0.019,
    0.015,
    (c, _r, w, h) => {
      fill(c, "#f4f1e6", 0, 0, w, h);
      write(c, "4112", w / 2, h / 2, 7, "#12306e", "center", "bold monospace", w - 2);
    },
    { at: [0.012, 0.0095, 0.012] },
  );
  tint(b, "#d9808c", (m) => {
    for (let i = 0; i < 26; i++) {
      const [x, z] = [-0.02 - random() * 0.04, (random() - 0.5) * 0.06];
      m.pipe(
        [
          [x, 0.001, z],
          [x + (random() - 0.5) * 0.008, 0.0012, z + (random() - 0.5) * 0.008],
        ],
        0.0009,
        5,
      );
    }
  });
}

export const OPERATOR_THINGS: Makers = {
  marvinsnest: thing(["under the desk", "blanket"], underDesk),
  emptyparlour: thing(["parlour", "carpet", "dents"], parlour),
  papercrown: thing(["paper crown", "crown"], crown),
  cookietin: thing(["cookie tin", "biscuit tin", "tin"], cookieTin),
  eraser: thing(["eraser"], (b, { random }) => eraser(b, random)),
};
