/** What is put on show: on cushions, under glass, in frames and in heaps. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { toastMark } from "../paper/stock";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  front,
  label,
  loft,
  posed,
  soft,
  thing,
  top,
  turned,
  write,
  type Paint,
} from "./kit";
import { card, cushion, dome, flat } from "./props-kit";
import type { Makers } from "./types";

/** A fat old telephone book lying flat, spine to the left, its cover text up. */
function thickBook(b: Build, y: number, height: number, text: string): void {
  const [w, d] = [0.22, 0.29];
  soft(b.of("paper"), [0.004, y + 0.004, 0], w - 0.012, height - 0.008, d - 0.012, 0.008, 0.002);
  for (const at of [y, y + height - 0.004])
    soft(b.of("rubberDuck"), [0, at, 0], w, 0.004, d, 0.006, 0.001);
  soft(b.of("rubberDuck"), [-w / 2 + 0.004, y, 0], 0.012, height, d, 0.005, 0.003);
  const [a = "", second = "", ...rest] = text.split("\n");
  label(
    b,
    w - 0.016,
    d - 0.008,
    (c, random, cw, ch) => {
      fill(c, "#e9bb2c", 0, 0, cw, ch);
      for (let i = 0; i < 250; i++)
        fill(c, "rgba(120,80,0,.14)", random() * cw, random() * ch, 1 + random() * 9, 0.8);
      write(c, a, cw / 2, 46, 28, "#1c1608", "center", "bold serif", cw - 20);
      write(c, second, cw / 2, 82, 24, "#1c1608", "center", "bold serif", cw - 20);
      rest.forEach((l, i) =>
        write(c, l, cw / 2, 118 + i * 20, 13, "#4a2f00", "center", "italic serif", cw - 24),
      );
      toastMark(c, cw / 2 - 45, 165, 90, "#5a3a08");
      // A coffee ring from 2009.
      c.strokeStyle = "rgba(110,60,10,.35)";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cw * 0.72, ch * 0.82, 30, 0.3, 5.6);
      c.stroke();
    },
    { at: [0.006, y + height + 0.0004, 0], rx: flat },
  );
}

function phoneCushion(b: Build, text: string): void {
  cushion(b, [0, 0, 0], 0.34, 0.4, 0.07);
  thickBook(b, 0.066, 0.075, text);
  b.of("steel").pipe(
    curve(
      [
        [0.09, 0.1, 0.14],
        [0.15, 0.09, 0.2],
        [0.17, 0.04, 0.215],
      ],
      6,
    ),
    0.0008,
    4,
  );
  card(b, 0.075, 0.045, "€ 0.80", { at: [0.17, 0.023, 0.217], rz: -0.12, color: "#f7efd0" });
  b.faces.push(top("top", [0, 0.1415, 0], 0.2, 0.28));
}

/** A slice of toast standing on end with a plug for a foot: the company's most secure stick. */
function toastStick(b: Build, text: string): void {
  turned(
    b.of("darkWood"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.1],
      [0.012, 0.105],
      [0.035, 0.09],
      [0.037, 0],
    ],
    36,
  );
  cushion(b, [0, 0.037, 0], 0.1, 0.085, 0.03);
  const slice = (finish: "dough" | "toast", grow: number, depth: number): void => {
    posed(b.of(finish), { at: [0, 0.078, 0] }, (m) =>
      loft(
        m,
        [0, 0, 0],
        [
          [-grow, 0.022 + grow, depth, 0.006],
          [0.035, 0.024 + grow, depth, 0.006],
          [0.043, 0.031 + grow, depth, 0.01],
          [0.055, 0.028 + grow, depth, 0.012],
          [0.062 + grow, 0.012 + grow, depth, 0.006],
        ],
      ),
    );
  };
  slice("toast", 0.003, 0.006);
  slice("dough", 0, 0.0068);
  soft(b.of("steel"), [0, 0.064, 0], 0.014, 0.016, 0.006, 0.001, 0.001);
  card(b, 0.12, 0.03, text, {
    at: [0, 0.019, 0.1035],
    rx: -0.1,
    color: "#d9b45a",
    finish: "brass",
  });
  dome(b, [0, 0.037, 0], 0.08, 0.15);
}

