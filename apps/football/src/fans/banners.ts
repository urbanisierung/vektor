/** The supporters' own painted cloths on the rails of the stands: one mesh, one picture, nothing per frame. */
import { isLean, type MeshData } from "@vektor/engine";
import { add, cross, dot, mix, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Club } from "../clubs/list";
import type { Stage } from "../part";
import { SLOGANS } from "./bannerwords";
import { Camp, type Rail } from "./seats";

const MOST = 90;
const SHORT = 4;
const LONG = 11;
/** Columns of one banner's mesh: two triangles each. */
const COLUMNS = 20;
/** Cloths in the picture; the first ones are the home side's. */
const HOME_CLOTHS = 10;
const CLOTHS = 14;
const ROWS = CLOTHS / 2;

/** Where a cloth lies in the picture, in 0..1: two to a row, of different lengths. */
function cell(cloth: number): { x: number; y: number; w: number; h: number } {
  const row = cloth >> 1;
  const split = [0.4, 0.6, 0.5][row % 3]!;
  const second = cloth & 1;
  return { x: second ? split : 0, y: row / ROWS, w: second ? 1 - split : split, h: 1 / ROWS };
}

export interface Banner {
  /** Top edge along the rail, from the left as seen from the pitch. */
  path: V3[];
  height: number;
  away: boolean;
  /** Which painted cloth. */
  cloth: number;
  /** Which run of rails, and the metres of it that are covered. */
  line: number;
  from: number;
  to: number;
}

interface Line {
  points: V3[];
  /** Metres along the line, per point. */
  at: number[];
  drop: number;
  camp: Rail["camp"];
}

const gap3 = (a: V3, b: V3): number => Math.hypot(...sub(a, b));

/** Joins pieces that continue each other. */
function lines(rails: readonly Rail[]): Line[] {
  const out: Line[] = [];
  let heading: V3 = [0, 0, 0];
  for (const { from, to, drop, camp } of rails) {
    const length = gap3(from, to);
    if (length < 1e-3) continue;
    const way = unit(sub(to, from));
    let line = out[out.length - 1];
    const goesOn =
      line &&
      line.camp === camp &&
      gap3(line.points[line.points.length - 1]!, from) <= 0.1 &&
      dot(heading, way) > Math.cos((15 * Math.PI) / 180);
    if (!goesOn) out.push((line = { points: [from], at: [0], drop, camp }));
    line!.points.push(to);
    line!.at.push(line!.at[line!.at.length - 1]! + length);
    line!.drop = Math.min(line!.drop, drop);
    heading = way;
  }
  return out;
}

function pointAt({ points, at }: Line, s: number): V3 {
  let i = 1;
  while (i < at.length - 1 && at[i]! < s) i++;
  return mix(points[i - 1]!, points[i]!, (s - at[i - 1]!) / (at[i]! - at[i - 1]!));
}

/** Level direction out of the wall at `p`, towards the pitch at the origin. */
function outOf(p: V3, way: V3): V3 {
  const n = unit([-way[2], 0, way[0]]);
  return dot(n, p) > 0 ? scale(n, -1) : n;
}

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The cloth of this side whose shape suits `aspect` best, among those that have hung least. */
function pick(away: boolean, aspect: number, used: number[]): number {
  let best = -1;
  let cost = Infinity;
  for (let c = away ? HOME_CLOTHS : 0; c < (away ? CLOTHS : HOME_CLOTHS); c++) {
    const { w, h } = cell(c);
    const its = used[c]! * 0.5 + Math.abs(Math.log((2 * w) / h / aspect));
    if (its < cost) [best, cost] = [c, its];
  }
  used[best]!++;
  return best;
}

/** `n` of them, evenly picked. */
function thin<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[((i * list.length) / n) | 0]!);
}

