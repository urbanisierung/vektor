/** What stands or hangs around the rooms: a bricked door, a rope, a button, clocks, a web. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { between } from "../random";
import type { Random } from "../types";
import { ball, curve, cyl, dot, label, posed, soft, thing, tint, turned, TAU } from "./kit";
import { card, flat, lerp } from "./props-kit";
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

export const ODDITIES: Makers = {
  brickeddoor: thing(
    ["bricked-up door"],
    (b, { text, random }) => brickedDoor(b, text ?? "NOBODY COMES IN.\nGood night. - Bob", random),
    { hangs: true },
  ),
  velvetrope: thing(["velvet rope"], (b, { text }) => velvetRope(b, text ?? "VIP")),
  resumebutton: thing(["green button"], (b, { text }) => resumeButton(b, text ?? "RESUME")),
  threeclocks: thing(["three clocks"], threeClocks, { hangs: true }),
  pipetape: thing(["taped pipe"], (b, { text }) => pipeTape(b, text ?? "# temporary\n# :("), {
    hangs: true,
  }),
  cobweb: thing(["cobweb"], (b, { text, random }) => cobweb(b, text ?? "temporary", random), {
    hangs: true,
  }),
};
