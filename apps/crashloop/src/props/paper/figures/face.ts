/** Faces and hands. Every creature and thing that has feelings gets them here. */
import { ellipse, INK, PAPER_WHITE, type Pen, type Pt, smooth } from "./ink";

export const MOODS = [
  "happy",
  "calm",
  "panicking",
  "smug",
  "sleeping",
  "crying",
  "angry",
  "sunglasses",
  "sad",
  "surprised",
  "worried",
  "neutral",
  "dead",
] as const;
export type Mood = (typeof MOODS)[number];

/** Eyes, brows and mouth around (x, y); `s` is the distance between the eyes; `look` -1..1. */
export function face(pen: Pen, x: number, y: number, s: number, mood: Mood, look = 0): void {
  const r = s * 0.42;
  const eyes = [x - s / 2, x + s / 2];
  const w = Math.min(pen.w * 0.85, s * 0.13);
  const curve = (p: Pt[], width = w) => pen.line(smooth(p, false), width);
  const mouthY = y + s * 0.85;
  if (mood === "sunglasses") {
    for (const ex of eyes) {
      const lens: Pt[] = [
        [ex - r * 1.15, y - r * 0.8],
        [ex + r * 1.15, y - r * 0.8],
        [ex + r * 0.85, y + r * 0.75],
        [ex - r * 0.85, y + r * 0.75],
      ];
      pen.form(lens, "#23222c", { flat: true, w });
      pen.line(
        [
          [ex - r * 0.6, y + r * 0.2],
          [ex - r * 0.05, y - r * 0.45],
        ],
        w * 0.8,
        "#8fd0e8",
      );
    }
    curve([
      [x - s * 0.15, y - r * 0.6],
      [x + s * 0.15, y - r * 0.6],
    ]);
  } else {
    eyes.forEach((ex, i) => {
      const inner = i === 0 ? 1 : -1;
      if (mood === "sleeping" || mood === "calm") {
        const bend = mood === "calm" ? -0.55 : 0.55;
        curve([
          [ex - r * 0.8, y],
          [ex, y + r * bend],
          [ex + r * 0.8, y],
        ]);
        return;
      }
      if (mood === "dead") {
        for (const d of [1, -1])
          curve([
            [ex - r * 0.6, y - r * 0.6 * d],
            [ex + r * 0.6, y + r * 0.6 * d],
          ]);
        return;
      }
      if (mood === "crying") {
        curve([
          [ex - r * 0.8 * inner, y - r * 0.5],
          [ex + r * 0.5 * inner, y],
          [ex - r * 0.8 * inner, y + r * 0.45],
        ]);
        const tear: Pt[] = smooth([
          [ex, y + r * 0.6],
          [ex - inner * r * 0.9, y + r * 1.9],
          [ex - inner * r * 1.1, y + r * 3],
          [ex - inner * r * 0.2, y + r * 2.5],
        ]);
        pen.form(tear, "#7cc4ef", { w: w * 0.6 });
        return;
      }
      const wide = mood === "panicking" || mood === "surprised";
      const big = wide ? 1.25 : 1;
      const eye = ellipse(ex, y, r * big, r * big * 1.1);
      pen.flat(eye, PAPER_WHITE);
      const pupil = r * (wide ? 0.26 : mood === "angry" ? 0.36 : 0.46);
      const [px, py] = [ex + look * r * 0.45 + (wide ? 0 : inner * r * 0.1), y + r * 0.12];
      pen.dot(px, py, pupil);
      pen.dot(px - pupil * 0.35, py - pupil * 0.4, pupil * 0.34, PAPER_WHITE);
      if (mood === "smug") {
        const lid = ellipse(ex, y, r * 1.02, r * 1.13, 0.5, 1);
        pen.flat(lid, "rgba(40,20,50,0.35)");
        pen.line(
          [
            [ex - r, y],
            [ex + r, y],
          ],
          w,
        );
      }
      pen.line(eye, w * 0.8, INK, true);
    });
  }
  const brow = (tiltIn: number, lift: number) =>
    eyes.forEach((ex, i) => {
      const inner = i === 0 ? 1 : -1;
      curve(
        [
          [ex - inner * r, y - r * lift + tiltIn * r * -0.3],
          [ex + inner * r * 0.8, y - r * lift + tiltIn * r * 0.45],
        ],
        w * 1.25,
      );
    });
  if (mood === "angry") brow(1.2, 1.35);
  if (mood === "panicking") brow(-1.3, 2);
  if (mood === "sad" || mood === "worried" || mood === "crying") brow(-1, 1.6);
  if (mood === "surprised") brow(0, 2.1);
  if (mood === "smug") {
    brow(0.3, 1.5);
  }

  const open = (p: Pt[], tongue = true) => {
    const mouth = smooth(p);
    pen.flat(mouth, "#5a1f2e");
    if (tongue)
      pen.dot(x + s * 0.05, Math.max(...p.map((q) => q[1])) - s * 0.14, s * 0.13, "#e8737c");
    pen.line(mouth, w, INK, true);
  };
  const half = s * 0.42;
  if (mood === "happy")
    open([
      [x - half, mouthY - s * 0.16],
      [x, mouthY - s * 0.08],
      [x + half, mouthY - s * 0.16],
      [x + half * 0.55, mouthY + s * 0.24],
      [x - half * 0.55, mouthY + s * 0.24],
    ]);
  else if (mood === "panicking")
    open([
      [x - half, mouthY],
      [x - half * 0.4, mouthY - s * 0.2],
      [x + half * 0.4, mouthY - s * 0.1],
      [x + half, mouthY - s * 0.14],
      [x + half * 0.7, mouthY + s * 0.42],
      [x - half * 0.6, mouthY + s * 0.36],
    ]);
  else if (mood === "surprised")
    open(
      ellipse(x, mouthY + s * 0.1, s * 0.18, s * 0.26).filter((_, i) => i % 8 === 0),
      false,
    );
  else if (mood === "smug")
    curve([
      [x - half * 0.8, mouthY + s * 0.05],
      [x + half * 0.2, mouthY + s * 0.14],
      [x + half, mouthY - s * 0.18],
    ]);
  else if (mood === "sunglasses" || mood === "calm" || mood === "neutral")
    curve([
      [x - half * 0.75, mouthY - s * 0.05],
      [x, mouthY + (mood === "neutral" ? -s * 0.03 : s * 0.14)],
      [x + half * 0.75, mouthY - s * 0.08],
    ]);
  else if (mood === "sleeping")
    open(
      ellipse(x + s * 0.1, mouthY, s * 0.12, s * 0.1).filter((_, i) => i % 8 === 0),
      false,
    );
  else if (mood === "worried")
    curve([
      [x - half * 0.8, mouthY + s * 0.08],
      [x - half * 0.3, mouthY - s * 0.04],
      [x + half * 0.2, mouthY + s * 0.08],
      [x + half * 0.8, mouthY - s * 0.02],
    ]);
  else
    curve([
      [x - half * 0.7, mouthY + s * 0.12],
      [x, mouthY - s * 0.08],
      [x + half * 0.7, mouthY + s * 0.12],
    ]);
  if (mood === "panicking" || mood === "worried")
    for (const [dx, dy] of [
      [-1.45, -0.5],
      [1.5, -0.8],
    ] as const) {
      const [a, b] = [x + dx * s, y + dy * s];
      pen.form(
        smooth([
          [a, b - s * 0.35],
          [a + s * 0.18, b + s * 0.05],
          [a, b + s * 0.2],
          [a - s * 0.18, b + s * 0.05],
        ]),
        "#8fd0f2",
        { w: w * 0.6 },
      );
    }
}

/** A mitten with a thumb; `point` stretches a finger towards the angle (turns, 0 = right). */
export function hand(
  pen: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  point?: number,
): void {
  if (point !== undefined) {
    const a = point * Math.PI * 2;
    pen.limb(
      [
        [x, y],
        [x + Math.cos(a) * r * 2.1, y + Math.sin(a) * r * 2.1],
      ],
      r * 0.65,
      color,
    );
  }
  pen.form(ellipse(x, y, r), color, { shade: r * 0.3 });
  pen.line(
    smooth(
      [
        [x - r * 0.5, y - r * 0.1],
        [x - r * 0.1, y + r * 0.35],
        [x + r * 0.35, y + r * 0.2],
      ],
      false,
    ),
    pen.w * 0.55,
  );
}