/** Which banner hangs where. The same rails and seed give the same. */
export function placeBanners(rails: readonly Rail[], seed: number): Banner[] {
  const rnd = random(seed);
  const runs = lines(rails);
  // Where there is much to cover, longer cloths, so that 90 go round.
  const wanted = runs.reduce(
    (s, l) => s + l.at[l.at.length - 1]! * (l.camp === Camp.mixed ? 0.25 : 0.65),
    0,
  );
  const usual = Math.min(10, Math.max(6.5, wanted / MOST));
  const found: { line: number; from: number; to: number }[] = [];
  runs.forEach(({ at, drop, camp }, line) => {
    const end = at[at.length - 1]!;
    if (end < SHORT || drop < 0.3) return;
    const mixed = camp === Camp.mixed;
    const length = (): number =>
      Math.min(LONG, Math.max(SHORT, (mixed ? 5 : usual) + (rnd() - 0.5) * 4));
    const gap = (before: number): number => {
      const jitter = 0.6 + rnd() * 0.8;
      return mixed
        ? before * 3 * jitter
        : Math.min(5, Math.max(0.6, ((before * 0.35) / 0.65) * jitter));
    };
    let from = mixed ? rnd() * gap(5) : Math.min(rnd() * 1.5, end - SHORT);
    while (end - from >= SHORT) {
      const to = from + Math.min(length(), end - from);
      found.push({ line, from, to });
      from = to + gap(to - from);
    }
  });
  // Too many: the mixed stands give way first, evenly.
  const mixed = found.filter((f) => runs[f.line]!.camp === Camp.mixed);
  const camps = found.filter((f) => runs[f.line]!.camp !== Camp.mixed);
  const kept = new Set([...thin(camps, MOST), ...thin(mixed, Math.max(0, MOST - camps.length))]);
  const used = Array.from({ length: CLOTHS }, () => 0);
  return found
    .filter((f) => kept.has(f))
    .map(({ line, from, to }) => {
      const run = runs[line]!;
      const height = Math.min(run.drop, 1.1);
      const away = run.camp === Camp.away;
      const path = [
        pointAt(run, from),
        ...run.points.filter((_, i) => run.at[i]! > from + 0.05 && run.at[i]! < to - 0.05),
        pointAt(run, to),
      ];
      // To the right of who looks at the wall.
      const middle = (path.length - 1) >> 1;
      const [p, q] = [path[middle]!, path[middle + 1]!];
      const way = sub(q, p);
      if (dot(cross(way, [0, 1, 0]), outOf(p, way)) < 0) path.reverse();
      return { path, height, away, cloth: pick(away, (to - from) / height, used), line, from, to };
    });
}

/** Top and bottom points of one banner: sagging between its fixings, waving a little. */
function hang({ path, height }: Banner, rnd: () => number): { top: V3[]; low: V3[]; u: number[] } {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1]! + gap3(path[i - 1]!, path[i]!));
  const length = at[at.length - 1]!;
  const line: Line = { points: path, at, drop: height, camp: Camp.home };
  const columns = Math.min(COLUMNS, 2 * Math.max(1, Math.round(length / 1.2)));
  const stops = Array.from({ length: columns + 1 }, (_, i) => (i / columns) * length);
  // A column on every bend, or the cloth would cut through the wall there.
  for (let i = 1; i < path.length - 1; i++) {
    const near = Math.round((at[i]! / length) * columns);
    if (near > 0 && near < columns) stops[near] = at[i]!;
  }
  stops.sort((a, b) => a - b);
  const phase = rnd() * 6;
  const top: V3[] = [];
  const low: V3[] = [];
  stops.forEach((s, i) => {
    const p = pointAt(line, s);
    const before = pointAt(line, Math.max(0, s - 0.05));
    const after = pointAt(line, Math.min(length, s + 0.05));
    const n = outOf(p, sub(after, before));
    const sag = i % 2 ? 0.03 + rnd() * 0.04 : 0;
    const wave = 0.02 + 0.02 * Math.sin(phase + s * 3.1);
    const loose = 0.02 + 0.02 * Math.sin(phase * 2 + s * 4.3);
    top.push(add(p, add(scale(n, 0.025 + (i % 2 ? wave : 0.005)), [0, -sag, 0])));
    low.push(
      add(p, add(scale(n, 0.025 + loose), [0, -height - sag * 0.5 + (rnd() - 0.5) * 0.08, 0])),
    );
  });
  return { top, low, u: stops.map((s) => s / length) };
}

