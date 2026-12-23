/** What stands, hangs or sits around the rooms: a bricked door, clocks, a pigeon, a deck chair. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { between } from "../random";
import type { Random } from "../types";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  label,
  loft,
  posed,
  soft,
  thing,
  tint,
  turned,
  TAU,
} from "./kit";
import { card, drape, flat, lerp } from "./props-kit";
import type { Makers } from "./types";

/** A doorway of 1.6 x 2.4 m, bricked up this morning. */
function brickedDoor(b: Build, text: string, random: Random): void {
  const [w, h] = [1.6, 2.4];
  soft(b.of("whitePlastic"), [0, 0, 0.006], w - 0.02, h - 0.02, 0.012, 0.002, 0.001);
  const frame = b.of("darkSteel");
  for (const s of [-1, 1]) soft(frame, [s * (w / 2 + 0.04), 0, 0.06], 0.08, h, 0.12, 0.008, 0.004);
  soft(frame, [0, h, 0.06], w + 0.16, 0.08, 0.12, 0.008, 0.004);
  const rows = 29;
  const [bh, joint] = [h / rows, 0.012];
  for (let j = 0; j < rows; j++) {
    const offset = j % 2 ? 0.125 : 0;
    for (let x = -w / 2 - offset; x < w / 2; x += 0.25) {
      const [from, to] = [Math.max(-w / 2, x), Math.min(w / 2, x + 0.25 - joint)];
      if (to - from < 0.04) continue;
      const finish = random() < 0.2 ? "redCeramic" : "terracotta";
      b.of(finish).box(
        [(from + to) / 2, j * bh + bh / 2, 0.03 + random() * 0.006],
        [(to - from) / 2, (bh - joint) / 2, 0.022],
      );
    }
    // Mortar squeezed out of the fresh joint.
    if (j > 0)
      for (let i = 0; i < 2; i++)
        ball(
          b.of("whitePlastic"),
          [between(random, -0.75, 0.75), j * bh - joint / 2, 0.052],
          between(random, 0.012, 0.04),
          0.007,
          0.008,
          5,
        );
  }
  // The sign on its two chains, and the nail.
  for (const s of [-1, 1])
    b.of("steel").pipe(
      [
        [0, 1.83, 0.07],
        [s * 0.22, 1.66, 0.072],
      ],
      0.003,
      5,
    );
  posed(b.of("steel"), { at: [0, 1.83, 0.065], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, -0.015, 0], 0.012, 0.03, 8),
  );
  soft(b.of("darkWood"), [0, 1.36, 0.068], 0.62, 0.32, 0.018, 0.01, 0.004);
  card(b, 0.58, 0.28, text, {
    at: [0, 1.52, 0.0778],
    color: "#f1e7cc",
    family: "serif",
    frame: "#5a3a18",
  });
  // The trowel and a bit of dropped mortar on the floor.
  for (let i = 0; i < 9; i++)
    ball(
      b.of("greyPlastic"),
      [0.45 + between(random, -0.16, 0.16), 0.008, 0.2 + between(random, -0.07, 0.09)],
      between(random, 0.02, 0.06),
      0.012,
      between(random, 0.02, 0.05),
      8,
    );
  posed(b.of("steel"), { at: [0.42, 0.024, 0.24], ry: 0.6 }, (m) => {
    m.face(
      [
        [-0.06, 0, 0],
        [0.02, 0, -0.06],
        [0.16, 0, 0],
        [0.02, 0, 0.06],
      ],
      [0, 1, 0],
    );
    m.pipe(
      [
        [-0.03, 0, 0],
        [-0.07, 0.03, 0],
        [-0.1, 0.03, 0],
      ],
      0.007,
      6,
    );
    m.pipe(
      [
        [-0.1, 0.03, 0],
        [-0.2, 0.03, 0],
      ],
      0.018,
      10,
    );
  });
}

