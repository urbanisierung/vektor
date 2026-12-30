/** The shapes of the diagram as inlays in the paving, with their names, drawn on canvases. */
import type { Engine, MaterialId, MeshData } from "@vektor/engine";
import { drawIcon } from "../look/icons";
import { dice } from "../look/noise";
import type { Node } from "../rules/bpmn";
import type { Place } from "./plan";

const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const BRASS = "#c08a35";
const INK = "#1d3a36";

export type Paint = (c: OffscreenCanvasRenderingContext2D, w: number, h: number) => void;

/** Pale stone, cut to slabs that follow the shape. */
function stone(c: OffscreenCanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const roll = dice(seed);
  c.fillStyle = "#e4d8c0";
  c.fillRect(0, 0, w, h);
  const step = 76;
  for (let y = 0, row = 0; y < h; y += step, row++)
    for (let x = -roll(0, 90); x < w; x += 118) {
      const v = Math.round(roll(-9, 9));
      c.fillStyle = `rgb(${226 + v},${214 + v},${190 + v})`;
      c.fillRect(x, y, 116, step - 2);
    }
  for (let i = 0; i < w * 1.6; i++) {
    c.fillStyle = i % 2 ? "rgba(120,100,70,.10)" : "rgba(255,250,235,.16)";
    const r = roll(0.6, 3.4);
    c.fillRect(roll(0, w), roll(0, h), r, r);
  }
  c.strokeStyle = "rgba(110,95,70,.4)";
  c.lineWidth = 2;
  for (let y = 0; y < h; y += step) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
}

/** Words in as many lines as they need, as large as they fit. */
export function words(
  c: OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  most: number,
): void {
  c.textAlign = "center";
  c.textBaseline = "middle";
  const all = text.split(/\s+/).filter(Boolean);
  for (let size = most; size >= 12; size -= 3) {
    c.font = `600 ${size}px ${FONT}`;
    const lines: string[] = [];
    let line = "";
    for (const word of all) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > w) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    const fits = lines.length * size * 0.98 <= h && lines.every((l) => c.measureText(l).width <= w);
    if (!fits && size > 14) continue;
    lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 0.98));
    return;
  }
}

const inlay = (c: OffscreenCanvasRenderingContext2D, wide: number, path: () => void): void => {
  c.strokeStyle = INK;
  c.lineWidth = wide + 6;
  c.beginPath();
  path();
  c.stroke();
  c.strokeStyle = BRASS;
  c.lineWidth = wide;
  c.beginPath();
  path();
  c.stroke();
};

const EVENT: Record<string, string> = {
  message: "message",
  signal: "signal",
  timer: "timer",
  error: "error",
};
export const iconOf = (node: Node): string =>
  node.kind === "task" ? node.marker || "user" : (EVENT[node.event ?? ""] ?? "");

function plate(place: Place): { w: number; h: number; paint: Paint } {
  const { node, form } = place;
  if (form === "slab")
    return {
      w: 768,
      h: Math.round((768 * place.hd) / place.hw / 4) * 4,
      paint(c, w, h) {
        stone(c, w, h, Math.round(place.x * 7 + place.z));
        inlay(c, 7, () => c.roundRect(20, 20, w - 40, h - 40, 46));
        c.strokeStyle = c.fillStyle = INK;
        drawIcon(c, iconOf(node), 82, 80, 66, false, 5);
        words(c, node.name, w / 2, h * 0.56, w * 0.82, h * 0.6, 104);
      },
    };
  if (form === "diamond")
    return {
      w: 384,
      h: 384,
      paint(c, w) {
        stone(c, w, w, 9);
        const m = w / 2;
        const r = m - 20;
        inlay(c, 8, () => {
          c.moveTo(m, m - r);
          c.lineTo(m + r, m);
          c.lineTo(m, m + r);
          c.lineTo(m - r, m);
          c.closePath();
        });
        cross(c, node.kind === "and", m, m, 66, 26);
      },
    };
  return {
    w: 320,
    h: 320,
    paint(c, w) {
      stone(c, w, w, 5);
      const m = w / 2;
      const thick = node.kind === "end" ? 17 : 6;
      inlay(c, thick, () => c.arc(m, m, m - 22, 0, 7));
      if (node.kind !== "end" && node.kind !== "start")
        inlay(c, thick, () => c.arc(m, m, m - 42, 0, 7));
      c.strokeStyle = c.fillStyle = INK;
      const filled = node.kind === "throw" || node.kind === "end";
      drawIcon(c, iconOf(node), m, m, 138, filled && node.event !== "message", 8);
    },
  };
}