/** All banners as one mesh, front faces towards the pitch, UVs into the picture. */
export function bannerMesh(banners: readonly Banner[], seed = 1): MeshData {
  const rnd = random(seed);
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const banner of banners) {
    const { top, low, u } = hang(banner, rnd);
    const { x, y, w, h } = cell(banner.cloth);
    // A little inside the cell, so that the smaller copies of the picture do not bleed.
    const [ix, iy] = [w * 0.006, h * 0.03];
    const first = vertices.length / 8;
    top.forEach((t, i) => {
      const last = top.length - 1;
      const along = add(
        sub(top[Math.min(last, i + 1)]!, top[Math.max(0, i - 1)]!),
        sub(low[Math.min(last, i + 1)]!, low[Math.max(0, i - 1)]!),
      );
      const n = unit(cross(along, sub(t, low[i]!)));
      const s = x + ix + u[i]! * (w - 2 * ix);
      vertices.push(...t, ...n, s, y + iy, ...low[i]!, ...n, s, y + h - iy);
      if (i === last) return;
      const a = first + i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    });
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

type Paint = OffscreenCanvasRenderingContext2D;

const light = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return 0.21 * (n >> 16) + 0.72 * ((n >> 8) & 255) + 0.07 * (n & 255);
};

/** A supporters' own symbol, `r` half its height. */
function symbol(g: Paint, kind: number, x: number, y: number, r: number): void {
  g.beginPath();
  if (kind === 0) {
    // Lantern.
    g.rect(x - r * 0.5, y - r * 0.55, r, r * 1.2);
    g.rect(x - r * 0.7, y - r * 0.75, r * 1.4, r * 0.2);
    g.rect(x - r * 0.7, y + r * 0.65, r * 1.4, r * 0.2);
    g.arc(x, y - r * 0.82, r * 0.22, Math.PI, 0);
  } else if (kind === 1) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const d = i % 2 ? r * 0.42 : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
  } else if (kind === 2) {
    // Wave.
    for (const dy of [-0.35, 0.35]) {
      g.moveTo(x - r, y + r * dy);
      g.quadraticCurveTo(x - r * 0.5, y + r * (dy - 0.6), x, y + r * dy);
      g.quadraticCurveTo(x + r * 0.5, y + r * (dy + 0.6), x + r, y + r * dy);
      g.lineTo(x + r, y + r * (dy + 0.3));
      g.quadraticCurveTo(x + r * 0.5, y + r * (dy + 0.9), x, y + r * (dy + 0.3));
      g.quadraticCurveTo(x - r * 0.5, y + r * (dy - 0.3), x - r, y + r * (dy + 0.3));
      g.closePath();
    }
  } else {
    // Tower.
    g.moveTo(x - r * 0.55, y + r);
    g.lineTo(x - r * 0.3, y - r * 0.5);
    g.lineTo(x - r * 0.45, y - r * 0.5);
    g.lineTo(x, y - r);
    g.lineTo(x + r * 0.45, y - r * 0.5);
    g.lineTo(x + r * 0.3, y - r * 0.5);
    g.lineTo(x + r * 0.55, y + r);
  }
  g.fill();
}

