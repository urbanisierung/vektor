/** Keyboard, mouse, screens: what people type on. */
import { Mesher, type V3 } from "@vektor/shell";
import { Build } from "../shapes";
import type { Drawing, Model, Sheet } from "../types";
import {
  ball,
  curve,
  done,
  faceSheet,
  loft,
  mover,
  posed,
  posedMesh,
  soft,
  tint,
  write,
} from "./kit";
import { fill } from "./kit";
import type { Makers } from "./types";

/** Rows of [legend, width in keys]; "" is a gap. */
const ROWS: readonly (readonly (readonly [string, number])[])[] = [
  "Esc:1 :1 F1 F2 F3 F4 :.5 F5 F6 F7 F8 :.5 F9 F10 F11 F12 :.25 Prt Scr Brk",
  "`:1 1 2 3 4 5 6 7 8 9 0 - = Delete:2 :.25 Ins Hm PgU",
  "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 :.25 Del End PgD",
  "Blame:1.75 A S D F G H J K L ; ' Enter:2.25",
  "Shift:2.25 Z X C V B N M , . / Shift:2.75 :1.25 ▲",
  "Ctrl:1.25 sudo:1.25 Alt:1.25 :6.25 Alt:1.25 Meta:1.25 YAML:1.25 Ctrl:1.25 :.25 ◀ ▼ ▶",
].map((row) =>
  row.split(" ").map((key) => {
    const [name = "", width] =
      key.length > 1 && key.includes(":") ? key.split(/:(?=[\d.]+$)/) : [key];
    return [name, Number(width ?? 1)] as const;
  }),
);

function keyboard(b: Build): void {
  const u = 0.019;
  const [w, d] = [18.25 * u + 0.016, 6.25 * u + 0.018];
  const tilt = { at: [0, 0.011, 0] as V3, rx: 0.07 };
  posed(b.of("aluminium"), tilt, (m) => soft(m, [0, -0.006, 0], w, 0.017, d, 0.008, 0.002));
  const legends: { text: string; x: number; z: number; w: number }[] = [];
  const keys = new Mesher();
  ROWS.forEach((row, r) => {
    let x = -18.25 / 2;
    const z = (r - 2.6) * u + (r > 0 ? 0.004 : -0.001);
    for (const [name, width] of row) {
      const mid = (x + width / 2) * u;
      x += width;
      const space = r === 5 && width > 6;
      if (name === "" && !space) continue;
      const [hx, hz] = [(width * u) / 2 - 0.0012, u / 2 - 0.0012];
      if (name === "K") {
        // The K went missing during an incident. Its switch stayed.
        soft(keys, [mid, 0.011, z], 0.014, 0.003, 0.014, 0.001, 0.0006);
        tint(b, "#c4262e", (m) =>
          posed(m, tilt, (s) => {
            s.box([mid, 0.016, z], [0.0028, 0.002, 0.0008]);
            s.box([mid, 0.016, z], [0.0008, 0.002, 0.0028]);
          }),
        );
        continue;
      }
      loft(
        keys,
        [mid, 0.0115, z],
        [
          [0, hx, hz, 0.002],
          [0.0075, hx - 0.0017, hz - 0.002, 0.0025],
        ],
        1,
      );
      if (name) legends.push({ text: name, x: mid, z: z - 0.0004, w: hx * 2 - 0.004 });
    }
  });
  posed(b.of("blackPlastic"), tilt, (m) => m.append(keys));
  // One quad on every key top, all cut from one drawing of the board seen from above.
  const tops = legends.flatMap((k) =>
    [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].flatMap(([sx, sz]) => {
      const [x, z] = [k.x + (sx! * k.w) / 2, k.z + sz! * 0.0055];
      return [x, 0.01915, z, 0, 1, 0, x / w + 0.5, z / d + 0.5];
    }),
  );
  const order = legends.flatMap((_k, i) => [0, 1, 2, 2, 1, 3].map((o) => i * 4 + o));
  b.sheets.push({
    mesh: posedMesh({ vertices: new Float32Array(tops), indices: new Uint32Array(order) }, tilt),
    finish: "blackPlastic",
    drawing: {
      width: w * 1000,
      height: d * 1000,
      density: 4,
      paint: (c) => {
        for (const k of legends)
          write(
            c,
            k.text,
            (k.x + w / 2) * 1000,
            (k.z + d / 2) * 1000,
            k.text.length > 1 ? 4 : 6,
            "#e8e6df",
            "center",
            "bold sans-serif",
            k.w * 1000,
          );
      },
    },
  });
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
    soft(b.of("blackPlastic"), [x, 0, 0], 0.025, 0.01, d * 0.8, 0.005, 0.002);
  b.of("blackPlastic").pipe(
    curve(
      [
        [0.02, 0.012, -d / 2],
        [0.025, 0.006, -d / 2 - 0.04],
        [0.09, 0.0035, -d / 2 - 0.05],
        [0.16, 0.0035, -d / 2 - 0.035],
      ],
      6,
    ),
    0.0025,
    6,
  );
  posed(b.of("greenLight"), tilt, (m) => ball(m, [w / 2 - 0.02, 0.012, -d / 2 + 0.007], 0.0015));
}

