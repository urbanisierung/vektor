/** The known set-ups: charts, choices, towers and the other ways to make a point. */
import { ellipse, HUE, PAPER_WHITE, type Pen, rrect } from "./ink";
import { axes, map, pieSlices, SLICES, trendLine, vennCircles } from "./graphs";
import { figure, type FigureOptions, type Name } from "./library";
import { type Box, scenery } from "./scenery";
import { block, type TextStyle } from "./type";
import type { Scene } from "./understand";

export interface Stage {
  pen: Pen;
  box: Box;
  /** Smallest side / 100: the unit of everything here. */
  u: number;
}

/** A figure in the middle of the given place, as large as fits. */
export function place(s: Stage, name: Name, b: Box, o: FigureOptions = {}): void {
  const size = Math.max(1, Math.min(b.width, b.height));
  figure(s.pen.c, name, b.x + (b.width - size) / 2, b.y + b.height - size, size, s.pen.random, o);
}

export function card(s: Stage, b: Box, text: string, o: TextStyle & { fill?: string } = {}): void {
  s.pen.form(rrect(b.x, b.y, b.width, b.height, 2 * s.u), o.fill ?? PAPER_WHITE, {
    flat: true,
    w: s.pen.w * 0.7,
  });
  const pad = Math.min(b.width, b.height) * 0.1;
  block(s.pen.c, text, b.x + pad, b.y + pad, b.width - 2 * pad, b.height - 2 * pad, {
    max: 9 * s.u,
    ...o,
  });
}

/** A part of the box in parts of its size. */
export const part = (b: Box, x: number, y: number, width: number, height: number): Box => ({
  x: b.x + b.width * x,
  y: b.y + b.height * y,
  width: b.width * width,
  height: b.height * height,
});

const DEFAULTS = {
  pie: ["meetings", "meetings about meetings", "work"],
  venn: ["cheap", "reliable", "our cluster"],
  compare: ["reading the docs", "restarting it"],
  buttons: ["roll back", "fix forward"],
  enlighten: ["kubectl get", "kubectl describe", "kubectl logs", "turning it off and on"],
  distracted: ["new framework", "me", "the monolith"],
  tower: ["all of production", "one cron job from 2019"],
  org: ["CEO", "VP of Toast", "VP of Butter", "one engineer"],
  family: ["Grandma Monolith", "Service A", "Service B", "Cron Kevin"],
  map: ["the fix is here"],
};

const texts = (scene: Scene, fallback: readonly string[]): string[] =>
  scene.labels.length > 0
    ? [...scene.labels, ...fallback.slice(scene.labels.length)]
    : [...fallback];

type Setup = (s: Stage, scene: Scene) => void;

const pie: Setup = (s, scene) => {
  const names = scene.labels.length > 0 ? scene.labels : DEFAULTS.pie;
  const shares = names.map(
    (t, i) => Number(/(\d+)\s*%/.exec(t)?.[1]) || (names.length - i) ** 1.6 * 10,
  );
  const area = part(s.box, 0.02, 0.04, 0.5, 0.92);
  pieSlices(
    s.pen,
    area.x + area.width / 2,
    area.y + area.height / 2,
    Math.min(area.width, area.height) * 0.47,
    shares,
  );
  const row = Math.min(0.2, 0.9 / names.length);
  names.forEach((name, i) => {
    const b = part(s.box, 0.55, 0.5 - (row * names.length) / 2 + row * i, 0.43, row);
    s.pen.form(rrect(b.x, b.y + b.height / 2 - 3 * s.u, 6 * s.u, 6 * s.u, s.u), SLICES[i % 6]!, {
      flat: true,
      w: s.pen.w * 0.7,
    });
    block(s.pen.c, name, b.x + 9 * s.u, b.y, b.width - 9 * s.u, b.height * 0.9, {
      align: "left",
      max: 8 * s.u,
    });
  });
};

