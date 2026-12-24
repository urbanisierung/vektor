/** The machines that keep the company running: toaster, coffee, printer. */
import type { V3 } from "@vektor/shell";
import { Build } from "../shapes";
import {
  ball,
  curve,
  cyl,
  done,
  fill,
  label,
  loft,
  posed,
  soft,
  tint,
  turned,
  write,
  mover,
} from "./kit";
import type { Makers } from "./types";

/** A slice of toast standing, its crust darker. */
export function slice(b: Build, at: V3, yaw = 0, rx = 0): void {
  posed(b.of("toast"), { at, ry: yaw, rx }, (m) =>
    m.prism(
      [
        [-0.048, 0],
        [0.048, 0],
        [0.05, 0.065],
        [0.057, 0.08],
        [0.052, 0.096],
        [0.03, 0.105],
        [0, 0.108],
        [-0.03, 0.105],
        [-0.052, 0.096],
        [-0.057, 0.08],
        [-0.05, 0.065],
      ],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.007,
    ),
  );
  posed(b.of("dough"), { at, ry: yaw, rx }, (m) =>
    soft(m, [0, 0.012, 0], 0.078, 0.08, 0.0152, 0.006, 0.002),
  );
}

/** Chrome, two slots, and a network port it should not have. */
function toaster(b: Build): void {
  const chrome = b.of("steel");
  loft(
    chrome,
    [0, 0, 0],
    [
      [0.022, 0.136, 0.082, 0.04],
      [0.035, 0.142, 0.088, 0.045],
      [0.13, 0.142, 0.088, 0.045],
      [0.168, 0.134, 0.08, 0.042],
      [0.186, 0.118, 0.065, 0.035],
      [0.19, 0.105, 0.052, 0.03],
    ],
    6,
  );
  const black = b.of("blackPlastic");
  soft(black, [0, 0.008, 0], 0.278, 0.022, 0.17, 0.042, 0.004);
  for (const x of [-0.1, 0.1])
    for (const z of [-0.06, 0.06]) cyl(black, [x, 0, z], 0.012, 0.009, 12);
  for (const z of [-0.026, 0.026]) {
    soft(b.of("aluminium"), [0, 0.1885, z], 0.175, 0.004, 0.038, 0.012, 0.0015);
    soft(black, [0, 0.1915, z], 0.158, 0.0015, 0.023, 0.008, 0.0005);
  }
  slice(b, [-0.012, 0.135, -0.026], 0.02);
  // Lever, dial and its scale on the right.
  black.box([0.1425, 0.085, 0.02], [0.001, 0.055, 0.005], 0.0005);
  soft(black, [0.158, 0.11, 0.02], 0.028, 0.016, 0.044, 0.007, 0.003);
  chrome.box([0.146, 0.118, 0.02], [0.006, 0.003, 0.006], 0.001);
  b.of("aluminium").lathe(
    [
      [0.141, 0.02],
      [0.155, 0.018],
      [0.158, 0.014],
      [0.158, 0],
    ],
    24,
    [0, 0.06, -0.035],
    "x",
  );
  black.box([0.159, 0.07, -0.035], [0.001, 0.008, 0.0018]);
  ball(b.of("amberLight"), [0.1425, 0.038, -0.035], 0.0038);
  label(
    b,
    0.12,
    0.028,
    (c, _r, w, h) => {
      write(c, "TOASTMASTER", w / 2, h * 0.38, 13, "#1b1b1f", "center", "italic serif", w - 8);
      write(c, "cloud edition", w / 2, h * 0.8, 6, "#1b1b1f", "center", "sans-serif");
    },
    { at: [0, 0.095, 0.0884], finish: "steel" },
  );
  // The network cable, with its plug.
  tint(b, "#1668c7", (m) => {
    m.pipe(
      curve(
        [
          [-0.14, 0.055, -0.01],
          [-0.175, 0.05, -0.01],
          [-0.2, 0.012, 0.01],
          [-0.19, 0.005, 0.08],
          [-0.12, 0.005, 0.13],
          [-0.03, 0.005, 0.125],
        ],
        7,
      ),
      0.0042,
      8,
    );
  });
  black.lathe(
    [
      [-0.162, 0],
      [-0.162, 0.008],
      [-0.14, 0.009],
      [-0.139, 0],
    ],
    12,
    [0, 0.055, -0.01],
    "x",
  );
  soft(b.of("whitePlastic"), [-0.018, 0, 0.124], 0.026, 0.009, 0.013, 0.002, 0.001);
  b.of("brass").box([-0.0045, 0.0045, 0.124], [0.001, 0.003, 0.0045]);
}

