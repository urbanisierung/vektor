/** Twelve sponsors, all invented: a name, three colours, a mark and a claim. */

export type Ctx = OffscreenCanvasRenderingContext2D;
export interface Brand {
  name: string;
  claim: string;
  back: string;
  ink: string;
  accent: string;
  /** One panel, `w` by `h` texels; `t` is seconds, for what may move. */
  draw(ctx: Ctx, x: number, y: number, w: number, h: number, t: number): void;
}

/** A simple sign in a square of side 2r around (x, y). */
type Mark = (ctx: Ctx, x: number, y: number, r: number) => void;

const poly = (ctx: Ctx, points: readonly (readonly [number, number])[]): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
};
const disc = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};
const ring = (ctx: Ctx, x: number, y: number, r: number, from = 0, to = Math.PI * 2): void => {
  ctx.lineWidth = r * 0.3;
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.stroke();
};

const MARKS = {
  signal: (c, x, y, r) => {
    disc(c, x - r * 0.6, y + r * 0.6, r * 0.25);
    for (const k of [0.75, 1.35]) ring(c, x - r * 0.6, y + r * 0.6, r * k, -Math.PI / 2, 0);
  },
  wing: (c, x, y, r) => {
    for (let i = 0; i < 3; i++) {
      const d = i * r * 0.45;
      poly(c, [
        [x - r + d * 0.6, y - r * 0.7 + d],
        [x + r, y - r * 0.7 + d],
        [x + r * 0.55 - d * 0.4, y - r * 0.4 + d],
        [x - r * 0.6 + d * 0.6, y - r * 0.4 + d],
      ]);
    }
  },
  grain: (c, x, y, r) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      disc(c, x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65, r * 0.27);
    }
    disc(c, x, y, r * 0.3);
  },
  vane: (c, x, y, r) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      poly(c, [
        [x, y],
        [x + Math.cos(a) * r, y + Math.sin(a) * r],
        [x + Math.cos(a + 0.7) * r * 0.55, y + Math.sin(a + 0.7) * r * 0.55],
      ]);
    }
  },
  finch: (c, x, y, r) => {
    disc(c, x - r * 0.1, y + r * 0.1, r * 0.65);
    disc(c, x + r * 0.45, y - r * 0.4, r * 0.34);
    poly(c, [
      [x + r * 0.7, y - r * 0.55],
      [x + r, y - r * 0.35],
      [x + r * 0.7, y - r * 0.25],
    ]);
    poly(c, [
      [x - r * 0.5, y],
      [x - r, y + r * 0.75],
      [x - r * 0.2, y + r * 0.55],
    ]);
  },
  hex: (c, x, y, r) => {
    const six = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
    });
    poly(c, six);
    c.fillStyle = "#00000066";
    disc(c, x, y, r * 0.4);
  },
  bolt: (c, x, y, r) =>
    poly(c, [
      [x + r * 0.3, y - r],
      [x - r * 0.65, y + r * 0.15],
      [x - r * 0.05, y + r * 0.15],
      [x - r * 0.3, y + r],
      [x + r * 0.65, y - r * 0.2],
      [x + r * 0.05, y - r * 0.2],
    ]),
  rings: (c, x, y, r) => {
    ring(c, x, y, r * 0.82);
    ring(c, x, y, r * 0.34);
  },
  pot: (c, x, y, r) => {
    poly(c, [
      [x - r * 0.75, y - r * 0.2],
      [x + r * 0.75, y - r * 0.2],
      [x + r * 0.5, y + r * 0.85],
      [x - r * 0.5, y + r * 0.85],
    ]);
    for (const dx of [-0.35, 0.2]) disc(c, x + r * dx, y - r * 0.6, r * 0.2);
  },
  sun: (c, x, y, r) => {
    disc(c, x, y, r * 0.48);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      disc(c, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * 0.16);
    }
  },
  pine: (c, x, y, r) => {
    for (const [i, k] of [0.5, 0.72, 0.95].entries()) {
      const top = y - r + i * r * 0.45;
      poly(c, [
        [x, top],
        [x + r * k, top + r * 0.75],
        [x - r * k, top + r * 0.75],
      ]);
    }
  },
  peaks: (c, x, y, r) => {
    poly(c, [
      [x - r, y + r * 0.7],
      [x - r * 0.3, y - r * 0.7],
      [x + r * 0.4, y + r * 0.7],
    ]);
    poly(c, [
      [x - r * 0.1, y + r * 0.7],
      [x + r * 0.45, y - r * 0.2],
      [x + r, y + r * 0.7],
    ]);
  },
} satisfies Record<string, Mark>;

