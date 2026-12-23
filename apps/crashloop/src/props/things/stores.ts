/** Boxes and drawers: what things are kept in, and what has been kept too long. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import {
  ball,
  curve,
  cyl,
  fill,
  front,
  label,
  posed,
  soft,
  thing,
  top,
  turned,
  write,
  TAU,
} from "./kit";
import { card, dome, flat } from "./props-kit";
import type { Makers } from "./types";

/** An open cardboard box, its four flaps folded out. */
function openBox(b: Build, w: number, h: number, d: number): void {
  const m = b.of("cardboard");
  const t = 0.004;
  m.box([0, t / 2, 0], [w / 2, t / 2, d / 2], 0.001);
  for (const s of [-1, 1]) {
    m.box([(s * (w - t)) / 2, h / 2, 0], [t / 2, h / 2, d / 2], 0.001);
    m.box([0, h / 2, (s * (d - t)) / 2], [w / 2 - t, h / 2, t / 2], 0.001);
    posed(m, { at: [(s * w) / 2, h, 0], rz: -s * 0.55 }, (p) =>
      p.box([s * 0.055, 0, 0], [0.055, t / 2, d / 2], 0.001),
    );
    posed(m, { at: [0, h, (s * d) / 2], rx: -s * 0.55 }, (p) =>
      p.box([0, 0, s * 0.05], [w / 2, t / 2, 0.05], 0.001),
    );
  }
}

function envelope(b: Build, at: V3, yaw: number, rx = 0, rz = 0): void {
  const pose = { at, ry: yaw, rx, rz };
  posed(b.of("paper"), pose, (m) => m.box([0, 0, 0], [0.08, 0.0012, 0.055], 0.0006));
  label(
    b,
    0.158,
    0.108,
    (c, _r, w, h) => {
      fill(c, "#f6f2e6", 0, 0, w, h);
      c.strokeStyle = "rgba(120,100,70,.5)";
      c.lineWidth = 0.8;
      c.strokeRect(0, 0, w, h);
      fill(c, "#c62828", w - 26, 8, 18, 22);
      write(c, "Your toast is ready", w / 2, h * 0.56, 12, "#1b2a66", "center", "italic serif");
      write(c, "to: Marvin", w / 2, h * 0.75, 10, "#333", "center", "serif");
    },
    { at: [at[0], at[1] + 0.0016, at[2]], rx: flat + rx, ry: yaw, rz },
  );
}

function defaultBox(b: Build, text: string, random: () => number): void {
  const [w, h, d] = [0.46, 0.24, 0.34];
  openBox(b, w, h, d);
  for (let i = 0; i < 11; i++)
    envelope(
      b,
      [(random() - 0.5) * 0.22, 0.16 + i * 0.008, (random() - 0.5) * 0.18],
      (random() - 0.5) * 2.4,
    );
  envelope(b, [0.3, 0.0012, 0.19], 0.5);
  // A sad sock over the rim, a cable, a mug without a handle.
  b.of("whiteFur").pipe(
    curve(
      [
        [-0.14, 0.22, 0.1],
        [-0.18, 0.27, 0.165],
        [-0.185, 0.2, 0.2],
        [-0.19, 0.14, 0.2],
        [-0.15, 0.115, 0.205],
      ],
      8,
    ),
    0.024,
    10,
  );
  ball(b.of("redFabric"), [-0.142, 0.113, 0.205], 0.028, 0.025, 0.025, 12);
  b.of("blackPlastic").pipe(
    curve(
      [
        [0.05, 0.2, 0],
        [0.17, 0.29, 0.06],
        [0.27, 0.2, 0.1],
        [0.29, 0.02, 0.14],
        [0.18, 0.005, 0.22],
        [0.02, 0.005, 0.23],
      ],
      8,
    ),
    0.005,
    6,
  );
  turned(
    b.of("blueCeramic"),
    [0.09, 0.2, -0.05],
    [
      [0, 0],
      [0, 0.035],
      [0.09, 0.038],
      [0.09, 0.033],
      [0.01, 0.03],
    ],
    20,
  );
  card(b, 0.3, 0.12, text, {
    at: [0, 0.11, d / 2 + 0.0008],
    family: "monospace",
  });
  b.faces.push(front("front", [0, 0.11, d / 2 + 0.001], 0.4, 0.2));
}

