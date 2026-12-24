/** Jars, baskets and boxes of food, and the evidence from the freezer. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import {
  ball,
  band,
  curve,
  cyl,
  dot,
  fill,
  label,
  posed,
  soft,
  speckle,
  thing,
  tint,
  turned,
  write,
  TAU,
} from "./kit";
import { card, flat, printed } from "./props-kit";
import type { Makers } from "./types";

/** Four freezer bags, each with its exhibit and label; the last one all but empty. */
function evidenceBags(b: Build, text: string, random: () => number): void {
  text.split("\n").forEach((line, i) => {
    const [x, z, yaw] = [
      (i % 2) * 0.19 - 0.095,
      Math.floor(i / 2) * 0.22 - 0.11,
      (random() - 0.5) * 0.3,
    ];
    if (i < 3)
      posed(
        b.of(i === 2 ? "chocolate" : "toast"),
        { at: [x, 0.004, z - 0.012], ry: yaw + i * 0.5 },
        (m) => soft(m, [0, 0, 0], 0.095, 0.016, 0.095, 0.022, 0.005),
      );
    else
      for (let k = 0; k < 14; k++)
        b.of("toast").box(
          [x + (random() - 0.5) * 0.08, 0.005, z - 0.02 + (random() - 0.5) * 0.06],
          [0.002, 0.0015, 0.003],
          0.001,
        );
    if (i === 3)
      card(b, 0.1, 0.045, "BOARDING PASS\nGATE 3  SEAT 1A", {
        at: [x, 0.008, z + 0.005],
        rx: flat,
        ry: 0.5,
        family: "monospace",
      });
    posed(b.of("glass"), { at: [x, 0, z], ry: yaw }, (m) =>
      soft(m, [0, 0, 0], 0.15, 0.03, 0.18, 0.012, 0.012),
    );
    posed(b.of("redPlastic"), { at: [x, 0.015, z], ry: yaw }, (m) =>
      m.box([0, 0, -0.087], [0.072, 0.002, 0.004], 0.001),
    );
    card(b, 0.13, 0.042, line, {
      at: [x + Math.sin(yaw) * 0.055, 0.0314, z + Math.cos(yaw) * 0.055],
      rx: flat,
      ry: yaw,
      frame: "#c62828",
    });
  });
}

function jamJars(b: Build, text: string): void {
  const jams = ["#5a1440", "#4d1238", "#d9822b", "#b81d2c"];
  soft(b.of("darkWood"), [0, 0, 0], 0.46, 0.018, 0.12, 0.004, 0.002);
  text.split("\n").forEach((line, i) => {
    const x = -0.165 + i * 0.11;
    const at: V3 = [x, 0.018, 0];
    tint(b, jams[i % 4]!, (m) => cyl(m, [x, 0.022, 0], 0.037, i === 2 ? 0.088 : 0.07, 24, 0.008));
    turned(
      b.of("glass"),
      at,
      [
        [0, 0.028],
        [0.008, 0.042],
        [0.095, 0.042],
        [0.108, 0.033],
        [0.116, 0.033],
      ],
      24,
    );
    cyl(b.of("brass"), [x, 0.134, 0], 0.036, 0.016, 24, 0.002);
    // A cloth cap with a string around it.
    turned(
      b.of(i % 2 ? "redFabric" : "whitePlastic"),
      [x, 0.13, 0],
      [
        [0, 0.048],
        [0.012, 0.038],
        [0.022, 0.036],
        [0.024, 0],
      ],
      16,
    );
    b.sheets.push({
      mesh: band(0.0425, 0.045, 0.045, 2.1, 0, 16),
      finish: "paper",
      drawing: {
        width: 89,
        height: 45,
        paint: (c, random) =>
          printed(line.replace(" ", "\n"), {
            color: "#f4ecd6",
            family: "serif",
            italic: true,
            frame: "#8c5a22",
            most: 14,
          })(c, random, 89, 45),
      },
    });
    // The band is centred on the axis, so move it to its jar.
    const sheet = b.sheets.at(-1)!;
    for (let k = 0; k < sheet.mesh.vertices.length; k += 8) {
      sheet.mesh.vertices[k]! += x;
      sheet.mesh.vertices[k + 1]! += 0.018;
    }
  });
}

