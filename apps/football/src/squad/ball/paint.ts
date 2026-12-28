/** The ball's picture: six panels, three across and two down, each the same but for its wear. */
import { MARGIN } from "./mesh";

export interface Look {
  panel: string;
  /** The two strokes of a panel. */
  first: string;
  second: string;
}
export const WHITE: Look = { panel: "#eef0ea", first: "#14307a", second: "#ff6410" };
/** For snow. */
export const ORANGE: Look = { panel: "#ff7410", first: "#10206a", second: "#fff6e8" };

type Ctx = OffscreenCanvasRenderingContext2D;

/** Same numbers every time. */
function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647;
}

/** Both strokes of a panel, in a square of -1..1. */
function strokes(c: Ctx, look: Look): void {
  for (const [turn, color] of [
    [0, look.first],
    [Math.PI, look.second],
  ] as const) {
    c.save();
    c.rotate(turn);
    c.fillStyle = color;
    // A wide comet from a corner, thinning along one seam.
    c.beginPath();
    c.moveTo(-0.84, 0.82);
    c.bezierCurveTo(-0.97, 0.2, -0.78, -0.62, 0.62, -0.8);
    c.bezierCurveTo(-0.12, -0.54, -0.44, -0.12, -0.4, 0.34);
    c.bezierCurveTo(-0.37, 0.72, -0.62, 0.93, -0.84, 0.82);
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 0.055;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-0.24, 0.5);
    c.bezierCurveTo(-0.3, -0.06, 0.02, -0.44, 0.52, -0.62);
    c.stroke();
    c.restore();
  }
}

/** `tile`: texels a side of one face. */
export function paintBall(look: Look, tile: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(tile * 3, tile * 2);
  // Drawn by the processor: handing over a drawing of the graphics card would wait for all that the card still has to do.
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const half = (tile * (1 - 2 * MARGIN)) / 2;
  /** Texels per millimetre of arc: a face is 173 mm. */
  const mm = half / 86.4;
  for (let f = 0; f < 6; f++) {
    const rnd = dice(977 + f * 131);
    c.save();
    c.beginPath();
    c.rect((f % 3) * tile, Math.floor(f / 3) * tile, tile, tile);
    c.clip();
    c.translate((f % 3) * tile + tile / 2, Math.floor(f / 3) * tile + tile / 2);
    c.fillStyle = look.panel;
    c.fillRect(-tile / 2, -tile / 2, tile, tile);
    c.save();
    c.scale(half, half);
    strokes(c, look);
    c.restore();
    if (f === 0 || f === 3) {
      c.save();
      c.rotate(-Math.PI / 4);
      c.fillStyle = look === ORANGE ? look.second : look.first;
      c.font = `italic 800 ${8.5 * mm}px "Barlow Condensed", "Roboto Condensed", "Arial Narrow", sans-serif`;
      c.letterSpacing = `${1.1 * mm}px`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("FLOODLIGHT", 0, 0, 80 * mm);
      c.restore();
    }
    // Small ridges: a lattice of dimples, lit from above.
    const gap = 4.2 * mm;
    for (const [lift, ink] of [
      [-0.35, "rgba(255,255,255,0.3)"],
      [0.35, "rgba(20,24,40,0.1)"],
    ] as const) {
      c.fillStyle = ink;
      c.beginPath();
      for (let j = -Math.ceil(half / gap); j * gap < half; j++)
        for (let i = -Math.ceil(half / gap); i * gap < half; i++) {
          const x = (i + (j & 1) / 2) * gap;
          const y = j * gap + lift * mm;
          c.moveTo(x + 0.8 * mm, y);
          c.arc(x, y, 0.8 * mm, 0, Math.PI * 2);
        }
      c.fill();
    }
    // Grass stains and scuffs.
    for (let i = 0; i < 9; i++) {
      const [x, y] = [(rnd() - 0.5) * 2 * half, (rnd() - 0.5) * 2 * half];
      const r = (3 + 9 * rnd()) * mm;
      c.save();
      c.translate(x, y);
      c.rotate(rnd() * Math.PI);
      c.scale(1, 0.25 + 0.3 * rnd());
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      const tone = i % 3 === 2 ? "90,70,40" : "70,112,30";
      g.addColorStop(0, `rgba(${tone},${0.1 + 0.22 * rnd()})`);
      g.addColorStop(1, `rgba(${tone},0)`);
      c.fillStyle = g;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }
    c.lineWidth = Math.max(1, 0.25 * mm);
    for (let i = 0; i < 40; i++) {
      const [x, y] = [(rnd() - 0.5) * 2 * half, (rnd() - 0.5) * 2 * half];
      const a = rnd() * Math.PI;
      const l = (1 + 5 * rnd()) * mm;
      c.strokeStyle = `rgba(60,60,55,${0.08 + 0.2 * rnd()})`;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    // The seam: a soft shoulder, then 3 mm of groove, half of it on this panel.
    for (const [wide, ink] of [
      [8, "rgba(30,34,50,0.07)"],
      [5, "rgba(30,34,50,0.14)"],
      [3, "rgba(44,46,56,0.75)"],
      [1.2, "#23252d"],
    ] as const) {
      c.strokeStyle = ink;
      c.lineWidth = wide * mm;
      c.strokeRect(-half, -half, 2 * half, 2 * half);
    }
    c.restore();
  }
  return canvas;
}