const FONT = '"Arial Narrow", "Liberation Sans Narrow", Arial, "Liberation Sans", sans-serif';
export const font = (px: number, weight = 800, slant = ""): string =>
  `${slant} ${weight} ${Math.round(px)}px ${FONT}`;

/** Text in the middle of a box, pressed together where it is too long. */
export function fit(ctx: Ctx, text: string, x: number, y: number, most: number): void {
  const wide = ctx.measureText(text).width;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.min(1, most / Math.max(1, wide)), 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function brand(
  name: string,
  claim: string,
  [back, ink, accent]: readonly [string, string, string],
  mark: Mark,
  slant = "",
): Brand {
  return {
    name,
    claim,
    back,
    ink,
    accent,
    draw(ctx, x, y, w, h) {
      ctx.fillStyle = back;
      ctx.fillRect(x, y, w, h);
      ctx.textBaseline = "middle";
      // Sign, name and claim, centred together.
      ctx.font = font(h * 0.78, 800, slant);
      const named = Math.min(ctx.measureText(name).width, w * 0.5);
      ctx.font = font(h * 0.34, 600);
      const claimed = Math.min(ctx.measureText(claim).width, w * 0.32);
      const gap = h * 0.35;
      let at = x + (w - (h * 0.8 + gap + named + gap * 2 + claimed)) / 2;
      ctx.fillStyle = ctx.strokeStyle = accent;
      mark(ctx, at + h * 0.4, y + h / 2, h * 0.38);
      at += h * 0.8 + gap;
      ctx.textAlign = "left";
      ctx.fillStyle = ink;
      ctx.font = font(h * 0.78, 800, slant);
      fit(ctx, name, at, y + h * 0.54, w * 0.5);
      at += named + gap;
      ctx.fillStyle = accent;
      ctx.fillRect(at, y + h * 0.24, Math.max(1, h * 0.05), h * 0.52);
      at += gap;
      ctx.fillStyle = ink;
      ctx.font = font(h * 0.34, 600);
      fit(ctx, claim, at, y + h * 0.54, w * 0.32);
    },
  };
}

export const BRANDS: Brand[] = [
  brand("KIVVO", "talk further", ["#4a1d8c", "#ffffff", "#5cf2c8"], MARKS.signal),
  brand("Brasswing", "fly the short way", ["#0d2a4a", "#f4ead2", "#d9a441"], MARKS.wing, "italic"),
  brand("oatmere", "pour the morning", ["#e9dfc6", "#3b2a18", "#b8601f"], MARKS.grain),
  brand("NORDVANE", "wind at home", ["#04574f", "#ffffff", "#a6f04a"], MARKS.vane),
  brand("Moorfinch", "insured, easy", ["#f2efe8", "#1c3b2f", "#d24a2c"], MARKS.finch),
  brand("FERROWICK", "tools that stay", ["#1b1c1f", "#ffffff", "#f6b21b"], MARKS.hex),
  brand(
    "ZINDRA",
    "charge the second half",
    ["#c3123f", "#ffffff", "#ffe14d"],
    MARKS.bolt,
    "italic",
  ),
  brand("Tavoletto", "pasta for long tables", ["#7a1620", "#fbeed5", "#e8b04b"], MARKS.rings),
  brand("marlpot", "slow roasted coffee", ["#2c1a12", "#f0dcc0", "#d97b45"], MARKS.pot),
  brand("SUNQUILL", "your roof earns", ["#f2b705", "#1d2233", "#1d2233"], MARKS.sun),
  brand("pixelpine", "games for everyone", ["#10233b", "#e8fff4", "#3fd17a"], MARKS.pine),
  brand("VANTAMO", "boots for any peak", ["#e4e7ea", "#14181d", "#e4572e"], MARKS.peaks),
];
