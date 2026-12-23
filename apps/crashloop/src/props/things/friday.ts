/** What the Friday deployment left behind: a clock, gloves, a remote, a brake and knives. */
import type { V3 } from "@vektor/shell";
import { write as pen } from "../paper/hand";
import type { Build } from "../shapes";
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
  TAU,
  write,
} from "./kit";
import { card, flat } from "./props-kit";
import { wallClock } from "./tools";
import type { Makers } from "./types";

/** Five minutes to five, for ever, and the excuse stuck under it. */
function fridayClock(b: Build): void {
  wallClock(b, "16:55", 0.32);
  label(
    b,
    0.24,
    0.09,
    (c, random, w, h) => {
      fill(c, "#f7e16d", 0, 0, w, h);
      for (const [text, y] of [
        ["still enough time", 16],
        ["for a small one", 50],
      ] as const)
        pen(c, text, { hand: "marker", random, x: w / 2, y, size: 19, align: "center" });
      fill(c, "rgba(230,222,170,.8)", w / 2 - 22, 0, 44, 11);
    },
    { at: [0.015, 0.075, 0.012], rz: -0.05, finish: "yellowPaper" },
  );
}

/** A padded glove lying flat, its fingers towards -Z. */
function campGlove(b: Build, x: number, side: number, yaw: number): void {
  const at = (p: V3): V3 => {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    return [x + p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s];
  };
  const shell = "#d9601f";
  tint(b, shell, (m) => {
    posed(m, { at: at([0, 0, 0.03]), ry: yaw }, (g) =>
      loft(
        g,
        [0, 0, 0],
        [
          [0, 0.056, 0.07, 0.035],
          [0.014, 0.068, 0.08, 0.045],
          [0.036, 0.05, 0.062, 0.035],
          [0.044, 0.02, 0.03, 0.015],
        ],
      ),
    );
    const fingers: [number, number][] = [
      [-0.048, 0.11],
      [-0.016, 0.13],
      [0.016, 0.125],
      [0.047, 0.095],
    ];
    for (const [dx, length] of fingers) {
      const tip: V3 = at([dx * side * 1.15, 0.018, -0.02 - length]);
      m.pipe([at([dx * side, 0.02, -0.02]), tip], 0.0165, 10);
      ball(m, tip, 0.0165, 0.0165, 0.0165, 10);
    }
    const thumb: V3 = at([-side * 0.112, 0.018, -0.035]);
    m.pipe([at([-side * 0.045, 0.02, 0.045]), thumb], 0.02, 10);
    ball(m, thumb, 0.02, 0.02, 0.02, 10);
  });
  // Leather across the palm and a ribbed cuff.
  tint(b, "#3b3a40", (m) =>
    posed(m, { at: at([0, 0, 0.135]), ry: yaw }, (g) =>
      soft(g, [0, 0, 0], 0.11, 0.034, 0.06, 0.017),
    ),
  );
  label(
    b,
    0.05,
    0.03,
    (c, _r, w, h) => {
      fill(c, "#f2f0e8", 0, 0, w, h);
      write(c, "XL", w / 2, h / 2 + 1, 22, "#1c1c20");
    },
    { at: at([0, 0.0355, 0.135]), rx: flat, ry: yaw },
  );
}

function campGloves(b: Build): void {
  campGlove(b, -0.1, -1, 0.22);
  campGlove(b, 0.1, 1, -0.3);
}

