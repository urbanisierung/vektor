/** The big things of the kitchen corner. */
import type { V3 } from "@vektor/shell";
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
import type { Makers } from "./types";

export const KITCHEN: Makers = {
  kettle: thing(["kettle", "electric kettle", "water boiler"], (b) => {
    turned(
      b.of("blackPlastic"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.085],
        [0.022, 0.082],
        [0.022, 0],
      ],
      32,
    );
    turned(
      b.of("steel"),
      [0, 0.022, 0],
      [
        [0, 0.076],
        [0.02, 0.08],
        [0.15, 0.064],
        [0.19, 0.052],
        [0.195, 0],
      ],
      32,
    );
    turned(
      b.of("blackPlastic"),
      [0, 0.215, 0],
      [
        [0, 0.052],
        [0.012, 0.045],
        [0.018, 0.02],
        [0.032, 0.016],
        [0.034, 0],
      ],
      24,
    );
    b.of("blackPlastic").pipe(
      curve(
        [
          [0.05, 0.2, 0],
          [0.11, 0.22, 0],
          [0.125, 0.14, 0],
          [0.1, 0.06, 0],
          [0.07, 0.05, 0],
        ],
        6,
      ),
      0.012,
      10,
    );
    posed(b.of("steel"), { at: [-0.062, 0.185, 0], rz: 0.9 }, (m) =>
      cyl(m, [0, 0, 0], 0.018, 0.04, 14, 0.002, 0.01),
    );
    ball(b.of("redLight"), [0.082, 0.012, 0.015], 0.004);
  }),
  fridge: thing(["fridge", "refrigerator", "icebox"], (b, { random }) => {
    const body = b.of("beigePlastic");
    soft(body, [0, 0.04, -0.015], 0.62, 1.76, 0.6, 0.03, 0.01);
    soft(body, [0, 0.045, 0.316], 0.615, 1.19, 0.055, 0.025, 0.012);
    soft(body, [0, 1.25, 0.316], 0.615, 0.54, 0.055, 0.025, 0.012);
    for (const [y, h] of [
      [0.85, 0.3],
      [1.29, 0.22],
    ] as const)
      b.of("aluminium").pipe(
        [
          [-0.25, y, 0.344],
          [-0.25, y + 0.015, 0.38],
          [-0.25, y + h - 0.015, 0.38],
          [-0.25, y + h, 0.344],
        ],
        0.012,
        10,
      );
    for (let i = 0; i < 12; i++)
      b.of("darkSteel").box([-0.22 + i * 0.04, 0.025, 0.28], [0.012, 0.018, 0.005]);
    for (const x of [-0.27, 0.27])
      for (const z of [-0.27, 0.22]) cyl(b.of("blackPlastic"), [x, 0, z], 0.022, 0.045, 10);
    const magnets = [
      "redPlastic",
      "blueCeramic",
      "leaf",
      "rubberDuck",
      "pinkIcing",
      "whiteCeramic",
    ] as const;
    magnets.forEach((finish, i) => {
      const at: V3 = [
        -0.12 + (i % 3) * 0.17 + random() * 0.05,
        1.68 - Math.floor(i / 3) * 0.3 - random() * 0.05,
        0.344,
      ];
      posed(b.of(finish), { at, rx: Math.PI / 2, ry: random() }, (m) =>
        i % 2
          ? cyl(m, [0, 0, 0], 0.022, 0.012, 16)
          : soft(m, [0, 0, 0], 0.055, 0.01, 0.035, 0.008, 0.003),
      );
    });
    label(
      b,
      0.2,
      0.12,
      (c, _r, w, h) => {
        fill(c, "#f4f0e2", 0, 0, w, h);
        write(c, "CLEAN OUT ON FRIDAY", w / 2, 25, 17, "#222", "center", "bold sans-serif", w - 12);
        write(c, "(which Friday: TBD)", w / 2, 55, 13, "#444", "center", "italic serif");
        write(c, "- facilities", w - 15, 95, 12, "#444", "right", "italic serif");
      },
      { at: [0.12, 1.15, 0.3445] },
    );
    b.faces.push(
      front("door", [0.03, 0.62, 0.3445], 0.46, 0.9),
      top("top", [0, 1.801, -0.015], 0.56, 0.54),
    );
  }),
  counter: thing(["counter", "kitchen counter", "worktop", "kitchen unit"], (b) => {
    soft(b.of("darkSteel"), [0, 0, -0.02], 2.36, 0.1, 0.52, 0.005, 0.003);
    soft(b.of("whitePlastic"), [0, 0.1, -0.015], 2.38, 0.76, 0.56, 0.006, 0.004);
    for (let i = 0; i < 4; i++) {
      const x = -0.894 + i * 0.596;
      soft(b.of("whitePlastic"), [x, 0.108, 0.272], 0.585, 0.585, 0.02, 0.004, 0.003);
      soft(b.of("whitePlastic"), [x, 0.7, 0.272], 0.585, 0.152, 0.02, 0.004, 0.003);
      for (const y of [0.65, 0.776])
        b.of("aluminium").pipe(
          [
            [x - 0.09, y, 0.282],
            [x - 0.09, y, 0.31],
            [x + 0.09, y, 0.31],
            [x + 0.09, y, 0.282],
          ],
          0.006,
          8,
        );
    }
    soft(b.of("oak"), [0, 0.86, 0], 2.4, 0.04, 0.62, 0.006, 0.004);
    // Sink and tap at the left end.
    soft(b.of("steel"), [-0.8, 0.899, 0.02], 0.5, 0.004, 0.42, 0.04, 0.001);
    soft(b.of("darkSteel"), [-0.8, 0.9015, 0.03], 0.42, 0.002, 0.33, 0.06, 0.0005);
    cyl(b.of("steel"), [-0.8, 0.9, -0.21], 0.025, 0.05, 16);
    b.of("steel").pipe(
      curve(
        [
          [-0.8, 0.94, -0.21],
          [-0.8, 1.14, -0.21],
          [-0.8, 1.19, -0.13],
          [-0.8, 1.14, -0.04],
        ],
        8,
      ),
      0.012,
      10,
    );
    label(
      b,
      0.3,
      0.09,
      (c, _r, w, h) => {
        fill(c, "#fffbe8", 0, 0, w, h);
        write(c, "THE SINK IS NOT", w / 2, 28, 24, "#a01818", "center", "bold sans-serif", w - 16);
        write(c, "A MESSAGE QUEUE", w / 2, 62, 24, "#a01818", "center", "bold sans-serif", w - 16);
      },
      { at: [-0.3, 0.4, 0.2825] },
    );
    b.faces.push(top("top", [0.35, 0.901, 0], 1.6, 0.56));
  }),
  watercooler: thing(["water cooler", "watercooler", "water dispenser"], (b) => {
    soft(b.of("whitePlastic"), [0, 0, 0], 0.32, 0.98, 0.32, 0.04, 0.01);
    soft(b.of("greyPlastic"), [0, 0.66, 0.158], 0.22, 0.24, 0.01, 0.02, 0.003);
    soft(b.of("greyPlastic"), [0, 0.66, 0.185], 0.2, 0.018, 0.06, 0.01, 0.003);
    for (const [x, f] of [
      [-0.05, "blueCeramic"],
      [0.05, "redPlastic"],
    ] as const) {
      soft(b.of(f), [x, 0.84, 0.175], 0.035, 0.045, 0.035, 0.01, 0.004);
      cyl(b.of("greyPlastic"), [x, 0.815, 0.182], 0.008, 0.03, 10);
    }
    turned(
      b.of("greyPlastic"),
      [0, 0.98, 0],
      [
        [0, 0.12],
        [0.04, 0.1],
        [0.04, 0],
      ],
      32,
    );
    turned(
      b.of("blueCeramic"),
      [0, 1.02, 0],
      [
        [0, 0.035],
        [0.05, 0.04],
        [0.08, 0.13],
        [0.16, 0.135],
        [0.17, 0.128],
        [0.18, 0.135],
        [0.27, 0.135],
        [0.28, 0.128],
        [0.29, 0.135],
        [0.37, 0.132],
        [0.4, 0.09],
        [0.405, 0],
      ],
      32,
    );
    // Paper cups in a tube.
    cyl(b.of("aluminium"), [0.195, 0.55, 0.05], 0.042, 0.35, 16);
    turned(
      b.of("paper"),
      [0.195, 0.5, 0.05],
      [
        [0, 0],
        [0, 0.028],
        [0.055, 0.038],
      ],
      16,
    );
    label(
      b,
      0.2,
      0.1,
      (c, _r, w, h) => {
        fill(c, "#fff", 0, 0, w, h);
        write(c, "GOSSIP ENDPOINT", w / 2, 33, 20, "#0b3a75", "center", "bold sans-serif", w - 12);
        write(c, "eventually consistent", w / 2, 68, 14, "#333", "center", "italic serif");
      },
      { at: [0, 0.45, 0.1605] },
    );
  }),
  vendingmachine: thing(["vending machine", "vendingmachine", "snack machine"], (b, { random }) => {
    const red = b.of("redPlastic");
    soft(red, [0, 0.06, -0.06], 0.95, 1.77, 0.68, 0.035, 0.012);
    soft(red, [-0.455, 0.06, 0.31], 0.04, 1.77, 0.08, 0.015, 0.008);
    soft(red, [0.34, 0.06, 0.31], 0.27, 1.77, 0.08, 0.015, 0.008);
    soft(red, [-0.115, 1.6, 0.31], 0.64, 0.23, 0.08, 0.015, 0.008);
    soft(red, [-0.115, 0.06, 0.31], 0.64, 0.4, 0.08, 0.015, 0.008);
    for (const x of [-0.42, 0.42])
      for (const z of [-0.35, 0.28]) cyl(b.of("blackPlastic"), [x, 0, z], 0.03, 0.065, 10);
    soft(b.of("blackPlastic"), [-0.14, 0.18, 0.349], 0.48, 0.15, 0.012, 0.02, 0.004);
    soft(b.of("aluminium"), [-0.14, 0.305, 0.356], 0.46, 0.018, 0.012, 0.006, 0.002);
    // The lit inside: shelves of snacks behind spirals.
    label(
      b,
      0.64,
      1.14,
      (c, _r, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#9fb4c4");
        g.addColorStop(1, "#41505e");
        fill(c, g as unknown as string, 0, 0, w, h);
      },
      { at: [-0.115, 1.03, 0.285], finish: "screenGlass", glow: 1 },
    );
    const snacks: [string, string][] = [
      ["CHIPS\nof wisdom", "#d9a400"],
      ["KUBE\nKRUNCH", "#1f5fd0"],
      ["404 BAR\nnot found", "#6a1b9a"],
      ["RAM\nBITES", "#c62828"],
      ["COLD\nBREW", "#2e7d32"],
      ["SEGFAULT\nsalted", "#ef6c00"],
    ];
    for (let row = 0; row < 4; row++) {
      const y = 0.53 + row * 0.27;
      soft(b.of("aluminium"), [-0.115, y - 0.015, 0.31], 0.64, 0.012, 0.06, 0.002, 0.002);
      for (let i = 0; i < 4; i++) {
        const [x, gone] = [-0.355 + i * 0.16, random() < 0.14];
        const [name, color] = snacks[(row * 3 + i) % snacks.length]!;
        b.of("steel").pipe(
          Array.from({ length: 29 }, (_v, k): V3 => [
            x + Math.sin((k / 14) * TAU) * 0.05,
            y + 0.055 - Math.cos((k / 14) * TAU) * 0.05,
            0.287 + k * 0.0008,
          ]),
          0.0022,
          3,
        );
        if (gone) continue;
        label(
          b,
          0.11,
          0.15,
          (c, _r2, w, h) => {
            fill(c, color, 0, 0, w, h);
            fill(c, "rgba(255,255,255,.35)", 0, 8, w, 6);
            fill(c, "rgba(255,255,255,.35)", 0, h - 14, w, 6);
            name
              .split("\n")
              .forEach((l, k) =>
                write(
                  c,
                  l,
                  w / 2,
                  h * 0.4 + k * 26,
                  k ? 14 : 22,
                  "#fff",
                  "center",
                  "bold sans-serif",
                  w - 10,
                ),
              );
          },
          { at: [x, y + 0.075, 0.31], finish: "whitePlastic", glow: 1 },
        );
        label(
          b,
          0.07,
          0.022,
          (c, _r2, w, h) => {
            fill(c, "#111", 0, 0, w, h);
            write(
              c,
              `${"ABCD"[3 - row]}${i + 1}  1,50`,
              w / 2,
              h / 2,
              13,
              "#ffd060",
              "center",
              "bold monospace",
            );
          },
          { at: [x, y - 0.009, 0.3415] },
        );
      }
    }
    // Keypad and coin slot.
    label(
      b,
      0.17,
      0.08,
      (c, _r, w, h) => {
        fill(c, "#041004", 0, 0, w, h);
        write(c, "EXACT CHANGE", w / 2, 27, 18, "#6dff8a", "center", "bold monospace", w - 10);
        write(c, "OR EXACT PITY", w / 2, 55, 18, "#6dff8a", "center", "bold monospace", w - 10);
      },
      { at: [0.34, 1.38, 0.3505], finish: "screenGlass", glow: 1.5 },
    );
    for (let i = 0; i < 12; i++)
      b.of("aluminium").box(
        [0.295 + (i % 3) * 0.045, 1.256 - Math.floor(i / 3) * 0.045, 0.353],
        [0.0165, 0.0165, 0.005],
        0.003,
      );
    soft(b.of("steel"), [0.34, 0.92, 0.352], 0.06, 0.11, 0.006, 0.01, 0.002);
    b.of("blackPlastic").box([0.34, 0.99, 0.356], [0.004, 0.022, 0.001]);
    label(
      b,
      0.7,
      0.14,
      (c, _r, w, h) => {
        write(
          c,
          "SNACKS AS A SERVICE",
          w / 2,
          h / 2,
          56,
          "#fff4d0",
          "center",
          "bold sans-serif",
          w - 20,
        );
      },
      { at: [-0.06, 1.72, 0.3505], finish: "redPlastic", glow: 1.2 },
    );
  }),
};
