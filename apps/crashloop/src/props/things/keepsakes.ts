/** Keys, stamps and what else lies on a desk or in a fridge door. */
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
  thing,
  tint,
  turned,
  write,
  TAU,
} from "./kit";
import { card, flat, printed } from "./props-kit";
import type { Makers } from "./types";

/** A key, lying in the XY plane, bow up: `k` is its length. */
function key(b: Build, at: V3, k: number): void {
  const [x, y, z] = at;
  const brass = b.of("brass");
  const r = k * 0.2;
  brass.pipe(
    Array.from({ length: 21 }, (_v, i): V3 => {
      const a = (i / 20) * TAU;
      return [x + Math.sin(a) * r, y - r + Math.cos(a) * r, z];
    }),
    k * 0.055,
    8,
  );
  brass.pipe(
    [
      [x, y - 2 * r, z],
      [x, y - k, z],
    ],
    k * 0.05,
    8,
  );
  for (const [at2, long] of [
    [0.98, 0.16],
    [0.84, 0.11],
    [0.72, 0.14],
  ] as const)
    brass.box([x + (long * k) / 2, y - at2 * k, z], [(long * k) / 2, k * 0.035, k * 0.028], 0.0006);
}

function tinyKey(b: Build, text: string): void {
  // A board on a foot, a hook far too large, and the lens in front of it.
  soft(b.of("darkWood"), [0, 0, -0.02], 0.2, 0.022, 0.1, 0.008, 0.004);
  soft(b.of("oak"), [0, 0.02, -0.04], 0.17, 0.22, 0.018, 0.006, 0.003);
  b.of("brass").pipe(
    curve(
      [
        [0, 0.215, -0.031],
        [0, 0.218, 0],
        [0, 0.19, 0.008],
        [0, 0.178, -0.004],
        [0, 0.188, -0.014],
      ],
      7,
    ),
    0.006,
    10,
  );
  key(b, [0, 0.176, -0.004], 0.036);
  card(b, 0.13, 0.05, text, { at: [0, 0.07, -0.0305], finish: "brass", color: "#d9b45a" });
  const lens: V3 = [0.012, 0.155, 0.055];
  b.of("brass").pipe(
    Array.from({ length: 33 }, (_v, i): V3 => {
      const a = (i / 32) * TAU;
      return [lens[0] + Math.sin(a) * 0.042, lens[1] + Math.cos(a) * 0.042, lens[2]];
    }),
    0.005,
    8,
  );
  posed(b.of("glass"), { at: lens, rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, -0.002, 0], 0.041, 0.004, 32, 0.0018),
  );
  b.of("brass").pipe(
    curve(
      [
        [lens[0] + 0.03, lens[1] - 0.032, lens[2]],
        [0.11, 0.1, 0.055],
        [0.112, 0.012, 0.05],
      ],
      6,
    ),
    0.004,
    8,
  );
  cyl(b.of("brass"), [0.112, 0, 0.05], 0.025, 0.012, 20);
}

/** A room key on its hook, with a big tag, and the clean shape in the dust beside it. */
function taggedKey(b: Build, text: string): void {
  soft(b.of("oak"), [0, 0, 0.007], 0.16, 0.24, 0.014, 0.008, 0.003);
  label(
    b,
    0.14,
    0.21,
    (c, random, w, h) => {
      fill(c, "#8a5c30", 0, 0, w, h);
      for (let i = 0; i < 3500; i++)
        fill(c, "rgba(205,200,188,.2)", random() * w, random() * h, 1.6, 1.6);
      // Where the key hung until Thursday.
      c.fillStyle = "#7a4a22";
      c.beginPath();
      c.arc(108, 62, 11, 0, TAU);
      c.fill();
      fill(c, "#7a4a22", 105, 70, 6, 34);
    },
    { at: [0, 0.12, 0.0146], finish: "oak" },
  );
  b.of("brass").pipe(
    curve(
      [
        [-0.012, 0.2, 0.014],
        [-0.012, 0.19, 0.034],
        [-0.012, 0.2, 0.04],
      ],
      5,
    ),
    0.0035,
    8,
  );
  key(b, [-0.012, 0.195, 0.032], 0.07);
  b.of("steel").pipe(
    [
      [-0.012, 0.18, 0.032],
      [-0.03, 0.12, 0.028],
    ],
    0.0012,
    5,
  );
  soft(b.of("redPlastic"), [-0.026, 0.035, 0.022], 0.078, 0.09, 0.006, 0.002, 0.002);
  card(b, 0.068, 0.072, text.replace(" (", "\n("), {
    at: [-0.026, 0.08, 0.0255],
    finish: "redPlastic",
  });
}

