/** What the screens of the control room show. All of it is green, or nobody looks at it. */
import { glyphs, type Mesher, textWidth, type V3 } from "@vektor/shell";
import type { RoomKit } from "../kit";
import { random } from "../outside";

/** Draws on one screen: u from -0.5 to 0.5 across, v from -0.28 to 0.28 up. */
interface Pen {
  text(words: string, u: number, v: number, size: number, ink?: number, middle?: boolean): void;
  bar(u0: number, v0: number, u1: number, v1: number, ink?: number): void;
  line(points: readonly (readonly [number, number])[], width: number, ink?: number): void;
}
const [WHITE, GREEN, BLUE, AMBER, RED, GRID] = [0, 1, 2, 3, 4, 5];
const INKS: readonly V3[] = [
  [0.9, 0.95, 1],
  [0.1, 0.95, 0.42],
  [0.14, 0.5, 1.3],
  [1.3, 0.6, 0.06],
  [1.4, 0.12, 0.06],
  [0.035, 0.06, 0.1],
];

/** A screen facing +x whose middle is `at`, `w` metres wide. */
function pen(r: RoomKit, at: V3, w: number): Pen {
  const inks: Mesher[] = INKS.map((glow) => r.glow(glow));
  const put = (points: readonly (readonly [number, number])[], ink: number): void => {
    // Each ink lies on a level of its own, so that nothing flickers.
    const x = at[0] + 0.0165 + ink * 0.0003;
    inks[ink]!.face(
      points.map(([u, v]) => [x, at[1] + v * w, at[2] - u * w]),
      [1, 0, 0],
    );
  };
  return {
    text(words, u, v, size, ink = WHITE, middle = false) {
      const left = middle ? u - textWidth(words, size) / 2 : u;
      for (const shape of glyphs(words, size))
        put(
          shape.map(([a, b]) => [left + a, v + b]),
          ink,
        );
    },
    bar(u0, v0, u1, v1, ink = GREEN) {
      put(
        [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ],
        ink,
      );
    },
    line(points, width, ink = GREEN) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1]!, points[i]!];
        const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [du, dv] = [((b[1] - a[1]) / n) * width, ((a[0] - b[0]) / n) * width];
        put(
          [
            [a[0] - du, a[1] - dv],
            [b[0] - du, b[1] - dv],
            [b[0] + du, b[1] + dv],
            [a[0] + du, a[1] + dv],
          ],
          ink,
        );
      }
    },
  };
}

const title = (p: Pen, words: string): void => {
  p.text(words, -0.47, 0.225, 0.032);
  p.bar(-0.47, 0.208, 0.47, 0.211, GRID);
};
const grid = (p: Pen): void => {
  for (let i = 0; i < 5; i++) p.bar(-0.47, -0.22 + i * 0.095, 0.47, -0.2185 + i * 0.095, GRID);
};
const wave = (seed: number, base: number, swing: number, up = 0): [number, number][] => {
  const rand = random(seed);
  let noise = 0;
  return Array.from({ length: 61 }, (_, i) => {
    noise = noise * 0.7 + (rand() - 0.5) * 0.05;
    const t = i / 60;
    return [-0.47 + t * 0.94, base + Math.sin(t * 9 + seed) * swing + noise + up * t ** 5];
  });
};

/** Land, very roughly, in 40 columns: first and last column of each stretch, from north to south. */
const LAND: readonly (readonly number[])[] = [
  [4, 9, 12, 15, 21, 23, 27, 36],
  [2, 11, 13, 15, 19, 37],
  [3, 11, 18, 36],
  [5, 11, 18, 34],
  [6, 10, 18, 21, 23, 33],
  [7, 9, 17, 23, 25, 32],
  [8, 10, 17, 24, 27, 28, 30, 32],
  [10, 13, 18, 24, 31, 33],
  [10, 15, 19, 23, 32, 35],
  [10, 15, 20, 23, 34, 34],
  [11, 14, 20, 23, 33, 37],
  [11, 13, 20, 22, 33, 37],
  [11, 12, 21, 21, 36, 36],
  [11, 11],
];

