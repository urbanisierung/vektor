/** Toys on desks: the duck, its army, a stuffed bird and their friends. */
import { Mesher, type V3 } from "@vektor/shell";
import { Build } from "../shapes";
import { ball, done, dot, fill, posed, soft, tint } from "./kit";
import { oval, sculpt, smin, stick } from "./sculpt";
import type { Makers } from "./types";

const ORANGE = "#e85d04";

/** The one rubber duck, `k` times 10 cm long, looking to +Z. */
function duck(b: Build, k: number, at: V3, yaw: number, budget: number): void {
  const s = (v: number): number => v * k;
  const pose = { at, ry: yaw };
  posed(b.of("rubberDuck"), pose, (m) =>
    sculpt(
      m,
      (x, y, z) => {
        let body = oval(x, y, z, [0, s(0.032), s(-0.004)], s(0.038), s(0.033), s(0.049));
        // The tail flicks up.
        body = smin(
          body,
          stick(x, y, z, [0, s(0.042), s(-0.032)], [0, s(0.072), s(-0.058)], s(0.018), s(0.004)),
          s(0.02),
        );
        const head = oval(x, y, z, [0, s(0.079), s(0.02)], s(0.028), s(0.027), s(0.028));
        body = smin(body, head, s(0.012));
        const wing = oval(
          Math.abs(x),
          y - (z + s(0.01)) * 0.25,
          z,
          [s(0.031), s(0.036), s(-0.008)],
          s(0.011),
          s(0.018),
          s(0.028),
        );
        body = smin(body, wing, s(0.004));
        return Math.max(body, s(0.002) - y);
      },
      [s(-0.042), 0, s(-0.066)],
      [s(0.042), s(0.108), s(0.05)],
      budget,
    ),
  );
  tint(
    b,
    ORANGE,
    (m) =>
      posed(m, pose, (beak) =>
        sculpt(
          beak,
          (x, y, z) =>
            Math.min(
              oval(x, y, z, [0, s(0.0745), s(0.05)], s(0.017), s(0.0048), s(0.015)),
              oval(x, y, z, [0, s(0.0685), s(0.046)], s(0.012), s(0.0038), s(0.011)),
            ),
          [s(-0.02), s(0.062), s(0.03)],
          [s(0.02), s(0.082), s(0.068)],
          Math.round(budget * 0.15),
        ),
      ),
    "rubberDuck",
  );
  for (const side of [-1, 1]) {
    posed(b.of("blackPlastic"), pose, (m) =>
      ball(m, [side * s(0.0165), s(0.0865), s(0.0405)], s(0.0048), s(0.0058), s(0.0042), 10),
    );
    posed(b.of("whitePlastic"), pose, (m) =>
      ball(m, [side * s(0.0172), s(0.0888), s(0.0443)], s(0.0015), s(0.0015), s(0.001), 6),
    );
  }
}