function rollBasket(b: Build, text: string, random: () => number): void {
  const wicker = b.of("oak");
  for (let i = 0; i < 6; i++) {
    const y = 0.008 + i * 0.013;
    const [rx, rz] = [0.13 + i * 0.008, 0.09 + i * 0.007];
    wicker.pipe(
      Array.from({ length: 41 }, (_v, k): V3 => {
        const a = (k / 40) * TAU;
        const weave = 1 + Math.sin(a * 14 + i * Math.PI) * 0.025;
        return [Math.sin(a) * rx * weave, y, Math.cos(a) * rz * weave];
      }),
      0.0075,
      5,
    );
  }
  soft(wicker, [0, 0, 0], 0.26, 0.008, 0.18, 0.08, 0.003);
  soft(b.of("redFabric"), [0, 0.02, 0], 0.29, 0.035, 0.2, 0.09, 0.015);
  const rolls: V3[] = [
    [-0.08, 0.085, -0.02],
    [0.01, 0.085, -0.04],
    [0.085, 0.085, 0],
    [-0.035, 0.085, 0.045],
    [0.045, 0.087, 0.04],
    [0.005, 0.125, 0.005],
  ];
  for (const at of rolls) {
    const yaw = random() * 3;
    posed(b.of("dough"), { at, ry: yaw }, (m) => ball(m, [0, 0, 0], 0.052, 0.032, 0.04, 14));
    posed(b.of("toast"), { at, ry: yaw }, (m) => ball(m, [0, 0.03, 0], 0.028, 0.004, 0.007, 8));
  }
  const [hello = "", ...rest] = text.split("\n");
  card(b, 0.15, 0.085, [hello.toUpperCase(), ...rest].join("\n"), {
    at: [0.07, 0.055, 0.14],
    rx: -0.2,
    italic: true,
    family: "serif",
  });
}

function giftBasket(b: Build, text: string): void {
  const wicker = b.of("oak");
  turned(
    wicker,
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.14],
      [0.1, 0.19],
      [0.11, 0.2],
      [0.11, 0.18],
      [0.02, 0.135],
      [0.02, 0],
    ],
    36,
  );
  wicker.pipe(
    curve(
      [
        [-0.19, 0.1, 0],
        [-0.14, 0.3, -0.02],
        [0, 0.37, -0.03],
        [0.14, 0.3, -0.02],
        [0.19, 0.1, 0],
      ],
      10,
    ),
    0.012,
    8,
  );
  // Flour, a small loaf, a sheaf of wheat, and a bow.
  soft(b.of("paper"), [-0.08, 0.02, -0.01], 0.1, 0.19, 0.075, 0.02, 0.012);
  card(b, 0.08, 0.075, "FLOUR\nMEGACROP\ntype 405", { at: [-0.08, 0.14, 0.0282] });
  soft(b.of("toast"), [0.04, 0.085, 0.05], 0.15, 0.075, 0.085, 0.038, 0.025);
  for (let i = 0; i < 13; i++) {
    const [x, lean] = [0.07 + (i % 5) * 0.012, (i - 6) * 0.012];
    const tip: V3 = [x + lean, 0.3 + (i % 3) * 0.02, -0.07 + (i % 4) * 0.012];
    b.of("orangeFelt").pipe([[x, 0.03, -0.05], tip], 0.0022, 4);
    ball(b.of("dough"), [tip[0], tip[1] + 0.02, tip[2]], 0.008, 0.028, 0.008, 8);
  }
  for (const s of [-1, 1])
    posed(b.of("redCeramic"), { at: [s * 0.03, 0.372, -0.02], rz: s * 0.4 }, (m) =>
      ball(m, [0, 0, 0], 0.032, 0.016, 0.012, 14),
    );
  ball(b.of("redCeramic"), [0, 0.372, -0.02], 0.014);
  card(b, 0.17, 0.095, text, {
    at: [0.02, 0.06, 0.197],
    rx: -0.1,
    color: "#f6f0dc",
    family: "serif",
    frame: "#3f6b2a",
  });
}