/** The parcel that nobody wants, three times over. */
function parcel(b: Build): void {
  const m = b.of("cardboard");
  soft(m, [0, 0, 0], 0.34, 0.19, 0.25, 0.008, 0.004);
  soft(b.of("tape"), [0, 0.189, 0], 0.344, 0.002, 0.05, 0.001, 0.0004);
  for (const x of [-0.171, 0.171]) b.of("tape").box([x, 0.14, 0], [0.0008, 0.05, 0.025]);
  card(b, 0.17, 0.1, "TO: /api/v1/toast\nFROM: HYPERLOAF\nFRAGILE (emotionally)", {
    at: [-0.05, 0.095, 0.1256],
    family: "monospace",
  });
  card(b, 0.11, 0.05, "404\nNOBODY HERE BY THAT NAME", {
    at: [0.09, 0.07, 0.1265],
    rz: 0.16,
    ink: "#b3231b",
    frame: "#b3231b",
    color: "#f7e9e4",
  });
  for (let i = 0; i < 3; i++)
    card(b, 0.09, 0.03, "RETURNED", {
      at: [-0.08 + i * 0.075, 0.1916 + i * 0.0003, 0.07 - i * 0.015],
      rx: flat,
      ry: 0.3 - i * 0.35,
      ink: "#b3231b",
      frame: "#b3231b",
    });
  b.faces.push(top("top", [0, 0.192, -0.05], 0.3, 0.12));
}

function backupBox(b: Build, text: string): void {
  const [w, h, d] = [0.4, 0.26, 0.3];
  openBox(b, w, h, d);
  card(b, 0.24, 0.1, text, { at: [0, 0.13, d / 2 + 0.0008] });
  // The inner box stands out of the outer one.
  soft(b.of("cardboard"), [-0.02, 0.1, -0.01], 0.27, 0.2, 0.2, 0.006, 0.003);
  card(b, 0.16, 0.06, text, { at: [-0.02, 0.265, 0.0908] });
  card(b, 0.08, 0.06, "todo", {
    at: [-0.02, 0.3015, -0.01],
    rx: flat,
    ry: 0.2,
    color: "#ffe45c",
    italic: true,
    finish: "yellowPaper",
  });
}

function suggestionBox(b: Build): void {
  soft(b.of("oak"), [0, 0, 0], 0.26, 0.3, 0.18, 0.01, 0.004);
  soft(b.of("darkWood"), [0, 0.3, 0], 0.28, 0.025, 0.2, 0.012, 0.005);
  b.of("screenGlass").box([0, 0.3255, 0], [0.07, 0.0006, 0.006]);
  card(b, 0.19, 0.09, "SUGGESTIONS\n(will be reconciled)", {
    at: [0, 0.19, 0.0906],
    color: "#d9b45a",
    finish: "brass",
  });
  posed(b.of("brass"), { at: [0, 0.075, 0.09], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, 0, 0], 0.012, 0.008, 18),
  );
  // Half a slip in the slot.
  b.of("paper").box([0.01, 0.345, 0], [0.04, 0.022, 0.0004]);
}

/** A metal box without a door, bolted on. */
function earthLink(b: Build, text: string): void {
  soft(b.of("aluminium"), [0, 0, 0.055], 0.34, 0.24, 0.11, 0.03, 0.012);
  for (const x of [-0.19, 0.19])
    for (const y of [0.03, 0.21]) {
      soft(b.of("darkSteel"), [x * 0.95, y - 0.02, 0.006], 0.05, 0.04, 0.012, 0.004, 0.002);
      posed(b.of("steel"), { at: [x, y, 0.012], rx: Math.PI / 2 }, (m) =>
        cyl(m, [0, 0, 0], 0.01, 0.008, 6),
      );
    }
  card(b, 0.22, 0.11, text, {
    at: [-0.03, 0.125, 0.1106],
    color: "#c9ccd0",
    family: "monospace",
    finish: "aluminium",
  });
  ball(b.of("amberLight"), [0.125, 0.18, 0.11], 0.008, 0.008, 0.005);
  // Vents, and the one cable that leaves.
  for (let i = 0; i < 5; i++)
    b.of("blackPlastic").box([0.125, 0.06 + i * 0.012, 0.1102], [0.022, 0.0025, 0.0006]);
  b.of("blackPlastic").pipe(
    curve(
      [
        [0.08, 0.235, 0.05],
        [0.09, 0.3, 0.04],
        [0.16, 0.34, 0.01],
      ],
      8,
    ),
    0.008,
    8,
  );
}