function mouse(b: Build): void {
  loft(
    b.of("blackPlastic"),
    [0, 0, 0],
    [
      [0, 0.027, 0.052, 0.026],
      [0.006, 0.033, 0.058, 0.032],
      [0.022, 0.031, 0.054, 0.03, 0, -0.002],
      [0.033, 0.025, 0.042, 0.024, 0, -0.006],
      [0.038, 0.015, 0.028, 0.015, 0, -0.008],
    ],
    6,
  );
  b.of("darkSteel").lathe(
    [
      [-0.004, 0],
      [-0.004, 0.009],
      [0.004, 0.009],
      [0.004, 0],
    ],
    16,
    [0, 0.031, -0.035],
    "x",
  );
  b.of("greyPlastic").pipe(
    curve(
      [
        [0, 0.0345, -0.033],
        [0, 0.0392, -0.012],
        [0, 0.0388, 0.004],
      ],
      6,
    ),
    0.0007,
    4,
  );
  b.of("blackPlastic").pipe(
    curve(
      [
        [0, 0.012, -0.056],
        [0.01, 0.003, -0.09],
        [-0.03, 0.003, -0.12],
        [-0.02, 0.003, -0.16],
      ],
      8,
    ),
    0.002,
    6,
  );
}

let screen: Model["faces"];
/** Fits a 520 x 292 mm drawing onto the model "monitor". */
export function monitorScreen(drawing: Drawing, glow = 1.4): Sheet {
  screen ??= COMPUTERS["monitor"]!.make({ random: () => 0.5 }).faces;
  return faceSheet(screen![0]!, drawing, "screenGlass", glow);
}
let lap: Model["faces"];
/** Fits a 300 x 190 mm drawing onto the model "laptop". */
export function laptopScreen(drawing: Drawing, glow = 1.4): Sheet {
  lap ??= COMPUTERS["laptop"]!.make({ random: () => 0.5 }).faces;
  return faceSheet(lap![0]!, drawing, "screenGlass", glow);
}

const shell = (width: number, height: number, text: string): Drawing => ({
  width,
  height,
  paint: (c) => {
    fill(c, "#0b1220", 0, 0, width, height);
    fill(c, "#1d2b44", 0, 0, width, height * 0.07);
    text
      .split("\n")
      .forEach((l, i) =>
        write(
          c,
          l,
          width * 0.04,
          height * (0.16 + i * 0.09),
          height * 0.055,
          "#7dffa0",
          "left",
          "bold monospace",
          width * 0.92,
        ),
      );
  },
});