/** Two starters under cloth, the second behind the first. */
function sourdough(b: Build): void {
  const jar = (x: number, z: number, name: string): void => {
    soft(b.of("dough"), [x, 0.005, z], 0.1, 0.085, 0.1, 0.05, 0.004);
    for (let i = 0; i < 9; i++)
      ball(
        b.of("dough"),
        [x + Math.sin(i * 2.4) * 0.03, 0.088, z + Math.cos(i * 2.4) * 0.03],
        0.01,
        0.007,
        0.01,
        8,
      );
    turned(
      b.of("glass"),
      [x, 0, z],
      [
        [0, 0.048],
        [0.006, 0.056],
        [0.15, 0.056],
        [0.165, 0.046],
      ],
      28,
    );
    // The cloth and its string.
    turned(
      b.of("whitePlastic"),
      [x, 0.142, z],
      [
        [0, 0.066],
        [0.02, 0.05],
        [0.03, 0.048],
        [0.034, 0],
      ],
      14,
    );
    turned(
      b.of("redFabric"),
      [x, 0.16, z],
      [
        [0, 0.0505],
        [0.006, 0.0505],
      ],
      24,
    );
    card(b, 0.07, 0.035, name, { at: [x, 0.07, z + 0.058], family: "monospace" });
  };
  jar(0.02, 0.04, "replica-1");
  jar(-0.075, -0.07, "replica-2");
}

/** A round cake with a wedge gone and writing that breaks off. */
function cutCake(b: Build): void {
  turned(
    b.of("whiteCeramic"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.1],
      [0.01, 0.17],
      [0.014, 0.172],
      [0.012, 0],
    ],
    40,
  );
  const [r, gap] = [0.13, 0.75];
  const slice = (finish: "dough" | "pinkIcing" | "whiteCeramic", y0: number, y1: number): void => {
    const m = b.of(finish);
    const n = 32;
    const at = (i: number, y: number): V3 => {
      const a = gap / 2 + (i / n) * (TAU - gap);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    m.grid([
      Array.from({ length: n + 1 }, (_v, i) => at(i, y0)),
      Array.from({ length: n + 1 }, (_v, i) => at(i, y1)),
    ]);
    m.face([[0, y1, 0], ...Array.from({ length: n + 1 }, (_v, i) => at(i, y1))], [0, 1, 0]);
    for (const i of [0, n]) {
      const p = at(i, 0);
      m.face(
        [
          [0, y0, 0],
          [p[0], y0, p[2]],
          [p[0], y1, p[2]],
          [0, y1, 0],
        ],
        [i ? -p[2] : p[2], 0, i ? p[0] : -p[0]],
      );
    }
  };
  slice("dough", 0.012, 0.04);
  slice("whiteCeramic", 0.04, 0.048);
  slice("dough", 0.048, 0.076);
  slice("pinkIcing", 0.076, 0.086);
  for (let i = 1; i < 22; i++) {
    const a = gap / 2 + (i / 22) * (TAU - gap);
    ball(
      b.of("whiteCeramic"),
      [Math.sin(a) * 0.118, 0.089, Math.cos(a) * 0.118],
      0.008,
      0.008,
      0.008,
      8,
    );
  }
  label(
    b,
    0.19,
    0.19,
    (c, _r, w, h) => {
      fill(c, "#d9608a", 0, 0, w, h);
      ["HAPPY", "100 DAYS", "WITHOUT", "AN INC"].forEach((l, i) =>
        write(c, l, w / 2, 52 + i * 29, i === 1 ? 29 : 23, "#fffaf0", "center", "italic serif"),
      );
    },
    { at: [0, 0.0864, -0.012], rx: flat, round: true, finish: "pinkIcing" },
  );
  // The knife that did it.
  b.of("steel").box([0.02, 0.016, 0.15], [0.07, 0.001, 0.012], 0.0008);
  soft(b.of("darkWood"), [0.13, 0.012, 0.15], 0.075, 0.012, 0.018, 0.006, 0.003);
}