/** One cloth into the box 0,0..w,h: ground, stripes, border, symbols, words, wear. */
function paintCloth(
  g: Paint,
  club: Club,
  words: string,
  style: number,
  w: number,
  h: number,
  rnd: () => number,
): void {
  const { shirt, second, print } = club.home;
  const all = [shirt, second, print, "#f1eee6", "#15181d"];
  const ground = all[style % 3 === 2 ? 1 : 0]!;
  const contrast = (c: string): number => Math.abs(light(c) - light(ground));
  const ink =
    [shirt, second, print].find((c) => contrast(c) > 110) ??
    all.reduce((best, c) => (contrast(c) > contrast(best) ? c : best));
  const trim = [shirt, second, print].find((c) => c !== ground && c !== ink) ?? ink;

  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  g.fillStyle = trim;
  if (style % 5 === 1) {
    for (const end of [0, 1])
      for (let i = 0; i < 3; i++) {
        const x = end ? w - h * (0.25 + i * 0.3) : h * (0.1 + i * 0.3);
        g.fillRect(x, 0, h * 0.14, h);
      }
  } else if (style % 5 === 3) {
    g.fillRect(0, h * 0.12, w, h * 0.07);
    g.fillRect(0, h * 0.81, w, h * 0.07);
  }
  g.strokeStyle = style % 2 ? ink : trim;
  g.lineWidth = h * 0.06;
  g.strokeRect(h * 0.06, h * 0.07, w - h * 0.12, h * 0.86);

  const marks = style % 5 === 1 ? 0 : h * 0.85;
  g.fillStyle = ink;
  if (marks) {
    const kind = club.id === "lanterns" ? 0 : club.id === "farol" ? 3 : (style >> 1) % 4;
    symbol(g, kind, marks * 0.6, h / 2, h * 0.27);
    symbol(g, kind, w - marks * 0.6, h / 2, h * 0.27);
  }

  // Big condensed capitals, letter by letter, each a little askew.
  const size = h * 0.66;
  g.font = `900 ${size}px Impact, Haettenschweiler, "Oswald", "Roboto Condensed", "Arial Narrow", sans-serif`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  const letters = [...words];
  const widths = letters.map((c) => g.measureText(c).width + size * 0.04);
  const total = widths.reduce((a, b) => a + b, 0);
  const room = w - (marks ? marks * 2.3 : h * 2.2);
  const squeeze = Math.min(1.25, room / total);
  let x = (w - total * squeeze) / 2;
  letters.forEach((c, i) => {
    const wide = widths[i]! * squeeze;
    g.save();
    g.translate(x + wide / 2, h * 0.53 + (rnd() - 0.5) * h * 0.04);
    g.rotate((rnd() - 0.5) * 0.07);
    g.scale(squeeze * (0.95 + rnd() * 0.1), 0.96 + rnd() * 0.08);
    g.strokeStyle = trim;
    g.lineWidth = size * 0.06;
    g.strokeText(c, 0, 0);
    g.fillStyle = ink;
    g.fillText(c, 0, 0);
    // A second pass of the brush, not quite on the first.
    g.globalAlpha = 0.45;
    g.fillText(c, (rnd() - 0.5) * size * 0.05, (rnd() - 0.5) * size * 0.05);
    g.restore();
    x += wide;
  });

  // Thin paint: the ground shows through in streaks.
  g.fillStyle = ground;
  g.globalAlpha = 0.28;
  for (let i = 0; i < w / 9; i++)
    g.fillRect(rnd() * w, h * (0.15 + rnd() * 0.7), h * (0.05 + rnd() * 0.3), 1 + rnd());
  // Folds from lying in a bag.
  for (let i = 1; i < 6; i++) {
    const fold = (i / 6) * w + (rnd() - 0.5) * h * 0.4;
    g.globalAlpha = 0.09;
    g.fillStyle = "#000";
    g.fillRect(fold, 0, h * 0.05, h);
    g.fillStyle = "#fff";
    g.fillRect(fold + h * 0.05, 0, h * 0.04, h);
  }
  // Dirt, mostly low.
  g.fillStyle = "#3b2f22";
  g.globalAlpha = 0.07;
  for (let i = 0; i < 70; i++) {
    g.beginPath();
    g.arc(rnd() * w, h * (1 - rnd() * rnd() * 0.8), h * (0.01 + rnd() * 0.07), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function paint(g: Paint, width: number, height: number, home: Club, away: Club): void {
  const rnd = random(11);
  for (let c = 0; c < CLOTHS; c++) {
    const club = c < HOME_CLOTHS ? home : away;
    const nth = c < HOME_CLOTHS ? c : c - HOME_CLOTHS;
    const words = SLOGANS[club.id]!;
    const { x, y, w, h } = cell(c);
    g.save();
    g.translate(x * width, y * height);
    g.beginPath();
    g.rect(0, 0, w * width, h * height);
    g.clip();
    paintCloth(g, club, words[nth % words.length]!, c, w * width, h * height, rnd);
    g.restore();
  }
}

export function createBanners(
  { engine, fixture }: Pick<Stage, "engine" | "fixture">,
  rails: readonly Rail[],
): void {
  const { home, away } = fixture;
  const seed = [...(home.id + away.id)].reduce((s, c) => Math.imul(s, 31) + c.charCodeAt(0), 7);
  const banners = placeBanners(rails, seed);
  if (!banners.length) return;
  const [width, height] = isLean(engine.context.quality.tier) ? [1024, 512] : [2048, 1024];
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return;
  paint(g, width, height, home, away);
  const picture = engine.createPicture(width, height);
  picture.update(canvas);
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  engine.addBatch({
    mesh: engine.addMesh(bannerMesh(banners, seed)),
    material: engine.addMaterial({ baseColor: [0.5, 0.5, 0.5], roughness: 0.9, picture }),
    transforms,
    instances: new Uint32Array([0]),
    castsShadow: false,
  });
}