/** Two brass posts and the rope between them. */
function velvetRope(b: Build, text: string): void {
  for (const x of [-0.65, 0.65]) {
    turned(
      b.of("brass"),
      [x, 0, 0],
      [
        [0, 0],
        [0, 0.17],
        [0.02, 0.165],
        [0.05, 0.05],
        [0.07, 0.025],
        [0.92, 0.025],
        [0.93, 0.04],
        [0.95, 0.025],
        [0.97, 0.045],
        [1.01, 0.04],
        [1.03, 0],
      ],
      28,
    );
  }
  b.of("redFabric").pipe(
    curve(
      [
        [-0.62, 0.93, 0],
        [-0.35, 0.74, 0],
        [0, 0.66, 0],
        [0.35, 0.74, 0],
        [0.62, 0.93, 0],
      ],
      8,
    ),
    0.028,
    12,
  );
  card(b, 0.22, 0.13, text, {
    at: [0, 0.57, 0.032],
    color: "#d9b45a",
    finish: "brass",
    family: "serif",
    frame: "#3a2805",
  });
  for (const s of [-1, 1])
    b.of("brass").pipe(
      [
        [s * 0.07, 0.66, 0.012],
        [s * 0.09, 0.62, 0.032],
      ],
      0.004,
      6,
    );
}

/** A big green mushroom button on a yellow box, its glass cover broken, tape across it. */
function resumeButton(b: Build, text: string): void {
  soft(b.of("rubberDuck"), [0, 0, 0], 0.26, 0.09, 0.26, 0.025, 0.008);
  cyl(b.of("darkSteel"), [0, 0.09, 0], 0.085, 0.018, 36, 0.003);
  tint(
    b,
    "#19a04a",
    (m) =>
      turned(
        m,
        [0, 0.105, 0],
        [
          [0, 0.045],
          [0.025, 0.045],
          [0.028, 0.072],
          [0.045, 0.07],
          [0.062, 0.045],
          [0.068, 0],
        ],
        36,
      ),
    "rubberDuck",
  );
  // The hinged cover, flung open and broken.
  posed(b.of("glass"), { at: [0, 0.095, -0.12], rx: -0.6 }, (m) => {
    m.box([-0.1, 0.075, 0], [0.004, 0.075, 0.004], 0.001);
    m.face(
      [
        [-0.1, 0, 0],
        [0.1, 0, 0],
        [0.1, 0.06, 0],
        [0.02, 0.1, 0],
        [-0.02, 0.07, 0],
        [-0.1, 0.15, 0],
      ],
      [0, 0, 1],
    );
  });
  for (let i = 0; i < 6; i++)
    posed(
      b.of("glass"),
      { at: [0.17 + (i % 3) * 0.02, 0.002, -0.05 + i * 0.025], ry: i * 2 },
      (m) => m.box([0, 0, 0], [0.012, 0.002, 0.006], 0.0005),
    );
  card(b, 0.17, 0.05, text, { at: [0, 0.05, 0.131], color: "#f4f1e6" });
  // Tape, cut, and the sticker over the cut.
  for (const s of [-1, 1])
    card(
      b,
      0.13,
      0.036,
      s < 0 ? "do not resume before i have" : "written the other half. sorry. - w.",
      {
        at: [s * 0.074, 0.175 - 0.002, 0.012 * s],
        rx: flat,
        ry: s * 0.12,
        color: "#cdbf8c",
        italic: true,
        finish: "tape",
      },
    );
  label(
    b,
    0.05,
    0.05,
    (c) => {
      dot(c, "#1d3f9e", 25, 25, 25);
      c.fillStyle = "#f4f4f4";
      c.beginPath();
      c.moveTo(36, 10);
      c.quadraticCurveTo(20, 12, 17, 27);
      c.lineTo(23, 33);
      c.quadraticCurveTo(38, 30, 36, 10);
      c.fill();
      dot(c, "#1d3f9e", 29, 19, 3.5);
      dot(c, "#ff9b1a", 14, 37, 7, 4, -0.8);
    },
    { at: [0, 0.1758, 0], rx: flat, ry: 0.3, round: true },
  );
}

/** Height and depth of the deck chair's sagging canvas, 0 at the top. */
const sling = (t: number): [number, number] => [
  lerp(0.98, 0.5, t) - Math.sin(t * Math.PI) * 0.22,
  lerp(-0.45, 0.28, t),
];

