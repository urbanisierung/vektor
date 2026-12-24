/** Paper and the things that hold, staple and lose it. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import type { Random } from "../types";
import {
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
  tint,
  top,
  turned,
  write,
  type Paint,
} from "./kit";
import type { Makers } from "./types";

const flat = -Math.PI / 2;

/** Lines of small print, unreadable as all the small print is. */
const printed: Paint = (c, random, w, h) => {
  fill(c, "#f3f1ea", 0, 0, w, h);
  fill(c, "#222", 20, 22, w * 0.55, 6);
  for (let y = 42; y < h - 20; y += 9)
    for (let x = 20; x < w - 30;) {
      const word = 6 + random() * 18;
      fill(c, "#777", x, y, Math.min(word, w - 20 - x), 2.6);
      x += word + 4;
    }
};

const COVERS = [
  "#7a1f1f",
  "#1f3f6b",
  "#2f5d3a",
  "#c98b1b",
  "#4a2d5e",
  "#d8d2c0",
  "#222222",
  "#0f6e74",
];

/** A book standing on its foot, spine to the front. */
function book(b: Build, x: number, title: string, color: string, random: Random, lean = 0): number {
  const [w, h, d] = [0.022 + random() * 0.02, 0.2 + random() * 0.045, 0.15 + random() * 0.02];
  const pose = { at: [x + w / 2 + Math.sin(Math.max(0, lean)) * h, 0, 0] as V3, rz: lean };
  tint(b, color, (m) =>
    posed(m, pose, (p) => {
      for (const s of [-1, 1])
        p.box([(s * (w - 0.003)) / 2, h / 2, 0], [0.0015, h / 2, d / 2], 0.0006);
      p.box([0, h / 2, d / 2 - 0.002], [w / 2 - 0.0005, h / 2, 0.002], 0.0012);
    }),
  );
  posed(b.of("paper"), pose, (p) =>
    p.box([0, h / 2, -0.002], [w / 2 - 0.003, h / 2 - 0.004, d / 2 - 0.004]),
  );
  const move = posedPoint(pose);
  label(
    b,
    h - 0.02,
    w - 0.005,
    (c, _r, lw, lh) => {
      const dark = color !== "#d8d2c0";
      fill(c, color, 0, 0, lw, lh);
      write(
        c,
        title,
        lw / 2,
        lh / 2,
        lh * 0.62,
        dark ? "#f5ecd4" : "#1a1a1a",
        "center",
        "bold serif",
        lw - 14,
      );
      for (const at of [3, lw - 5]) fill(c, "#d9b45a", at, 0, 2, lh);
    },
    { at: move([0, h / 2, d / 2 + 0.0004]), rz: lean - Math.PI / 2, finish: "paper" },
  );
  return w;
}
const posedPoint =
  ({ at, rz }: { at: V3; rz: number }) =>
  ([x, y, z]: V3): V3 => [
    at[0] + Math.cos(rz) * x - Math.sin(rz) * y,
    at[1] + Math.sin(rz) * x + Math.cos(rz) * y,
    at[2] + z,
  ];