/** Open, the lid leaning back, one slice and the outline of seven. */
function lastSlice(b: Build): void {
  const card2 = b.of("cardboard");
  card2.box([0, 0.002, 0], [0.165, 0.002, 0.165], 0.0008);
  for (const s of [-1, 1]) {
    card2.box([s * 0.163, 0.019, 0], [0.002, 0.019, 0.165], 0.0008);
    card2.box([0, 0.019, s * 0.163], [0.161, 0.019, 0.002], 0.0008);
  }
  label(
    b,
    0.32,
    0.32,
    (c, random, w, h) => {
      fill(c, "#d9bd8c", 0, 0, w, h);
      for (let i = 0; i < 60; i++)
        dot(c, "rgba(150,90,20,.16)", 40 + random() * 240, 40 + random() * 240, 5 + random() * 18);
      speckle(c, random, w, h, 90, "#9a6a2c", 2.5);
    },
    { at: [0, 0.0044, 0], rx: flat, finish: "cardboard" },
  );
  posed(card2, { at: [0, 0.038, -0.165], rx: -0.3 }, (m) =>
    m.box([0, 0.165, 0], [0.165, 0.165, 0.002], 0.0008),
  );
  card(b, 0.28, 0.2, "PIZZA DEPLOY\noutage of October\nLEGAL HOLD: DO NOT EAT", {
    at: [0, 0.038 + Math.cos(0.3) * 0.165, -0.165 - Math.sin(0.3) * 0.165 + 0.0025],
    rx: -0.3,
    color: "#c9a474",
    ink: "#8c1c14",
    family: "serif",
    finish: "cardboard",
  });
  // The slice: a wedge with its crust.
  const wedge: V3[] = [
    [-0.03, 0, -0.06],
    [0.09, 0, -0.04],
    [-0.04, 0, 0.1],
  ];
  const raised = wedge.map(([x, , z]): V3 => [x, 0.016, z]);
  const dough = b.of("dough");
  b.of("rubberDuck").face(raised, [0, 1, 0]);
  wedge.forEach((p, i) => {
    const j = (i + 1) % 3;
    dough.face(
      [p, wedge[j]!, raised[j]!, raised[i]!],
      [(p[0] + wedge[j]![0]) / 2, 0, (p[2] + wedge[j]![2]) / 2],
    );
  });
  dough.pipe(
    [
      [-0.03, 0.014, -0.062],
      [0.092, 0.014, -0.04],
    ],
    0.012,
    10,
  );
  for (const [x, z] of [
    [-0.005, -0.03],
    [0.035, -0.022],
    [-0.012, 0.018],
  ] as const)
    cyl(b.of("redCeramic"), [x, 0.015, z], 0.013, 0.004, 14);
}

/** Bob's lunch box: tin, clasp, padlock. */
function lunchbox(b: Build): void {
  soft(b.of("blueCeramic"), [0, 0, 0], 0.22, 0.07, 0.15, 0.04, 0.01);
  soft(b.of("steel"), [0, 0.068, 0], 0.224, 0.006, 0.154, 0.042, 0.002);
  soft(b.of("blueCeramic"), [0, 0.073, 0], 0.218, 0.035, 0.148, 0.04, 0.012);
  b.of("steel").pipe(
    curve(
      [
        [-0.06, 0.106, 0],
        [-0.045, 0.14, 0],
        [0.045, 0.14, 0],
        [0.06, 0.106, 0],
      ],
      8,
    ),
    0.007,
    8,
  );
  soft(b.of("steel"), [0, 0.048, 0.077], 0.024, 0.044, 0.006, 0.002, 0.001);
  soft(b.of("brass"), [0, 0.014, 0.087], 0.038, 0.034, 0.016, 0.006, 0.003);
  b.of("steel").pipe(
    curve(
      [
        [-0.011, 0.045, 0.087],
        [-0.011, 0.064, 0.087],
        [0, 0.072, 0.087],
        [0.011, 0.064, 0.087],
        [0.011, 0.045, 0.087],
      ],
      6,
    ),
    0.0035,
    8,
  );
  card(b, 0.06, 0.03, "BOB", { at: [-0.062, 0.038, 0.0756] });
}

export const LARDER: Makers = {
  evidencebags: thing(["evidence bags"], (b, { text, random }) =>
    evidenceBags(
      b,
      text ?? "EXHIBIT A: toast, cold\nEXHIBIT B: toast, colder\nEXHIBIT C: DO NOT EAT\nEXHIBIT D:",
      random,
    ),
  ),
  jamjars: thing(["jam jars"], (b, { text }) =>
    jamJars(b, text ?? "2019 plum\n2020 plum\n2021 apricot (a mistake)\n2026 strawberry"),
  ),
  rollbasket: thing(["rolls"], (b, { text, random }) =>
    rollBasket(
      b,
      text ?? "help yourselves!\nbatch 3 rolled out without downtime\n(new colleague, basement)",
      random,
    ),
  ),
  giftbasket: thing(["gift basket"], (b, { text }) =>
    giftBasket(b, text ?? "To our new cloud provider!\nWe didn't know we had one.\nMEGACROP e.G."),
  ),
  sourdough: thing(["sourdough"], sourdough),
  cutcake: thing(["cut cake"], cutCake),
  lastslice: thing(["last slice"], lastSlice),
  lunchbox: thing(["lunch box"], lunchbox),
};
