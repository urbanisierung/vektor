/** Palmouth as the tourist office prints it: one hand, six districts. Drawn once, used large and small. */
import type { City } from "../core/city";
import { LAND, OPEN, type P2, POND, spread } from "../core/map";
import { tracks } from "../core/tram";

/** The part of the world on it, metres, and pixels to a metre. */
export const CHART = { x: -290, z: -430, wide: 740, high: 900 } as const;
export const SCALE = 1.6;
const SOIL = { fingers: "#e6cfae", lines: "#eedcb8", mount: "#cddcae", moon: "#d9dfb5", cuff: "#ecd3b4", thumb: "#f0cfc0" } as const; // prettier-ignore
const HOUSE = { fingers: "#c9835c", lines: "#c9a673", mount: "#b9a06c", moon: "#c29f6d", cuff: "#bf8f68", thumb: "#d28a78" } as const; // prettier-ignore

export function drawChart(city: City): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CHART.wide * SCALE;
  canvas.height = CHART.high * SCALE;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#6fb0ae";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.scale(SCALE, SCALE);
  g.translate(-CHART.x, -CHART.z);
  const path = (shape: readonly P2[]): void => {
    g.beginPath();
    for (const [i, p] of shape.entries()) g[i ? "lineTo" : "moveTo"](...spread(p));
    g.closePath();
  };
  // Water in lines along the shore, as engravers did it.
  g.lineJoin = "round";
  for (const [wide, hue] of [
    [26, "#7cbab6"],
    [17, "#8ac4bd"],
    [8, "#9fd0c6"],
  ] as const)
    // prettier-ignore
    for (const s of LAND) {
      path(s);
      g.lineWidth = wide;
      g.strokeStyle = hue;
      g.stroke();
    }
  for (const s of LAND) {
    path(s);
    g.fillStyle = SOIL.lines;
    g.fill();
  }
  g.save();
  g.beginPath();
  for (const s of LAND) for (const [i, p] of s.entries()) g[i ? "lineTo" : "moveTo"](...spread(p)); // prettier-ignore
  g.clip();
  for (let z = CHART.z; z < CHART.z + CHART.high; z += 5)
    for (let x = CHART.x; x < CHART.x + CHART.wide; x += 5) {
      g.fillStyle = SOIL[city.district(x + 2.5, z + 2.5)];
      g.fillRect(x, z, 5.3, 5.3);
    }
  g.restore();
  for (const s of LAND) {
    path(s);
    g.lineWidth = 1.6;
    g.strokeStyle = "#35506066";
    g.stroke();
  }
  for (const o of OPEN) {
    path(o.shape);
    g.fillStyle = o.park ? "#a9c98a" : "#f2e4c4";
    g.fill();
  }
  g.fillStyle = "#6fb0ae";
  g.beginPath();
  g.ellipse(POND.x, POND.z, POND.r, POND.r / 1.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#8fb473";
  for (const t of city.trees) {
    if (t.kind === 2) continue;
    g.beginPath();
    g.arc(t.x, t.z, 2.2 * t.size, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = "round";
  for (const [more, hue] of [
    [1.6, "#b9a47c"],
    [0, "#fffaf0"],
  ] as const)
    // prettier-ignore
    for (const e of city.edges) {
      const [a, b] = [city.nodes[e.a]!, city.nodes[e.b]!];
      g.beginPath();
      g.moveTo(a.x, a.z);
      g.lineTo(b.x, b.z);
      g.lineWidth = e.half * 1.9 + more * 2;
      g.strokeStyle = !more && e.cls === "avenue" ? "#ffe1a0" : hue;
      g.setLineDash(e.tunnel && !more ? [3, 5] : []);
      g.stroke();
    }
  g.setLineDash([]);
  g.strokeStyle = "#d8412f";
  g.lineWidth = 1.1;
  for (const t of tracks(city)) {
    g.beginPath();
    for (let i = 0; i < t.points.length; i += 2) g[i ? "lineTo" : "moveTo"](t.points[i]!, t.points[i + 1]!); // prettier-ignore
    g.stroke();
  }
  for (const b of city.buildings) {
    g.save();
    g.translate(b.x, b.z);
    g.rotate(-b.yaw);
    g.fillStyle = b.place ? "#7a4a3c" : HOUSE[city.district(b.x, b.z)];
    g.fillRect(-b.hw, -b.hd, b.hw * 2, b.hd * 2);
    g.fillStyle = "#0000001c";
    g.fillRect(0, -b.hd, b.hw, b.hd * 2);
    g.restore();
  }
  return canvas;
}
export const chartX = (x: number): number => (x - CHART.x) * SCALE;
export const chartZ = (z: number): number => (z - CHART.z) * SCALE;
