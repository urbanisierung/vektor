/** The robot's mitts, its older brother, and the chairs for Toast Day. */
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
  turned,
  TAU,
  write,
} from "./kit";
import { card, cushion, drape, flat, lerp } from "./props-kit";
import type { Makers } from "./types";

/** A quilted oven mitt standing on its cuff, thumb towards `side`. */
function mitt(b: Build, x: number, side: number): void {
  tint(
    b,
    "#c8402c",
    (m) => {
      posed(m, { at: [x, 0.165, 0], rx: Math.PI / 2 }, (g) =>
        loft(
          g,
          [0, -0.028, 0],
          [
            [0, 0.04, 0.075, 0.035],
            [0.014, 0.066, 0.1, 0.06],
            [0.042, 0.066, 0.1, 0.06],
            [0.056, 0.04, 0.075, 0.035],
          ],
        ),
      );
      const tip: V3 = [x + side * 0.1, 0.2, 0];
      m.pipe([[x + side * 0.03, 0.12, 0], tip], 0.027, 12);
      ball(m, tip, 0.027, 0.027, 0.027, 12);
    },
    "redFabric",
  );
  // Quilting on the front.
  label(
    b,
    0.09,
    0.13,
    (c, _r, w, h) => {
      fill(c, "#c8402c", 0, 0, w, h);
      c.strokeStyle = "rgba(255,225,190,.55)";
      c.lineWidth = 1.2;
      for (let k = -h; k < w + h; k += 22) {
        c.beginPath();
        c.moveTo(k, 0);
        c.lineTo(k + h, h);
        c.moveTo(k, 0);
        c.lineTo(k - h, h);
        c.stroke();
      }
    },
    { at: [x, 0.165, 0.0285], finish: "redFabric" },
  );
  soft(b.of("fabric"), [x, 0.03, 0], 0.11, 0.05, 0.06, 0.028, 0.006);
  // The robot's wrist in it.
  cyl(b.of("aluminium"), [x, 0, 0], 0.026, 0.035, 20);
}

function mitts(b: Build): void {
  mitt(b, -0.13, 1);
  mitt(b, 0.13, -1);
  // The hammer it cannot put down.
  b.of("oak").pipe(
    [
      [0.1, 0.06, 0.05],
      [0.19, 0.29, 0.05],
    ],
    0.011,
    12,
  );
  posed(b.of("darkSteel"), { at: [0.192, 0.295, 0.05], rz: -0.38 }, (m) =>
    soft(m, [0, -0.022, 0], 0.11, 0.044, 0.042, 0.01, 0.005),
  );
  card(b, 0.12, 0.05, "HARDENED", {
    at: [-0.13, 0.11, 0.035],
    rz: 0.1,
    color: "#f7e16d",
    frame: "#1c1c20",
  });
}

