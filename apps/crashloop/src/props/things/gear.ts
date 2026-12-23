/** Electronics, old and older. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import type { Random } from "../types";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  label,
  posed,
  soft,
  thing,
  tint,
  top,
  turned,
  write,
  TAU,
} from "./kit";
import type { Makers } from "./types";

const flat = -Math.PI / 2;

const COLORS = ["#1c1c20", "#1668c7", "#c92a2a", "#d8d8d2", "#e8a01c", "#2f7d46"];

/** Loose loops of cable within `r`, never crossing the floor. */
function heap(
  b: Build,
  random: Random,
  color: string,
  r: number,
  turns: number,
  high: number,
): void {
  const points = Array.from({ length: turns * 4 }, (_v, i): V3 => {
    const a = i * 1.25 + random() * 0.6;
    const d = r * (0.35 + random() * 0.65);
    return [
      Math.sin(a) * d,
      0.008 + random() * high * Math.max(0, 1 - d / r / 1.3),
      Math.cos(a) * d * 0.75,
    ];
  });
  tint(b, color, (m) => m.pipe(curve(points, 6), 0.0058, 5));
  for (const end of [points[0]!, points.at(-1)!])
    soft(b.of("greyPlastic"), [end[0], 0, end[2]], 0.012, 0.009, 0.022, 0.002, 0.001);
}

/** A plug seen from above; its cable arches over and runs away along the floor through `to`. */
function plug(b: Build, at: V3, ...to: V3[]): void {
  soft(b.of("blackPlastic"), at, 0.035, 0.03, 0.04, 0.012, 0.003);
  const [x, y, z] = at;
  const first = to[0]!;
  b.of("blackPlastic").pipe(
    curve(
      [
        [x, y + 0.028, z],
        [x, y + 0.055, z - 0.008],
        [(x + first[0]) / 2, y + 0.04, (z + first[2]) / 2],
        ...to,
      ],
      7,
    ),
    0.0042,
    6,
  );
}

/** Height of the desk phone's tilted top at depth z. */
const lift = (z: number): number => 0.0435 - z * Math.tan(0.22);