const line: Setup = (s, scene) => {
  const up = scene.trend !== "down";
  const side = Math.min(s.box.width, s.box.height);
  const b = part(s.box, 0, 0, 0.72, 0.86);
  const { c } = s.pen;
  c.save();
  c.translate(b.x, b.y);
  c.scale(b.width / 100, b.height / 100);
  const w = s.pen.w;
  s.pen.w = (1.1 * side) / Math.max(b.width, b.height);
  axes(s.pen);
  trendLine(s.pen, up);
  s.pen.w = w;
  c.restore();
  block(
    c,
    scene.labels[0] ?? (up ? "incidents" : "morale"),
    b.x,
    b.y + b.height,
    b.width,
    s.box.height * 0.12,
    { max: 8 * s.u },
  );
  place(s, "toaster", part(s.box, 0.66, 0.42, 0.34, 0.56), { mood: up ? "panicking" : "crying" });
};

const venn: Setup = (s, scene) => {
  const names = scene.labels.length > 0 ? scene.labels : DEFAULTS.venn;
  const three = names.length > 2;
  const side = Math.min(s.box.width, s.box.height);
  const [x, y] = [s.box.x + (s.box.width - side) / 2, s.box.y + (s.box.height - side) / 2];
  const { c } = s.pen;
  c.save();
  c.translate(x, y);
  c.scale(side / 100, side / 100);
  const w = s.pen.w;
  s.pen.w = 1;
  vennCircles(s.pen, three);
  c.restore();
  s.pen.w = w;
  const at = three
    ? [
        [9, 24],
        [63, 24],
        [36, 70],
      ]
    : [
        [3, 40],
        [69, 40],
      ];
  at.forEach(([px, py], i) =>
    block(
      c,
      names[i] ?? "",
      x + side * (px! / 100),
      y + side * (py! / 100),
      side * 0.28,
      side * 0.2,
      { max: side * 0.07 },
    ),
  );
  if (!three)
    block(c, "us", x + side * 0.39, y + side * 0.4, side * 0.22, side * 0.2, { max: side * 0.08 });
};

const compare: Setup = (s, scene) => {
  const [no, yes] = texts(scene, DEFAULTS.compare);
  const hero = scene.actors[0]?.name ?? "toaster";
  [no!, yes!].forEach((text, i) => {
    const row = part(s.box, 0.02, 0.02 + i * 0.49, 0.96, 0.47);
    s.pen.form(rrect(row.x, row.y, row.width, row.height, 2 * s.u), i ? "#d8ecc9" : "#f6d5cc", {
      flat: true,
    });
    place(
      s,
      hero,
      part(row, 0.02, 0.04, 0.4, 0.92),
      i ? { mood: "smug", pose: "point" } : { mood: "angry", pose: "facepalm" },
    );
    card(s, part(row, 0.45, 0.12, 0.52, 0.76), text);
  });
};

const distracted: Setup = (s, scene) => {
  const [temptation, me, old] = texts(scene, DEFAULTS.distracted);
  place(s, "unicorn", part(s.box, 0.01, 0.12, 0.32, 0.66), { mood: "smug", flip: true });
  place(s, "dev", part(s.box, 0.32, 0.1, 0.36, 0.72), {
    mood: "surprised",
    pose: "walk",
    flip: true,
  });
  place(s, "colleague", part(s.box, 0.66, 0.1, 0.33, 0.72), {
    mood: "angry",
    pose: "shrug",
    flip: true,
  });
  [temptation!, me!, old!].forEach((t, i) =>
    card(s, part(s.box, 0.01 + i * 0.335, 0.83, 0.31, 0.15), t),
  );
};

const buttons: Setup = (s, scene) => {
  const names = texts(scene, DEFAULTS.buttons);
  names.slice(0, 2).forEach((text, i) => {
    card(s, part(s.box, 0.05 + i * 0.48, 0.02, 0.42, 0.18), text);
    place(s, "button", part(s.box, 0.08 + i * 0.48, 0.18, 0.36, 0.3));
  });
  place(s, "sweating-face", part(s.box, 0.2, 0.46, 0.6, 0.53));
};