function toothMug(b: Build, text: string): void {
  const profile: [number, number][] = [
    [0, 0],
    [0, 0.038],
    [0.006, 0.041],
    [0.095, 0.042],
    [0.098, 0.04],
    [0.095, 0.037],
    [0.01, 0.036],
    [0.01, 0],
  ];
  turned(b.of("whiteCeramic"), [0, 0, 0], profile, 32);
  b.of("whiteCeramic").pipe(
    curve(
      [
        [0.04, 0.078, 0],
        [0.07, 0.07, 0],
        [0.068, 0.035, 0],
        [0.04, 0.025, 0],
      ],
      6,
    ),
    0.007,
    8,
  );
  b.sheets.push({
    mesh: band(0.0425, 0.02, 0.06, 2.8),
    finish: "whiteCeramic",
    drawing: {
      width: 119,
      height: 60,
      paint: (c, random) => {
        printed(text.replace("OKAYEST ", "OKAYEST\n"), { color: "#f7f5ee", most: 17 })(
          c,
          random,
          119,
          60,
        );
      },
    },
  });
  const [foot, tip]: V3[] = [
    [-0.02, 0.014, 0.005],
    [0.026, 0.19, -0.01],
  ];
  tint(b, "#1d9fb8", (m) => m.pipe([foot!, tip!], 0.0055, 8));
  posed(b.of("whitePlastic"), { at: [0.0275, 0.193, -0.01], rz: -0.26 }, (m) => {
    soft(m, [0, -0.012, 0], 0.012, 0.032, 0.008, 0.003, 0.002);
    for (let i = 0; i < 12; i++)
      m.box(
        [-0.003 + (i % 2) * 0.006, -0.006 + Math.floor(i / 2) * 0.0048, 0.0085],
        [0.002, 0.0018, 0.0048],
      );
  });
}

function rubberStamp(b: Build, at: V3, wood: number): void {
  const [x, y, z] = at;
  soft(b.of("blackPlastic"), [x, y, z], 0.076, 0.006, 0.034, 0.003, 0.001);
  soft(b.of("oak"), [x, y + 0.006, z], 0.08, 0.022, 0.038, 0.006, 0.003);
  turned(
    b.of("darkWood"),
    [x, y + 0.028, z],
    [
      [0, 0.016],
      [0.008, 0.009],
      [wood * 0.5, 0.01],
      [wood, 0.02],
      [wood + 0.012, 0.018],
      [wood + 0.018, 0],
    ],
    24,
  );
}

function kevinStamp(b: Build, text: string): void {
  rubberStamp(b, [-0.02, 0, 0], 0.05);
  card(b, 0.072, 0.018, text.split("\n")[0]!, { at: [-0.02, 0.017, 0.0196] });
  // Its latest print on a slip of paper.
  card(b, 0.11, 0.065, text, {
    at: [0.08, 0.0008, 0.02],
    rx: flat,
    ry: -0.2,
    ink: "#23327a",
    frame: "#23327a",
    family: "serif",
  });
}

function twoStamps(b: Build): void {
  rubberStamp(b, [-0.07, 0, -0.02], 0.028);
  rubberStamp(b, [0.03, 0, -0.02], 0.05);
  card(b, 0.07, 0.018, "DENIED", { at: [-0.07, 0.017, -0.0004], ink: "#a11" });
  card(b, 0.07, 0.018, "SIGH, APPROVED", { at: [0.03, 0.017, -0.0004], ink: "#19713a" });
  // The third ink pad, open, and two dried ones under it.
  for (let i = 0; i < 3; i++)
    soft(b.of("darkSteel"), [0.14 + i * 0.003, i * 0.008, 0], 0.09, 0.008, 0.062, 0.006, 0.0015);
  soft(b.of("redFabric"), [0.146, 0.024, 0], 0.076, 0.003, 0.048, 0.004, 0.001);
  posed(b.of("darkSteel"), { at: [0.146, 0.025, -0.032], rx: -0.35 }, (m) =>
    soft(m, [0, 0, -0.002], 0.09, 0.062, 0.004, 0.001, 0.001),
  );
  for (const [x, z, t, ink] of [
    [-0.07, 0.06, "DENIED", "#a11"],
    [0.04, 0.066, "SIGH, APPROVED", "#19713a"],
  ] as const)
    card(b, 0.09, 0.035, t, { at: [x, 0.0008, z], rx: flat, ry: x, ink, frame: ink });
}

