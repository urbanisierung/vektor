/** Mugs and what goes with them. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import { Build } from "../shapes";
import type { Drawing, Sheet } from "../types";
import { band, curve, done, drawing, turned, write } from "./kit";
import type { Makers } from "./types";

const [R, H] = [0.041, 0.095];

/** A mug with a thick wall, coffee in it and a handle at +X. */
function mug(b: Build, finish: Finish, at: V3, yaw = 0, coffee = true): void {
  const m = new Mesher();
  turned(
    m,
    [0, 0, 0],
    [
      [0.004, 0],
      [0.004, R - 0.012],
      [0, R - 0.01],
      [0, R - 0.004],
      [0.004, R],
      [H - 0.002, R],
      [H, R - 0.0012],
      [H, R - 0.0032],
      [H - 0.002, R - 0.0045],
      [0.011, R - 0.0048],
      [0.008, R - 0.01],
      [0.008, 0],
    ],
    32,
  );
  const handle: V3[] = [
    [R - 0.002, 0.075, 0],
    [R + 0.016, 0.078, 0],
    [R + 0.027, 0.062, 0],
    [R + 0.025, 0.038, 0],
    [R + 0.012, 0.024, 0],
    [R - 0.002, 0.022, 0],
  ];
  m.pipe(curve(handle, 4), 0.0058, 9);
  b.of(finish).append(m, { at, yaw });
  if (coffee)
    turned(
      b.of("coffee"),
      at,
      [
        [0.078, R - 0.004],
        [0.0785, 0],
      ],
      32,
    );
}

let axis: V3 | undefined;
/** Wraps a 240 x 85 mm drawing around the model "mug", its middle at the front. */
export function mugSheet(print: Drawing): Sheet {
  axis ??= DRINKS["mug"]!.make({ random: () => 0.5 }).faces![0]!.at;
  return {
    mesh: band(R + 0.0004, 0.006, 0.085, 0.24 / (R + 0.0004), axis[0], 48),
    drawing: print,
    finish: "whiteCeramic",
  };
}

const slogan = (text: string): Drawing =>
  drawing(0.24, 0.085, (c, _r, w, h) => {
    const lines = text.split("\n");
    lines.forEach((l, i) =>
      write(
        c,
        l,
        w / 2,
        h / 2 + (i - (lines.length - 1) / 2) * 15,
        10,
        "#1d2a55",
        "center",
        "bold sans-serif",
        70,
      ),
    );
  });

export const DRINKS: Makers = {
  mug: {
    words: ["mug", "cup", "coffee mug", "coffee cup", "coffee"],
    sample: { text: "IT WORKS ON\nMY CLUSTER" },
    make: ({ text }) => {
      const b = new Build();
      mug(b, "whiteCeramic", [0, 0, 0]);
      b.faces.push({
        name: "print",
        at: [0, H / 2, R],
        u: [1, 0, 0],
        v: [0, 1, 0],
        width: 0.06,
        height: 0.07,
      });
      const model = done(b);
      if (!text) return model;
      const x = model.faces![0]!.at[0];
      model.sheets.push({
        mesh: band(R + 0.0004, 0.006, 0.085, 0.24 / (R + 0.0004), x, 48),
        drawing: slogan(text),
        finish: "whiteCeramic",
      });
      return model;
    },
  },
  mugstack: {
    words: ["mug stack", "mugs", "dirty mugs", "cups"],
    make: ({ random }) => {
      const b = new Build();
      mug(b, "whiteCeramic", [0, 0, 0], 0.4, false);
      mug(b, "blueCeramic", [0.004, H, 0.002], 2.5, false);
      mug(b, "redCeramic", [-0.003, H * 2, 0], -0.6 + random() * 0.4, true);
      mug(b, "blueCeramic", [0.105, 0, 0.02], -1.2);
      return done(b);
    },
  },
  teapot: {
    words: ["teapot", "tea pot", "tea"],
    make: () => {
      const b = new Build();
      const pot = b.of("blueCeramic");
      turned(
        pot,
        [0, 0, 0],
        [
          [0, 0],
          [0, 0.045],
          [0.008, 0.052],
          [0.03, 0.072],
          [0.06, 0.077],
          [0.09, 0.066],
          [0.11, 0.045],
          [0.114, 0.038],
          [0.118, 0.04],
          [0.13, 0.026],
          [0.137, 0.008],
          [0.137, 0],
        ],
        32,
      );
      turned(
        pot,
        [0, 0.136, 0],
        [
          [0, 0.006],
          [0.006, 0.006],
          [0.014, 0.012],
          [0.024, 0.008],
          [0.027, 0],
        ],
        16,
      );
      pot.pipe(
        curve(
          [
            [0.065, 0.04, 0],
            [0.105, 0.055, 0],
            [0.115, 0.095, 0],
            [0.138, 0.118, 0],
          ],
          5,
        ),
        0.01,
        10,
      );
      pot.pipe(
        curve(
          [
            [-0.062, 0.095, 0],
            [-0.108, 0.1, 0],
            [-0.12, 0.06, 0],
            [-0.07, 0.035, 0],
          ],
          6,
        ),
        0.007,
        10,
      );
      return done(b);
    },
  },
  waterbottle: {
    words: ["water bottle", "bottle", "flask"],
    make: () => {
      const b = new Build();
      turned(
        b.of("aluminium"),
        [0, 0, 0],
        [
          [0, 0],
          [0, 0.032],
          [0.005, 0.036],
          [0.19, 0.036],
          [0.21, 0.022],
          [0.222, 0.018],
          [0.222, 0],
        ],
        28,
      );
      turned(
        b.of("blackPlastic"),
        [0, 0.222, 0],
        [
          [0, 0.02],
          [0.028, 0.02],
          [0.032, 0.016],
          [0.032, 0],
        ],
        20,
      );
      b.of("blackPlastic").pipe(
        curve(
          [
            [0, 0.25, -0.012],
            [0, 0.272, 0],
            [0, 0.25, 0.012],
          ],
          6,
        ),
        0.0035,
        8,
      );
      b.of("redPlastic").lathe(
        [
          [0.07, 0.0364],
          [0.13, 0.0364],
        ],
        28,
        [0, 0, 0],
        "y",
      );
      return done(b);
    },
  },
};