const enlighten: Setup = (s, scene) => {
  const names = scene.labels.length > 1 ? scene.labels.slice(0, 4) : DEFAULTS.enlighten;
  const h = 1 / names.length;
  names.forEach((text, i) => {
    const row = part(s.box, 0.01, i * h + 0.008, 0.98, h - 0.016);
    const lit = i / Math.max(1, names.length - 1);
    s.pen.flat(
      rrect(row.x, row.y, row.width, row.height, s.u),
      ["#e6e2ec", "#d8e6f6", "#fbe6b8", "#ffd3b0"][Math.round(lit * 3)]!,
    );
    card(s, part(row, 0.02, 0.1, 0.56, 0.8), text);
    const grow = part(row, 0.6, -0.12 - lit * 0.08, 0.4, 1.12 + lit * 0.16);
    place(s, "brain", grow, {
      pose: i === names.length - 1 ? "glow" : "stand",
      color: ["#c9b4bd", HUE.pink, "#f59ab5", "#ffc2d4"][i],
    });
  });
};

const tower: Setup = (s, scene) => {
  const [top, tiny] = texts(scene, DEFAULTS.tower);
  const base = part(s.box, 0, 0.9, 1, 0);
  const tones = [HUE.blue, HUE.teal, HUE.yellow, HUE.orange, HUE.violet, HUE.green];
  const block1 = (x: number, y: number, w: number, h: number, tone: string) => {
    const b = part(s.box, x, y, w, h);
    s.pen.form(rrect(b.x, b.y, b.width, b.height, s.u), tone);
    return b;
  };
  // Heavy on the left, the whole load on one small block at the right.
  block1(0.1, 0.77, 0.3, 0.13, HUE.grey);
  const small = block1(0.56, 0.81, 0.06, 0.09, HUE.red);
  block1(0.12, 0.65, 0.54, 0.12, tones[0]!);
  [
    [0.16, 0.54, 0.2, 0.11],
    [0.38, 0.54, 0.26, 0.11],
    [0.2, 0.42, 0.42, 0.12],
    [0.18, 0.31, 0.18, 0.11],
    [0.4, 0.32, 0.24, 0.1],
    [0.15, 0.2, 0.52, 0.11],
  ].forEach(([x, y, w, h], i) => block1(x!, y!, w!, h!, tones[(i + 1) % 6]!));
  card(s, part(s.box, 0.18, 0.04, 0.46, 0.15), top!);
  card(s, part(s.box, 0.68, 0.6, 0.31, 0.16), tiny!);
  s.pen.line(
    [
      [s.box.x + s.box.width * 0.72, small.y - s.box.height * 0.05],
      [small.x + small.width, small.y],
    ],
    s.pen.w,
  );
  s.pen.line(
    [
      [base.x, base.y],
      [base.x + base.width, base.y],
    ],
    s.pen.w,
  );
};

const wanted: Setup = (s, scene) => {
  s.pen.form(rrect(s.box.x, s.box.y, s.box.width, s.box.height, s.u), "#efdcb0", { flat: true });
  const serif: TextStyle = { font: "serif", weight: 900, color: "#4a2f1c" };
  const head = part(s.box, 0.08, 0.04, 0.84, 0.17);
  block(s.pen.c, "WANTED", head.x, head.y, head.width, head.height, serif);
  const frame = part(s.box, 0.17, 0.23, 0.66, 0.5);
  s.pen.form(rrect(frame.x, frame.y, frame.width, frame.height, s.u), "#f8edcd", { flat: true });
  const who = scene.actors[0];
  place(s, who?.name ?? "cat", part(frame, 0.04, 0.05, 0.92, 0.92), { mood: who?.mood ?? "smug" });
  const foot = part(s.box, 0.08, 0.75, 0.84, 0.13);
  block(
    s.pen.c,
    scene.said ?? "for deleting a namespace",
    foot.x,
    foot.y,
    foot.width,
    foot.height,
    { ...serif, max: 9 * s.u },
  );
  const reward = part(s.box, 0.08, 0.89, 0.84, 0.08);
  block(s.pen.c, "REWARD: ONE DONUT", reward.x, reward.y, reward.width, reward.height, serif);
};