export const GEAR: Makers = {
  cables: thing(["cables", "cable heap", "cable mess", "spaghetti", "wires"], (b, { random }) => {
    COLORS.forEach((color, i) => heap(b, random, color, 0.16 + (i % 3) * 0.035, 3, 0.1));
  }),
  cablecoil: thing(["cable coil", "cable", "patch cable", "network cable"], (b) => {
    const points = Array.from({ length: 101 }, (_v, i): V3 => {
      const a = (i / 20) * TAU;
      return [
        Math.sin(a) * (0.085 + Math.sin(i) * 0.004),
        0.005 + i * 0.00028,
        Math.cos(a) * (0.085 + Math.cos(i * 1.3) * 0.004),
      ];
    });
    tint(b, "#1668c7", (m) =>
      m.pipe([...points, [0.1, 0.004, 0.12], [0.17, 0.004, 0.11]], 0.0032, 6),
    );
    soft(b.of("whitePlastic"), [0.18, 0, 0.11], 0.024, 0.008, 0.012, 0.001, 0.001);
    soft(b.of("blackPlastic"), [0.084, 0, 0], 0.016, 0.038, 0.04, 0.003, 0.002);
  }),
  powerstrip: thing(
    ["power strip", "powerstrip", "extension cord", "daisy chain", "socket"],
    (b) => {
      const strip = (x: number, z: number): void => {
        soft(b.of("whitePlastic"), [x, 0, z], 0.28, 0.038, 0.058, 0.01, 0.004);
        for (let i = 0; i < 4; i++) {
          posed(b.of("greyPlastic"), { at: [x - 0.08 + i * 0.05, 0.0378, z] }, (m) =>
            cyl(m, [0, 0, 0], 0.018, 0.002, 16),
          );
          for (const s of [-0.007, 0.007])
            b.of("blackPlastic").box([x - 0.08 + i * 0.05 + s, 0.0402, z], [0.002, 0.0004, 0.002]);
        }
        soft(b.of("redPlastic"), [x - 0.118, 0.037, z], 0.018, 0.009, 0.028, 0.003, 0.002);
      };
      strip(0, 0);
      strip(0.06, -0.14);
      strip(-0.08, 0.14);
      plug(b, [0.07, 0.038, 0], [0.19, 0.005, 0.05], [0.24, 0.005, 0.13], [0.16, 0.005, 0.21]);
      plug(b, [0.14, 0.038, -0.14], [0.24, 0.005, -0.1], [0.28, 0.005, -0.01]);
      plug(b, [-0.11, 0.038, 0.14], [-0.22, 0.005, 0.11], [-0.26, 0.005, 0.02]);
      plug(
        b,
        [-0.03, 0.038, 0],
        [-0.17, 0.005, -0.03],
        [-0.23, 0.005, -0.11],
        [-0.14, 0.005, -0.2],
      );
      plug(b, [0.02, 0.038, 0], [0.03, 0.005, 0.07], [-0.07, 0.005, 0.06], [-0.19, 0.005, -0.03]);
    },
  ),
  usbstick: thing(["usb stick", "usbstick", "flash drive", "thumb drive"], (b, { text }) => {
    soft(b.of("redPlastic"), [0, 0, -0.006], 0.019, 0.009, 0.045, 0.006, 0.002);
    soft(b.of("steel"), [0, 0.002, 0.022], 0.012, 0.0046, 0.014, 0.0008, 0.0006);
    label(
      b,
      0.035,
      0.013,
      (c, _r, w, h) => {
        fill(c, "#fff", 0, 0, w, h);
        write(
          c,
          text ?? "DO NOT PLUG",
          w / 2,
          h / 2,
          5,
          "#111",
          "center",
          "bold sans-serif",
          w - 3,
        );
      },
      { at: [0, 0.0093, -0.006], rx: flat, ry: flat },
    );
  }),
  floppy: thing(["floppy", "floppy disk", "diskette", "backup disk"], (b, { text }) => {
    soft(b.of("blueCeramic"), [0, 0, 0], 0.09, 0.0033, 0.094, 0.003, 0.0006);
    soft(b.of("aluminium"), [0.006, 0.0006, -0.032], 0.046, 0.0033, 0.03, 0.001, 0.0004);
    b.of("blackPlastic").box([0.016, 0.0041, -0.032], [0.006, 0.0002, 0.011]);
    label(
      b,
      0.07,
      0.05,
      (c, _r, w, h) => {
        fill(c, "#f4f2e8", 0, 0, w, h);
        fill(c, "#d33", 0, 0, w, 8);
        (text ?? "PROD BACKUP\nfinal_v2_REAL")
          .split("\n")
          .forEach((l, i) =>
            write(c, l, w / 2, 21 + i * 13, 8, "#1b1b60", "center", "italic serif", w - 6),
          );
      },
      { at: [0, 0.0036, 0.019], rx: flat },
    );
  }),
  tapereel: thing(["tape reel", "tape", "backup tape", "reel"], (b) => {
    posed(b.of("darkSteel"), {}, (m) => cyl(m, [0, 0.006, 0], 0.11, 0.022, 36, 0.002));
    for (const y of [0, 0.03]) {
      turned(
        b.of("greyPlastic"),
        [0, y, 0],
        [
          [0, 0.04],
          [0, 0.133],
          [0.004, 0.133],
          [0.004, 0.04],
          [0, 0.04],
        ],
        40,
      );
      for (let i = 0; i < 3; i++)
        posed(b.of("greyPlastic"), { ry: (i / 3) * TAU }, (m) =>
          m.box([0, y + 0.002, 0.028], [0.012, 0.002, 0.018], 0.001),
        );
    }
    cyl(b.of("aluminium"), [0, 0, 0], 0.016, 0.036, 20);
    b.of("blackPlastic").pipe(
      [
        [0.108, 0.017, 0],
        [0.15, 0.002, 0.05],
        [0.2, 0.002, 0.03],
      ],
      0.0016,
      4,
    );
  }),
  harddisk: thing(["hard disk", "harddisk", "hdd", "hard drive", "disk"], (b) => {
    soft(b.of("aluminium"), [0, 0, 0], 0.102, 0.024, 0.147, 0.008, 0.002);
    for (const [x, z] of [
      [-0.044, -0.066],
      [0.044, -0.066],
      [-0.044, 0.066],
      [0.044, 0.066],
      [0, -0.066],
    ] as const)
      cyl(b.of("darkSteel"), [x, 0.023, z], 0.004, 0.003, 10);
    label(
      b,
      0.08,
      0.1,
      (c, _r, w, h) => {
        fill(c, "#f4f4f0", 0, 0, w, h);
        write(c, "DATAHOARD 2TB", w / 2, 13, 9, "#111", "center", "bold sans-serif", w - 6);
        write(
          c,
          "contains: the only copy",
          w / 2,
          30,
          6,
          "#b00",
          "center",
          "bold sans-serif",
          w - 6,
        );
        for (let x = 8; x < w - 8; x += 3) fill(c, "#222", x, 70, x % 9 > 4 ? 2 : 1, 20);
      },
      { at: [0, 0.0243, 0.004], rx: flat },
    );
  }),
  oldserver: thing(
    ["old server", "toastmaster-2000", "toastmaster 2000", "server", "tower pc", "beige box"],
    (b) => {
      const beige = b.of("beigePlastic");
      soft(beige, [0, 0.012, 0], 0.21, 0.44, 0.45, 0.012, 0.005);
      for (const z of [-0.17, 0.17])
        soft(b.of("greyPlastic"), [0, 0, z], 0.2, 0.014, 0.04, 0.004, 0.002);
      for (const y of [0.385, 0.33]) {
        soft(beige, [0, y, 0.226], 0.156, 0.044, 0.008, 0.003, 0.0015);
        b.of("darkSteel").box([0, y + 0.027, 0.231], [0.066, 0.002, 0.001]);
        b.of("greyPlastic").box([0.055, y + 0.012, 0.231], [0.01, 0.004, 0.002], 0.001);
      }
      soft(beige, [0, 0.285, 0.226], 0.105, 0.035, 0.008, 0.003, 0.0015);
      b.of("blackPlastic").box([0, 0.303, 0.231], [0.046, 0.0022, 0.001]);
      for (let i = 0; i < 7; i++)
        b.of("darkSteel").box([0, 0.045 + i * 0.014, 0.2253], [0.075, 0.003, 0.001]);
      posed(b.of("greyPlastic"), { at: [-0.055, 0.24, 0.226], rx: Math.PI / 2 }, (m) =>
        cyl(m, [0, 0, 0], 0.014, 0.008, 18),
      );
      ball(b.of("greenLight"), [0.02, 0.247, 0.227], 0.004);
      ball(b.of("amberLight"), [0.045, 0.247, 0.227], 0.004);
      // A face on a post-it, glowing warmly from the drive bay.
      label(
        b,
        0.076,
        0.072,
        (c, _r, w, h) => {
          fill(c, "#ffe066", 0, 0, w, h);
          for (const x of [24, 52]) dot(c, "#3a2a05", x, 25, 4, 6);
          c.strokeStyle = "#3a2a05";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(w / 2, 34, 17, 0.25 * Math.PI, 0.75 * Math.PI);
          c.stroke();
          write(c, "do NOT turn off", w / 2, 62, 8, "#3a2a05", "center", "italic serif", w - 4);
        },
        { at: [0.01, 0.158, 0.2262], rz: 0.06, finish: "yellowPaper" },
      );
      soft(b.of("amberLight"), [0, 0.214, 0.225], 0.12, 0.005, 0.004, 0.001, 0.0005);
    },
  ),
  pager: thing(["pager", "beeper"], (b, { text }) => {
    soft(b.of("blackPlastic"), [0, 0, 0], 0.082, 0.056, 0.022, 0.01, 0.004);
    label(
      b,
      0.062,
      0.024,
      (c, _r, w, h) => {
        fill(c, "#9dbd5a", 0, 0, w, h);
        write(
          c,
          text ?? "SEV1 3:00AM",
          w / 2,
          h / 2,
          9,
          "#14240a",
          "center",
          "bold monospace",
          w - 3,
        );
      },
      { at: [0, 0.036, 0.0114], finish: "screenGlass", glow: 1.1 },
    );
    for (const x of [-0.022, 0, 0.022])
      soft(b.of("greyPlastic"), [x, 0.009, 0.011], 0.015, 0.008, 0.004, 0.003, 0.001);
    b.of("steel").box([0, 0.038, -0.0135], [0.012, 0.02, 0.0025], 0.001);
  }),
  deskphone: thing(["desk phone", "phone", "telephone", "deskphone"], (b) => {
    const tilt = { at: [0, 0.02, 0] as V3, rx: 0.22 };
    soft(b.of("blackPlastic"), [0, 0, 0], 0.21, 0.025, 0.19, 0.012, 0.004);
    posed(b.of("blackPlastic"), tilt, (m) => soft(m, [0, 0, 0], 0.215, 0.022, 0.2, 0.012, 0.004));
    posed(b.of("greyPlastic"), tilt, (m) => {
      for (let i = 0; i < 12; i++)
        m.box(
          [-0.005 + (i % 3) * 0.027, 0.023, Math.floor(i / 3) * 0.022],
          [0.01, 0.003, 0.008],
          0.002,
        );
    });
    // Handset in its cradle on the left.
    posed(b.of("blackPlastic"), tilt, (m) => {
      for (const z of [-0.068, 0.068])
        soft(m, [-0.07, 0.022, z], 0.052, 0.028, 0.058, 0.022, 0.006);
      m.pipe(
        [
          [-0.07, 0.05, -0.065],
          [-0.07, 0.06, 0],
          [-0.07, 0.05, 0.065],
        ],
        0.015,
        10,
      );
    });
    b.of("blackPlastic").pipe(
      Array.from({ length: 121 }, (_v, i): V3 => [
        -0.112 - Math.sin((i / 120) * Math.PI) * 0.04 + Math.cos(i * 1.3) * 0.007,
        0.012 + Math.sin(i * 1.3) * 0.007,
        0.07 - (i / 120) * 0.13,
      ]),
      0.0022,
      4,
    );
    label(
      b,
      0.085,
      0.038,
      (c, _r, w, h) => {
        fill(c, "#8fb3a0", 0, 0, w, h);
        write(c, "142 MISSED CALLS", w / 2, 13, 8.5, "#0c2014", "center", "bold monospace", w - 4);
        write(c, "all from Sales", w / 2, 27, 8, "#0c2014", "center", "monospace");
      },
      {
        at: [0.022, lift(-0.055) + 0.0015, -0.055],
        rx: flat + 0.22,
        finish: "screenGlass",
        glow: 1,
      },
    );
    ball(b.of("redLight"), [0.085, lift(-0.06) + 0.002, -0.06], 0.005);
  }),
  fax: thing(["fax", "fax machine"], (b) => {
    soft(b.of("beigePlastic"), [0, 0, 0], 0.34, 0.1, 0.28, 0.025, 0.01);
    soft(b.of("beigePlastic"), [0.03, 0.095, -0.08], 0.24, 0.045, 0.1, 0.02, 0.008);
    for (let i = 0; i < 12; i++)
      b.of("greyPlastic").box(
        [0.06 + (i % 3) * 0.028, 0.102, 0.02 + Math.floor(i / 3) * 0.025],
        [0.01, 0.004, 0.008],
        0.002,
      );
    soft(b.of("blackPlastic"), [-0.115, 0.098, 0.02], 0.055, 0.035, 0.21, 0.025, 0.008);
    posed(b.of("paper"), { at: [0.03, 0.2, -0.13], rx: -0.35 }, (m) =>
      m.box([0, 0, 0], [0.105, 0.085, 0.0006]),
    );
    label(
      b,
      0.1,
      0.03,
      (c, _r, w, h) => {
        fill(c, "#8fb3a0", 0, 0, w, h);
        write(c, "1 NEW FAX: 1998", w / 2, h / 2, 9, "#0c2014", "center", "bold monospace", w - 4);
      },
      { at: [-0.025, 0.101, 0.05], rx: flat, finish: "screenGlass", glow: 1 },
    );
  }),
  headset: thing(["headset", "headphones"], (b) => {
    b.of("blackPlastic").pipe(
      curve(
        [
          [-0.085, 0.05, 0],
          [-0.095, 0.14, 0],
          [0, 0.2, 0],
          [0.095, 0.14, 0],
          [0.085, 0.05, 0],
        ],
        8,
      ),
      0.008,
      8,
    );
    b.of("fabric").pipe(
      curve(
        [
          [-0.05, 0.17, 0],
          [0, 0.188, 0],
          [0.05, 0.17, 0],
        ],
        6,
      ),
      0.012,
      10,
    );
    for (const s of [-1, 1]) {
      b.of("greyPlastic").lathe(
        [
          [-0.014, 0],
          [-0.014, 0.04],
          [-0.008, 0.046],
          [0.008, 0.046],
          [0.008, 0],
        ],
        24,
        [s * 0.082, 0.046, 0],
        "x",
      );
      b.of("fabric").lathe(
        [
          [-0.012, 0.022],
          [-0.012, 0.044],
          [0.008, 0.048],
          [0.012, 0.035],
          [0.008, 0.022],
          [-0.012, 0.022],
        ],
        24,
        [s * 0.063, 0.046, 0],
        "x",
      );
    }
    b.of("blackPlastic").pipe(
      curve(
        [
          [-0.09, 0.04, 0.02],
          [-0.085, 0.01, 0.08],
          [-0.035, 0.012, 0.105],
        ],
        8,
      ),
      0.003,
      6,
    );
    ball(b.of("fabric"), [-0.03, 0.012, 0.106], 0.009, 0.009, 0.012, 10);
  }),
  megaphone: thing(["megaphone", "bullhorn"], (b) => {
    posed(b.of("whitePlastic"), { at: [0, 0.11, 0], rx: Math.PI / 2 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [-0.09, 0],
          [-0.09, 0.04],
          [0.02, 0.045],
          [0.14, 0.11],
          [0.145, 0.105],
          [0.04, 0.035],
          [0.04, 0],
        ],
        32,
      ),
    );
    posed(b.of("redPlastic"), { at: [0, 0.11, 0], rx: Math.PI / 2 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [0.13, 0.106],
          [0.148, 0.114],
          [0.15, 0.108],
        ],
        32,
      ),
    );
    soft(b.of("redPlastic"), [0, 0, -0.03], 0.035, 0.08, 0.04, 0.012, 0.005);
    soft(b.of("blackPlastic"), [0, 0, -0.03], 0.07, 0.012, 0.075, 0.02, 0.003);
  }),
  router: thing(["router", "wifi router", "switch", "access point"], (b, { random }) => {
    soft(b.of("blackPlastic"), [0, 0.008, 0], 0.26, 0.038, 0.16, 0.025, 0.008);
    for (const x of [-0.1, 0.1])
      for (const z of [-0.055, 0.055]) cyl(b.of("greyPlastic"), [x, 0, z], 0.01, 0.01, 10);
    for (const [x, rz] of [
      [-0.11, 0.25],
      [0, 0],
      [0.11, -0.25],
    ] as const)
      posed(b.of("blackPlastic"), { at: [x, 0.035, -0.082], rz }, (m) => {
        cyl(m, [0, 0, 0], 0.008, 0.025, 10);
        cyl(m, [0, 0.022, 0], 0.0055, 0.15, 10, 0.002, 0.0038);
      });
    for (let i = 0; i < 7; i++)
      ball(
        b.of(random() < 0.3 ? "amberLight" : "greenLight"),
        [-0.075 + i * 0.025, 0.028, 0.0802],
        0.0028,
      );
    b.faces.push(top("top", [0, 0.047, 0], 0.2, 0.11));
  }),
  dymo: thing(["label maker", "labelmaker", "dymo"], (b, { text }) => {
    soft(b.of("blueCeramic"), [0, 0, 0], 0.12, 0.05, 0.19, 0.04, 0.008);
    for (let i = 0; i < 20; i++)
      b.of("whitePlastic").box(
        [-0.04 + (i % 5) * 0.02, 0.052, 0.015 + Math.floor(i / 5) * 0.018],
        [0.0075, 0.003, 0.0065],
        0.0015,
      );
    label(
      b,
      0.075,
      0.03,
      (c, _r, w, h) => {
        fill(c, "#8fb3a0", 0, 0, w, h);
        write(c, "LABEL ALL_", w / 2, h / 2, 10, "#0c2014", "center", "bold monospace", w - 4);
      },
      { at: [0, 0.0505, -0.035], rx: flat, finish: "screenGlass", glow: 1 },
    );
    soft(b.of("whitePlastic"), [0, 0.035, -0.12], 0.018, 0.001, 0.06, 0.001, 0.0003);
    label(
      b,
      0.052,
      0.014,
      (c, _r, w, h) =>
        write(c, text ?? "LABELMAKER", w / 2, h / 2, 9, "#111", "center", "bold monospace", w - 2),
      {
        at: [0, 0.0364, -0.124],
        rx: flat,
        ry: flat,
      },
    );
    // The label has a label.
    soft(b.of("whitePlastic"), [0.042, 0.05, 0.075], 0.03, 0.0008, 0.012, 0.001, 0.0002);
    label(
      b,
      0.028,
      0.01,
      (c, _r, w, h) =>
        write(c, "label", w / 2, h / 2, 7, "#111", "center", "bold monospace", w - 2),
      { at: [0.042, 0.0512, 0.075], rx: flat },
    );
  }),
};
