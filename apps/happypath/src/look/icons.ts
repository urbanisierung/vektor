/** Line drawings in a square of 24: the things one carries, and BPMN's own signs. */
const PATHS = {
  letter: "M3 6h18v12H3zM3 6l9 7 9-7",
  stamp:
    "M5 4h14v16H5zM5 8h-1.5M5 12h-1.5M5 16h-1.5M19 8h1.5M19 12h1.5M19 16h1.5M9 15l3-6 3 6zM9 17h6",
  whistle:
    "M3 9h11l7-2v4l-5 1a5.5 5.5 0 1 1-10-1L3 12zM9 14.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 5V3M8 5.5L7 4",
  sausage:
    "M5 8c-2 6 4 11 11 9 3-1 4-4 1-5-5 0-6-2-7-5-1-2-4-2-5 1zM5 7L3 4M19 15l3 1M9 11l-2 1M12 14l-1 2",
  dog: "M5 11V5l4 3h6l4-3v6c0 6-3 9-7 9s-7-3-7-9zM9.5 11.5v.5M14.5 11.5v.5M10.5 15h3l-1.5 1.5z",
  proof:
    "M6 3h9l4 4v14H6zM15 3v4h4M12.5 17c-5-3-3.5-6-1.5-6 1 0 1.5 1 1.5 1s.5-1 1.5-1c2 0 3.5 3-1.5 6z",
  signature: "M3 19h18M4 15c4-1 7-10 5-11s-3 9-1 11 3-4 4-4 0 4 2 4 1-3 3-3 1 2 3 2",
  pension: "M3 7h18v11H3zM9.5 12.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 10v.5M18 15v.5",
  key: "M4 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 9h9v4M17 9v3",
  tape: "M3 6h18v12H3zM6.5 11.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13.5 11.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 18l1.5-2.5h7L17 18",
  photo: "M4 4h16v16H4zM6.5 6.5h11v9h-11zM9 15.5v-3M15 15.5v-3M9 12.5l3-3 3 3",
  anna: "M4 20h16M5 16L10 5l4 11M7 12h6M15 16c2-4 4-4 4 0",
  ben: "M4 20h16M7 16V5c7-1 7 5 1 5 8 0 7 6-1 6M15 16c2-3 3-3 5 0",
  user: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-9 16-9 16 0z",
  service:
    "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M5.6 18.4l2.9-2.9M15.5 8.5l2.9-2.9",
  send: "M3 6h18v12H3zM3 6l9 7 9-7",
  manual: "M7 13V6M10 12V4M13 12V4.5M16 13V7M7 13l-3-2c-1 1 3 9 6 9h3c3 0 3-3 3-7",
  message: "M3 6h18v12H3zM3 6l9 7 9-7",
  signal: "M12 4l9 16H3z",
  timer: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 6v6l4 2",
  error: "M4 20L9 5l5 9 6-10-5 15-5-9z",
} as const;

export type IconName = keyof typeof PATHS;
const cache = new Map<string, Path2D>();

const iconPath = (name: string): string | undefined => (PATHS as Record<string, string>)[name];

/** Strokes (or fills) an icon with its middle at a point. */
export function drawIcon(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  size: number,
  filled = false,
  weight = 1.6,
): void {
  const d = iconPath(name);
  if (!d) return;
  let path = cache.get(name);
  if (!path) cache.set(name, (path = new Path2D(d)));
  const k = size / 24;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(k, k);
  ctx.lineWidth = weight / Math.max(k, 0.5);
  ctx.lineCap = ctx.lineJoin = "round";
  if (filled) ctx.fill(path);
  else ctx.stroke(path);
  ctx.restore();
}

/** The same picture for the page. */
export const iconSvg = (name: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(name) ?? ""}"/></svg>`;

/** What things are called, for the tray and for who cannot see them. */
export const ITEMS: Record<string, string> = {
  letter: "The letter",
  stamp: "A stamp",
  whistle: "The whistle",
  sausage: "A sausage",
  dog: "Biscuit",
  proof: "Proof of life",
  signature: "A signature",
  pension: "The pension",
  key: "The red key",
  tape: "The tape",
  photo: "The photo",
  anna: "Anna's signature",
  ben: "Ben's signature",
};