/** Canvas slung in a wooden frame, a towel thrown over it and a note pinned on. */
function deckChair(b: Build, text: string): void {
  const wood = b.of("oak");
  const rod = (a: V3, z: V3, r = 0.022): void => wood.pipe([a, z], r, 8);
  for (const x of [-0.3, 0.3]) {
    rod([x, 0.02, 0.55], [x, 0.98, -0.45]);
    rod([x * 0.92, 0.02, -0.5], [x * 0.92, 0.5, 0.28]);
    rod([x * 0.96, 0.02, -0.35], [x * 0.96, 0.66, -0.12], 0.016);
  }
  for (const [y, z] of [
    [0.98, -0.45],
    [0.5, 0.28],
    [0.04, 0.53],
    [0.04, -0.48],
  ] as const)
    rod([-0.3, y, z], [0.3, y, z], 0.018);
  drape(b, {
    at: (s, t) => [(s - 0.5) * 0.54, sling(t)[0] + Math.sin(s * Math.PI) * -0.02, sling(t)[1]],
    color: "#f1e9d6",
    width: 0.54,
    height: 1.05,
    columns: 16,
    rows: 20,
    paint: (c, _r, w, h) => {
      for (let x = 20; x < w; x += 90) fill(c, "#c4402c", x, 0, 45, h);
    },
  });
  drape(b, {
    at: (s, t) => {
      const k = lerp(0.08, 0.55, t);
      return [
        (s - 0.5) * 0.36 + 0.05,
        sling(k)[0] + 0.012 + Math.sin(s * 11) * 0.006,
        sling(k)[1] + 0.012,
      ];
    },
    color: "#2a7f9e",
    width: 0.36,
    height: 0.6,
    columns: 12,
    rows: 16,
    paint: (c, _r, w, h) => {
      for (const y of [0.1, 0.18, 0.82, 0.9]) fill(c, "#f4f1e6", 0, h * y, w, h * 0.035);
    },
  });
  card(b, 0.15, 0.09, text, {
    at: [0.05, sling(0.36)[0] + 0.05, sling(0.36)[1] + 0.06],
    rx: -0.75,
    rz: -0.05,
    color: "#ffe45c",
    italic: true,
    finish: "yellowPaper",
  });
}

/** A folding chair, the blanket left on it and a thermos beside. */
function campChair(b: Build): void {
  const steel = b.of("darkSteel");
  for (const x of [-0.23, 0.23]) {
    steel.pipe(
      [
        [x, 0.012, 0.25],
        [x, 0.46, -0.1],
        [x, 0.9, -0.27],
      ],
      0.013,
      8,
    );
    steel.pipe(
      [
        [x * 0.9, 0.012, -0.27],
        [x * 0.9, 0.46, 0.14],
      ],
      0.013,
      8,
    );
  }
  soft(b.of("greyPlastic"), [0, 0.45, 0.02], 0.46, 0.025, 0.4, 0.04, 0.006);
  posed(b.of("greyPlastic"), { at: [0, 0.79, -0.228], rx: -0.36 }, (m) =>
    soft(m, [0, -0.06, 0], 0.45, 0.17, 0.018, 0.008, 0.004),
  );
  drape(b, {
    at: (s, t) => {
      const fold = Math.sin(s * 13) * 0.012;
      const x = (s - 0.5) * 0.44;
      if (t < 0.55) return [x, 0.483 + Math.abs(fold) * 0.6, lerp(-0.14, 0.232, t / 0.55)];
      const k = (t - 0.55) / 0.45;
      return [x, 0.483 - k * 0.3, 0.232 + Math.sin(Math.min(1, k * 4) * 1.57) * 0.012 + fold * k];
    },
    color: "#6b2f2a",
    width: 0.44,
    height: 0.7,
    columns: 20,
    rows: 20,
    paint: (c, _r, w, h) => {
      for (let x = 0; x < w; x += 110) fill(c, "rgba(240,220,180,.35)", x, 0, 24, h);
      for (let y = 0; y < h; y += 110) fill(c, "rgba(240,220,180,.35)", 0, y, w, 24);
    },
  });
  cyl(b.of("steel"), [0.38, 0, 0.1], 0.047, 0.27, 28, 0.008);
  cyl(b.of("redPlastic"), [0.38, 0.27, 0.1], 0.04, 0.06, 24, 0.008);
  turned(
    b.of("redPlastic"),
    [0.38, 0.06, 0.1],
    [
      [0, 0.048],
      [0.07, 0.048],
    ],
    28,
  );
  // The cup, still half full.
  turned(
    b.of("redPlastic"),
    [0.37, 0, 0.23],
    [
      [0, 0],
      [0, 0.03],
      [0.055, 0.038],
      [0.055, 0.035],
      [0.006, 0.027],
    ],
    20,
  );
  cyl(b.of("coffee"), [0.37, 0.028, 0.23], 0.031, 0.006, 20);
}