export const OFFICE: Makers = {
  book: thing(
    ["book", "manual", "handbook"],
    (b, { text, random }) =>
      void book(b, 0, text ?? "YAML: THE GOOD PART", COVERS[Math.floor(random() * 8)]!, random),
    { sample: { text: "SRE FOR DUMMIES" } },
  ),
  bookrow: thing(["books", "book row", "bookrow", "row of books"], (b, { text, random }) => {
    const titles = (
      text ??
      "Kube|YAML in Anger|Git Blame: A Memoir|DNS. It Was DNS|The Art of Rebooting|Toast Internals|Regex Healing|Meetings That Were Emails|cron & Punishment|Scaling to One User|TODO|Sleep"
    ).split("|");
    let x = 0;
    titles.slice(0, 12).forEach((title, i) => {
      const lean = i >= titles.length - 2 || i === 11 ? 0.22 : 0;
      x +=
        book(b, x + (lean ? 0.004 : 0), title, COVERS[(i * 3 + 1) % 8]!, random, lean) +
        0.0015 +
        (lean ? 0.004 : 0);
    });
  }),
  binder: thing(["binder", "folder", "ring binder", "documentation"], (b, { text }) => {
    soft(b.of("blackPlastic"), [0, 0, 0], 0.075, 0.315, 0.285, 0.006, 0.003);
    soft(b.of("paper"), [0, 0.318 - 0.012, -0.01], 0.055, 0.008, 0.25, 0.002, 0.001);
    posed(b.of("steel"), { at: [0, 0.055, 0.1435], rx: Math.PI / 2 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [0, 0.015],
          [0.003, 0.015],
          [0.003, 0.01],
          [0.001, 0.009],
        ],
        20,
      ),
    );
    label(
      b,
      0.055,
      0.19,
      (c, _r, w, h) => {
        fill(c, "#f4f0e0", 0, 0, w, h);
        c.translate(w / 2, h / 2);
        c.rotate(-Math.PI / 2);
        (text ?? "RUNBOOK|(outdated)")
          .split("|")
          .forEach((l, i) =>
            write(c, l, 0, -9 + i * 20, i ? 12 : 20, "#111", "center", "bold sans-serif", h - 10),
          );
      },
      { at: [0, 0.19, 0.1429] },
    );
  }),
  paperstack: thing(
    ["paper stack", "stack of paper", "papers", "documents", "printouts"],
    (b, { random }) => {
      for (let i = 0; i < 9; i++)
        posed(
          b.of("paper"),
          {
            at: [(random() - 0.5) * 0.012, i * 0.0085, (random() - 0.5) * 0.012],
            ry: (random() - 0.5) * 0.14,
          },
          (m) => m.box([0, 0.004, 0], [0.105, 0.004, 0.1485], 0.0008),
        );
      label(b, 0.21, 0.297, printed, { at: [0, 0.0773, 0], rx: flat, ry: 0.08 });
      b.faces.push(top("top", [0, 0.0775, 0], 0.2, 0.28));
    },
  ),
  stapler: thing(["stapler"], (b) => {
    soft(b.of("blackPlastic"), [0, 0, 0], 0.045, 0.014, 0.165, 0.018, 0.003);
    b.of("steel").box([0, 0.0155, 0.055], [0.009, 0.0015, 0.015], 0.001);
    b.of("steel").box([0, 0.026, -0.004], [0.011, 0.006, 0.07], 0.002);
    posed(b.of("redPlastic"), { at: [0, 0.03, -0.066], rx: -0.09 }, (m) =>
      loft(
        m,
        [0, 0, 0.072],
        [
          [0, 0.02, 0.085, 0.012],
          [0.016, 0.022, 0.087, 0.016],
          [0.028, 0.015, 0.072, 0.014],
        ],
        4,
      ),
    );
    for (const x of [-0.024, 0.024])
      b.of("steel").pipe(
        [
          [x * 0.85, 0.028, -0.062],
          [x, 0.028, -0.062],
        ],
        0.006,
        10,
      );
  }),
  papershredder: thing(["paper shredder", "shredder"], (b, { random }) => {
    soft(b.of("greyPlastic"), [0, 0.02, 0], 0.36, 0.4, 0.26, 0.03, 0.008);
    soft(b.of("screenGlass"), [0, 0.1, 0.131], 0.09, 0.26, 0.004, 0.012, 0.001);
    soft(b.of("blackPlastic"), [0, 0.42, 0], 0.38, 0.12, 0.28, 0.035, 0.01);
    soft(b.of("darkSteel"), [0, 0.54, 0.01], 0.25, 0.002, 0.012, 0.004, 0.0005);
    for (const x of [-0.15, 0.15])
      for (const z of [-0.1, 0.1]) cyl(b.of("blackPlastic"), [x, 0, z], 0.018, 0.025, 10);
    b.of("paper").box([-0.01, 0.6, 0.01], [0.09, 0.065, 0.0005]);
    for (let i = 0; i < 40; i++) {
      const [x, y] = [(random() - 0.5) * 0.07, 0.11 + random() * 0.1];
      b.of("paper").pipe(
        [
          [x, y, 0.134],
          [x + (random() - 0.5) * 0.03, y - 0.03, 0.134],
        ],
        0.0012,
        3,
      );
    }
    label(
      b,
      0.16,
      0.035,
      (c, _r, w, h) =>
        write(c, "GDPR-inator", w / 2, h / 2, 20, "#eee", "center", "bold sans-serif"),
      {
        at: [0, 0.48, 0.1405],
        finish: "blackPlastic",
      },
    );
  }),
  box: thing(["box", "cardboard box", "carton", "package", "parcel"], (b, { text }) => {
    const m = b.of("cardboard");
    soft(m, [0, 0, 0], 0.42, 0.28, 0.3, 0.006, 0.004);
    for (const s of [-1, 1])
      posed(m, { at: [0, 0.2805, s * 0.076], rx: s * 0.012 }, (p) =>
        p.box([0, 0, 0], [0.208, 0.0012, 0.073], 0.0006),
      );
    soft(b.of("tape"), [0, 0.282, 0], 0.425, 0.0012, 0.05, 0.001, 0.0003);
    for (const x of [-0.2115, 0.2115]) b.of("tape").box([x, 0.23, 0], [0.0006, 0.052, 0.025]);
    label(
      b,
      0.24,
      0.13,
      (c, random, w, h) => {
        fill(c, "#f5f2e8", 0, 0, w, h);
        (text ?? "MISC CABLES\ndo not open")
          .split("\n")
          .forEach((l, i) =>
            write(
              c,
              l,
              w / 2,
              32 + i * 32,
              i ? 17 : 27,
              "#141414",
              "center",
              "bold sans-serif",
              w - 14,
            ),
          );
        for (let x = 30; x < w - 30; x += 2 + random() * 4)
          fill(c, "#111", x, h - 34, 1 + random() * 2, 22);
      },
      { at: [0, 0.14, 0.1505] },
    );
    b.faces.push(
      front("front", [0, 0.14, 0.151], 0.38, 0.24),
      top("top", [0, 0.284, 0], 0.38, 0.27),
    );
  }),
  badge: thing(
    ["badge", "lanyard", "id card", "access card", "keycard"],
    (b, { text }) => {
      soft(b.of("whitePlastic"), [0, 0, 0], 0.058, 0.002, 0.09, 0.006, 0.0006);
      label(
        b,
        0.052,
        0.074,
        (c, _r, w, h) => {
          fill(c, "#fff", 0, 0, w, h);
          fill(c, "#d9531e", 0, 0, w, 13);
          write(c, "HYPERLOAF", w / 2, 7, 7.5, "#fff");
          fill(c, "#c9d3df", 12, 17, 28, 28);
          fill(c, "#6b7a8d", 19, 33, 14, 12);
          dot(c, "#6b7a8d", 26, 27, 7);
          write(c, text ?? "NEW HIRE", w / 2, 54, 8, "#111", "center", "bold sans-serif", w - 4);
          write(c, "access: mostly not", w / 2, 65, 4.5, "#666", "center", "sans-serif");
        },
        { at: [0, 0.0024, 0.005], rx: flat, finish: "whitePlastic" },
      );
      b.of("steel").box([0, 0.003, -0.048], [0.006, 0.002, 0.008], 0.001);
      tint(b, "#d9531e", (m) =>
        m.pipe(
          curve(
            [
              [0, 0.003, -0.054],
              [-0.05, 0.003, -0.085],
              [-0.07, 0.003, -0.17],
              [0, 0.003, -0.21],
              [0.07, 0.003, -0.16],
              [0.04, 0.003, -0.085],
              [0, 0.003, -0.054],
            ],
            8,
          ),
          0.003,
          5,
        ),
      );
    },
    { sample: { text: "ROBIN (SRE)" } },
  ),
  umbrella: thing(["umbrella"], (b) => {
    const cloth = b.of("redFabric");
    // Furled: folds around the stick.
    cloth.grid(
      [
        [0.12, 0.008],
        [0.2, 0.03],
        [0.42, 0.045],
        [0.62, 0.034],
        [0.72, 0.012],
      ].map(([y, r]) =>
        Array.from({ length: 24 }, (_v, i): V3 => {
          const a = (i / 24) * Math.PI * 2;
          const d = r! * (i % 3 === 0 ? 1.25 : 0.8);
          return [Math.sin(a) * d, y!, Math.cos(a) * d];
        }),
      ),
      true,
    );
    cyl(b.of("steel"), [0, 0, 0], 0.004, 0.13, 8);
    cyl(b.of("steel"), [0, 0.71, 0], 0.005, 0.08, 8);
    b.of("darkWood").pipe(
      curve(
        [
          [0, 0.78, 0],
          [0, 0.86, 0],
          [0.025, 0.9, 0],
          [0.06, 0.89, 0],
          [0.07, 0.85, 0],
        ],
        7,
      ),
      0.012,
      10,
    );
    b.of("blackPlastic").lathe(
      [
        [0.39, 0.047],
        [0.415, 0.047],
      ],
      24,
      [0, 0, 0],
      "y",
    );
  }),
  trashbin: thing(["trash bin", "bin", "wastebasket", "trash", "waste paper"], (b, { random }) => {
    turned(
      b.of("darkSteel"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.11],
        [0.3, 0.14],
        [0.308, 0.145],
        [0.308, 0.136],
        [0.3, 0.134],
        [0.012, 0.106],
        [0.012, 0],
      ],
      28,
    );
    const wad = (at: V3, r: number): void => {
      const rows = Array.from({ length: 6 }, (_v, j) => {
        const lat = (j / 5 - 0.5) * Math.PI;
        return Array.from({ length: 8 }, (_k, i): V3 => {
          const a = (i / 8) * Math.PI * 2;
          const d =
            j === 0 || j === 5
              ? r
              : r * (0.75 + 0.45 * Math.abs(Math.sin(i * 7.3 + j * 3.1 + at[0] * 900)));
          return [
            at[0] + Math.sin(a) * Math.cos(lat) * d,
            at[1] + Math.sin(lat) * d,
            at[2] + Math.cos(a) * Math.cos(lat) * d,
          ];
        });
      });
      b.of("paper").grid(rows, true);
    };
    for (let i = 0; i < 14; i++)
      wad([(random() - 0.5) * 0.14, 0.2 + i * 0.01, (random() - 0.5) * 0.14], 0.042);
    // The throws that missed.
    wad([0.19, 0.034, 0.08], 0.036);
    wad([0.14, 0.03, 0.17], 0.032);
  }),
};