/** Deposit box 7, pulled half out of its wall of brass, a tea bag inside. */
function depositBox(b: Build): void {
  const steel = b.of("steel");
  soft(b.of("darkSteel"), [0, 0, -0.1], 0.2, 0.11, 0.2, 0.004, 0.002);
  const [w, d, z] = [0.17, 0.22, 0.09];
  steel.box([0, 0.022, z], [w / 2, 0.003, d / 2], 0.001);
  for (const s of [-1, 1]) steel.box([(s * w) / 2, 0.05, z], [0.003, 0.03, d / 2], 0.001);
  soft(b.of("brass"), [0, 0.01, z + d / 2 + 0.006], 0.19, 0.082, 0.012, 0.004, 0.002);
  card(b, 0.036, 0.036, "7", {
    at: [-0.055, 0.053, z + d / 2 + 0.0126],
    color: "#d9b45a",
    finish: "brass",
    most: 26,
  });
  posed(b.of("darkSteel"), { at: [0.05, 0.05, z + d / 2 + 0.012], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, 0, 0], 0.011, 0.008, 16),
  );
  soft(b.of("paper"), [-0.01, 0.026, z + 0.02], 0.055, 0.014, 0.065, 0.012, 0.005);
  b.of("whitePlastic").pipe(
    curve(
      [
        [-0.01, 0.04, z + 0.05],
        [0.02, 0.085, z + 0.08],
        [0.07, 0.085, z + 0.1],
        [0.094, 0.05, z + 0.09],
      ],
      8,
    ),
    0.0008,
    4,
  );
  card(b, 0.075, 0.032, "api-key-do-not-lose", {
    at: [0.11, 0.032, z + 0.09],
    ry: 0.5,
    color: "#e9dfc0",
    family: "monospace",
  });
}

/** A steel drawer unit front, open, a warm lamp of its own inside. */
function lonelyDrawer(b: Build, text: string): void {
  const body = b.of("greyPlastic");
  soft(b.of("darkSteel"), [0, 0, -0.14], 0.46, 0.34, 0.3, 0.008, 0.004);
  const [w, z] = [0.4, 0.16];
  body.box([0, 0.075, z - 0.06], [w / 2, 0.004, 0.17], 0.001);
  for (const s of [-1, 1]) body.box([(s * w) / 2, 0.14, z - 0.06], [0.004, 0.068, 0.17], 0.001);
  soft(body, [0, 0.04, z + 0.12], 0.44, 0.23, 0.022, 0.006, 0.003);
  b.of("aluminium").pipe(
    [
      [-0.08, 0.22, z + 0.131],
      [-0.08, 0.22, z + 0.158],
      [0.08, 0.22, z + 0.158],
      [0.08, 0.22, z + 0.131],
    ],
    0.008,
    8,
  );
  // The lamp, and what it shines on: the ring, still worn.
  soft(b.of("amberLight"), [0, 0.2, 0.012], 0.3, 0.008, 0.016, 0.004, 0.002);
  posed(b.of("brass"), { at: [0.05, 0.085, z - 0.02] }, (m) =>
    m.pipe(
      Array.from({ length: 17 }, (_v, i): V3 => {
        const a = (i / 16) * TAU;
        return [Math.sin(a) * 0.02, 0, Math.cos(a) * 0.02];
      }),
      0.004,
      8,
    ),
  );
  for (let i = 0; i < 5; i++)
    soft(b.of("paper"), [-0.09, 0.08 + i * 0.012, z - 0.07], 0.15, 0.01, 0.2, 0.003, 0.001);
  card(b, 0.22, 0.11, text, {
    at: [0, 0.12, z + 0.1316],
    color: "#e3d5ac",
    family: "serif",
    frame: "#7a5a22",
  });
}