const CITIES = [
  ["NEW YORK", 21, 10],
  ["ORBIT", 14, 37],
  ["BACKUP", 3, 0],
] as const;

function threeClocks(b: Build): void {
  soft(b.of("darkWood"), [0, 0, 0.012], 1.2, 0.44, 0.024, 0.01, 0.004);
  CITIES.forEach(([city, hours, minutes], i) => {
    const x = -0.39 + i * 0.39;
    posed(b.of("aluminium"), { at: [x, 0.265, 0.022], rx: Math.PI / 2 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [0, 0],
          [0, 0.15],
          [0.042, 0.15],
          [0.042, 0.136],
          [0.01, 0.132],
          [0.01, 0],
        ],
        40,
      ),
    );
    label(
      b,
      0.268,
      0.268,
      (c, _r, w) => {
        const m = w / 2;
        dot(c, "#f4f1e8", m, m, m);
        for (let k = 0; k < 60; k++) {
          const a = (k / 60) * TAU;
          const [from, thick] = k % 5 ? [124, 1] : [114, 4];
          c.strokeStyle = "#111";
          c.lineWidth = thick;
          c.beginPath();
          c.moveTo(m + Math.sin(a) * from, m - Math.cos(a) * from);
          c.lineTo(m + Math.sin(a) * 130, m - Math.cos(a) * 130);
          c.stroke();
        }
        for (const [turn, length, thick] of [
          [((hours % 12) + minutes / 60) / 12, 70, 9],
          [minutes / 60, 108, 5],
        ] as const) {
          c.lineWidth = thick;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(m, m);
          c.lineTo(m + Math.sin(turn * TAU) * length, m - Math.cos(turn * TAU) * length);
          c.stroke();
        }
        dot(c, i === 2 ? "#c62828" : "#111", m, m, 8);
      },
      { at: [x, 0.265, 0.0336], round: true },
    );
    card(b, 0.22, 0.05, city, {
      at: [x, 0.063, 0.0245],
      color: "#d9b45a",
      finish: "brass",
      family: "serif",
    });
  });
}

/** A short run of the thickest pipe on two brackets, with tape where it sweats. */
function pipeTape(b: Build, text: string): void {
  const [y, z, r] = [0.13, 0.12, 0.075];
  const along = (
    finish: "steel" | "tape" | "darkSteel",
    from: number,
    to: number,
    radius: number,
  ): void => {
    b.of(finish).lathe(
      [
        [from, 0],
        [from, radius],
        [to, radius],
        [to, 0],
      ],
      28,
      [0, y, z],
      "x",
    );
  };
  along("steel", -0.4, 0.4, r);
  for (const x of [-0.4, 0.37]) along("darkSteel", x, x + 0.03, r + 0.022);
  for (const x of [-0.27, 0.27])
    b.of("darkSteel").box([x, y, z / 2 - 0.02], [0.02, 0.025, z / 2 - 0.02], 0.004);
  for (const x of [-0.27, 0.27]) b.of("darkSteel").box([x, y, 0.006], [0.045, 0.07, 0.006], 0.002);
  along("tape", -0.11, -0.04, r + 0.002);
  along("tape", -0.055, 0.035, r + 0.0035);
  along("tape", 0.02, 0.11, r + 0.0025);
  const [first = "", second = ""] = text.split("\n");
  card(b, 0.14, 0.038, first, {
    at: [-0.02, y + 0.022, z + r + 0.004],
    rx: -0.28,
    rz: 0.04,
    color: "#d8cc9c",
    family: "monospace",
    finish: "tape",
  });
  card(b, 0.08, 0.036, second, {
    at: [0.02, y - 0.024, z + r + 0.004],
    rx: 0.3,
    rz: -0.06,
    color: "#d8cc9c",
    family: "monospace",
    finish: "tape",
  });
}