function ruler(b: Build, text: string): void {
  soft(b.of("oak"), [0, 0, 0], 0.32, 0.005, 0.042, 0.002, 0.001);
  label(
    b,
    0.31,
    0.038,
    (c, random, w, h) => {
      fill(c, "#d8a862", 0, 0, w, h);
      for (let i = 0; i < 60; i++)
        fill(c, "rgba(120,70,20,.18)", random() * w, random() * h, 20 + random() * 60, 0.7);
      // Two spaces, and only two.
      for (const x of [10, 24, 38]) fill(c, "#111", x, 0, 1.6, 17);
      write(c, "space", 17, 22, 4.4, "#111");
      write(c, "space", 31, 22, 4.4, "#111");
      write(c, text, w / 2 + 20, h / 2, 9, "#2a1604", "center", "bold serif", w - 80);
    },
    { at: [0, 0.0054, 0], rx: flat, finish: "oak" },
  );
}

function stopwatch(b: Build, text: string): void {
  posed(b.of("steel"), {}, (m) => cyl(m, [0, 0, 0], 0.034, 0.018, 40, 0.005));
  for (const a of [0, -0.7]) {
    const [x, z] = [Math.sin(a) * 0.036, -Math.cos(a) * 0.036];
    posed(b.of("steel"), { at: [x, 0.009, z], ry: -a, rx: -Math.PI / 2 }, (m) =>
      cyl(m, [0, -0.002, 0], a ? 0.004 : 0.006, 0.012, 14),
    );
  }
  b.of("steel").pipe(
    Array.from({ length: 17 }, (_v, i): V3 => {
      const a = (i / 16) * TAU;
      return [Math.sin(a) * 0.011, 0.009, -0.057 + Math.cos(a) * 0.011];
    }),
    0.0022,
    6,
  );
  label(
    b,
    0.06,
    0.06,
    (c) => {
      dot(c, "#f6f4ec", 30, 30, 30);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        const long = i % 5 ? 2 : 5;
        c.strokeStyle = "#111";
        c.lineWidth = i % 5 ? 0.3 : 0.9;
        c.beginPath();
        c.moveTo(30 + Math.sin(a) * 28, 30 - Math.cos(a) * 28);
        c.lineTo(30 + Math.sin(a) * (28 - long), 30 - Math.cos(a) * (28 - long));
        c.stroke();
      }
      write(c, text, 30, 41, 7, "#8c1c14", "center", "italic serif");
      write(c, "EUR/s", 30, 20, 4.4, "#555", "center", "sans-serif");
      c.strokeStyle = "#c62828";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(30, 30);
      c.lineTo(49, 16);
      c.stroke();
      dot(c, "#c62828", 30, 30, 2.4);
    },
    { at: [0, 0.0184, 0], rx: flat, round: true },
  );
}

/** A tape cartridge, label up. */
function cartridge(b: Build, text: string): void {
  soft(b.of("blackPlastic"), [0, 0, 0], 0.105, 0.022, 0.102, 0.006, 0.002);
  for (let i = 0; i < 6; i++)
    b.of("darkSteel").box([-0.03 + i * 0.012, 0.0225, -0.042], [0.003, 0.001, 0.006]);
  soft(b.of("redPlastic"), [0.038, 0.022, 0.038], 0.014, 0.003, 0.01, 0.002, 0.0008);
  card(b, 0.086, 0.054, text, {
    at: [-0.004, 0.0226, 0.008],
    rx: flat,
    family: "monospace",
    frame: "#d9a400",
  });
}

function butterDish(b: Build): void {
  soft(b.of("whiteCeramic"), [0, 0, 0], 0.19, 0.012, 0.12, 0.02, 0.004);
  soft(b.of("rubberDuck"), [0.012, 0.012, 0], 0.11, 0.038, 0.062, 0.008, 0.005);
  // One corner already scraped, and the knife.
  posed(b.of("rubberDuck"), { at: [-0.052, 0.022, 0.02], ry: 0.5 }, (m) =>
    soft(m, [0, -0.008, 0], 0.028, 0.012, 0.012, 0.006, 0.003),
  );
  posed(b.of("steel"), { at: [0, 0.014, 0.047], ry: 0.06 }, (m) => {
    m.box([-0.025, 0, 0], [0.04, 0.001, 0.007], 0.0008);
    soft(m, [0.055, -0.004, 0], 0.075, 0.008, 0.013, 0.005, 0.002);
  });
  // The lid beside it.
  soft(b.of("whiteCeramic"), [-0.19, 0, 0], 0.15, 0.052, 0.09, 0.03, 0.018);
  ball(b.of("whiteCeramic"), [-0.19, 0.058, 0], 0.014, 0.01, 0.014, 14);
  card(b, 0.05, 0.028, "GUT", { at: [-0.19, 0.027, 0.0455], color: "#f7f4ea", ink: "#1f3f8b" });
}

