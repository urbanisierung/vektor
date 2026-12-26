/** Draws a case: one function per kind of thing, for both sides of the game. */
import type { Box, Case, Flow, Node, Point } from "../rules/bpmn";
import { type Door, kindOf, type State } from "../rules/play";
import { along, centre, flowTrack, type Track } from "./geometry";
import { drawIcon } from "./icons";
import type { Look } from "./palette";

export const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

/** What the picture shows beside the state of the case. */
export interface View {
  c: Case;
  state: State;
  time: number;
  /** Nodes and flows a token has been to. */
  seen: Set<string>;
  /** The live token's ways on. */
  doors: Door[];
  /** Where light falls from, in the case's own units. */
  lamps: Point[];
  /** 0 to 1: the light that floods a closed case. */
  flood: number;
  tracks: Map<string, Track>;
  /** In the Ministry: what has been closed, and which case is next. */
  closed: Set<string>;
  next: string | null;
  hub: boolean;
  /** The line in the player's hand. */
  pull: { flow: string; track: Track; target: string | null } | null;
  picked: string | null;
}

type Ctx = CanvasRenderingContext2D;

/** Lines of text that fit a width; remembered, as measuring is slow. */
const wrapped = new Map<string, string[]>();
export function wrap(ctx: Ctx, text: string, width: number, size: number): string[] {
  const key = `${size}|${width}|${text}`;
  let lines = wrapped.get(key);
  if (lines) return lines;
  lines = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  wrapped.set(key, lines);
  return lines;
}
/** To be called when the fonts have come. */
export const forgetText = (): void => wrapped.clear();

/** How much light reaches a point: 1 beside a token, a third far away. */
function light(view: View, look: Look, at: Point): number {
  if (!look.night || view.hub) return 1;
  let best = 0;
  for (const lamp of view.lamps) {
    const d = Math.hypot(lamp.x - at.x, lamp.y - at.y);
    best = Math.max(best, 1 - Math.max(0, d - 70) / 380);
  }
  return Math.max(0.55, best, view.flood);
}

function stroke(ctx: Ctx, track: Track, from = 0, to = track.length): void {
  ctx.beginPath();
  const start = along(track, from);
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i < track.points.length; i++)
    if (track.at[i]! > from && track.at[i]! < to)
      ctx.lineTo(track.points[i]!.x, track.points[i]!.y);
  const end = along(track, to);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
}

function arrow(ctx: Ctx, track: Track, size: number): void {
  const tip = along(track, track.length);
  const back = along(track, track.length - size);
  const a = Math.atan2(tip.y - back.y, tip.x - back.x);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - size * Math.cos(a - 0.4), tip.y - size * Math.sin(a - 0.4));
  ctx.lineTo(tip.x - size * Math.cos(a + 0.4), tip.y - size * Math.sin(a + 0.4));
  ctx.closePath();
  ctx.fill();
}