/** The mark in a gateway: a cross for "one of them", a plus for "all of them". */
export function cross(
  c: OffscreenCanvasRenderingContext2D,
  plus: boolean,
  x: number,
  y: number,
  r: number,
  wide: number,
): void {
  c.save();
  c.translate(x, y);
  if (!plus) c.rotate(Math.PI / 4);
  c.fillStyle = INK;
  c.fillRect(-r, -wide / 2, r * 2, wide);
  c.fillRect(-wide / 2, -r, wide, r * 2);
  c.restore();
}

export class Prints {
  private readonly canvas = new OffscreenCanvas(8, 8);
  private readonly context = this.canvas.getContext("2d", { willReadFrequently: true })!;
  constructor(private readonly engine: Engine) {}

  /** A material that shows what `paint` draws. */
  make(w: number, h: number, paint: Paint, roughness = 0.7, more = {}): MaterialId {
    const picture = this.engine.createPicture(w, h);
    this.canvas.width = w;
    this.canvas.height = h;
    paint(this.context, w, h);
    picture.update(this.canvas);
    return this.engine.addMaterial({ baseColor: [0.6, 0.55, 0.45], roughness, picture, ...more });
  }
  floor(place: Place): MaterialId {
    const { w, h, paint } = plate(place);
    return this.make(w, h, paint, 0.66);
  }
  /** Enamel with words on it, and maybe icons. */
  sign(
    text: string,
    icons: readonly { name: string; not: boolean }[] = [],
    colour = "#143c3a",
  ): MaterialId {
    return this.make(
      384,
      112,
      (c, w, h) => {
        c.fillStyle = colour;
        c.fillRect(0, 0, w, h);
        const shine = c.createLinearGradient(0, 0, 0, h);
        shine.addColorStop(0, "rgba(255,255,255,.14)");
        shine.addColorStop(1, "rgba(0,0,0,.12)");
        c.fillStyle = shine;
        c.fillRect(0, 0, w, h);
        c.strokeStyle = "#e2b35e";
        c.lineWidth = 5;
        c.beginPath();
        c.roundRect(9, 9, w - 18, h - 18, 12);
        c.stroke();
        c.fillStyle = c.strokeStyle = "#fff3d6";
        const room = icons.length * 78;
        const left = (w - room) / 2;
        if (text) words(c, text, left, h / 2 + 3, w - room - 46, h - 26, 62);
        icons.forEach(({ name, not }, i) => {
          const x = text ? w - room - 8 + i * 78 + 32 : w / 2 + (i - (icons.length - 1) / 2) * 84;
          c.strokeStyle = "#fff3d6";
          drawIcon(c, name, x, h / 2, 66, false, 4.5);
          if (!not) return;
          c.strokeStyle = "#ff6242";
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(x - 32, h / 2 + 30);
          c.lineTo(x + 32, h / 2 - 30);
          c.stroke();
        });
      },
      0.28,
      { clearcoat: 0.6 },
    );
  }
}

/** A level plate on top of a place, its picture upright when north is up. */
export function plateMesh(place: Place, lift: number): MeshData {
  const { form, hw, hd } = place;
  const rim: [number, number][] =
    form === "slab"
      ? round(hw, hd, 0.75)
      : form === "diamond"
        ? [
            [0, -hw],
            [-hw, 0],
            [0, hw],
            [hw, 0],
          ]
        : Array.from({ length: 48 }, (_, i) => {
            const a = (-i / 48) * Math.PI * 2;
            return [Math.cos(a) * hw, Math.sin(a) * hw];
          });
  const vertices: number[] = [];
  const put = (x: number, z: number): void => {
    vertices.push(
      place.x + x,
      place.y + lift,
      place.z + z,
      0,
      1,
      0,
      0.5 + x / (2 * hw),
      0.5 + z / (2 * hd),
    );
  };
  put(0, 0);
  for (const [x, z] of rim) put(x, z);
  const n = rim.length;
  const indices = rim.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % n)]);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** A rectangle with round corners, counter-clockwise seen from above. */
export function round(hw: number, hd: number, r: number, steps = 6): [number, number][] {
  const list: [number, number][] = [];
  const corners = [
    [hw - r, hd - r, 0],
    [hw - r, -hd + r, -1],
    [-hw + r, -hd + r, -2],
    [-hw + r, hd - r, -3],
  ] as const;
  for (const [x, z, quarter] of corners)
    for (let i = 0; i <= steps; i++) {
      const a = ((quarter + 1 - i / steps) * Math.PI) / 2;
      list.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    }
  return list;
}

/** An upright board of w x h whose picture shows on both faces, its middle at the origin, facing +z. */
export function boardMesh(w: number, h: number, thick = 0.05): MeshData {
  const [a, b, d] = [w / 2, h / 2, thick / 2];
  const v: number[] = [];
  for (const s of [1, -1])
    for (const [x, y] of [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ] as const)
      v.push(x * s, y, d * s, 0, 0, s, 0.5 + x / w, 0.5 - y / h);
  return {
    vertices: new Float32Array(v),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]),
  };
}