/** A sheet of one slice of toast in a tiny gilt frame, the same every time. */
const stamp: Paint = (c, _r, w, h) => {
  fill(c, "#e8dfc4", 0, 0, w, h);
  c.strokeStyle = "#8c6a22";
  c.lineWidth = 3;
  c.strokeRect(2, 2, w - 4, h - 4);
  toastMark(c, w / 2 - 13, h / 2 - 15, 26);
};

function stampHeap(b: Build, random: () => number): void {
  // A core so that nobody looks through it, then frames all over its slopes.
  turned(
    b.of("darkWood"),
    [0, 0, 0],
    [
      [0, 0.44],
      [0.3, 0.3],
      [0.6, 0.15],
      [0.86, 0.01],
    ],
    14,
  );
  const frames = 150;
  for (let i = 0; i < frames; i++) {
    const k = i / frames;
    const a = i * 2.4;
    const r = 0.5 * (1 - k) + 0.02;
    const y = 0.03 + k * 0.89 + (random() - 0.5) * 0.04;
    const pose = {
      at: [Math.sin(a) * r, y, Math.cos(a) * r] as V3,
      ry: a + (random() - 0.5) * 0.7,
      rx: -0.5 - random() * 0.5,
      rz: (random() - 0.5) * 0.9 + (i === 80 ? Math.PI : 0),
    };
    posed(b.of(i % 3 ? "brass" : "darkWood"), pose, (m) =>
      m.box([0, 0, -0.004], [0.04, 0.05, 0.004]),
    );
    label(b, 0.068, 0.088, i === 118 ? sold : stamp, { ...pose, at: pose.at, density: 0.8 });
  }
}
const sold: Paint = (c, r, w, h) => {
  stamp(c, r, w, h);
  dot(c, "#d01818", w - 14, h - 14, 9);
};

/** Three empty pod frames on the floor, and the cactus that stayed. */
function emptyFrames(b: Build, text: string): void {
  for (const x of [-0.75, 0, 0.75]) {
    const steel = b.of("darkSteel");
    soft(steel, [x, 0, 0], 0.62, 0.05, 0.4, 0.02, 0.006);
    for (const s of [-1, 1]) steel.box([x + s * 0.28, 0.68, -0.1], [0.022, 0.63, 0.022], 0.005);
    steel.box([x, 1.31, -0.1], [0.302, 0.022, 0.022], 0.005);
    steel.box([x, 0.55, -0.1], [0.26, 0.012, 0.012], 0.003);
    for (const s of [-1, 1])
      b.of("amberLight").box([x + s * 0.24, 0.052, 0.17], [0.012, 0.003, 0.006]);
  }
  card(b, 0.42, 0.14, text, { at: [0, 1.2, -0.074], family: "monospace" });
  // The cactus in its pot, in front.
  turned(
    b.of("terracotta"),
    [0, 0, 0.34],
    [
      [0, 0],
      [0, 0.045],
      [0.08, 0.062],
      [0.095, 0.064],
      [0.095, 0.052],
    ],
    20,
  );
  cyl(b.of("soil"), [0, 0.075, 0.34], 0.052, 0.012, 16);
  ball(b.of("leaf"), [0, 0.15, 0.34], 0.038, 0.085, 0.038, 16);
  ball(b.of("leaf"), [0.045, 0.16, 0.34], 0.018, 0.035, 0.018, 10);
  for (let i = 0; i < 40; i++) {
    const [a, y] = [i * 2.4, 0.09 + (i / 40) * 0.13];
    const r = 0.038 * Math.sqrt(Math.max(0, 1 - ((y - 0.15) / 0.085) ** 2));
    b.of("whitePlastic").pipe(
      [
        [Math.sin(a) * r, y, 0.34 + Math.cos(a) * r],
        [Math.sin(a) * (r + 0.012), y + 0.004, 0.34 + Math.cos(a) * (r + 0.012)],
      ],
      0.0007,
      3,
    );
  }
  ball(b.of("pinkIcing"), [0, 0.238, 0.34], 0.014, 0.01, 0.014, 8);
  card(b, 0.11, 0.045, "account not used?", { at: [0, 0.05, 0.404], italic: true });
}