/** The office coffee automat. */
function coffee(b: Build, text: string): void {
  const black = b.of("blackPlastic");
  const steel = b.of("steel");
  // Back, two sides and a head over the bay.
  soft(black, [0, 0.02, -0.07], 0.34, 0.4, 0.28, 0.025, 0.006);
  for (const s of [-1, 1]) soft(black, [s * 0.135, 0.02, 0.13], 0.07, 0.4, 0.13, 0.018, 0.006);
  soft(black, [0, 0.27, 0.13], 0.2, 0.15, 0.13, 0.004, 0.004);
  soft(steel, [0, 0.085, 0.072], 0.2, 0.185, 0.004, 0.001, 0.001);
  soft(steel, [0, 0.285, 0.197], 0.21, 0.12, 0.005, 0.008, 0.0015);
  // Drip tray with its grille.
  soft(black, [0, 0.02, 0.14], 0.2, 0.055, 0.15, 0.012, 0.004);
  soft(steel, [0, 0.074, 0.14], 0.19, 0.006, 0.136, 0.006, 0.0015);
  for (let i = 0; i < 9; i++)
    b.of("darkSteel").box([-0.072 + i * 0.018, 0.081, 0.14], [0.0035, 0.0012, 0.055], 0.0008);
  // Spout.
  soft(b.of("darkSteel"), [0, 0.225, 0.14], 0.065, 0.048, 0.06, 0.012, 0.004);
  for (const x of [-0.014, 0.014])
    turned(
      steel,
      [x, 0.195, 0.147],
      [
        [0, 0.003],
        [0.001, 0.0055],
        [0.02, 0.007],
        [0.032, 0.008],
      ],
      12,
    );
  for (const x of [-0.15, 0.15])
    for (const z of [-0.18, 0.16]) cyl(black, [x, 0, z], 0.018, 0.021, 12);
  // Bean hopper with beans under a rim.
  soft(b.of("darkSteel"), [-0.05, 0.42, -0.085], 0.18, 0.06, 0.18, 0.03, 0.006);
  soft(black, [-0.05, 0.48, -0.085], 0.19, 0.012, 0.19, 0.035, 0.004);
  cyl(steel, [-0.05, 0.492, -0.085], 0.022, 0.012, 16);
  for (let i = 0; i < 24; i++)
    ball(
      b.of("chocolate"),
      [
        0.085 + Math.sin(i * 2.4) * 0.035 * (i / 24),
        0.423 + (i % 3) * 0.002,
        -0.06 + Math.cos(i * 2.4) * 0.05 * (i / 24),
      ],
      0.006,
      0.0038,
      0.0045,
      7,
    );
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1])
      b.of("darkSteel").box([s * 0.1705, 0.12 + i * 0.016, -0.1], [0.0008, 0.0035, 0.06]);
  label(
    b,
    0.13,
    0.062,
    (c, _r, w, h) => {
      fill(c, "#06182a", 0, 0, w, h);
      const lines = text.split("\n");
      lines.forEach((l, i) =>
        write(
          c,
          l,
          w / 2,
          h / 2 + (i - (lines.length - 1) / 2) * 17,
          13,
          "#6fe3ff",
          "center",
          "bold monospace",
          w - 8,
        ),
      );
    },
    { at: [0, 0.368, 0.2003], finish: "screenGlass", glow: 1.6 },
  );
  ["ESPRESSO", "DECAF??", "YOLO"].forEach((name, i) => {
    const x = (i - 1) * 0.062;
    posed(b.of("aluminium"), { at: [x, 0.328, 0.1995], rx: Math.PI / 2 }, (m) =>
      cyl(m, [0, 0, 0], 0.016, 0.008, 20),
    );
    label(
      b,
      0.052,
      0.016,
      (c, _r, w, h) => write(c, name, w / 2, h / 2, 9, "#111", "center", "bold sans-serif", w - 3),
      {
        at: [x, 0.299, 0.1998],
        finish: "steel",
      },
    );
  });
  label(
    b,
    0.16,
    0.035,
    (c, _r, w, h) => {
      write(c, "BEANS-AS-A-SERVICE", w / 2, h / 2, 13, "#d8d4c8", "center", "bold serif", w - 4);
    },
    { at: [0, 0.135, 0.0743], finish: "steel" },
  );
}