/** A plush bird: sewn black coat, white front, scarf, button eyes, felt feet. */
export function penguin(b: Build): void {
  const body = new Mesher();
  sculpt(
    body,
    (x, y, z) => {
      let d = oval(x, y, z, [0, 0.092, 0], 0.076, 0.09, 0.064);
      d = smin(d, oval(x, y, z, [0, 0.196, 0.004], 0.058, 0.054, 0.052), 0.03);
      const flipper = stick(
        Math.abs(x),
        y,
        z * 1.7,
        [0.062, 0.135, 0],
        [0.098, 0.06, 0.008],
        0.016,
        0.011,
      );
      return Math.max(smin(d, flipper, 0.008), 0.006 - y);
    },
    [-0.12, 0, -0.075],
    [0.12, 0.26, 0.075],
    3900,
  );
  // Painted by angle and height, so that the white front has a clean sewn edge.
  const { vertices, indices } = body.build(60);
  // Pile: every vertex looks a little its own way, which breaks the moulded shine.
  for (let o = 0; o < vertices.length; o += 8)
    for (let k = 3; k < 6; k++) vertices[o + k]! += Math.sin(o * 12.9 + k * 78.2) * 0.16;
  const out = new Float32Array(indices.length * 8);
  for (let i = 0; i < indices.length; i += 3) {
    const corners = [0, 1, 2].map((k) => indices[i + k]! * 8);
    const u = corners.map((o) => 0.5 + Math.atan2(vertices[o]!, vertices[o + 2]!) / (Math.PI * 2));
    const wraps = Math.max(...u) - Math.min(...u) > 0.5;
    corners.forEach((o, k) => {
      out.set(vertices.subarray(o, o + 6), (i + k) * 8);
      const s = wraps && u[k]! < 0.5 ? u[k]! + 1 : u[k]!;
      out.set([Math.min(s, 1), 1 - vertices[o + 1]! / 0.26], (i + k) * 8 + 6);
    });
  }
  b.sheets.push({
    mesh: { vertices: out, indices: Uint32Array.from(indices, (_, i) => i) },
    finish: "blackFur",
    drawing: {
      width: 420,
      height: 260,
      density: 2,
      paint: (c, random) => {
        fill(c, "#1b1e2b", 0, 0, 420, 260);
        const front = (): void => {
          c.beginPath();
          c.ellipse(210, 180, 52, 68, 0, 0, Math.PI * 2);
          c.ellipse(191, 66, 24, 28, -0.25, 0, Math.PI * 2);
          c.ellipse(229, 66, 24, 28, 0.25, 0, Math.PI * 2);
          c.ellipse(210, 80, 30, 24, 0, 0, Math.PI * 2);
        };
        c.fillStyle = "#eeeae0";
        front();
        c.fill();
        // Plush pile.
        for (let i = 0; i < 9000; i++) {
          const [x, y] = [random() * 420, random() * 260];
          c.strokeStyle = random() < 0.5 ? "rgba(255,255,255,.09)" : "rgba(0,0,0,.14)";
          c.lineWidth = 0.6;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + (random() - 0.5) * 2, y + 3.5);
          c.stroke();
        }
        c.setLineDash([3, 2.4]);
        c.lineWidth = 1;
        c.strokeStyle = "#8d8a80";
        c.beginPath();
        c.ellipse(210, 180, 48, 63, 0, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = "#8a90ad";
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(0, 108);
        c.lineTo(420, 108);
        c.stroke();
        for (const x of [105, 315, 2, 418]) {
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, 260);
          c.stroke();
        }
        dot(c, "rgba(230,110,110,.35)", 180, 88, 8, 5);
        dot(c, "rgba(230,110,110,.35)", 240, 88, 8, 5);
      },
    },
  });
  for (const side of [-1, 1]) {
    ball(b.of("blackPlastic"), [side * 0.021, 0.208, 0.0535], 0.0085, 0.0085, 0.005, 12);
    ball(b.of("whitePlastic"), [side * 0.019, 0.211, 0.0585], 0.0022, 0.0022, 0.0012, 6);
  }
  // A two part felt beak and flat feet.
  ball(b.of("orangeFelt"), [0, 0.189, 0.063], 0.017, 0.008, 0.02, 14);
  ball(b.of("orangeFelt"), [0, 0.1815, 0.058], 0.012, 0.005, 0.014, 10);
  for (const side of [-1, 1])
    posed(b.of("orangeFelt"), { at: [side * 0.032, 0.008, 0.042], ry: side * 0.3 }, (m) => {
      // The ankle runs back into the belly, or the foot floats.
      ball(m, [0, 0.006, -0.02], 0.012, 0.01, 0.022, 10);
      ball(m, [0, 0, 0], 0.022, 0.008, 0.028, 14);
      for (const toe of [-1, 0, 1]) ball(m, [toe * 0.013, 0, 0.022], 0.008, 0.006, 0.011, 8);
    });
  // The scarf, wound once, one end hanging, with fringes.
  const scarf = b.of("redFabric");
  const around = Array.from({ length: 29 }, (_, i): V3 => {
    const a = (i / 28) * Math.PI * 2;
    return [Math.sin(a) * 0.051, 0.161 + Math.cos(a) * -0.006, Math.cos(a) * 0.046 + 0.002];
  });
  scarf.pipe(around, 0.011, 8);
  posed(scarf, { at: [0.026, 0.128, 0.062], rz: 0.12, rx: -0.06 }, (m) => {
    soft(m, [0, -0.028, 0], 0.028, 0.062, 0.009, 0.004, 0.002);
    for (let i = 0; i < 5; i++)
      m.pipe(
        [
          [-0.011 + i * 0.0055, -0.028, 0],
          [-0.012 + i * 0.006, -0.042, 0.001],
        ],
        0.0014,
        4,
      );
  });
}

export const TOYS: Makers = {
  duck: {
    words: ["duck", "rubber duck", "duckie", "ducky", "debug duck"],
    make: () => {
      const b = new Build();
      duck(b, 1, [0, 0, 0], 0, 5000);
      return done(b);
    },
  },
  duckarmy: {
    words: ["duck army", "ducks", "row of ducks"],
    make: ({ random }) => {
      const b = new Build();
      const sizes = [1.1, 0.85, 0.66, 0.55, 0.48, 0.4];
      let x = 0;
      for (const k of sizes) {
        x += 0.045 * k;
        duck(b, k, [x, 0, (random() - 0.5) * 0.02], (random() - 0.5) * 0.4, 800);
        x += 0.045 * k;
      }
      return done(b);
    },
  },
  penguin: {
    words: ["penguin", "stuffed penguin", "plush", "plushie", "stuffed animal"],
    make: () => {
      const b = new Build();
      penguin(b);
      return done(b);
    },
  },
};
