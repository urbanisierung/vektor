/** Places behind the figures, pale enough that the figures stay in front. */
import { ellipse, HUE, type Pen, rrect, smooth } from "./ink";
import { flame } from "./tech";
import type { Place } from "./words";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const WALLS: Record<Place, readonly [string, string]> = {
  kitchen: ["#f6e3b4", "#c9986b"],
  servers: ["#cfd6e6", "#8b93a8"],
  desk: ["#d9e8e4", "#c29b72"],
  meeting: ["#e8e0ef", "#9a8fa8"],
  office: ["#e3ecf2", "#b3a48f"],
  mountain: ["#cbe7f7", "#eef4fa"],
  sea: ["#cbe9f5", "#63aed3"],
  space: ["#262a4c", "#3b3f66"],
  night: ["#333a63", "#48496b"],
  park: ["#d3ecf8", "#a9cd82"],
};

/** Draws the place over the whole box; returns the height of its ground from the top. */
export function scenery(pen: Pen, box: Box, place: Place | undefined, burning: boolean): number {
  const { x, y, width: w, height: h } = box;
  const u = Math.min(w, h) / 100;
  const floor = y + h * 0.84;
  if (!place) {
    pen.flat(ellipse(x + w / 2, floor, w * 0.46, h * 0.07), "rgba(90,70,60,0.14)");
    return floor;
  }
  const [wall, ground] = WALLS[place];
  pen.flat(rrect(x, y, w, h, 0), wall);
  const X = (t: number) => x + w * t;
  const Y = (t: number) => y + h * t;
  const thin = pen.w * 0.55;
  const window = (cx: number, cy: number, sky: string) => {
    pen.form(rrect(cx, cy, 30 * u, 24 * u, u), sky, { flat: true, w: thin });
    pen.line(
      [
        [cx + 15 * u, cy],
        [cx + 15 * u, cy + 24 * u],
      ],
      thin,
    );
    pen.line(
      [
        [cx, cy + 12 * u],
        [cx + 30 * u, cy + 12 * u],
      ],
      thin,
    );
  };
  if (place === "mountain") {
    for (const [cx, top, half] of [
      [0.2, 0.28, 0.34],
      [0.78, 0.4, 0.32],
      [0.5, 0.56, 0.5],
    ] as const) {
      pen.form(
        [
          [X(cx - half), floor],
          [X(cx), Y(top)],
          [X(cx + half), floor],
        ],
        "#a9b3c9",
        { flat: true, w: thin },
      );
      pen.form(
        [
          [X(cx - half * 0.22), Y(top + (0.84 - top) * 0.22)],
          [X(cx), Y(top)],
          [X(cx + half * 0.22), Y(top + (0.84 - top) * 0.22)],
        ],
        "#fffdf6",
        { flat: true, w: thin },
      );
    }
  }
  if (place === "space" || place === "night") {
    for (let i = 0; i < 40; i++)
      pen.dot(X(pen.random()), Y(pen.random() * 0.75), u * (0.3 + pen.random() * 0.8), "#f6e7a6");
    if (place === "space") {
      pen.form(ellipse(X(0.82), Y(0.2), 10 * u), HUE.violet);
      pen.line(ellipse(X(0.82), Y(0.2), 18 * u, 4 * u), thin, "#f6e7a6", true);
    } else pen.dot(X(0.84), Y(0.16), 9 * u, "#f6e7a6");
  }
  if (place === "park") {
    for (const t of [0.08, 0.9]) {
      pen.form(rrect(X(t) - 2 * u, floor - 24 * u, 4 * u, 25 * u, u), HUE.brown, {
        flat: true,
        w: thin,
      });
      pen.form(ellipse(X(t), floor - 28 * u, 11 * u, 13 * u), "#86b86a", { w: thin });
    }
    pen.dot(X(0.78), Y(0.15), 7 * u, HUE.yellow);
  }
  if (place === "servers")
    for (let t = 0.02; t < 0.95; t += 0.16) {
      pen.form(rrect(X(t), Y(0.2), w * 0.12, h * 0.64, u), "#aab3c9", { flat: true, w: thin });
      for (let k = 0.26; k < 0.8; k += 0.07) {
        pen.dot(X(t + 0.025), Y(k), u, pen.random() < (burning ? 0.7 : 0.15) ? HUE.red : "#4fbf7a");
        pen.line(
          [
            [X(t + 0.055), Y(k)],
            [X(t + 0.1), Y(k)],
          ],
          thin,
          "#7d86a0",
        );
      }
    }
  if (place === "kitchen") {
    for (let t = 0; t < 1; t += 0.1)
      pen.line(
        [
          [X(t), Y(0.45)],
          [X(t), floor],
        ],
        thin * 0.6,
        "#d8bd87",
      );
    for (let t = 0.45; t < 0.84; t += 0.1)
      pen.line(
        [
          [x, Y(t)],
          [x + w, Y(t)],
        ],
        thin * 0.6,
        "#d8bd87",
      );
    window(X(0.08), Y(0.1), "#bfe3f2");
    pen.form(rrect(X(0.6), Y(0.14), w * 0.34, 4 * u, u), HUE.brown, { flat: true, w: thin });
    for (const [t, tone] of [
      [0.63, HUE.red],
      [0.73, HUE.teal],
      [0.83, HUE.yellow],
    ] as const)
      pen.form(rrect(X(t), Y(0.14) - 10 * u, 7 * u, 10 * u, 2 * u), tone, { flat: true, w: thin });
  }
  if (place === "desk" || place === "office") {
    window(X(0.07), Y(0.1), "#bfe3f2");
    pen.form(rrect(X(0.74), Y(0.12), 18 * u, 22 * u, u), "#fffdf6", { flat: true, w: thin });
    pen.text("HUSTLE?", X(0.74) + 9 * u, Y(0.12) + 13 * u, 4 * u, { width: 15 * u });
  }
  if (place === "meeting") {
    pen.form(rrect(X(0.22), Y(0.08), w * 0.56, h * 0.3, u), "#fffdf6", { flat: true, w: thin });
    pen.line(
      smooth(
        [
          [X(0.28), Y(0.3)],
          [X(0.4), Y(0.2)],
          [X(0.5), Y(0.28)],
          [X(0.7), Y(0.13)],
        ],
        false,
      ),
      thin,
      HUE.red,
    );
    pen.text("Q4 SYNERGY", X(0.42), Y(0.14), 5 * u);
  }
  pen.flat(rrect(x, floor, w, y + h - floor, 0), ground);
  if (place === "sea")
    for (let t = 0.86; t < 1; t += 0.05)
      for (let s = 0.04; s < 0.95; s += 0.14)
        pen.line(
          smooth(
            [
              [X(s), Y(t)],
              [X(s + 0.03), Y(t - 0.014)],
              [X(s + 0.06), Y(t)],
            ],
            false,
          ),
          thin,
          "#fffdf6",
        );
  pen.line(
    [
      [x, floor],
      [x + w, floor],
    ],
    thin,
  );
  if (burning)
    for (const [t, k] of [
      [0.05, 1.2],
      [0.18, 0.7],
      [0.86, 0.9],
      [0.96, 1.4],
    ] as const)
      flame(pen, X(t), floor + 3 * u, 17 * u * k, 40 * u * k);
  return floor;
}