/** A floor standing office printer, stuck, as ever. */
function printer(b: Build, text: string): void {
  const body = b.of("whitePlastic");
  const grey = b.of("greyPlastic");
  const black = b.of("blackPlastic");
  soft(body, [0, 0.07, 0], 0.62, 0.5, 0.56, 0.02, 0.008);
  for (let i = 0; i < 3; i++) {
    const y = 0.09 + i * 0.158;
    soft(body, [0, y, 0.283], 0.58, 0.148, 0.012, 0.008, 0.003);
    soft(black, [0, y + 0.108, 0.29], 0.2, 0.022, 0.006, 0.006, 0.002);
    label(
      b,
      0.05,
      0.035,
      (c, _r, w, h) => {
        fill(c, "#fff", 0, 0, w, h);
        write(
          c,
          ["1: A4", "2: A4?", "3: CRUMBS"][2 - i]!,
          w / 2,
          h / 2,
          10,
          "#222",
          "center",
          "bold sans-serif",
          w - 4,
        );
      },
      { at: [-0.23, y + 0.1, 0.2898] },
    );
  }
  for (const x of [-0.26, 0.26])
    for (const z of [-0.22, 0.22]) {
      black.lathe(
        [
          [-0.018, 0],
          [-0.018, 0.035],
          [0.018, 0.035],
          [0.018, 0],
        ],
        16,
        [x, 0.035, z],
        "x",
      );
      cyl(grey, [x, 0.055, z], 0.018, 0.02, 12);
    }
  // The output bay: a back, a side tower and the tray.
  soft(grey, [0, 0.57, -0.16], 0.6, 0.2, 0.22, 0.01, 0.005);
  soft(body, [0.23, 0.57, 0.04], 0.16, 0.2, 0.46, 0.02, 0.006);
  soft(grey, [-0.08, 0.57, 0.06], 0.44, 0.015, 0.4, 0.008, 0.003);
  // Scanner, lid and feeder.
  soft(body, [0, 0.77, 0], 0.64, 0.11, 0.57, 0.025, 0.008);
  soft(black, [0, 0.88, -0.01], 0.6, 0.006, 0.52, 0.02, 0.002);
  soft(body, [0, 0.886, -0.02], 0.6, 0.05, 0.5, 0.025, 0.008);
  soft(grey, [-0.04, 0.936, -0.09], 0.42, 0.05, 0.3, 0.02, 0.01);
  posed(grey, { at: [-0.04, 0.99, -0.1], rz: -0.05 }, (m) =>
    soft(m, [0, 0, 0], 0.34, 0.008, 0.23, 0.01, 0.002),
  );
  posed(b.of("paper"), { at: [-0.05, 1.0, -0.1], rz: -0.05, ry: 0.06 }, (m) =>
    m.box([0, 0, 0], [0.148, 0.004, 0.105]),
  );
  // The sheet that half came out, drooping.
  const sheet = Array.from({ length: 9 }, (_, i): V3[] => {
    const t = i / 8;
    const p: V3 = [0, 0.615 + t * 0.018 - t * t * 0.075, 0.02 + t * 0.34];
    return [
      [-0.21, p[1], p[2]],
      [0, p[1] + 0.006, p[2]],
      [0.045, p[1] - t * 0.012, p[2]],
    ];
  });
  b.of("paper").grid(sheet);
  b.of("paper").grid(sheet.map((r) => r.map((p): V3 => [p[0], p[1] - 0.0006, p[2]]).toReversed()));
  const pose = { at: [0.13, 0.84, 0.31] as V3, rx: -0.55 };
  posed(black, pose, (m) => soft(m, [0, -0.06, 0], 0.27, 0.12, 0.03, 0.008, 0.003));
  const move = mover(pose);
  label(
    b,
    0.17,
    0.09,
    (c, _r, w, h) => {
      fill(c, "#f2a007", 0, 0, w, h);
      fill(c, "#201400", 0, 0, w, h * 0.2);
      write(c, "! ERROR", w / 2, h * 0.11, 12, "#ffc23a");
      text
        .split("\n")
        .forEach((l, i) =>
          write(
            c,
            l,
            w / 2,
            h * (0.38 + i * 0.19),
            11,
            "#201400",
            "center",
            "bold sans-serif",
            w - 8,
          ),
        );
    },
    { at: move([-0.035, 0, 0.0156]), rx: pose.rx, finish: "screenGlass", glow: 1.3 },
  );
  [
    ["greenLight", 0.03],
    ["amberLight", 0],
    ["redLight", -0.03],
  ].forEach(([finish, y]) =>
    ball(b.of(finish as "redLight"), move([0.095, y as number, 0.016]), 0.007),
  );
  b.faces.push({
    name: "tray",
    at: [-0.08, 0.586, 0.1],
    u: [1, 0, 0],
    v: [0, 0, -1],
    width: 0.4,
    height: 0.3,
  });
}

export const MACHINES: Makers = {
  toaster: {
    words: ["toaster", "chrome toaster", "smart toaster"],
    make: () => {
      const b = new Build();
      toaster(b);
      return done(b);
    },
  },
  coffeemachine: {
    words: ["coffee machine", "coffeemachine", "espresso machine", "coffee maker"],
    sample: { text: "ERR 418:\nI'M A TEAPOT" },
    make: ({ text }) => {
      const b = new Build();
      coffee(b, text ?? "ERR 418:\nI'M A TEAPOT");
      return done(b);
    },
  },
  printer: {
    words: ["printer", "office printer", "copier"],
    make: ({ text }) => {
      const b = new Build();
      printer(b, text ?? "PAPER JAM\nIN TRAY 7\n(there is no tray 7)");
      return done(b);
    },
  },
  toast: {
    words: ["toast", "slice of toast"],
    make: () => {
      const b = new Build();
      slice(b, [0, 0, 0]);
      return done(b);
    },
  },
};
