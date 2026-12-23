/** The big board: a title, box diagrams, lists, and the ghosts of older meetings. */
import { between, pick } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { diagram } from "./diagram";
import { compose } from "./figures";
import { fit, write } from "./hand";
import { INKS, ink, scribble, shade } from "./stock";

const [W, H] = [2400, 1200];
const GHOSTS = ["Q3 ROADMAP", "synergy?", "TODO: delete", "v2 (final)", "who owns this?", "8 pts"];

type Box = { x: number; y: number; width: number; height: number };

function board(c: Ctx, random: Random) {
  c.fillStyle = "#eceeea";
  c.fillRect(0, 0, W, H);
  // Wiped, never clean.
  for (let i = 0; i < 26; i++) {
    c.save();
    c.translate(random() * W, random() * H);
    c.rotate(between(random, -0.3, 0.3));
    c.scale(between(random, 2, 5), 1);
    const r = between(random, 40, 130);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(70,80,95,${between(random, 0.03, 0.08)})`);
    g.addColorStop(1, "rgba(70,80,95,0)");
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
  for (let i = 0; i < 7; i++) {
    c.globalAlpha = between(random, 0.035, 0.07);
    const x = between(random, 80, W - 600);
    const y = between(random, 80, H - 200);
    const o = { hand: pick(random, ["marker", "hurried"] as const), random, color: ink(random) };
    write(c, pick(random, GHOSTS), { ...o, x, y, size: between(random, 50, 90) });
    scribble(
      c,
      [
        [x, y + 130],
        [x + 150, y + 100],
        [x + 330, y + 150],
      ],
      {
        colour: o.color,
        width: 8,
        random,
      },
    );
  }
  c.globalAlpha = 1;
  // The glossy sheen, the aluminium frame and the tray with its dead markers.
  shade(c, [0, 0, W, H], "255,255,255,0.22", "190,200,215,0.14", true);
  c.lineWidth = 34;
  c.strokeStyle = "#a9adb1";
  c.strokeRect(17, 17, W - 34, H - 34);
  c.lineWidth = 4;
  c.strokeStyle = "#dfe2e4";
  c.strokeRect(10, 10, W - 20, H - 20);
  c.fillStyle = "#b8bcc0";
  c.fillRect(W * 0.3, H - 48, W * 0.4, 48);
  INKS.forEach((colour, i) => {
    const x = W * 0.33 + i * 220 + between(random, -20, 20);
    c.fillStyle = "#e6e6e2";
    c.fillRect(x, H - 62, 170, 30);
    c.fillStyle = colour;
    c.fillRect(x, H - 62, 46, 30);
    c.fillRect(x + 80, H - 62, 40, 30);
  });
}

function arrow(
  c: Ctx,
  from: [number, number],
  to: [number, number],
  colour: string,
  random: Random,
) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const bend = between(random, -0.08, 0.08);
  const middle: [number, number] = [from[0] + dx / 2 - dy * bend, from[1] + dy / 2 + dx * bend];
  const o = { colour, width: 9, wobble: 4, random };
  scribble(c, [from, middle, to], o);
  const angle = Math.atan2(to[1] - middle[1], to[0] - middle[0]);
  for (const side of [-0.5, 0.5])
    scribble(
      c,
      [to, [to[0] - Math.cos(angle + side) * 42, to[1] - Math.sin(angle + side) * 42]],
      o,
    );
}

function boxes(c: Ctx, chains: readonly string[], area: Box, random: Random) {
  const { nodes, edges } = diagram(chains);
  if (!nodes.length) return;
  const columns = Math.max(...nodes.map((n) => n.column)) + 1;
  const rows = Math.max(...nodes.map((n) => n.row)) + 1;
  const cell = area.width / columns;
  const tall = Math.min(area.height / rows, 250);
  const w = Math.min(cell * 0.74, 420);
  const h = Math.min(tall * 0.66, 160);
  const places = nodes.map((n) => ({
    x: area.x + cell * (n.column + 0.5) - w / 2,
    y: area.y + tall * n.row + (tall - h) / 2 + between(random, -10, 10),
  }));
  nodes.forEach((n, i) => {
    const { x, y } = places[i]!;
    const colour = pick(random, ["#1b1c20", "#1d3f9e", "#1d3f9e"]);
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
    const size = fit(n.name, "marker", w - 36, h - 30, 56);
    const o = { hand: "marker" as const, color: colour, size, width: w - 36 };
    const height = write(c, n.name, { ...o, random: () => 0.5, x: 0, y: -5000 }).height;
    write(c, n.name, { ...o, random, x: x + w / 2, y: y + (h - height) / 2, align: "center" });
  });
  for (const [a, b] of edges) {
    const [p, q] = [places[a]!, places[b]!];
    const [na, nb] = [nodes[a]!, nodes[b]!];
    const colour = pick(random, ["#1b1c20", "#b3231b"]);
    if (nb.column > na.column)
      arrow(c, [p.x + w + 12, p.y + h / 2], [q.x - 14, q.y + h / 2], colour, random);
    else if (nb.column === na.column) {
      const down = q.y > p.y;
      arrow(
        c,
        [p.x + w / 2, down ? p.y + h + 12 : p.y - 12],
        [q.x + w / 2, down ? q.y - 14 : q.y + h + 14],
        colour,
        random,
      );
    } else {
      // Backwards, under everything, so it crosses no box.
      const low = Math.max(p.y, q.y) + h + 34;
      scribble(
        c,
        [
          [p.x + w / 2, p.y + h + 10],
          [p.x + w / 2 - 20, low],
        ],
        { colour, width: 9, random },
      );
      scribble(
        c,
        [
          [p.x + w / 2 - 20, low],
          [q.x + w / 2 + 40, low],
        ],
        { colour, width: 9, random },
      );
      arrow(c, [q.x + w / 2 + 40, low], [q.x + w / 2, q.y + h + 12], colour, random);
    }
  }
}

export function whiteboard(text: string, picture: string | undefined, random: Random): Drawing {
  const keep = random() < 0.6;
  const all = text.split("\n").map((l) => l.trim());
  const title = all.shift() ?? "";
  const chains = all.filter((l) => /->|→/.test(l) && !l.startsWith("- "));
  const items = all.filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  const notes = all.filter((l) => l && !chains.includes(l) && !l.startsWith("- "));
  return {
    width: W,
    height: H,
    density: 0.6,
    paint(c, r) {
      board(c, r);
      const width = picture ? W * 0.64 : W - 200;
      const size = fit(title, "marker", width, 190, 105);
      const head = write(c, title, {
        hand: "marker",
        random: r,
        x: 100,
        y: 70,
        size,
        width,
        color: "#1b1c20",
      });
      const under = 70 + head.height + 8;
      scribble(
        c,
        [
          [95, under],
          [100 + head.width / 2, under + 8],
          [110 + head.width, under - 6],
        ],
        {
          colour: "#b3231b",
          width: 12,
          random: r,
        },
      );
      let top = under + 45;
      const bottom = H - 80;
      const list = [...items.map((i) => `• ${i}`), ...notes].join("\n");
      if (chains.length) {
        const height = list ? (bottom - top) * 0.6 : bottom - top;
        boxes(c, chains, { x: 90, y: top, width, height }, r);
        const rows = Math.max(1, ...diagram(chains).nodes.map((n) => n.row + 1));
        top += Math.min(height, rows * 250) + 40;
      }
      if (list) {
        const room = bottom - top;
        const s = fit(list, "marker", width, room, 68);
        list.split("\n").reduce((y, line, i) => {
          const colour = line.startsWith("•") ? INKS[[1, 0, 3][i % 3]!] : INKS[2];
          const o = { hand: "marker" as const, random: r, x: 110, y, size: s, width };
          return y + write(c, line, { ...o, color: colour }).height;
        }, top);
      }
      const area = { x: W * 0.68, y: 130, width: W * 0.28, height: H * 0.62 };
      if (picture) compose(c, picture, area, r);
      if (keep) {
        const [x, y] = [W - 480, H - 210];
        write(c, "DO NOT\nERASE!!", {
          hand: "capitals",
          random: r,
          x: x + 190,
          y,
          size: 54,
          align: "center",
        });
        scribble(
          c,
          [
            [x, y + 190],
            [x - 20, y - 20],
            [x + 200, y - 40],
            [x + 420, y - 10],
          ],
          {
            colour: "#b3231b",
            width: 10,
            random: r,
          },
        );
      }
    },
  };
}
