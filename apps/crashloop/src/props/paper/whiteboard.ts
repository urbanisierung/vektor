/** The big boards: writing that fills them, box diagrams, lists and a doodle or two. */
import { between, pick } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { diagram } from "./diagram";
import { compose } from "./figures";
import { fit, measure, write } from "./hand";
import { type Box, box, pen, underline } from "./kit";
import { INKS, scribble, shade } from "./stock";

const [W, H] = [2400, 1200];
const [BLACK, BLUE, RED, GREEN] = INKS;

export type Sketch = (c: Ctx, area: Box, random: Random) => void;

/** The white surface, wiped but never clean. Frame and markers are the model's. */
export function surface(c: Ctx, w: number, h: number, random: Random) {
  c.fillStyle = "#eceeea";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    c.save();
    c.translate(random() * w, random() * h);
    c.rotate(between(random, -0.3, 0.3));
    c.scale(between(random, 2, 5), 1);
    const r = between(random, 0.015, 0.055) * w;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(70,80,95,${between(random, 0.03, 0.08)})`);
    g.addColorStop(1, "rgba(70,80,95,0)");
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
  shade(c, [0, 0, w, h], "255,255,255,0.22", "190,200,215,0.14", true);
}

export function arrow(
  c: Ctx,
  from: [number, number],
  to: [number, number],
  o: { colour: string; random: Random; width?: number },
) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const bend = between(o.random, -0.08, 0.08);
  const middle: [number, number] = [from[0] + dx / 2 - dy * bend, from[1] + dy / 2 + dx * bend];
  const width = o.width ?? 9;
  const line = { colour: o.colour, width, wobble: width * 0.45, random: o.random };
  scribble(c, [from, middle, to], line);
  const angle = Math.atan2(to[1] - middle[1], to[0] - middle[0]);
  for (const side of [-0.5, 0.5]) {
    const long = width * 4.6;
    const back: [number, number] = [
      to[0] - Math.cos(angle + side) * long,
      to[1] - Math.sin(angle + side) * long,
    ];
    scribble(c, [to, back], line);
  }
}

function boxes(c: Ctx, chains: readonly string[], area: Box, random: Random) {
  const { nodes, edges } = diagram(chains);
  if (!nodes.length) return;
  const columns = Math.max(...nodes.map((n) => n.column)) + 1;
  const lanes = Math.max(...nodes.map((n) => n.row)) + 1;
  const cell = area.width / columns;
  const tall = Math.min(area.height / lanes, 330);
  const w = Math.min(cell * 0.74, 440);
  const h = Math.min(tall * 0.66, 200);
  const places = nodes.map((n) => ({
    x: area.x + cell * (n.column + 0.5) - w / 2,
    y: area.y + tall * n.row + (tall - h) / 2 + between(random, -10, 10),
  }));
  nodes.forEach((n, i) => {
    const { x, y } = places[i]!;
    const colour = pick(random, [BLACK, BLUE, BLUE]);
    const corners: [number, number][] = [
      [x, y],
      [x + w, y - 4],
      [x + w + 5, y + h],
      [x - 3, y + h + 5],
      [x + 4, y - 8],
    ];
    for (let k = 1; k < corners.length; k++) {
      const [a, b] = [corners[k - 1]!, corners[k]!];
      const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      scribble(c, [a, mid, b], { colour, width: 9, wobble: 3, random });
    }
    const size = fit(n.name, "marker", w - 36, h - 30, 66);
    const o = { hand: "marker" as const, color: colour, size, width: w - 36 };
    const height = write(c, n.name, { ...o, random: () => 0.5, x: 0, y: -5000 }).height;
    write(c, n.name, { ...o, random, x: x + w / 2, y: y + (h - height) / 2, align: "center" });
  });
  for (const [a, b] of edges) {
    const [p, q] = [places[a]!, places[b]!];
    const [na, nb] = [nodes[a]!, nodes[b]!];
    const o = { colour: pick(random, [BLACK, RED]), random };
    if (nb.column > na.column) arrow(c, [p.x + w + 12, p.y + h / 2], [q.x - 14, q.y + h / 2], o);
    else if (nb.column === na.column) {
      const down = q.y > p.y;
      arrow(
        c,
        [p.x + w / 2, down ? p.y + h + 12 : p.y - 12],
        [q.x + w / 2, down ? q.y - 14 : q.y + h + 14],
        o,
      );
    } else {
      // Backwards, under everything, so it crosses no box.
      const low = Math.max(p.y, q.y) + h + 34;
      const line = { ...o, width: 9 };
      scribble(
        c,
        [
          [p.x + w / 2, p.y + h + 10],
          [p.x + w / 2 - 20, low],
        ],
        line,
      );
      scribble(
        c,
        [
          [p.x + w / 2 - 20, low],
          [q.x + w / 2 + 40, low],
        ],
        line,
      );
      arrow(c, [q.x + w / 2 + 40, low], [q.x + w / 2, q.y + h + 12], o);
    }
  }
}

/** The heading with its red line; returns where the body may start. */
export function heading(c: Ctx, title: string, w: number, random: Random): number {
  const made = pen(c, title, box(w * 0.04, w * 0.022, w * 0.92, w * 0.075), {
    hand: "marker",
    random,
    most: w * 0.052,
    colour: BLACK,
  });
  const under = made.y + made.height + 6;
  const [x, end] = [w * 0.04, w * 0.04 + made.width];
  scribble(
    c,
    [
      [x - 6, under],
      [(x + end) / 2, under + 8],
      [end + 12, under - 6],
    ],
    {
      colour: RED,
      width: w * 0.005,
      random,
    },
  );
  return under + w * 0.02;
}

/** Lines spread over the whole height, each as large as its neighbours allow. */
export function rows(c: Ctx, list: readonly string[], area: Box, most: number, random: Random) {
  const step = area.height / Math.max(1, list.length);
  // One line stays one line.
  const widest = Math.max(1, ...list.map((l) => measure(l, "marker", 100)));
  const size = Math.min(most, (area.width * 100) / widest, step / 1.6);
  // Few lines do not drift apart without end.
  const spread = Math.min(step, size * 2.3);
  const top = area.y + (area.height - spread * list.length) * 0.35;
  list.forEach((text, i) => {
    const colour = [BLUE, BLACK, BLUE, GREEN][i % 4]!;
    const y = top + i * spread + (spread - size * 1.6) / 2;
    const at = { hand: "marker" as const, random, size, color: colour };
    write(c, text, { ...at, x: area.x + between(random, -8, 14), y });
  });
}

export function whiteboard(
  text: string,
  picture: string | undefined,
  random: Random,
  sketch?: Sketch,
  keep = false,
): Drawing {
  const all = text.split("\n").map((l) => l.trim());
  const title = all.shift() ?? "";
  const chains = all.filter((l) => /->|→/.test(l) && !l.startsWith("- "));
  const list = all
    .filter((l) => l && !chains.includes(l))
    .map((l) => (l.startsWith("- ") ? `• ${l.slice(2)}` : l));
  return {
    width: W,
    height: H,
    density: 0.6,
    paint(c, r) {
      surface(c, W, H, r);
      let top = heading(c, title, W, r);
      const aside = Boolean(sketch ?? picture);
      const width = aside ? W * 0.62 : W - 200;
      const bottom = H - (keep ? 230 : 70);
      if (chains.length) {
        const height = list.length ? (bottom - top) * 0.58 : bottom - top;
        boxes(c, chains, box(90, top, width, height), r);
        top += height + 30;
      }
      if (list.length) rows(c, list, box(120, top, width - 60, bottom - top), 120, r);
      const area = box(W * 0.69, H * 0.27, W * 0.27, H * 0.58);
      if (sketch) sketch(c, area, r);
      else if (picture) compose(c, picture, area, r);
      if (!keep) return;
      const [x, y] = [W - 520, H - 200];
      const made = pen(c, "DO NOT ERASE!!", box(x - 80, y, 540, 150), {
        hand: "capitals",
        random: r,
        most: 76,
      });
      for (const word of made.words.slice(-1)) underline(c, word, made.size, BLACK, r);
    },
  };
}