function monitor(b: Build): void {
  const [w, h, y] = [0.545, 0.325, 0.115];
  const black = b.of("blackPlastic");
  soft(black, [0, y, 0], w, h, 0.022, 0.004, 0.0025);
  soft(black, [0, y + 0.06, -0.022], w * 0.6, h * 0.55, 0.025, 0.012, 0.004);
  for (let i = 0; i < 9; i++)
    black.box([-0.08 + i * 0.02, y + 0.232, -0.0355], [0.004, 0.012, 0.001]);
  soft(b.of("screenGlass"), [0, y + 0.02, 0.011], 0.524, 0.296, 0.001, 0.0005, 0.0002);
  posed(b.of("aluminium"), { at: [0, 0.008, -0.055], rx: 0.08 }, (m) =>
    soft(m, [0, 0, 0], 0.055, 0.21, 0.018, 0.006, 0.003),
  );
  soft(b.of("aluminium"), [0, y + 0.1, -0.038], 0.07, 0.07, 0.012, 0.004, 0.002);
  soft(b.of("aluminium"), [0, 0, -0.01], 0.24, 0.011, 0.17, 0.05, 0.004);
  ball(b.of("greenLight"), [0.24, y + 0.008, 0.0112], 0.0022);
  b.faces.push({
    name: "screen",
    at: [0, y + 0.02 + 0.148, 0.012],
    u: [1, 0, 0],
    v: [0, 1, 0],
    width: 0.52,
    height: 0.292,
  });
}

function laptop(b: Build): void {
  const [w, d] = [0.32, 0.22];
  const alu = b.of("aluminium");
  soft(alu, [0, 0.002, 0], w, 0.012, d, 0.012, 0.003);
  for (const x of [-0.13, 0.13])
    for (const z of [-0.08, 0.08])
      soft(b.of("blackPlastic"), [x, 0, z], 0.02, 0.003, 0.012, 0.004, 0.001);
  soft(b.of("blackPlastic"), [0, 0.013, -0.028], 0.286, 0.0016, 0.108, 0.004, 0.0005);
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 14; i++)
      b.of("darkSteel").box(
        [-0.13 + i * 0.02, 0.0153, -0.071 + r * 0.0205],
        [0.0085, 0.0008, 0.0088],
        0.0005,
      );
  soft(b.of("greyPlastic"), [0, 0.0128, 0.065], 0.11, 0.0016, 0.07, 0.004, 0.0004);
  const lean = -0.3;
  const pose = { at: [0, 0.014, -d / 2 + 0.006] as V3, rx: lean };
  posed(alu, pose, (m) => soft(m, [0, 0, 0], w, 0.215, 0.007, 0.008, 0.002));
  b.of("darkSteel").lathe(
    [
      [-0.13, 0],
      [-0.13, 0.006],
      [0.13, 0.006],
      [0.13, 0],
    ],
    10,
    [0, 0.014, -d / 2 + 0.006],
    "x",
  );
  posed(b.of("screenGlass"), pose, (m) => m.box([0, 0.108, 0.0038], [0.155, 0.1, 0.0004]));
  const move = mover(pose);
  const turn = mover(pose, false);
  b.faces.push(
    {
      name: "screen",
      at: move([0, 0.108, 0.0044]),
      u: [1, 0, 0],
      v: turn([0, 1, 0]),
      width: 0.3,
      height: 0.19,
    },
    {
      name: "lid",
      at: move([0, 0.108, -0.0038]),
      u: [-1, 0, 0],
      v: turn([0, 1, 0]),
      width: 0.29,
      height: 0.19,
    },
  );
}

export const COMPUTERS: Makers = {
  keyboard: {
    words: ["keyboard", "keys"],
    make: () => {
      const b = new Build();
      keyboard(b);
      return done(b);
    },
  },
  mouse: {
    words: ["mouse", "computer mouse"],
    make: () => {
      const b = new Build();
      mouse(b);
      return done(b);
    },
  },
  monitor: {
    words: ["monitor", "screen", "display"],
    sample: {
      text: "$ kubectl get pods\nbutter-7d9  0/1  CrashLoopBackOff\njam-0       1/1  Running\n$ _",
    },
    make: ({ text }) => {
      const b = new Build();
      monitor(b);
      const model = done(b);
      if (text)
        model.sheets.push(faceSheet(model.faces![0]!, shell(520, 292, text), "screenGlass", 1.4));
      return model;
    },
  },
  laptop: {
    words: ["laptop", "notebook computer"],
    sample: { text: "$ git push --force\nremote: are you sure?\n$ _" },
    make: ({ text }) => {
      const b = new Build();
      laptop(b);
      const model = done(b);
      if (text)
        model.sheets.push(faceSheet(model.faces![0]!, shell(300, 190, text), "screenGlass", 1.4));
      return model;
    },
  },
};
