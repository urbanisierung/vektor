/** More of the kitchen: cake, fruit, cans and other people's food. */
import type { V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import type { Build } from "../shapes";
import {
  ball,
  band,
  curve,
  cyl,
  dot,
  fill,
  label,
  loft,
  posed,
  posedMesh,
  soft,
  thing,
  turned,
  write,
  TAU,
} from "./kit";
import type { Makers } from "./types";

const flat = -Math.PI / 2;

/** A drink can with its print around it. */
function can(b: Build, at: V3, color: string, name: string, small: string, yaw = 0): void {
  const [r, h] = [0.033, 0.115];
  turned(
    b.of("aluminium"),
    at,
    [
      [0.004, 0],
      [0, 0.025],
      [0.008, r],
      [h - 0.012, r],
      [h - 0.004, 0.028],
      [h, 0.027],
      [h - 0.004, 0.025],
      [h - 0.004, 0],
    ],
    20,
  );
  posed(b.of("steel"), { at: [at[0], at[1] + h - 0.003, at[2]], ry: yaw }, (m) =>
    soft(m, [0, 0, 0.006], 0.01, 0.0015, 0.018, 0.004, 0.0005),
  );
  b.sheets.push({
    mesh: posedMesh(band(r + 0.0003, 0.012, h - 0.028, TAU, 0, 24), { at, ry: yaw }),
    finish: "whitePlastic",
    drawing: {
      width: 208,
      height: 87,
      paint: (c) => {
        fill(c, color, 0, 0, 208, 87);
        fill(c, "rgba(255,255,255,.85)", 0, 64, 208, 5);
        write(c, name, 104, 36, 24, "#fff", "center", "bold sans-serif", 80);
        write(c, small, 104, 77, 8, "#fff", "center", "sans-serif", 80);
      },
    },
  });
}
function bread(b: Build): void {
  loft(
    b.of("toast"),
    [0, 0, 0],
    [
      [0, 0.12, 0.05, 0.03],
      [0.008, 0.13, 0.058, 0.04],
      [0.075, 0.128, 0.055, 0.04],
      [0.09, 0.14, 0.064, 0.05],
      [0.118, 0.13, 0.056, 0.05],
      [0.135, 0.095, 0.03, 0.03],
    ],
    5,
  );
  // Three scores on the crust.
  for (const x of [-0.06, 0, 0.06])
    posed(b.of("dough"), { at: [x, 0.133, 0], ry: 0.6 }, (m) =>
      ball(m, [0, 0, 0], 0.008, 0.004, 0.042, 10),
    );
}

export const PANTRY: Makers = {
  bread: thing(["bread", "loaf", "loaf of bread"], bread),
  pizzabox: thing(["pizza box", "pizza", "pizza boxes"], (b, { random }) => {
    for (let i = 0; i < 3; i++) {
      const yaw = (random() - 0.5) * 0.3;
      posed(b.of("cardboard"), { at: [0, i * 0.042, 0], ry: yaw }, (m) => {
        soft(m, [0, 0, 0], 0.33, 0.038, 0.33, 0.006, 0.002);
        m.box([0, 0.0395, 0.158], [0.165, 0.0015, 0.008], 0.0005);
      });
      label(
        b,
        0.3,
        0.3,
        (c, r, w, h) => {
          fill(c, "#c9a474", 0, 0, w, h);
          dot(c, "#b3261e", w / 2, h * 0.42, 70);
          write(c, "PIZZA DEPLOY", w / 2, h * 0.75, 30, "#8c1c14", "center", "bold serif");
          write(
            c,
            "hot in 30 min or we roll back",
            w / 2,
            h * 0.86,
            13,
            "#5a2a14",
            "center",
            "italic serif",
          );
          write(c, "FRIDAY", w / 2, h * 0.42, 30, "#fff");
          for (let k = 0; k < 4; k++) dot(c, "rgba(90,60,10,.18)", r() * w, r() * h, 12 + r() * 25);
        },
        {
          at: [0, i * 0.042 + 0.0384 + (i === 2 ? 0.0004 : 0), 0],
          rx: flat,
          ry: yaw,
          finish: "cardboard",
        },
      );
    }
    b.faces.push({
      name: "lid",
      at: [0, 0.123, 0],
      u: [1, 0, 0],
      v: [0, 0, -1],
      width: 0.3,
      height: 0.3,
    });
  }),
  cake: thing(["cake", "birthday cake", "cake with candle"], (b, { random }) => {
    turned(
      b.of("whiteCeramic"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.07],
        [0.012, 0.09],
        [0.012, 0.15],
        [0.017, 0.155],
        [0.015, 0],
      ],
      32,
    );
    turned(
      b.of("dough"),
      [0, 0.015, 0],
      [
        [0, 0],
        [0, 0.11],
        [0.04, 0.11],
        [0.04, 0],
      ],
      32,
    );
    turned(
      b.of("pinkIcing"),
      [0, 0.055, 0],
      [
        [0, 0],
        [0, 0.114],
        [0.008, 0.114],
        [0.008, 0.108],
        [0.04, 0.112],
        [0.047, 0.105],
        [0.048, 0],
      ],
      32,
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      ball(
        b.of("pinkIcing"),
        [Math.sin(a) * 0.112, 0.062 - random() * 0.012, Math.cos(a) * 0.112],
        0.008,
        0.012 + random() * 0.008,
        0.008,
        7,
      );
      ball(
        b.of("whiteCeramic"),
        [Math.sin(a) * 0.092, 0.108, Math.cos(a) * 0.092],
        0.009,
        0.007,
        0.009,
        8,
      );
    }
    cyl(b.of("blueCeramic"), [0, 0.102, 0], 0.004, 0.055, 8);
    ball(b.of("amberLight"), [0, 0.168, 0], 0.0045, 0.011, 0.0045, 8);
    b.of("blackPlastic").pipe(
      [
        [0, 0.156, 0],
        [0.001, 0.162, 0],
      ],
      0.0006,
      4,
    );
  }),
  banana: thing(["banana"], (b) => {
    const path = curve(
      [
        [-0.085, 0.045, 0],
        [-0.045, 0.02, 0],
        [0, 0.015, 0],
        [0.045, 0.022, 0],
        [0.082, 0.05, 0],
      ],
      5,
    );
    const rows = path.map((p, i) => {
      const t = i / (path.length - 1);
      const r = 0.004 + 0.0135 * Math.min(1, Math.sin(Math.PI * t) * 2.2);
      return Array.from({ length: 10 }, (_v, k): V3 => [
        p[0],
        p[1] + Math.cos((-k / 10) * TAU) * r,
        p[2] + Math.sin((-k / 10) * TAU) * r,
      ]);
    });
    b.of("rubberDuck").grid(rows, true);
    b.of("soil").pipe([path[0]!, [-0.095, 0.058, 0]], 0.004, 6);
    b.of("soil").pipe([path.at(-1)!, [0.087, 0.057, 0]], 0.003, 6);
    for (const [x, y, z] of [
      [-0.02, 0.026, 0.0155],
      [0.035, 0.028, 0.0155],
      [0.01, 0.0323, 0.004],
    ] as const)
      ball(b.of("soil"), [x, y, z], 0.003, 0.002, 0.0015, 6);
  }),
  cookiejar: thing(["cookie jar", "cookies", "jar"], (b, { random, text }) => {
    turned(
      b.of("whiteCeramic"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.07],
        [0.015, 0.085],
        [0.12, 0.085],
        [0.15, 0.065],
        [0.165, 0.065],
        [0.165, 0.058],
        [0.14, 0.05],
      ],
      32,
    );
    turned(
      b.of("oak"),
      [0, 0.165, 0],
      [
        [0, 0],
        [0, 0.07],
        [0.015, 0.072],
        [0.022, 0.06],
        [0.022, 0.015],
        [0.03, 0.012],
        [0.042, 0.02],
        [0.05, 0.012],
        [0.05, 0],
      ],
      32,
    );
    b.sheets.push({
      mesh: band(0.0855, 0.035, 0.07, 1.7),
      finish: "whiteCeramic",
      drawing: {
        width: 145,
        height: 70,
        paint: (c) => {
          write(c, text ?? "COOKIES", 72, 30, 26, "#7a3b12", "center", "bold serif", 135);
          write(c, "consent required", 72, 55, 11, "#7a3b12", "center", "italic serif");
        },
      },
    });
    // Two on the loose.
    for (const x of [0.12, 0.135]) {
      const y = x === 0.12 ? 0 : 0.009;
      cyl(b.of("dough"), [x, y, 0.03 + random() * 0.01], 0.03, 0.009, 16, 0.003);
      for (let i = 0; i < 6; i++)
        ball(
          b.of("chocolate"),
          [x + (random() - 0.5) * 0.038, y + 0.009, 0.035 + (random() - 0.5) * 0.038],
          0.004,
          0.002,
          0.004,
          6,
        );
    }
  }),
  yoghurt: thing(
    ["yoghurt", "yogurt", "joghurt"],
    (b, { text }) => {
      turned(
        b.of("whitePlastic"),
        [0, 0, 0],
        [
          [0, 0],
          [0, 0.028],
          [0.07, 0.036],
          [0.075, 0.039],
          [0.076, 0],
        ],
        28,
      );
      turned(
        b.of("aluminium"),
        [0, 0.076, 0],
        [
          [0, 0.039],
          [0.0015, 0.037],
          [0.0015, 0],
        ],
        28,
      );
      posed(b.of("aluminium"), { at: [0.037, 0.078, 0], rz: 0.5 }, (m) =>
        soft(m, [0.006, 0, 0], 0.016, 0.001, 0.014, 0.006, 0.0003),
      );
      b.sheets.push({
        mesh: band(0.0352, 0.014, 0.045, 2.8),
        finish: "whitePlastic",
        drawing: {
          width: 98,
          height: 45,
          paint: (c) => {
            write(c, "greek-ish yoghurt", 49, 9, 7, "#2a5a9a", "center", "italic serif");
            fill(c, "#e8dfc0", 12, 17, 74, 23);
            write(
              c,
              text ?? "BERND. HANDS OFF.",
              49,
              29,
              11,
              "#b01010",
              "center",
              "bold sans-serif",
              68,
            );
          },
        },
      });
    },
    { sample: { text: "PROPERTY OF KAI" } },
  ),
  bento: thing(
    ["leftovers", "bento", "lunch box", "lunchbox", "tupperware"],
    (b, { random, text }) => {
      soft(b.of("redPlastic"), [0, 0, 0], 0.2, 0.012, 0.13, 0.025, 0.003);
      for (const z of [-0.061, 0.061])
        soft(b.of("redPlastic"), [0, 0.008, z], 0.198, 0.045, 0.006, 0.003, 0.002);
      for (const x of [-0.097, 0.097, 0.015])
        soft(b.of("redPlastic"), [x, 0.008, 0], 0.006, 0.045, 0.122, 0.003, 0.002);
      for (let i = 0; i < 90; i++)
        ball(
          b.of("whiteCeramic"),
          [-0.082 + random() * 0.085, 0.022 + random() * 0.01, (random() - 0.5) * 0.105],
          0.006,
          0.004,
          0.004,
          5,
        );
      // Something green that was not there on Monday.
      for (let i = 0; i < 16; i++)
        ball(
          b.of(i % 3 ? "leaf" : "dryLeaf"),
          [0.03 + random() * 0.055, 0.02 + random() * 0.012, (random() - 0.5) * 0.095],
          0.01,
          0.009,
          0.01,
          7,
        );
      soft(b.of("tape"), [0, 0.0535, 0.061], 0.09, 0.001, 0.022, 0.001, 0.0003);
      label(
        b,
        0.085,
        0.018,
        (c, _r, w, h) =>
          write(
            c,
            text ?? "leftovers - March",
            w / 2,
            h / 2,
            9,
            "#222",
            "center",
            "italic serif",
            w - 4,
          ),
        {
          at: [0, 0.0549, 0.061],
          rx: flat,
          finish: "tape",
        },
      );
    },
  ),
  sodacan: thing(["soda can", "can", "soda", "cola", "lemonade"], (b) =>
    can(b, [0, 0, 0], "#0b7a75", "NULL POP", "zero everything"),
  ),
  energydrinks: thing(
    ["energy drink", "energy drinks", "energydrink pyramid", "cans"],
    (b, { random }) => {
      for (const [count, y] of [
        [3, 0],
        [2, 0.115],
        [1, 0.23],
      ] as const)
        for (let i = 0; i < count; i++)
          can(
            b,
            [(i - (count - 1) / 2) * 0.069, y, 0],
            "#151515",
            "ON-CALL",
            "do not sleep. do not.",
            (random() - 0.5) * 1.2,
          );
    },
  ),
  sandwich: thing(["sandwich"], (b) => {
    const tri = (finish: Finish, y: number, h: number, grow: number): void => {
      b.of(finish).prism(
        [
          [-0.065 - grow, -0.055 - grow],
          [0.065 + grow, -0.055 - grow],
          [-0.065 - grow, 0.055 + grow],
        ],
        [0, y + h / 2, 0],
        [1, 0, 0],
        [0, 0, -1],
        h / 2,
      );
    };
    tri("dough", 0, 0.016, 0);
    tri("leaf", 0.016, 0.004, 0.006);
    tri("redPlastic", 0.02, 0.005, -0.003);
    tri("yellowPaper", 0.025, 0.003, 0.004);
    tri("dough", 0.028, 0.016, 0);
    cyl(b.of("oak"), [-0.035, 0.04, 0.015], 0.0015, 0.04, 6);
    ball(b.of("leaf"), [-0.035, 0.082, 0.015], 0.009, 0.009, 0.009, 10);
  }),
};