/** Printer, jacket, swan: the portraits of the month. */
const suspects: Paint[] = [
  (c) => {
    fill(c, "#d8d6d0", 50, 130, 150, 75);
    fill(c, "#8d8b86", 62, 140, 126, 14);
    fill(c, "#fff", 80, 70, 90, 60);
    fill(c, "#c92a2a", 172, 165, 12, 12);
  },
  (c) => {
    c.fillStyle = "#8a5f35";
    c.beginPath();
    c.moveTo(95, 75);
    for (const [x, y] of [
      [155, 75],
      [195, 120],
      [190, 225],
      [170, 225],
      [170, 150],
      [170, 240],
      [80, 240],
      [80, 150],
      [80, 225],
      [60, 225],
      [55, 120],
    ] as const)
      c.lineTo(x, y);
    c.fill();
    fill(c, "#f4d94c", 90, 115, 30, 24);
  },
  (c) => {
    c.strokeStyle = "#f7f6f0";
    c.lineCap = "round";
    c.lineWidth = 17;
    c.beginPath();
    c.moveTo(125, 175);
    c.bezierCurveTo(185, 140, 90, 120, 112, 85);
    c.stroke();
    dot(c, "#f7f6f0", 140, 192, 62, 35);
    dot(c, "#f7f6f0", 116, 80, 17);
    dot(c, "#e8702a", 96, 86, 15, 6, 0.4);
    dot(c, "#111", 113, 77, 3);
  },
];

function suspectWall(b: Build, text: string): void {
  for (let i = 0; i < 4; i++) {
    const x = -0.54 + i * 0.36;
    const gilt = b.of(i === 3 ? "brass" : "darkWood");
    for (const s of [-1, 1]) {
      soft(gilt, [x + s * 0.138, 0.213, 0.014], 0.034, 0.354, 0.028, 0.008, 0.004);
      soft(gilt, [x, 0.373 + s * 0.16, 0.014], 0.244, 0.034, 0.028, 0.008, 0.004);
    }
    if (i === 3) {
      // Steel this smooth shows whoever stands in front of it.
      soft(b.of("aluminium"), [x, 0.23, 0.006], 0.25, 0.32, 0.01, 0.002, 0.001);
      soft(b.of("glass"), [x, 0.23, 0.014], 0.25, 0.32, 0.002, 0.001, 0.0005);
      card(b, 0.2, 0.04, "No. 4", { at: [x, 0.14, 0.031], family: "serif", color: "#e8d9a8" });
      continue;
    }
    label(
      b,
      0.25,
      0.32,
      (c, r, w, h) => {
        fill(c, ["#6f7f8f", "#7d6f8c", "#5f8272"][i]!, 0, 0, w, h);
        suspects[i]!(c, r, w, h);
        fill(c, "#f1ead8", 0, h - 72, w, 72);
        write(c, `SUSPECT No. ${i + 1}`, w / 2, h - 55, 18, "#7a1f1f", "center", "bold serif");
        write(c, ["the printer", "Kevin's jacket", "the swan"][i]!, w / 2, h - 30, 20, "#111");
      },
      { at: [x, 0.39, 0.006], density: 1.4 },
    );
  }
  card(b, 0.62, 0.14, text, {
    at: [0, 0.07, 0.004],
    color: "#f4f1e6",
    ink: "#7a1f1f",
    frame: "#7a1f1f",
    family: "serif",
  });
  soft(b.of("whitePlastic"), [0, 0, 0.0015], 0.66, 0.15, 0.002, 0.001, 0.0004);
}