/** A web spanned into a corner of the wall, and the label that hangs in it. */
function cobweb(b: Build, text: string, random: Random): void {
  const silk = b.of("whiteFur");
  const hub: V3 = [-0.06, 0.34, 0.03];
  const ends: V3[] = [
    [-0.34, 0.56, 0],
    [-0.02, 0.6, 0],
    [0.3, 0.55, 0],
    [0.34, 0.32, 0],
    [0.22, 0.05, 0],
    [-0.08, 0, 0],
    [-0.34, 0.12, 0],
    [-0.36, 0.36, 0],
  ];
  for (const end of ends) silk.pipe([hub, end], 0.0007, 3);
  const at = (i: number, k: number): V3 => {
    const e = ends[i % ends.length]!;
    return [lerp(hub[0], e[0], k), lerp(hub[1], e[1], k), lerp(hub[2], e[2], k)];
  };
  for (let ring = 1; ring <= 7; ring++)
    for (let i = 0; i < ends.length; i++) {
      if (ring > 3 && random() < 0.16) continue;
      const k = ring / 8 + random() * 0.03;
      const [p, q] = [at(i, k), at(i + 1, k)];
      const mid: V3 = [
        lerp(lerp(p[0], q[0], 0.5), hub[0], 0.12),
        lerp(lerp(p[1], q[1], 0.5), hub[1], 0.12) - 0.008,
        lerp(p[2], q[2], 0.5),
      ];
      silk.pipe([p, mid, q], 0.0005, 3);
    }
  // Dust bunnies and a long dead fly.
  for (const [i, k] of [
    [1, 0.7],
    [4, 0.5],
    [6, 0.8],
  ] as const)
    ball(silk, at(i, k), 0.008, 0.006, 0.004, 8);
  ball(b.of("blackFur"), at(3, 0.45), 0.007, 0.005, 0.005, 8);
  card(b, 0.13, 0.04, text, { at: [0.04, 0.22, 0.038], rz: -0.09, family: "monospace" });
}

/** A pigeon at rest, a tag on its leg. */
function pigeon(b: Build, text: string): void {
  const body = b.of("greyPlastic");
  const y = 0.105;
  posed(body, { at: [0, y, 0], rx: -0.22 }, (m) => ball(m, [0, 0, 0], 0.06, 0.058, 0.095, 22));
  posed(b.of("fabric"), { at: [0, y - 0.01, -0.1], rx: -0.12 }, (m) =>
    loft(
      m,
      [0, 0, 0],
      [
        [0, 0.02, 0.06, 0.02],
        [0.012, 0.03, 0.062, 0.028],
        [0.018, 0.016, 0.05, 0.015],
      ],
    ),
  );
  for (const s of [-1, 1]) {
    posed(b.of("darkSteel"), { at: [s * 0.046, y - 0.006, -0.03], rx: -0.2, ry: s * 0.08 }, (m) =>
      ball(m, [0, 0, 0], 0.016, 0.03, 0.072, 16),
    );
    for (const z of [-0.035, -0.062])
      posed(
        b.of("blackPlastic"),
        { at: [s * 0.058, y - 0.006 + z * 0.15, z - 0.012], rx: -0.35 },
        (m) => ball(m, [0, 0, 0], 0.006, 0.024, 0.007, 8),
      );
  }
  // Neck with its green and purple sheen, head, eyes and beak.
  posed(b.of("leaf"), { at: [0, y + 0.048, 0.055], rx: 0.45 }, (m) =>
    ball(m, [0, 0, 0], 0.033, 0.05, 0.032, 16),
  );
  posed(b.of("darkSteel"), { at: [0, y + 0.032, 0.058], rx: 0.45 }, (m) =>
    ball(m, [0, 0, 0], 0.038, 0.03, 0.036, 16),
  );
  ball(body, [0, y + 0.1, 0.075], 0.031, 0.03, 0.034, 18);
  for (const s of [-1, 1]) {
    ball(b.of("orangeFelt"), [s * 0.027, y + 0.107, 0.088], 0.0065, 0.0065, 0.0045, 10);
    ball(b.of("blackPlastic"), [s * 0.0305, y + 0.108, 0.09], 0.0033, 0.0033, 0.003, 8);
  }
  posed(b.of("darkSteel"), { at: [0, y + 0.092, 0.104], rx: Math.PI / 2 + 0.25 }, (m) =>
    cyl(m, [0, 0, 0], 0.009, 0.026, 10, 0.001, 0.002),
  );
  ball(b.of("whitePlastic"), [0, y + 0.1, 0.108], 0.008, 0.005, 0.008, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.024;
    b.of("redCeramic").pipe(
      [
        [x, y - 0.045, 0.01],
        [x, 0.006, 0.018],
      ],
      0.0045,
      7,
    );
    for (const [dx, dz] of [
      [-0.016, 0.026],
      [0, 0.032],
      [0.016, 0.026],
      [0, -0.022],
    ] as const)
      b.of("redCeramic").pipe(
        [
          [x, 0.006, 0.018],
          [x + dx, 0.0035, 0.018 + dz],
        ],
        0.0035,
        5,
      );
  }
  cyl(b.of("brass"), [0.024, 0.026, 0.0165], 0.0075, 0.01, 12);
  card(b, 0.062, 0.034, text.replace(", ", "\n"), {
    at: [0.055, 0.019, 0.045],
    ry: 0.25,
    family: "monospace",
  });
  b.of("steel").pipe(
    [
      [0.03, 0.033, 0.02],
      [0.04, 0.034, 0.043],
    ],
    0.0008,
    4,
  );
}