/** The pause button is bare metal by now; the play button still has its film on. */
function remote(b: Build): void {
  soft(b.of("blackPlastic"), [0, 0, 0], 0.056, 0.02, 0.19, 0.018, 0.006);
  cyl(b.of("redPlastic"), [-0.014, 0.019, -0.074], 0.0065, 0.004, 16);
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 3; i++)
      soft(
        b.of("greyPlastic"),
        [-0.016 + i * 0.016, 0.019, 0.018 + row * 0.018],
        0.012,
        0.004,
        0.012,
        0.005,
        0.001,
      );
  // Pause: polished to a dish. Play: proud and green.
  cyl(b.of("steel"), [-0.012, 0.019, -0.03], 0.0115, 0.0025, 24, 0.001);
  cyl(b.of("whitePlastic"), [0.013, 0.019, -0.03], 0.0105, 0.0075, 24, 0.002);
  const mark = (x: number, y: number, play: boolean): void =>
    label(
      b,
      0.016,
      0.016,
      (c, _r, w) => {
        fill(c, play ? "#2fa45a" : "#a9a7a2", 0, 0, w, w);
        c.fillStyle = play ? "#fff" : "rgba(70,70,70,.25)";
        if (play) {
          c.beginPath();
          c.moveTo(5, 3.5);
          c.lineTo(13, 8);
          c.lineTo(5, 12.5);
          c.fill();
        } else for (const at of [4.5, 9]) c.fillRect(at, 4, 2.5, 8);
      },
      { at: [x, y, -0.03], rx: flat, round: true, finish: play ? "whitePlastic" : "steel" },
    );
  mark(-0.012, 0.0218, false);
  mark(0.013, 0.0268, true);
  label(
    b,
    0.044,
    0.016,
    (c, _r, w, h) => {
      fill(c, "#141416", 0, 0, w, h);
      write(c, "BIG SCREEN", w / 2, h / 2, 6.5, "#d8d8d8");
    },
    { at: [0.004, 0.0204, -0.056], rx: flat, finish: "blackPlastic" },
  );
}

/** A red handle behind glass, connected to nothing. */
function brake(b: Build): void {
  soft(b.of("redPlastic"), [0, 0, 0.006], 0.26, 0.34, 0.012, 0.006, 0.002);
  for (const x of [-0.11, 0.11])
    soft(b.of("redPlastic"), [x, 0.02, 0.04], 0.02, 0.26, 0.07, 0.006, 0.002);
  for (const y of [0.02, 0.27])
    soft(b.of("redPlastic"), [0, y, 0.04], 0.24, 0.012, 0.07, 0.004, 0.002);
  b.of("steel").pipe(
    [
      [0, 0.1, 0.012],
      [0, 0.19, 0.045],
    ],
    0.009,
    10,
  );
  b.of("redCeramic").pipe(
    [
      [-0.06, 0.19, 0.045],
      [0.06, 0.19, 0.045],
    ],
    0.016,
    14,
  );
  for (const x of [-0.06, 0.06]) ball(b.of("redCeramic"), [x, 0.19, 0.045], 0.017);
  const board = (y: number, height: number, ground: string, lines: readonly string[]): void =>
    label(
      b,
      0.24,
      height,
      (c, _r, w, h) => {
        fill(c, ground, 0, 0, w, h);
        lines.forEach((l, i) =>
          write(
            c,
            l,
            w / 2,
            (h * (i + 0.5)) / lines.length,
            h / (lines.length + 0.5),
            "#fff",
            "center",
            "bold sans-serif",
            w - 14,
          ),
        );
      },
      { at: [0, y, 0.0125] },
    );
  board(0.312, 0.044, "#8c1410", ["EMERGENCY BRAKE"]);
  label(
    b,
    0.17,
    0.062,
    (c, random, w, h) => {
      fill(c, "#f4f1e4", 0, 0, w, h);
      ["not connected.", "was on my list.", "sorry.  – w."].forEach((text, i) =>
        pen(c, text, { hand: "marker", random, x: 10, y: 3 + i * 19, size: 12.5 }),
      );
    },
    { at: [0.004, 0.072, 0.052], rz: 0.04 },
  );
  // The cover, on two little hinges, and the hammer on its chain.
  b.of("glass").box([0, 0.15, 0.078], [0.108, 0.125, 0.002]);
  for (const x of [-0.06, 0.06]) b.of("steel").box([x, 0.278, 0.078], [0.012, 0.006, 0.005], 0.002);
  b.of("steel").pipe(
    curve(
      [
        [0.11, 0.05, 0.075],
        [0.15, -0.02, 0.07],
        [0.16, 0.06, 0.05],
      ],
      8,
    ),
    0.002,
    6,
  );
  soft(b.of("brass"), [0.16, 0.06, 0.05], 0.016, 0.07, 0.016, 0.005, 0.002);
  soft(b.of("steel"), [0.16, 0.128, 0.05], 0.05, 0.02, 0.02, 0.005, 0.003);
}