const evolution: Setup = (s, scene) => {
  const named = scene.actors.map((a) => a.name);
  const [first = "fish", last = "toaster"] = named.length > 1 ? named : ["fish", named[0]];
  // "From X to Y" leaves the steps between to us.
  const row: Name[] = named.length > 2 ? named.slice(0, 5) : [first, "duck", "dog", "dev", last];
  const floor = s.box.y + s.box.height * 0.76;
  const w = s.box.width / row.length;
  row.forEach((name, i) => {
    const size = Math.min(w * 1.04, s.box.height * 0.66) * (0.55 + (0.45 * (i + 1)) / row.length);
    figure(
      s.pen.c,
      name,
      s.box.x + i * w + (w - size) / 2,
      floor - size * 0.96,
      size,
      s.pen.random,
      {
        pose: i === row.length - 1 ? "cheer" : "walk",
        mood: i === row.length - 1 ? "sunglasses" : "neutral",
      },
    );
    const label = scene.labels[i];
    if (label)
      card(
        s,
        {
          x: s.box.x + i * w + w * 0.05,
          y: floor + 3 * s.u,
          width: w * 0.9,
          height: s.box.height * 0.16,
        },
        label,
      );
  });
  s.pen.line(
    [
      [s.box.x, floor],
      [s.box.x + s.box.width, floor],
    ],
    s.pen.w,
  );
};

const tree =
  (fill: string, face: Name): Setup =>
  (s, scene) => {
    const [head, ...rest] = texts(scene, scene.layout === "org" ? DEFAULTS.org : DEFAULTS.family);
    const kids = rest.slice(0, 4);
    const w = 0.98 / kids.length;
    const x = (i: number) => s.box.x + s.box.width * (0.01 + w * (i + 0.5));
    const Y = (t: number) => s.box.y + s.box.height * t;
    const mid = s.box.x + s.box.width / 2;
    place(s, face, part(s.box, 0.3, 0.01, 0.4, 0.27));
    card(s, part(s.box, 0.27, 0.3, 0.46, 0.14), head!, { fill });
    s.pen.line([
      [mid, Y(0.44)],
      [mid, Y(0.52)],
    ]);
    s.pen.line([
      [x(0), Y(0.52)],
      [x(kids.length - 1), Y(0.52)],
    ]);
    kids.forEach((text, i) => {
      s.pen.line([
        [x(i), Y(0.52)],
        [x(i), Y(0.59)],
      ]);
      card(s, part(s.box, 0.01 + w * i + 0.01, 0.59, w - 0.02, 0.17), text);
      const faces: Name[] = ["dev", "colleague", "coworker", "cat"];
      place(
        s,
        scene.layout === "org" ? faces[i]! : "toast",
        part(s.box, 0.01 + w * i, 0.77, w, 0.22),
      );
    });
  };

const mapped: Setup = (s, scene) => {
  const side = Math.min(s.box.width, s.box.height);
  const b = { x: s.box.x + (s.box.width - side) / 2, y: s.box.y, width: side, height: side };
  const { c } = s.pen;
  c.save();
  c.translate(b.x, b.y);
  c.scale(side / 100, side / 100);
  const w = s.pen.w;
  s.pen.w = 1;
  map(s.pen, { mood: "happy", pose: "stand" });
  c.restore();
  s.pen.w = w;
  texts(scene, DEFAULTS.map)
    .slice(0, 4)
    .forEach((text, i) => {
      const at = [
        [0.56, 0.62],
        [0.1, 0.4],
        [0.38, 0.16],
        [0.12, 0.74],
      ][i]!;
      card(s, part(b, at[0]!, at[1]!, 0.34, 0.13), text);
    });
};

const motivation: Setup = (s, scene) => {
  scenery(s.pen, s.box, scene.place ?? "mountain", false);
  const who = scene.actors[0];
  place(s, who?.name ?? "toaster", part(s.box, 0.3, 0.17, 0.4, 0.42), {
    mood: who?.mood ?? "sunglasses",
    pose: who?.pose ?? "cheer",
  });
  if (scene.said) card(s, part(s.box, 0.08, 0.86, 0.84, 0.12), scene.said);
  for (const x of [0.12, 0.88])
    s.pen.form(
      ellipse(s.box.x + s.box.width * x, s.box.y + s.box.height * 0.12, 4 * s.u),
      HUE.yellow,
      { w: s.pen.w * 0.6 },
    );
};

export const SETUPS: Partial<Record<Scene["layout"], Setup>> = {
  pie,
  line,
  venn,
  compare,
  distracted,
  buttons,
  enlighten,
  tower,
  wanted,
  evolution,
  org: tree("#fbe6b8", "ceo"),
  family: tree("#f6d5cc", "grandma"),
  map: mapped,
  motivation,
};