/** A tin of burnt sparklers. */
function sparklerTin(b: Build, text: string, random: Random): void {
  turned(
    b.of("steel"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.055],
      [0.008, 0.058],
      [0.012, 0.055],
      [0.11, 0.055],
      [0.116, 0.058],
      [0.116, 0.052],
      [0.02, 0.05],
      [0.02, 0],
    ],
    32,
  );
  cyl(b.of("soil"), [0, 0.018, 0], 0.05, 0.07, 24);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + random();
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const bend = between(random, 0.03, 0.08);
    const path: V3[] = [
      [dx * 0.015, 0.07, dz * 0.015],
      [dx * 0.04, 0.17, dz * 0.04],
      [dx * (0.04 + bend), 0.27 - bend * 0.5, dz * (0.04 + bend)],
    ];
    b.of("steel").pipe(path, 0.0016, 5);
    // The burnt coat on the upper part.
    b.of("darkSteel").pipe([path[1]!, path[2]!], 0.0045, 7);
  }
  card(b, 0.09, 0.04, text, { at: [0, 0.06, 0.0562], italic: true });
}

export const ODDITIES: Makers = {
  brickeddoor: thing(
    ["bricked-up door"],
    (b, { text, random }) => brickedDoor(b, text ?? "NOBODY COMES IN.\nGood night. - Bob", random),
    { hangs: true },
  ),
  velvetrope: thing(["velvet rope"], (b, { text }) => velvetRope(b, text ?? "VIP")),
  resumebutton: thing(["green button"], (b, { text }) => resumeButton(b, text ?? "RESUME")),
  deckchair: thing(["deck chair"], (b, { text }) => deckChair(b, text ?? "requested, not used")),
  campchair: thing(["folding chair"], campChair),
  threeclocks: thing(["three clocks"], threeClocks, { hangs: true }),
  pipetape: thing(["taped pipe"], (b, { text }) => pipeTape(b, text ?? "# temporary\n# :("), {
    hangs: true,
  }),
  cobweb: thing(["cobweb"], (b, { text, random }) => cobweb(b, text ?? "temporary", random), {
    hangs: true,
  }),
  pigeon: thing(["pigeon"], (b, { text }) =>
    pigeon(b, text ?? "backup link, 0.4 Mbit/s, prefers sourdough"),
  ),
  sparklertin: thing(["tin of sparklers"], (b, { text, random }) =>
    sparklerTin(b, text ?? "green all day", random),
  ),
};