/** A line that glows, or one in ink. */
function glow(ctx: Ctx, look: Look, track: Track, color: string, strength: number): void {
  ctx.strokeStyle = color;
  if (look.night && strength > 0) {
    const alpha = ctx.globalAlpha;
    ctx.globalCompositeOperation = "lighter";
    for (const [width, a] of [
      [16, 0.05],
      [8, 0.1],
      [4, 0.18],
    ] as const) {
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha * a * strength;
      stroke(ctx, track);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = alpha;
  }
  ctx.lineWidth = 1.7;
  stroke(ctx, track);
}

/** A thread that has come loose: it swings, and frays at its end. */
export function swinging(track: Track, time: number, amount: number): Track {
  const points = track.points.length > 12 ? track.points : resample(track, 60);
  const at = points.map((_, i) => (i / (points.length - 1)) * track.length);
  return {
    at,
    length: track.length,
    points: points.map((p, i) => {
      const k = i / (points.length - 1);
      const calm = Math.sin(Math.PI * k) * amount;
      return {
        x: p.x + Math.sin(time * 1.7 + k * 7) * calm,
        y: p.y + Math.cos(time * 1.3 + k * 6) * calm,
      };
    }),
  };
}
const resample = (track: Track, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => along(track, (i / n) * track.length));

function drawFlow(ctx: Ctx, look: Look, view: View, flow: Flow): void {
  const pulled = view.pull?.flow === flow.id ? view.pull : null;
  let track = pulled?.track ?? view.tracks.get(flow.id)!;
  const door = view.doors.find((d) => d.flow.id === flow.id);
  const seen = view.seen.has(flow.id);
  const redrawn = flow.id in view.state.targets;
  const loose = flow.loose || redrawn;
  if (loose) track = swinging(track, view.time, look.night ? 2.4 : 1.6);
  const middle = along(track, track.length / 2);
  const lit = Math.max(light(view, look, middle), door?.open ? 1 : 0);
  ctx.globalAlpha = look.night ? lit * (seen || door?.open || loose ? 1 : 0.75) : 1;
  const color = loose ? look.loose : door?.open || seen ? look.bright : look.line;
  const strength = Math.max(door?.open ? 1.3 : seen ? 0.7 : loose ? 0.9 : 0.15, view.flood * 1.6);
  glow(ctx, look, track, color, strength);
  ctx.fillStyle = color;
  arrow(ctx, track, 9);

  // Small lights show which way it runs.
  if (look.night) {
    const gap = 74;
    const speed = door?.open ? 60 : 22;
    ctx.fillStyle = door?.open ? "#fff6dc" : color;
    for (let d = (view.time * speed) % gap; d < track.length - 6; d += gap) {
      const p = along(track, d);
      ctx.beginPath();
      ctx.arc(p.x, p.y, door?.open ? 2.4 : 1.4, 0, 7);
      ctx.fill();
    }
  }

  const from = view.c.nodes.get(flow.from)!;
  // BPMN marks the default with a small stroke across the line.
  if (flow.fallback) {
    const p = along(track, 13);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y + 5);
    ctx.lineTo(p.x + 5, p.y - 5);
    ctx.stroke();
  }
  if (flow.when) {
    // The thing a door asks for hangs on it.
    const bag = view.state.bag[from.pool]!;
    flow.when.forEach((term, i) => {
      const p = along(track, 24 + i * 23);
      const holds = bag.includes(term.item) === term.has;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, 7);
      ctx.fillStyle = holds ? look.bright : look.shape;
      ctx.fill();
      ctx.strokeStyle = holds ? look.bright : look.line;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = holds ? look.shape : look.line;
      drawIcon(ctx, term.item, p.x, p.y, 15, false, 1.3);
    });
  }
  if (loose && flow.loose) {
    // Its end is a bead one can take hold of, with frayed threads.
    const tip = along(track, track.length - 13);
    ctx.strokeStyle = ctx.fillStyle = look.loose;
    ctx.globalAlpha = look.night ? 0.9 : 1;
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      const a = tip.angle + Math.PI + i * 0.42 + Math.sin(view.time * 2 + i) * 0.12;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(
        tip.x + Math.cos(a) * 9,
        tip.y + Math.sin(a) * 9,
        tip.x + Math.cos(a + i * 0.2) * 17,
        tip.y + Math.sin(a + i * 0.2) * 17,
      );
      ctx.stroke();
    }
    const big = look.night ? 0 : 1;
    const beat = 1 + Math.sin(view.time * 4) * 0.12;
    if (big) {
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 21 * beat, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, big ? 9 : 4, 0, 7);
    ctx.fill();
    if (view.picked === flow.id) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 15, 0, 7);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function label(ctx: Ctx, look: Look, text: string, box: Box, alpha: number, size = 13): void {
  if (!text) return;
  ctx.font = `500 ${size}px ${FONT}`;
  const lines = wrap(ctx, text, Math.max(box.w, 40), size);
  const c = centre(box);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // A shadow in the colour of the ground keeps it apart from lines behind.
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = look.ground;
  ctx.fillStyle = look.text;
  ctx.globalAlpha = alpha;
  lines.forEach((line, i) => {
    const y = c.y + (i - (lines.length - 1) / 2) * size * 1.1;
    ctx.strokeText(line, c.x, y);
    ctx.fillText(line, c.x, y);
  });
  ctx.globalAlpha = 1;
}

function shapeFill(ctx: Ctx, look: Look, b: Box): CanvasGradient {
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, look.shapeTop);
  g.addColorStop(1, look.shape);
  return g;
}

function outline(ctx: Ctx, node: Node, kind: Node["kind"], grow = 0): void {
  const { x, y, w, h } = node.box;
  const c = centre(node.box);
  ctx.beginPath();
  if (kind === "task" || kind === "sub")
    ctx.roundRect(x - grow, y - grow, w + 2 * grow, h + 2 * grow, 9 + grow);
  else if (kind === "xor" || kind === "and") {
    const r = w / 2 + grow * 1.4;
    ctx.moveTo(c.x, c.y - r);
    ctx.lineTo(c.x + r, c.y);
    ctx.lineTo(c.x, c.y + r);
    ctx.lineTo(c.x - r, c.y);
    ctx.closePath();
  } else ctx.arc(c.x, c.y, w / 2 + grow, 0, 7);
}

