/** What the screens of the game say, each in the look that its words ask for. */
import { seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { AMBIENT } from "./ambient";
import {
  AMBER,
  bar,
  BLUE,
  card,
  DIM,
  glow,
  GREEN,
  H,
  monitor,
  RED,
  sizeFor,
  spark,
  TEXT,
  title,
  W,
} from "./screen-kit";
import { autoscaler, review, tvShop } from "./screens-story";
import { widthOf } from "./stock";

export { AMBIENT };
export const SCREEN_SAMPLES: Readonly<Record<string, Drawing>> = Object.fromEntries(
  Object.entries(AMBIENT).map(([name, drawing]) => [`ambient-${name}`, drawing]),
);

export type Screen =
  | "countdown"
  | "review"
  | "shop"
  | "scaler"
  | "player"
  | "reviews"
  | "kiosk"
  | "coffee"
  | "menu"
  | "terminal"
  | "dashboard"
  | "app";

const LOOKED: readonly (readonly [RegExp, Screen])[] = [
  [/\b\d\d:\d\d:\d\d\b|UNTIL.*\n\d\d:\d\d\b/, "countdown"],
  [/^author:/m, "review"],
  [/CALL NOW/, "shop"],
  [/^AUTOSCALING/, "scaler"],
  [/NOW PLAYING/i, "player"],
  [/★/, "reviews"],
  [/^BOTTY\b/, "kiosk"],
  [/^ERROR \d{3}/, "coffee"],
  [/^TODAY\n/, "menu"],
  [/^(\$|ping\b|kubectl\b|NAME\s+READY)/m, "terminal"],
  [/GiB|\bTIME\b|TODO|%/, "dashboard"],
];
export const screenLook = (text: string): Screen =>
  LOOKED.find(([pattern]) => pattern.test(text))?.[1] ?? "app";

/** Lines from the top, each as large as the widest allows. */
function column(
  c: Ctx,
  rows: readonly string[],
  o: { x: number; y: number; w: number; h: number; most: number },
  colour: (row: string, i: number) => string,
  centre = false,
  flat = false,
) {
  const size = Math.min(sizeFor(c, rows, o.w, o.most), o.h / (rows.length * 1.45));
  const top = o.y + (o.h - rows.length * size * 1.45) / 2;
  rows.forEach((row, i) =>
    glow(c, row, centre ? o.x + o.w / 2 : o.x, top + size * (1.05 + i * 1.45), size, {
      colour: colour(row, i),
      ...(centre && { align: "center" }),
      within: o.w,
      flat,
    }),
  );
}

/** Seven segments, lit or barely there. */
const SEGMENTS = [
  "abcdef",
  "bc",
  "abged",
  "abgcd",
  "fgbc",
  "afgcd",
  "afgedc",
  "abc",
  "abcdefg",
  "abcdfg",
];
function digit(c: Ctx, n: number, x: number, y: number, w: number, h: number) {
  const t = w * 0.19;
  const half = h / 2;
  const at: Record<string, [number, number, number, number]> = {
    a: [t * 0.6, 0, w - t * 1.2, t],
    b: [w - t, t * 0.6, t, half - t * 0.9],
    c: [w - t, half + t * 0.3, t, half - t * 0.9],
    d: [t * 0.6, h - t, w - t * 1.2, t],
    e: [0, half + t * 0.3, t, half - t * 0.9],
    f: [0, t * 0.6, t, half - t * 0.9],
    g: [t * 0.6, half - t / 2, w - t * 1.2, t],
  };
  for (const [name, [dx, dy, dw, dh]] of Object.entries(at)) {
    const lit = SEGMENTS[n]!.includes(name);
    c.shadowColor = AMBER;
    c.shadowBlur = lit ? 10 : 0;
    bar(c, x + dx, y + dy, dw, dh, lit ? AMBER : "rgba(255,191,63,0.08)");
  }
  c.shadowBlur = 0;
}

function thumb(c: Ctx, x: number, base: number, size: number) {
  bar(c, x, base - size * 0.5, size * 0.22, size * 0.55, AMBER);
  c.fillStyle = AMBER;
  c.beginPath();
  c.roundRect(x + size * 0.28, base - size * 0.55, size * 0.6, size * 0.6, size * 0.14);
  c.roundRect(x + size * 0.32, base - size * 0.95, size * 0.22, size * 0.55, size * 0.11);
  c.fill();
}

const SCREENS: Record<Screen, (text: string, picture: string | undefined) => Drawing> = {
  review,
  shop: tvShop,
  scaler: autoscaler,

  countdown(text) {
    const lines = text.split("\n");
    const clock = /\b\d\d(:\d\d){1,2}\b/.exec(text)![0];
    const at = lines.findIndex((l) => l.includes(clock));
    const parts = clock.split(":").map(Number);
    const start = parts.reduce((sum, v) => sum * 60 + v, 0);
    const pairs = parts.length;
    return monitor((c, _r, time) => {
      // A sun over the horizon that is clearly a slice of toast.
      c.fillStyle = "#3a2410";
      c.beginPath();
      c.arc(W / 2, H + 70, 190, Math.PI, Math.PI * 2);
      c.fill();
      column(c, lines.slice(0, at), { x: 20, y: 8, w: 480, h: 58, most: 44 }, () => TEXT, true);
      const left = Math.max(0, start - Math.floor(time));
      const shown = [left / 3600, (left / 60) % 60, left % 60]
        .slice(3 - pairs)
        .map((v) => String(Math.floor(v)).padStart(2, "0"))
        .join("");
      // Two pairs or three, in the middle either way.
      const first = 37 + (3 - pairs) * 79;
      for (let i = 0; i < pairs * 2; i++) {
        const x = first + i * 66 + Math.floor(i / 2) * 26;
        digit(c, Number(shown[i]), x, 82, 52, 118);
      }
      for (let i = 1; i < pairs; i++)
        for (const y of [116, 160]) bar(c, first + i * 158 - 18, y, 11, 11, AMBER);
      column(c, lines.slice(at + 1), { x: 20, y: 222, w: 480, h: 52, most: 36 }, () => TEXT, true);
    }, 1);
  },

  player(text) {
    const lines = text.split("\n");
    return monitor(
      (c, _r, time) => {
        title(c, "toast.fm · kiosk edition", "offline since 2021");
        card(c, 20, 54, 150, 150, "#2a1c4a");
        for (let i = 3; i > 0; i--) {
          c.beginPath();
          c.arc(95, 129, i * 22, 0, Math.PI * 2);
          c.strokeStyle = "#8d6fd1";
          c.lineWidth = 3;
          c.stroke();
        }
        column(c, lines, { x: 188, y: 46, w: 316, h: 170, most: 30 }, (row) =>
          /^(NOW|NEXT)/.test(row) ? DIM : TEXT,
        );
        bar(c, 20, 232, 480, 6, "#223246");
        bar(c, 20, 232, 480 * ((time % 40) / 40), 6, GREEN);
        for (let i = 0; i < 40; i++) {
          const tall = 6 + Math.abs(Math.sin(i * 1.7 + time * 3)) * 26;
          bar(c, 20 + i * 12, 282 - tall, 8, tall, "#8d6fd1");
        }
      },
      0.5,
      "#120d1f",
    );
  },

  reviews(text) {
    const rows = text.split("\n");
    return monitor((c) => {
      title(c, "what our customers say", "live");
      rows.forEach((row, i) => {
        const y = 46 + i * (236 / rows.length);
        const h = 236 / rows.length - 10;
        card(c, 14, y, 492, h);
        const [, stars = "", words = row] = /^([★☆]+)\s*(.*)$/.exec(row) ?? [];
        glow(c, stars, 30, y + h * 0.42, 30, { colour: AMBER });
        const size = sizeFor(c, [words], 460, 28);
        glow(c, words, 30, y + h * 0.8, size, { within: 460 });
      });
    });
  },

  kiosk(text) {
    const [name = "", ...rest] = text.split("\n");
    return monitor(
      (c, _r, time) => {
        // Its own face: a round head, an aerial, and eyes that blink.
        card(c, 24, 70, 128, 116, "#3fc1b0");
        card(c, 40, 92, 96, 62, "#08201d");
        bar(c, 85, 46, 6, 24, "#3fc1b0");
        c.fillStyle = AMBER;
        c.beginPath();
        c.arc(88, 44, 10, 0, Math.PI * 2);
        c.fill();
        const open = time % 4 < 0.3 ? 3 : 16;
        for (const x of [62, 100]) bar(c, x, 120 - open / 2, 14, open, GREEN);
        bar(c, 70, 138, 36, 5, GREEN);
        glow(c, name, 88, 224, 30, { align: "center", bold: true, colour: "#3fc1b0" });
        const step = 240 / rest.length;
        rest.forEach((row, i) => {
          const y = 26 + i * step;
          card(c, 180, y, 322, step - 10, "#163229");
          // Thumbs are drawn: the glyph may be missing from the font.
          const worded = row.replaceAll("👍", "    ");
          const size = sizeFor(c, [worded], 298, 26);
          const base = y + step / 2 + size * 0.1;
          glow(c, worded, 192, base, size, { within: 298 });
          const parts = row.split("👍");
          for (let n = 1; n < parts.length; n++) {
            const before = parts.slice(0, n).join("    ");
            thumb(c, 192 + widthOf(c, before, size), base, size);
          }
        });
        glow(c, "Ask me anything. Please.", 341, 282, 12, { align: "center", colour: DIM });
      },
      0.5,
      "#08151a",
    );
  },

  coffee(text) {
    const [code = "", ...rest] = text.split("\n");
    return monitor(
      (c) => {
        const green = "#1c2a12";
        column(c, [code], { x: 30, y: 20, w: 460, h: 100, most: 80 }, () => green, true, true);
        column(c, rest, { x: 30, y: 122, w: 460, h: 74, most: 44 }, () => green, true, true);
        for (const [i, name] of ["espresso", "toast", "give up"].entries()) {
          card(c, 34 + i * 158, 222, 136, 46, "#86a35a");
          glow(c, name, 102 + i * 158, 252, 22, { align: "center", colour: green, flat: true });
        }
      },
      undefined,
      "#a9c46c",
    );
  },

  menu(text) {
    const [day = "", ...dishes] = text.split("\n");
    return monitor(
      (c) => {
        glow(c, day, W / 2, 48, 40, { align: "center", bold: true, colour: AMBER });
        bar(c, 130, 62, 260, 3, AMBER);
        column(c, dishes, { x: 40, y: 74, w: 440, h: 180, most: 38 }, () => "#f6efd8", true);
        glow(c, "canteen · allergens: yes", W / 2, 278, 13, { align: "center", colour: DIM });
      },
      undefined,
      "#1d2a22",
    );
  },

  terminal(text) {
    const rows = text.split("\n");
    return monitor(
      (c, _r, time) => {
        title(c, "bash — you@laptop", "80×24");
        const mono = { family: "monospace" } as const;
        const size = Math.min(
          sizeFor(
            c,
            rows.map((r) => `$ ${r}`),
            480,
            30,
            mono,
          ),
          190 / rows.length,
        );
        rows.forEach((row, i) => {
          const y = 76 + i * size * 1.7;
          const colour = /Running|\bOK\b/.test(row)
            ? GREEN
            : /Error|CrashLoop|Back-?Off/i.test(row)
              ? RED
              : TEXT;
          glow(c, row, 20, y, size, { ...mono, colour, within: 480 });
        });
        const y = 76 + rows.length * size * 1.7;
        glow(c, "$", 20, y, size, { ...mono, colour: GREEN });
        if (time % 1 < 0.5) bar(c, 20 + size * 1.2, y - size * 0.85, size * 0.6, size, GREEN);
      },
      0.5,
      "#05080b",
    );
  },

  dashboard(text) {
    const rows = text.split("\n");
    const random: Random = seeded(text);
    const values = Array.from({ length: 30 }, (_, i) => 0.3 + random() * 0.35 + i * 0.01);
    // "name: value" lines are stats, anything else is the panel's own big figure.
    const stats = rows.map((r) => /^(.{4,}?):\s+(.+)$/.exec(r));
    return monitor((c) => {
      title(c, "Grafana-ish · last 6 h", "auto-refresh: hope");
      if (stats.every(Boolean)) {
        const h = 236 / rows.length;
        stats.forEach((found, i) => {
          const [, name = "", value = ""] = found!;
          const y = 42 + i * h;
          const colour = [GREEN, RED, AMBER][i % 3]!;
          card(c, 12, y, 496, h - 8);
          glow(c, `${name}:`, 26, y + 28, sizeFor(c, [name], 440, 22), { colour: DIM });
          const size = Math.min(h - 46, sizeFor(c, [value], 250, 72));
          glow(c, value, 26, y + h - 20, size, { colour, bold: true, within: 280 });
          spark(c, values.slice(i * 4), 320, y + 36, 174, h - 54, colour);
        });
        return;
      }
      const full = /20 of 20/.test(text);
      const colour = full ? RED : AMBER;
      card(c, 12, 42, 496, 238);
      const [big = "", ...rest] = rows;
      column(c, [big], { x: 30, y: 50, w: 460, h: 100, most: 76 }, () => colour, true);
      column(c, rest, { x: 30, y: 150, w: 460, h: 60, most: 34 }, () => TEXT, true);
      if (full) {
        bar(c, 34, 226, 452, 30, "#223246");
        bar(c, 34, 226, 452, 30, RED);
      } else spark(c, values, 34, 218, 452, 50, colour);
    });
  },

  app(text) {
    const [head = "", ...rest] = text.split("\n");
    const boxes = rest.some((r) => r.includes("□"));
    return monitor(
      (c, _r, time) => {
        column(c, [head], { x: 20, y: 12, w: 480, h: 62, most: 36 }, () => BLUE, true);
        bar(c, 60, 78, 400, 2, "#2b4156");
        if (boxes) {
          // Ten little boxes, one of them filled, and the progress to go with it.
          for (let i = 0; i < 10; i++)
            bar(c, 42 + i * 44, 116, 36, 48, i === 0 ? GREEN : "#1c2b3b");
          const rows = rest.map((r) => r.replace(/[■□]+\s*/, ""));
          column(c, rows, { x: 30, y: 180, w: 460, h: 70, most: 40 }, () => TEXT, true);
          for (let i = 0; i < 3; i++)
            bar(c, 232 + i * 22, 264, 12, 12, Math.floor(time * 2) % 3 === i ? TEXT : "#2b4156");
        } else column(c, rest, { x: 40, y: 90, w: 440, h: 190, most: 34 }, () => TEXT);
      },
      boxes ? 0.5 : undefined,
    );
  },
};

export function screen(text: string, picture: string | undefined, _random: Random): Drawing {
  return SCREENS[screenLook(text)](text, picture);
}