/** A small owl in sunglasses on a plinth. */
function owl(b: Build, text: string): void {
  soft(b.of("darkWood"), [0, 0, 0], 0.13, 0.075, 0.11, 0.008, 0.004);
  const gold = b.of("brass");
  loft(
    gold,
    [0, 0.075, 0],
    [
      [0, 0.026, 0.024, 0.024],
      [0.025, 0.046, 0.04, 0.04],
      [0.065, 0.046, 0.04, 0.04],
      [0.09, 0.04, 0.036, 0.036],
      [0.11, 0.046, 0.04, 0.04],
      [0.14, 0.036, 0.032, 0.032],
      [0.152, 0.014, 0.012, 0.012],
    ],
    6,
  );
  for (const s of [-1, 1]) {
    posed(gold, { at: [s * 0.031, 0.222, 0], rz: -s * 0.45 }, (m) =>
      cyl(m, [0, 0, 0], 0.012, 0.03, 8, 0.001, 0.001),
    );
    posed(gold, { at: [s * 0.043, 0.135, 0.004], rz: s * 0.18 }, (m) =>
      ball(m, [0, 0, 0], 0.012, 0.038, 0.028, 12),
    );
    // Sunglasses: two dark lenses, a bridge and the arms.
    posed(
      b.of("screenGlass"),
      { at: [s * 0.021, 0.2, 0.0415], rx: Math.PI / 2, rz: s * 0.04 },
      (m) => cyl(m, [0, 0, 0], 0.018, 0.006, 20, 0.0015),
    );
    b.of("blackPlastic").pipe(
      [
        [s * 0.037, 0.203, 0.045],
        [s * 0.048, 0.204, 0.02],
        [s * 0.042, 0.2, -0.008],
      ],
      0.002,
      5,
    );
    for (const toe of [-1, 0, 1])
      ball(gold, [s * 0.02 + toe * 0.008, 0.078, 0.033], 0.004, 0.004, 0.011, 8);
  }
  b.of("blackPlastic").pipe(
    [
      [-0.006, 0.204, 0.046],
      [0.006, 0.204, 0.046],
    ],
    0.002,
    5,
  );
  posed(b.of("orangeFelt"), { at: [0, 0.183, 0.042], rx: 2.6 }, (m) =>
    cyl(m, [0, 0, 0], 0.008, 0.018, 8, 0.001, 0.001),
  );
  card(b, 0.11, 0.055, text, { at: [0, 0.037, 0.0557], color: "#d9b45a", finish: "brass" });
}

/** The product: a long sleek body, one lit slot side, lenses and a screen. */
function showToaster(b: Build, text: string): void {
  soft(b.of("whiteCeramic"), [0, 0, 0], 0.55, 0.92, 0.42, 0.05, 0.012);
  soft(b.of("aluminium"), [0, 0.92, 0], 0.57, 0.02, 0.44, 0.05, 0.005);
  soft(b.of("amberLight"), [0, 0.035, 0.205], 0.4, 0.006, 0.012, 0.003, 0.001);
  card(b, 0.4, 0.13, text, { at: [0, 0.62, 0.2106], color: "#f4f1e6", family: "serif" });
  const y = 0.94;
  soft(b.of("darkSteel"), [0, y, 0], 0.36, 0.016, 0.17, 0.05, 0.005);
  loft(
    b.of("aluminium"),
    [0, y + 0.016, 0],
    [
      [0, 0.165, 0.074, 0.06],
      [0.02, 0.185, 0.09, 0.075],
      [0.15, 0.185, 0.09, 0.075],
      [0.19, 0.17, 0.076, 0.065],
      [0.2, 0.14, 0.05, 0.045],
    ],
    8,
  );
  const top2 = y + 0.216;
  soft(b.of("blackPlastic"), [0, top2 - 0.002, 0], 0.22, 0.004, 0.08, 0.02, 0.001);
  // Two slots, only one of them lit: it toasts one side.
  soft(b.of("screenGlass"), [0, top2, -0.018], 0.18, 0.003, 0.022, 0.01, 0.001);
  soft(b.of("redLight"), [0, top2, 0.018], 0.18, 0.003, 0.022, 0.01, 0.001);
  soft(b.of("toast"), [0, top2 - 0.01, -0.018], 0.12, 0.06, 0.016, 0.006, 0.004);
  label(
    b,
    0.19,
    0.085,
    (c, _r, w, h) => {
      fill(c, "#04121f", 0, 0, w, h);
      write(c, "Hyperloaf One", w / 2, 22, 20, "#e8f7ff", "center", "bold sans-serif");
      write(c, "11 sensors  2 cameras", w / 2, 47, 11, "#6fe3ff", "center", "sans-serif");
      write(c, "side 1 of 2: toasting", w / 2, 66, 11, "#ffb13b", "center", "monospace");
    },
    { at: [0, y + 0.1, 0.0912], finish: "screenGlass", glow: 1.4 },
  );
  for (const x of [-0.135, 0.135]) {
    posed(b.of("darkSteel"), { at: [x, y + 0.11, 0.088], rx: Math.PI / 2 }, (m) =>
      cyl(m, [0, 0, 0], 0.022, 0.012, 24),
    );
    ball(b.of("screenGlass"), [x, y + 0.11, 0.1], 0.013, 0.013, 0.007, 16);
    ball(b.of("greenLight"), [x + 0.004, y + 0.114, 0.106], 0.002);
  }
  posed(b.of("aluminium"), { at: [0.19, y + 0.09, 0], rz: -Math.PI / 2 }, (m) =>
    cyl(m, [0, 0, 0], 0.028, 0.02, 24, 0.004),
  );
  b.faces.push(front("front", [0, 0.35, 0.211], 0.45, 0.3));
}