function drawNode(ctx: Ctx, look: Look, view: View, node: Node): void {
  const c = centre(node.box);
  const kind = kindOf(view.state, node);
  const frame = node.kind === "sub" && !view.hub;
  const next =
    !view.pull && look.night && view.doors.some((d) => d.open && d.to === node.id) && !frame;
  const seen = view.seen.has(node.id) || view.closed.has(node.id);
  const target = view.pull?.target === node.id;
  const lit = Math.max(light(view, look, c), next ? 1 : 0);
  const turned = node.id in view.state.turned;
  const loose = node.loose || turned;
  const isNext = view.next === node.id;

  // An open way on breathes.
  if (next || target || isNext || (view.flood > 0 && !frame)) {
    const wave = 0.5 + 0.5 * Math.sin(view.time * 4);
    ctx.strokeStyle = target ? look.loose : look.bright;
    for (const grow of [3, 7, 12]) {
      ctx.globalAlpha =
        (target ? 0.5 : next || isNext ? 0.12 + 0.22 * wave : view.flood * 0.22) * (1 - grow / 18);
      ctx.lineWidth = 4;
      outline(ctx, node, kind, grow * (0.8 + 0.3 * wave));
      ctx.stroke();
    }
  }

  ctx.globalAlpha = lit;
  outline(ctx, node, kind);
  if (frame) {
    ctx.fillStyle = look.night ? "rgba(120, 190, 170, 0.045)" : "rgba(36, 52, 71, 0.04)";
    ctx.fill();
  } else {
    ctx.fillStyle = shapeFill(ctx, look, node.box);
    ctx.fill();
  }
  ctx.strokeStyle = loose ? look.loose : seen || next || isNext ? look.bright : look.line;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = kind === "end" ? 4 : kind === "sub" ? 1.4 : 1.8;
  ctx.stroke();
  if (kind === "throw" || kind === "catch" || kind === "boundary") {
    ctx.lineWidth = 1.4;
    outline(ctx, node, kind, -3.5);
    ctx.stroke();
  }

  if (kind === "xor" || kind === "and") {
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    const r = kind === "xor" ? 7 : 10;
    ctx.beginPath();
    if (kind === "xor") {
      ctx.moveTo(c.x - r, c.y - r);
      ctx.lineTo(c.x + r, c.y + r);
      ctx.moveTo(c.x + r, c.y - r);
      ctx.lineTo(c.x - r, c.y + r);
    } else {
      ctx.moveTo(c.x - r, c.y);
      ctx.lineTo(c.x + r, c.y);
      ctx.moveTo(c.x, c.y - r);
      ctx.lineTo(c.x, c.y + r);
    }
    ctx.stroke();
    if (node.loose && !look.night) {
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 38 + Math.sin(view.time * 4) * 3, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (node.event)
    drawIcon(
      ctx,
      node.event,
      c.x,
      c.y,
      node.event === "timer" ? 21 : 17,
      kind === "throw" || (kind === "end" && node.event !== "message"),
    );

  if (kind === "task") {
    drawIcon(ctx, node.marker, node.box.x + 13, node.box.y + 13, 13, node.marker === "send", 1.2);
    ctx.font = `500 16px ${FONT}`;
    const lines = wrap(ctx, node.name, node.box.w - 22, 16);
    ctx.fillStyle = look.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) =>
      ctx.fillText(line, c.x, c.y + 2 + (i - (lines.length - 1) / 2) * 17),
    );
    badges(ctx, look, view, node);
  } else if (view.hub && kind === "sub") {
    const closed = view.closed.has(node.id);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = look.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = wrap(ctx, node.name, node.box.w - 20, 18);
    lines.forEach((line, i) =>
      ctx.fillText(line, c.x, c.y - 8 + (i - (lines.length - 1) / 2) * 19),
    );
    // BPMN's plus of a closed subprocess; a tick once the case is done.
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = closed ? look.bright : look.line;
    const [bx, by] = [c.x, node.box.y + node.box.h - 14];
    ctx.strokeRect(bx - 8, by - 8, 16, 16);
    ctx.beginPath();
    if (closed) {
      ctx.moveTo(bx - 4.5, by);
      ctx.lineTo(bx - 1, by + 4);
      ctx.lineTo(bx + 5, by - 4);
    } else {
      ctx.moveTo(bx - 5, by);
      ctx.lineTo(bx + 5, by);
      ctx.moveTo(bx, by - 5);
      ctx.lineTo(bx, by + 5);
    }
    ctx.stroke();
  } else if (frame) {
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = look.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(node.name, node.box.x + 12, node.box.y + 9);
    fuse(ctx, look, view, node);
  }
  ctx.globalAlpha = 1;
  if (node.label && kind !== "task") label(ctx, look, node.name, node.label, Math.max(lit, 0.6));
}

