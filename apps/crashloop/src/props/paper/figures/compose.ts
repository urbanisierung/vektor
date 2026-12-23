/** From a description to a picture: the scene that `understand` found, laid into a box. */
import type { Ctx, Random } from "../../types";
import { INK, PAPER_WHITE, Pen, rrect } from "./ink";
import { figure } from "./library";
import { type Box, scenery } from "./scenery";
import { card, part, SETUPS, type Stage } from "./setups";
import { flame } from "./tech";
import { block } from "./type";
import { type Actor, type Scene, understand } from "./understand";

export { understand } from "./understand";

interface Placed {
  actor: Actor;
  x: number;
  y: number;
  size: number;
  flip?: boolean;
  pose?: string | undefined;
}

/** Drawn looking left; everyone else who can turn looks right. */
const LEFTWARD = new Set(["dinosaur", "fish", "duck", "unicorn", "snail"]);
const PEOPLE = new Set(["dev", "manager", "colleague", "coworker", "grandma", "ceo"]);

const turn = (p: Placed, right: boolean): void => {
  // Words on a figure would read backwards in a mirror.
  if (!["ghost", "pod", "trophy", "laptop", "tombstone", "medal"].includes(p.actor.name))
    p.flip = right === LEFTWARD.has(p.actor.name);
};

/** Where everybody stands: groups side by side, what rests on or under another in its group. */
function arrange(s: Stage, scene: Scene, floor: number): Placed[] {
  const all = scene.actors.slice(0, 5);
  const relations = scene.relations.filter((r) => r.a < all.length && r.b < all.length);
  const attached = new Map<number, { to: number; kind: string }>();
  for (const { a, b, kind } of relations)
    if (["on", "under", "front", "behind", "holds"].includes(kind) && !attached.has(b))
      attached.set(b, { to: a, kind });
  const roots = all.map((_, i) => i).filter((i) => !attached.has(i));
  const weight = (i: number) => Math.min(all[i]!.count, 4) ** 0.7;
  const total = roots.reduce((n, i) => n + weight(i), 0);
  const { box } = s;
  const top = box.y + box.height * 0.04;
  const placed: Placed[] = [];
  const at = new Map<number, Placed>();
  let left = box.x + box.width * 0.02;
  for (const i of roots) {
    const actor = all[i]!;
    const width = (box.width * 0.96 * weight(i)) / total;
    const stacked = [...attached.values()].some(
      (v) => v.to === i && (v.kind === "on" || v.kind === "under"),
    );
    const n = actor.count;
    const rows = n > 3 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const size = Math.min(
      (width / perRow) * (n > 1 ? 1.08 : 1),
      (floor - top) / (rows === 2 ? 1.75 : stacked ? 1.55 : 1),
      box.width * 0.96,
    );
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const x = left + width / 2 + ((k % perRow) - (inRow - 1) / 2) * (width / perRow) - size / 2;
      const y = floor - size * 0.96 - (rows - 1 - row) * size * 0.72;
      const made: Placed = { actor, x, y, size };
      placed.push(made);
      if (k === 0) at.set(i, made);
    }
    left += width;
  }
  for (const [i, { to, kind }] of attached) {
    const host = at.get(to);
    if (!host) continue;
    const actor = all[i]!;
    const h = host.size;
    const beside: Placed = { actor, x: host.x, y: host.y, size: h };
    if (kind === "on" || kind === "under") {
      // The one on top is the first of the two named for "on", the second for "under".
      const [upper, lower] = kind === "on" ? [host, beside] : [beside, host];
      lower.size = Math.min(h, (floor - top) / 1.55);
      upper.size = lower.size * 0.72;
      lower.x = upper.x = 0;
      const middle = host.x + h / 2;
      lower.x = middle - lower.size / 2;
      lower.y = floor - lower.size * 0.96;
      upper.x = middle - upper.size / 2;
      upper.y = lower.y - upper.size * 0.82;
      if (kind === "on") placed.splice(placed.indexOf(host), 0, beside);
      else placed.push(beside);
      at.set(i, beside);
      continue;
    }
    if (kind === "holds") {
      if (actor.name === "mug" && (host.actor.name === "toaster" || PEOPLE.has(host.actor.name))) {
        host.pose = "hold";
        continue;
      }
      Object.assign(beside, { size: h * 0.42, x: host.x + h * 0.63, y: host.y + h * 0.4 });
      placed.push(beside);
    } else if (kind === "front") {
      // "A in front of B": A keeps its place, B looms behind it.
      Object.assign(beside, { size: h * 1.1, x: host.x + h * 0.25, y: floor - h * 1.16 });
      host.size = h * 0.72;
      host.x -= h * 0.08;
      host.y = floor - host.size * 0.92;
      placed.splice(placed.indexOf(host), 0, beside);
    } else {
      Object.assign(beside, { size: h * 0.7, x: host.x - h * 0.2, y: floor - h * 0.66 });
      placed.push(beside);
    }
    at.set(i, beside);
  }
  for (const { a, b, kind } of relations) {
    const [from, to] = [at.get(a), at.get(b)];
    if (!from || !to) continue;
    if (kind === "looks") turn(from, to.x > from.x);
    if (kind === "chases") {
      from.pose = to.pose = "run";
      turn(from, to.x > from.x);
      turn(to, to.x > from.x);
    }
  }
  return placed;
}