/** The top drawer of the desk, taken out. */
function junkDrawer(b: Build): void {
  const wood = b.of("oak");
  wood.box([0, 0.006, 0], [0.22, 0.006, 0.17], 0.001);
  for (const s of [-1, 1]) {
    wood.box([s * 0.214, 0.035, 0], [0.006, 0.035, 0.17], 0.001);
    wood.box([0, 0.035, s * 0.164], [0.214, 0.035, 0.006], 0.001);
  }
  soft(b.of("whitePlastic"), [0, 0.008, 0.178], 0.46, 0.09, 0.018, 0.006, 0.003);
  // Four chargers for phones nobody makes any more.
  for (let i = 0; i < 4; i++) {
    const [x, z] = [-0.15 + (i % 2) * 0.09, -0.08 + Math.floor(i / 2) * 0.1];
    soft(
      b.of(i % 2 ? "blackPlastic" : "greyPlastic"),
      [x, 0.012, z],
      0.05,
      0.035,
      0.045,
      0.008,
      0.003,
    );
    b.of("blackPlastic").pipe(
      Array.from({ length: 30 }, (_v, k): V3 => {
        const a = k * 0.7 + i;
        return [x + 0.03 + Math.sin(a) * 0.028, 0.016 + k * 0.0005, z + Math.cos(a) * 0.028];
      }),
      0.0025,
      5,
    );
  }
  soft(b.of("redPlastic"), [0.05, 0.012, 0.07], 0.085, 0.016, 0.055, 0.008, 0.004);
  card(b, 0.06, 0.035, "KETCHUP", {
    at: [0.05, 0.0282, 0.07],
    rx: flat,
    color: "#b3231b",
    ink: "#fff",
    finish: "redPlastic",
  });
  soft(b.of("whitePlastic"), [0.05, 0.012, -0.07], 0.05, 0.014, 0.034, 0.005, 0.002);
  card(b, 0.042, 0.026, "Enter", { at: [0.05, 0.0264, -0.07], rx: flat, finish: "whitePlastic" });
  soft(b.of("blackPlastic"), [0.15, 0.012, 0.01], 0.06, 0.022, 0.09, 0.012, 0.004);
  label(
    b,
    0.04,
    0.022,
    (c, _r, w, h) => {
      fill(c, "#9fc78f", 0, 0, w, h);
      write(c, "CALL OPS", w / 2, h / 2, 8, "#10240c", "center", "bold monospace", w - 3);
    },
    { at: [0.15, 0.0344, -0.005], rx: flat, finish: "screenGlass", glow: 1 },
  );
  ball(b.of("greenLight"), [0.165, 0.035, 0.035], 0.004);
  b.faces.push(front("front", [0, 0.053, 0.188], 0.4, 0.06));
}

/** A floppy on velvet under a bell of glass. */
function floppyDome(b: Build, text: string): void {
  turned(
    b.of("darkWood"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.095],
      [0.01, 0.1],
      [0.03, 0.085],
      [0.032, 0],
    ],
    36,
  );
  cyl(b.of("redFabric"), [0, 0.03, 0], 0.07, 0.01, 30);
  posed(b.of("blueCeramic"), { at: [0, 0.092, 0], rx: -0.18 }, (m) =>
    m.box([0, 0, 0], [0.046, 0.048, 0.002], 0.001),
  );
  posed(b.of("aluminium"), { at: [0, 0.092, 0], rx: -0.18 }, (m) =>
    m.box([0.004, 0.032, 0.0006], [0.024, 0.016, 0.0022], 0.0006),
  );
  card(b, 0.076, 0.046, text, {
    at: [0, 0.092 - 0.0165, 0.0061],
    rx: -0.18,
    family: "monospace",
  });
  b.of("brass").box([0, 0.045, -0.006], [0.01, 0.008, 0.012], 0.002);
  dome(b, [0, 0.032, 0], 0.075, 0.15);
}

export const STORES: Makers = {
  defaultbox: thing(["default box"], (b, { text, random }) =>
    defaultBox(b, text ?? "default\n(things without a home)", random),
  ),
  parcel404: thing(["parcel"], parcel),
  backupbox: thing(["backup box"], (b, { text }) => backupBox(b, text ?? "BACKUP")),
  suggestionbox: thing(["suggestion box"], suggestionBox),
  earthlink: thing(
    ["sealed box"],
    (b, { text }) => earthLink(b, text ?? "EARTH LINK\nno user serviceable parts\nno shell"),
    { hangs: true },
  ),
  depositbox: thing(["deposit box"], depositBox),
  lonelydrawer: thing(["filing drawer"], (b, { text }) =>
    lonelyDrawer(b, text ?? "RELEASED\n(still full)\nremembers: backup"),
  ),
  junkdrawer: thing(["junk drawer"], junkDrawer),
  floppydome: thing(["floppy under glass"], (b, { text }) =>
    floppyDome(b, text ?? "prod-db-final.zip\n(1 of 48,000)"),
  ),
};
