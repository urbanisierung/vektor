/** The almanac's curve: how high the sea stands at every hour of a day, where one is now, and how high one stands oneself. */
import { SEA } from "../core/grid";
import { DUSK, level, type Tide } from "../core/tide";

export interface Drawn {
  tide: Tide;
  /** 0..1, or -1 for a day that is not now. */
  part: number;
  /** Layer that the feet stand on, or null. */
  feet: number | null;
  /** Layers from the middle to the upper and lower edge. */
  most?: number;
}
const INK = "#1d3a4a";
export function drawChart(canvas: HTMLCanvasElement, { tide, part, feet, most = 12 }: Drawn): void {
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const [w, h] = [canvas.clientWidth || 200, canvas.clientHeight || 60];
  if (canvas.width !== Math.round(w * ratio)) canvas.width = Math.round(w * ratio);
  if (canvas.height !== Math.round(h * ratio)) canvas.height = Math.round(h * ratio);
  const c = canvas.getContext("2d");
  if (!c) return;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  const y = (layers: number): number => h / 2 - (layers / (most + 1)) * (h / 2 - 3);
  // Night on the paper.
  c.fillStyle = "#1d3a4a2e";
  c.fillRect(DUSK * w, 0, w, h);
  c.strokeStyle = "#1d3a4a55";
  c.lineWidth = 1;
  c.setLineDash([2, 4]);
  c.beginPath();
  c.moveTo(0, y(0));
  c.lineTo(w, y(0));
  c.stroke();
  c.setLineDash([]);
  const curve = (): void => {
    for (let x = 0; x <= w; x += 2) c.lineTo(x, y(level(tide, x / w)));
  };
  c.beginPath();
  c.moveTo(0, h);
  curve();
  c.lineTo(w, h);
  c.closePath();
  c.fillStyle = tide.spring ? "#2a8aa0b8" : "#4aa9b8a0";
  c.fill();
  c.beginPath();
  curve();
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.stroke();
  if (feet !== null) {
    const f = y(Math.max(-most, Math.min(most, feet - SEA)));
    const dry = feet - SEA >= tide.high;
    c.strokeStyle = dry ? "#3d7a3a" : "#c9402c";
    c.lineWidth = 1.6;
    c.setLineDash([5, 3]);
    c.beginPath();
    c.moveTo(0, f);
    c.lineTo(w, f);
    c.stroke();
    c.setLineDash([]);
  }
  if (part >= 0) {
    c.beginPath();
    c.arc(part * w, y(level(tide, part)), 4.5, 0, 7);
    c.fillStyle = "#c9402c";
    c.fill();
    c.strokeStyle = "#fff6e2";
    c.lineWidth = 1.6;
    c.stroke();
  }
}
/** "1.5 m" */
export const metres = (layers: number): string => `${(layers / 2).toFixed(1)} m`;
/** What the sea is doing now. */
export function hourName(part: number): string {
  if (part < 0.05) return "Dawn";
  if (part < 0.27) return "The sea goes out";
  if (part < 0.44) return "Low water";
  if (part < 0.62) return "The sea comes back";
  if (part < 0.66) return "Dusk";
  if (part < 0.81) return "The sea rises";
  if (part < 0.87) return "High water";
  return "The sea falls";
}