function tableau(s: Stage, scene: Scene): void {
  const { box, pen, u } = s;
  const speech = scene.said;
  const under = scene.caption;
  const floor = scenery(
    pen,
    part(box, 0, 0, 1, under ? 0.84 : 1),
    scene.place,
    scene.burning ?? false,
  );
  const stageTop = speech ? box.height * 0.27 : 0;
  const inner: Box = {
    x: box.x,
    y: box.y + stageTop,
    width: box.width,
    height: box.height - stageTop,
  };
  const placed = arrange({ ...s, box: inner }, scene, floor);
  for (const p of placed) {
    // Whatever the arrangement asked for, nobody leaves the picture.
    const size = Math.min(p.size, box.width, floor - box.y);
    const x = Math.max(box.x, Math.min(p.x, box.x + box.width - size));
    const y = Math.max(box.y + stageTop, Math.min(p.y, box.y + box.height - size));
    const { actor } = p;
    if (actor.burning) {
      flame(pen, x + size * 0.2, y + size * 0.94, size * 0.4, size * 0.8);
      flame(pen, x + size * 0.8, y + size * 0.94, size * 0.45, size * 0.95);
    }
    figure(pen.c, actor.name, x, y, size, pen.random, {
      mood: actor.mood,
      pose:
        p.pose ??
        actor.pose ??
        (actor.burning && actor.name === "server-rack" ? "burning" : undefined),
      color: actor.color,
      flip: p.flip,
    });
    if (actor.burning) flame(pen, x + size * 0.52, y + size * 0.99, size * 0.22, size * 0.28);
  }
  if (speech) {
    const speaker = placed.reduce((a, b) => (b.size > a.size ? b : a), placed[0]!);
    const tip = Math.max(
      box.x + 8 * u,
      Math.min(box.x + box.width - 8 * u, speaker.x + speaker.size * 0.5),
    );
    const b = part(box, 0.04, 0.02, 0.92, 0.2);
    const foot = b.y + b.height;
    card(s, b, speech);
    pen.flat(
      [
        [tip - 4 * u, foot - pen.w],
        [tip + 4 * u, foot - pen.w],
        [tip - u, foot + 7 * u],
      ],
      PAPER_WHITE,
    );
    pen.line(
      [
        [tip - 4 * u, foot],
        [tip - u, foot + 7 * u],
        [tip + 4 * u, foot],
      ],
      pen.w * 0.7,
      INK,
    );
  }
  if (under) {
    const b = part(box, 0.02, 0.85, 0.96, 0.14);
    block(pen.c, under, b.x, b.y, b.width, b.height, { max: 9 * u, weight: 800 });
  }
}

function panels(s: Stage, scene: Scene): void {
  const n = scene.panels.length;
  const wide = s.box.width / s.box.height;
  // Panels stay near square: three of them go below each other unless the box is wide.
  const columns = n === 4 ? 2 : wide >= (n === 2 ? 0.9 : 1.6) ? n : 1;
  const rows = Math.ceil(n / columns);
  const gap = 2.5 * s.u;
  const w = (s.box.width - gap * (columns - 1)) / columns;
  const h = (s.box.height - gap * (rows - 1)) / rows;
  scene.panels.forEach((panel, i) => {
    const b = {
      x: s.box.x + (i % columns) * (w + gap),
      y: s.box.y + Math.floor(i / columns) * (h + gap),
      width: w,
      height: h,
    };
    const inset = s.u;
    paint(
      s.pen,
      { x: b.x + inset, y: b.y + inset, width: w - 2 * inset, height: h - 2 * inset },
      panel,
    );
    s.pen.line(rrect(b.x, b.y, w, h, s.u), s.pen.w, INK, true);
    const title = scene.labels[i];
    if (title)
      card(
        s,
        {
          x: b.x + 2 * s.u,
          y: b.y + 2 * s.u,
          width: Math.min(w * 0.5, 30 * s.u),
          height: 10 * s.u,
        },
        title.toUpperCase(),
        { weight: 900 },
      );
  });
}

function paint(pen: Pen, box: Box, scene: Scene): void {
  if (box.width <= 0 || box.height <= 0) return;
  const s: Stage = { pen, box, u: Math.min(box.width, box.height) / 100 };
  const { c } = pen;
  c.save();
  c.beginPath();
  c.rect(box.x, box.y, box.width, box.height);
  c.clip();
  const before = pen.w;
  pen.w = 1.3 * s.u;
  if (scene.layout === "panels") panels(s, scene);
  else (SETUPS[scene.layout] ?? tableau)(s, scene);
  pen.w = before;
  c.restore();
}

/** Draws what `description` says into the box. */
export function compose(c: Ctx, description: string, box: Box, random: Random): void {
  c.save();
  try {
    paint(new Pen(c, random), box, understand(description));
  } catch {
    // A picture on a wall must not take the game down: the mascot stands in.
    const size = Math.min(box.width, box.height);
    if (size > 0) figure(c, "toaster", box.x, box.y, size, random);
  }
  c.restore();
}