function oldRobot(b: Build): void {
  const tin = b.of("beigePlastic");
  for (const x of [-0.11, 0.11]) {
    cyl(b.of("darkSteel"), [x, 0, 0], 0.035, 0.36, 16);
    soft(b.of("darkSteel"), [x, 0, 0.03], 0.11, 0.05, 0.17, 0.03, 0.008);
  }
  soft(tin, [0, 0.34, 0], 0.4, 0.44, 0.28, 0.06, 0.012);
  cyl(b.of("darkSteel"), [0, 0.78, 0], 0.05, 0.06, 20);
  soft(tin, [0, 0.83, 0.01], 0.3, 0.24, 0.24, 0.07, 0.012);
  cyl(b.of("darkSteel"), [0, 1.07, 0], 0.006, 0.09, 8);
  ball(b.of("amberLight"), [0, 1.17, 0], 0.016);
  // Eyes shut, and a smile painted on with a brush.
  label(
    b,
    0.24,
    0.17,
    (c, _r, w, h) => {
      fill(c, "#c4b99c", 0, 0, w, h);
      c.lineCap = "round";
      c.strokeStyle = "#2a2a30";
      c.lineWidth = 7;
      for (const x of [68, 172]) {
        c.beginPath();
        c.arc(x, 52, 20, 0.25, Math.PI - 0.25);
        c.stroke();
      }
      c.strokeStyle = "#b3231b";
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(58, 105);
      c.bezierCurveTo(85, 152, 165, 148, 186, 100);
      c.stroke();
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(150, 140);
      c.lineTo(153, 163);
      c.stroke();
    },
    { at: [0, 0.95, 0.131], finish: "beigePlastic" },
  );
  for (const side of [-1, 1])
    tin.pipe(
      [
        [side * 0.2, 0.7, 0],
        [side * 0.27, 0.56, 0.05],
        [side * 0.26, 0.43, 0.14],
      ],
      0.032,
      12,
    );
  // Half under its sheet: thrown over the back of the head and one shoulder.
  drape(b, {
    at: (s, t) => {
      const a = lerp(0.42, 1.62, s) * Math.PI;
      const r = lerp(0.03, 0.3, Math.min(1, t * 2.4)) + t * 0.08 + Math.sin(a * 9) * 0.022 * t;
      const y = t < 0.4 ? lerp(1.13, 0.76, (t / 0.4) ** 2) : lerp(0.76, 0.12, (t - 0.4) / 0.6);
      return [Math.sin(a) * r, y + Math.sin(s * 17) * 0.02 * t, Math.cos(a) * r * 0.8 + 0.01];
    },
    color: "#d8d5ca",
    width: 1.3,
    height: 1.2,
    columns: 36,
    rows: 20,
    paint: (c, random, w, h) => {
      for (let i = 0; i < 14; i++)
        dot(c, "rgba(120,100,60,.1)", random() * w, random() * h, 20 + random() * 60);
    },
  });
  // The broom in its hand.
  b.of("oak").pipe(
    [
      [0.34, 0.14, 0.2],
      [0.22, 1.05, 0.08],
    ],
    0.014,
    12,
  );
  soft(b.of("redPlastic"), [0.345, 0.1, 0.2], 0.2, 0.045, 0.06, 0.008, 0.004);
  for (let i = 0; i < 17; i++) {
    const x = 0.255 + i * 0.011;
    b.of("dryLeaf").pipe(
      [
        [x, 0.105, 0.2 + ((i % 3) - 1) * 0.012],
        [x + (i - 8) * 0.004, 0.004, 0.2 + ((i % 3) - 1) * 0.022],
      ],
      0.004,
      5,
    );
  }
  // The alarm clock beside it.
  const [x, z] = [-0.38, 0.17];
  posed(b.of("redCeramic"), { at: [x, 0.08, z - 0.03], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, 0, 0], 0.065, 0.05, 32, 0.008),
  );
  for (const side of [-1, 1])
    ball(b.of("brass"), [x + side * 0.045, 0.14, z], 0.026, 0.022, 0.026, 12);
  for (const side of [-1, 1]) cyl(b.of("darkSteel"), [x + side * 0.038, 0, z], 0.008, 0.03, 8);
  label(
    b,
    0.11,
    0.11,
    (c) => {
      dot(c, "#f4f1e6", 55, 55, 55);
      for (let i = 1; i <= 12; i++)
        write(
          c,
          `${i}`,
          55 + Math.sin((i / 6) * Math.PI) * 44,
          55 - Math.cos((i / 6) * Math.PI) * 44,
          10,
          "#111",
        );
      c.strokeStyle = "#111";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(55, 90);
      c.lineTo(55, 55);
      c.lineTo(55, 20);
      c.stroke();
      write(c, "06:00", 55, 72, 9, "#8c1c14", "center", "bold monospace");
    },
    { at: [x, 0.08, z + 0.022], round: true },
  );
  label(
    b,
    0.28,
    0.1,
    (c, random, w, h) => {
      fill(c, "#f3ecd4", 0, 0, w, h);
      ["garbage collection.", "everything i do not know.", "sorry.  – w."].forEach((text, i) =>
        pen(c, text, { hand: "ballpoint", random, x: 14, y: 8 + i * 29, size: 15 }),
      );
    },
    { at: [x + 0.04, 0.012, 0.34], rx: -1.15, ry: 0.12 },
  );
}

/** A folding chair in few triangles: there are twelve. */
function foldingChair(b: Build, [x, , z]: V3, yaw: number): void {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (dx: number, y: number, dz: number): V3 => [
    x + dx * c + dz * s,
    y,
    z + dz * c - dx * s,
  ];
  const steel = b.of("darkSteel");
  for (const dx of [-0.19, 0.19]) {
    steel.pipe([at(dx, 0.008, 0.22), at(dx, 0.44, -0.11), at(dx, 0.86, -0.22)], 0.011, 5);
    steel.pipe([at(dx * 0.88, 0.008, -0.22), at(dx * 0.88, 0.43, 0.13)], 0.011, 5);
  }
  b.of("oak").box(at(0, 0.45, 0.01), [0.2, 0.012, 0.17], 0.005, yaw);
  b.of("oak").box(at(0, 0.77, -0.19), [0.2, 0.065, 0.01], 0.004, yaw);
}

function reservedChairs(b: Build): void {
  for (let i = 0; i < 11; i++) {
    const x = i * 0.47;
    const yaw = ((i * 37) % 11) * 0.012 - 0.06;
    foldingChair(b, [x, 0, 0], yaw);
    card(b, 0.19, 0.075, "RESERVED", {
      at: [x, 0.77, -0.165],
      ry: yaw,
      rz: ((i * 5) % 7) * 0.02 - 0.06,
      frame: "#8c1c14",
    });
  }
  // The twelfth stands apart, with something soft.
  const [x, z] = [11 * 0.47 + 0.45, -0.3];
  foldingChair(b, [x, 0, z], -0.25);
  cushion(b, [x, 0.462, z + 0.01], 0.34, 0.3, 0.06);
  gertrudsCard(b, x, z);
}

/** The card pinned to her chair. */
function gertrudsCard(b: Build, x: number, z: number): void {
  label(
    b,
    0.27,
    0.12,
    (c, random, w, h) => {
      fill(c, "#fbf6e6", 0, 0, w, h);
      pen(c, "Gertrud,", { hand: "grandma", random, x: w / 2, y: 12, size: 36, align: "center" });
      pen(c, "in case I come.", {
        hand: "grandma",
        random,
        x: w / 2,
        y: 62,
        size: 30,
        align: "center",
      });
    },
    { at: [x + 0.035, 0.73, z - 0.13], ry: -0.25, rz: -0.04 },
  );
}

export const WORKSHOP_THINGS: Makers = {
  ovenmitts: thing(["oven mitts", "oven mitt", "mitts"], mitts),
  oldrobot: thing(["old robot", "robot"], oldRobot),
  reservedchairs: thing(["folding chairs", "reserved chairs", "chairs"], reservedChairs),
};