/** A beige tower-and-tube on a stand, sealed into a glass case with a plate. */
function legacyPc(b: Build, text: string): void {
  soft(b.of("darkWood"), [0, 0, 0], 0.7, 0.74, 0.55, 0.012, 0.005);
  const beige = b.of("beigePlastic");
  soft(beige, [0, 0.74, 0], 0.42, 0.11, 0.36, 0.008, 0.003);
  b.of("darkSteel").box([0.09, 0.81, 0.181], [0.07, 0.005, 0.002]);
  b.of("greenLight").box([-0.15, 0.78, 0.181], [0.006, 0.003, 0.001]);
  soft(beige, [0, 0.85, -0.04], 0.2, 0.02, 0.18, 0.05, 0.006);
  soft(beige, [0, 0.87, -0.02], 0.36, 0.3, 0.2, 0.02, 0.008);
  soft(beige, [0, 0.9, -0.14], 0.26, 0.23, 0.1, 0.05, 0.02);
  label(
    b,
    0.29,
    0.22,
    (c, _r, w, h) => {
      fill(c, "#0d6b6e", 0, 0, w, h);
      fill(c, "#c3c3c3", 40, 40, 210, 135);
      fill(c, "#10207a", 44, 44, 202, 18);
      write(c, "admin - old page", 50, 53, 11, "#fff", "left", "bold sans-serif");
      write(c, "best viewed with THIS computer", w / 2, 95, 10, "#111", "center", "serif", 190);
      fill(c, "#e5e5e5", 90, 125, 110, 28);
      write(c, "Log in", w / 2, 139, 13, "#111", "center", "sans-serif");
      fill(c, "#c3c3c3", 0, h - 20, w, 20);
      write(c, "do not update", 8, h - 10, 11, "#a11", "left", "bold sans-serif");
    },
    { at: [0, 1.02, 0.0812], finish: "screenGlass", glow: 1.2 },
  );
  // The case: glass between brass corners.
  soft(b.of("glass"), [0, 0.74, 0], 0.62, 0.55, 0.47, 0.006, 0.003);
  for (const x of [-0.31, 0.31])
    for (const z of [-0.235, 0.235]) b.of("brass").box([x, 1.015, z], [0.007, 0.275, 0.007], 0.002);
  for (const z of [-0.235, 0.235]) b.of("brass").box([0, 1.29, z], [0.317, 0.007, 0.007], 0.002);
  for (const x of [-0.31, 0.31]) b.of("brass").box([x, 1.29, 0], [0.007, 0.007, 0.235], 0.002);
  card(b, 0.44, 0.16, text, {
    at: [0, 0.55, 0.2756],
    color: "#d9b45a",
    finish: "brass",
    family: "serif",
  });
}