/** Fourteen blades under a window, the price of staying up late. */
function knives(b: Build): void {
  soft(b.of("blackPlastic"), [0, 0, 0], 0.48, 0.03, 0.3, 0.006, 0.003);
  label(b, 0.46, 0.28, (c, _r, w, h) => fill(c, "#5c0f1c", 0, 0, w, h), {
    at: [0, 0.0303, 0],
    rx: flat,
    finish: "redFabric",
  });
  for (let i = 0; i < 14; i++) {
    const x = -0.208 + i * 0.032;
    const long = 0.085 + ((i * 5) % 14) * 0.006;
    b.of("aluminium").prism(
      [
        [-0.008, 0],
        [0.008, 0],
        [0.008, long * 0.72],
        [-0.008, long],
      ],
      [x, 0.033, 0.02],
      [1, 0, 0],
      [0, 0, -1],
      0.0015,
    );
    soft(
      b.of(i % 2 ? "darkWood" : "blackPlastic"),
      [x, 0.031, 0.062],
      0.015,
      0.012,
      0.08,
      0.006,
      0.003,
    );
    for (const z of [0.042, 0.078]) cyl(b.of("brass"), [x, 0.043, z], 0.0028, 0.0012, 8);
  }
  b.of("glass").box([0, 0.052, 0], [0.235, 0.0012, 0.145]);
  // The lid, propped behind, still shouting.
  posed(b.of("cardboard"), { at: [0, 0.155, -0.2], rx: -0.3 }, (m) =>
    m.box([0, 0, 0], [0.24, 0.15, 0.006], 0.003),
  );
  label(
    b,
    0.46,
    0.28,
    (c, _r, w, h) => {
      fill(c, "#1b1440", 0, 0, w, h);
      c.fillStyle = "#3a2d86";
      for (let i = 0; i < 20; i += 2) {
        c.beginPath();
        c.moveTo(w / 2, h / 2);
        for (const k of [i, i + 1])
          c.lineTo(w / 2 + Math.cos((k * TAU) / 20) * w, h / 2 + Math.sin((k * TAU) / 20) * w);
        c.fill();
      }
      write(
        c,
        "AS SEEN ON TV, 02:55",
        w / 2,
        34,
        30,
        "#ffd45c",
        "center",
        "bold sans-serif",
        w - 30,
      );
      write(c, "14", w * 0.27, h * 0.55, 140, "#fff");
      write(c, "KNIVES", w * 0.68, h * 0.46, 56, "#fff");
      write(
        c,
        "cuts through anything*",
        w * 0.68,
        h * 0.65,
        22,
        "#fff",
        "center",
        "italic serif",
        220,
      );
      write(c, "*except bread", w / 2, h - 28, 20, "#b9b0e8", "center", "sans-serif");
      dot(c, "#d6261c", w - 52, h - 62, 36);
      write(c, "€19.99", w - 52, h - 62, 20, "#fff");
    },
    { at: [0, 0.157, -0.1925], rx: -0.3 },
  );
}

export const FRIDAY_THINGS: Makers = {
  fridayclock: thing(["friday clock"], fridayClock, { hangs: true }),
  campgloves: thing(["camping gloves", "gloves", "glove"], campGloves),
  remotecontrol: thing(["remote control", "remote"], remote),
  emergencybrake: thing(["emergency brake", "brake"], brake, { hangs: true }),
  knifeset: thing(["knives", "knife set", "set of knives", "knife"], knives),
};