const SCREENS: readonly ((p: Pen) => void)[] = [
  (p) => {
    title(p, "TOASTS PER SECOND");
    grid(p);
    p.line(wave(3, 0.02, 0.05), 0.0035, GREEN);
    p.line(wave(8, -0.09, 0.03), 0.0025, BLUE);
    p.text("4012", 0.27, 0.14, 0.06, GREEN);
  },
  (p) => {
    title(p, "DAYS SINCE IT WAS DNS");
    p.text("0", 0, -0.17, 0.33, AMBER, true);
  },
  (p) => {
    title(p, "ERROR BUDGET");
    p.bar(-0.44, -0.06, 0.44, 0.06, GRID);
    p.bar(-0.43, -0.05, -0.395, 0.05, RED);
    p.text("3 PER CENT LEFT. IT IS THE 2ND.", 0, -0.16, 0.036, WHITE, true);
  },
  (p) => {
    title(p, "NODES");
    for (let i = 0; i < 48; i++) {
      const [u, v] = [-0.45 + (i % 12) * 0.077, 0.13 - Math.floor(i / 12) * 0.095];
      p.bar(u, v - 0.035, u + 0.062, v + 0.035, i === 29 ? AMBER : i === 41 ? RED : GREEN);
    }
  },
  (p) => {
    title(p, "OUR CUSTOMERS");
    LAND.forEach((row, k) => {
      for (let i = 0; i < row.length; i += 2)
        for (let c = row[i]!; c <= row[i + 1]!; c++) {
          const [u, v] = [-0.46 + c * 0.0235, 0.18 - k * 0.029];
          p.bar(u, v - 0.009, u + 0.017, v + 0.009, BLUE);
        }
    });
    for (const [c, k, ink] of [
      [19.6, 3, GREEN],
      [9, 4, AMBER],
      [33, 4, GREEN],
    ] as const) {
      const [u, v] = [-0.46 + c * 0.0235, 0.18 - k * 0.029];
      p.bar(u - 0.012, v - 0.02, u + 0.028, v + 0.02, ink);
    }
  },
  (p) => {
    title(p, "MEMORY OF THE TOAST ENGINE");
    grid(p);
    p.line(wave(5, -0.13, 0.008, 0.3), 0.004, RED);
    p.text("NORMAL", 0.05, 0.09, 0.05, GREEN);
  },
  (p) => {
    title(p, "PODS");
    const rows = [
      ["CONSOLE", "RUNNING", GREEN],
      ["TOAST ENGINE", "RUNNING", GREEN],
      ["INVOICES", "PROBABLY", AMBER],
      ["TEST2-FINAL", "SINCE 2019", BLUE],
      ["DO-NOT-DELETE", "RUNNING", GREEN],
    ] as const;
    rows.forEach(([name, state, ink], i) => {
      const v = 0.135 - i * 0.078;
      p.bar(-0.46, v, -0.435, v + 0.034, ink);
      p.text(name, -0.41, v, 0.036);
      p.text(state, 0.16, v, 0.036, ink);
    });
  },
  (p) => {
    title(p, "ALERTS NOBODY READ");
    const rand = random(4);
    for (let i = 0; i < 24; i++) {
      const h = 0.04 + (i / 24) ** 2 * 0.26 + rand() * 0.05;
      p.bar(-0.46 + i * 0.0385, -0.23, -0.432 + i * 0.0385, -0.23 + h, i > 19 ? AMBER : BLUE);
    }
    p.text("9999", -0.42, 0.06, 0.1, AMBER);
  },
  (p) => {
    title(p, "UPTIME");
    p.text("99.98", 0, -0.09, 0.2, GREEN, true);
    p.text("NOT COUNTING OUTAGES", 0, -0.2, 0.034, WHITE, true);
  },
  (p) => {
    title(p, "TRAFFIC BY PRODUCT");
    for (const [i, [name, share, ink]] of (
      [
        ["TOAST", 0.74, GREEN],
        ["RYE", 0.4, BLUE],
        ["HEALTH CHECKS", 0.88, AMBER],
        ["PEOPLE", 0.05, WHITE],
      ] as const
    ).entries()) {
      const v = 0.12 - i * 0.095;
      p.text(name, -0.46, v, 0.032);
      p.bar(-0.1, v - 0.006, -0.1 + share * 0.6, v + 0.038, ink);
    }
  },
  (p) => {
    title(p, "PIZZA");
    p.text("ETA 12 MIN", 0, -0.02, 0.12, GREEN, true);
    p.bar(-0.4, -0.14, 0.4, -0.1, GRID);
    p.bar(-0.4, -0.14, 0.22, -0.1, GREEN);
  },
];

/** The `i`-th picture on a screen facing +x, `w` metres wide. */
export function dashboard(r: RoomKit, at: V3, w: number, i: number): void {
  SCREENS[i % SCREENS.length]!(pen(r, at, w));
}