/** The first `kubeadm init`, framed, with a lamp over it and flowers below. */
function relic(b: Build, text: string): void {
  soft(b.of("oak"), [0, 0, 0], 0.46, 0.025, 0.18, 0.006, 0.003);
  const gilt = b.of("brass");
  for (const s of [-1, 1]) {
    soft(gilt, [s * 0.16, 0.025, -0.04], 0.028, 0.34, 0.025, 0.006, 0.003);
    soft(gilt, [0, 0.182 + s * 0.156, -0.04], 0.3, 0.028, 0.025, 0.006, 0.003);
  }
  label(
    b,
    0.3,
    0.29,
    (c, random, w, h) => {
      fill(c, "#ece4cc", 0, 0, w, h);
      const lines = text.split("\n");
      lines.forEach((l, i) =>
        write(c, l, 16, 28 + i * 21, 11, "#24201a", "left", "bold monospace", w - 30),
      );
      for (let i = 0; i < 5; i++)
        fill(c, "#8a8272", 16, 30 + lines.length * 21 + i * 13, 120 + random() * 130, 4);
    },
    { at: [0, 0.182, -0.035], density: 1.8 },
  );
  gilt.pipe(
    curve(
      [
        [0, 0.36, -0.05],
        [0, 0.43, -0.04],
        [0, 0.43, 0.02],
      ],
      6,
    ),
    0.005,
    6,
  );
  posed(gilt, { at: [0, 0.425, 0.025], rz: Math.PI / 2 }, (m) =>
    cyl(m, [0, -0.07, 0], 0.016, 0.14, 14),
  );
  soft(b.of("amberLight"), [0, 0.406, 0.025], 0.12, 0.004, 0.012, 0.002, 0.001);
  turned(
    b.of("glass"),
    [0.17, 0.025, 0.04],
    [
      [0, 0],
      [0, 0.022],
      [0.09, 0.028],
      [0.11, 0.02],
    ],
    18,
  );
  const petals = ["redCeramic", "rubberDuck", "whiteCeramic", "pinkIcing", "whiteCeramic"] as const;
  petals.forEach((finish, i) => {
    const tip: V3 = [
      0.17 + Math.sin(i * 2.4) * 0.045,
      0.17 + (i % 3) * 0.025,
      0.04 + Math.cos(i * 2.4) * 0.035,
    ];
    b.of("leaf").pipe([[0.17, 0.035, 0.04], tip], 0.0022, 5);
    ball(b.of(finish), tip, 0.018, 0.012, 0.018, 10);
    ball(b.of("orangeFelt"), [tip[0], tip[1] + 0.01, tip[2]], 0.006);
  });
  card(b, 0.17, 0.035, "token expired", { at: [-0.1, 0.0425, 0.085], rx: -0.2 });
}

export const DISPLAYS: Makers = {
  phonecushion: thing(["telephone book"], (b, { text }) =>
    phoneCushion(b, text ?? "TELEPHONE BOOK\nof the whole cluster\n(please do not switch off)"),
  ),
  phonebook: thing(["phone book"], (b, { text }) => {
    thickBook(b, 0, 0.055, text ?? "CLUSTER TELEPHONE BOOK\nnow with namespaces");
    b.faces.push(top("top", [0, 0.056, 0], 0.2, 0.28));
  }),
  toaststick: thing(["toast usb stick"], (b, { text }) =>
    toastStick(b, text ?? "BACKUP (final) (2) (use this one)"),
  ),
  stampheap: thing(["heap of tiny frames"], (b, { random }) => stampHeap(b, random)),
  emptyframes: thing(["empty pod frames"], (b, { text }) =>
    emptyFrames(b, text ?? "ACCOUNT NOT USED?\nremoved for your safety - Bob"),
  ),
  suspects: thing(
    ["portraits and mirror"],
    (b, { text }) => suspectWall(b, text ?? "GREATEST SECURITY RISK\nOF THE MONTH"),
    { hangs: true },
  ),
  owltrophy: thing(["owl trophy"], (b, { text }) =>
    owl(b, text ?? "Most Night Shifts\n2020, 2021, 2022\nKEVIN"),
  ),
  showtoaster: thing(["show toaster"], (b, { text }) =>
    showToaster(b, text ?? "THE HYPERLOAF ONE"),
  ),
  legacypc: thing(["old computer"], (b, { text }) =>
    legacyPc(
      b,
      text ??
        "The last computer that opens the old admin page.\nIn case of emergency, do not update.",
    ),
  ),
  relic: thing(["framed printout"], (b, { text }) =>
    relic(
      b,
      text ??
        "$ kubeadm init\n[init] Using version v1.0\n[certs] Generating ca\nYour control-plane has\ninitialized successfully!",
    ),
  ),
};