function milk(b: Build, text: string): void {
  const [w, h] = [0.07, 0.19];
  soft(b.of("whitePlastic"), [0, 0, 0], w, h, w, 0.006, 0.002);
  // The gable roof.
  const m = b.of("whitePlastic");
  const [x, z, y, up] = [w / 2 - 0.001, w / 2 - 0.001, h - 0.002, 0.036];
  for (const s of [-1, 1])
    m.grid([
      [
        [-s * x, y, s * z],
        [s * x, y, s * z],
      ],
      [
        [-s * x, y + up, 0],
        [s * x, y + up, 0],
      ],
    ]);
  for (const s of [-1, 1])
    m.face(
      [
        [s * x, y, z],
        [s * x, y, -z],
        [s * x, y + up, 0],
      ],
      [s, 0, 0],
    );
  soft(m, [0, y + up - 0.003, 0], w, 0.016, 0.004, 0.001, 0.001);
  const [title = "", date = ""] = text.split("\n");
  label(
    b,
    w - 0.006,
    h - 0.01,
    (c, _r, lw, lh) => {
      fill(c, "#f8f8f4", 0, 0, lw, lh);
      fill(c, "#1f5fb0", 0, 0, lw, 74);
      write(c, title, lw / 2, 26, 22, "#fff", "center", "bold sans-serif", lw - 8);
      write(c, "3.5 %, pasteurised", lw / 2, 50, 6, "#fff", "center", "sans-serif");
      dot(c, "#fff", lw / 2, 92, 17);
      dot(c, "#111", 26, 88, 5, 8, 0.6);
      dot(c, "#111", 40, 96, 6, 4);
      write(c, date, lw / 2, lh - 46, 7.4, "#111", "center", "bold monospace", lw - 12);
      // Somebody ticked it off, somebody bit it.
      c.strokeStyle = "#1d8a3a";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(40, lh - 34);
      c.lineTo(45, lh - 28);
      c.lineTo(58, lh - 42);
      c.stroke();
      for (let i = 0; i < 5; i++) dot(c, "#6d6a63", 7 + i * 4.2, 114 + Math.sin(i * 0.8) * 5, 1.5);
    },
    { at: [0, h / 2, w / 2 + 0.0004], finish: "whitePlastic" },
  );
  card(b, 0.055, 0.055, "confirmed!\nto the moon", {
    at: [w / 2 + 0.0008, 0.09, 0],
    ry: Math.PI / 2,
    rz: 0.08,
    color: "#ffe45c",
    italic: true,
    finish: "yellowPaper",
  });
}

export const KEEPSAKES: Makers = {
  tinykey: thing(["tiny key"], (b, { text }) =>
    tinyKey(b, text ?? "key-rotator\n(opens 1 drawer)"),
  ),
  taggedkey: thing(
    ["room key"],
    (b, { text }) => taggedKey(b, text ?? "KEVIN-TEST-2\n(do not rent out)"),
    { hangs: true },
  ),
  toothmug: thing(["toothbrush"], (b, { text }) => toothMug(b, text ?? "WORLD'S OKAYEST BACKEND")),
  rubberstamp: thing(["rubber stamp"], (b, { text }) =>
    kevinStamp(b, text ?? "K. WECK\nfor all purposes"),
  ),
  twostamps: thing(["stamps"], (b) => twoStamps(b)),
  yamlruler: thing(["ruler"], (b, { text }) => ruler(b, text ?? "YAML gauge. Do not use tabs.")),
  stopwatch: thing(["stopwatch"], (b, { text }) => stopwatch(b, text ?? "Billable.")),
  cartridge: thing(["tape cartridge"], (b, { text }) => cartridge(b, text ?? "thu")),
  butterdish: thing(["butter"], (b) => butterDish(b)),
  milk: thing(["milk"], (b, { text }) => milk(b, text ?? "MILK\nuse before 13 March")),
};