/** What a task gives (on its upper rim), needs or takes away (to the left of it). */
function badges(ctx: Ctx, look: Look, view: View, node: Node): void {
  const bag = view.state.bag[node.pool]!;
  const lost = node.takes.filter((i) => !node.needs.includes(i));
  let x = node.box.x + node.box.w - 14;
  const y = node.box.y;
  const coin = (item: string, fill: string, line: string, struck = false): void => {
    ctx.beginPath();
    ctx.arc(x, y, 11.5, 0, 7);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = struck ? look.loose : look.bright;
    ctx.stroke();
    ctx.strokeStyle = line;
    drawIcon(ctx, item, x, y, 15, false, 1.3);
    if (struck) {
      ctx.strokeStyle = look.loose;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 8);
      ctx.lineTo(x + 8, y - 8);
      ctx.stroke();
    }
    x -= 26;
  };
  for (const item of node.gives) coin(item, look.bright, look.night ? look.shape : look.shapeTop);
  for (const item of lost) coin(item, look.shape, look.text, true);
  if (!node.needs.length) return;
  x -= 14;
  ctx.fillStyle = look.muted;
  for (const item of node.needs) {
    const holds = bag.includes(item);
    coin(item, look.shape, holds ? look.bright : look.muted);
  }
  // From what it needs to what it gives.
  ctx.fillStyle = look.bright;
  const ax = node.box.x + node.box.w - 14 - node.gives.length * 26 + 7;
  ctx.beginPath();
  ctx.moveTo(ax - 7, y - 5);
  ctx.lineTo(ax + 1, y);
  ctx.lineTo(ax - 7, y + 5);
  ctx.fill();
}

/** The clock of a subprocess burns round its frame. */
function fuse(ctx: Ctx, look: Look, view: View, node: Node): void {
  const timer = [...view.c.nodes.values()].find((n) => n.host === node.id && n.event === "timer");
  const token = view.state.tokens.find((t) => t.clock !== null);
  if (!timer || !token) return;
  const { x, y, w, h } = node.box;
  const round = 2 * (w + h);
  ctx.save();
  ctx.setLineDash([round * (token.clock! / timer.beats), round]);
  ctx.strokeStyle = look.loose;
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(view.time * 9);
  ctx.lineWidth = 4;
  ctx.beginPath();
  // From the timer round the frame, back to it.
  const start = centre(timer.box).x;
  ctx.moveTo(start, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  ctx.font = `600 34px ${FONT}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = look.loose;
  ctx.fillText(String(token.clock), x + w - 14, y + 8);
}

function drawPools(ctx: Ctx, look: Look, c: Case): void {
  for (const [i, pool] of c.pools.entries()) {
    if (!pool.box) continue;
    const { x, y, w, h } = pool.box;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fillStyle = look.night
      ? i
        ? "rgba(127, 230, 212, 0.035)"
        : "rgba(255, 217, 143, 0.03)"
      : "rgba(36, 52, 71, 0.03)";
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = look.line;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 24, y);
    ctx.lineTo(x + 24, y + h);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x + 12.5, y + h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = look.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pool.name, 0, 0);
    ctx.restore();
  }
}

export function drawCase(ctx: Ctx, look: Look, view: View): void {
  const { c } = view;
  ctx.lineCap = ctx.lineJoin = "round";
  drawPools(ctx, look, c);
  const nodes = [...c.nodes.values()];
  if (!view.hub) for (const n of nodes) if (n.kind === "sub") drawNode(ctx, look, view, n);
  for (const wire of c.wires) {
    const [a, b] = [wire.points[0]!, wire.points[wire.points.length - 1]!];
    ctx.save();
    ctx.strokeStyle = look.muted;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 6]);
    if (look.night) ctx.lineDashOffset = -view.time * 9;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  const flows = [...c.flows.values()];
  for (const flow of flows) if (!flow.loose) drawFlow(ctx, look, view, flow);
  for (const n of nodes) if (n.kind !== "sub" || view.hub) drawNode(ctx, look, view, n);
  // Loose ends lie on top, so that one can always take hold of them.
  for (const flow of flows) if (flow.loose) drawFlow(ctx, look, view, flow);
  for (const flow of flows) {
    if (!flow.name || flow.when) continue;
    const p = along(view.tracks.get(flow.id)!, 30);
    const side = Math.abs(Math.cos(p.angle)) > 0.7 ? { x: 0, y: -10 } : { x: 13, y: 0 };
    label(
      ctx,
      look,
      flow.name,
      { x: p.x + side.x - 20, y: p.y + side.y - 8, w: 40, h: 16 },
      0.8,
      12,
    );
  }
}

export function tracksOf(c: Case, s: State): Map<string, Track> {
  return new Map([...c.flows.values()].map((f) => [f.id, flowTrack(c, s, f)]));
}
