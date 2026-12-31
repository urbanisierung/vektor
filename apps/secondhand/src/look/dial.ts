/** The face of the clock: night-blue enamel with stars and leaf gold, drawn once on a canvas. */
import { Chance } from "../core/chance";
import { ARENA, GLARE } from "../core/tuning";

const TAU = Math.PI * 2;
const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const GOLD = "#e0ab45";

export function drawDial(size: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext("2d")!;
  /** Pixels a metre. */
  const m = size / 2 / ARENA;
  c.translate(size / 2, size / 2);
  const ground = c.createRadialGradient(0, 0, GLARE.radius * m, 0, 0, ARENA * m);
  ground.addColorStop(0, "#27407c");
  ground.addColorStop(0.55, "#16275a");
  ground.addColorStop(1, "#0c1638");
  c.fillStyle = ground;
  c.fillRect(-size / 2, -size / 2, size, size);
  const chance = new Chance(12);
  // Clouds in the enamel.
  for (let i = 0; i < 90; i++) {
    const [a, r] = [chance.next() * TAU, (3 + chance.next() * 8) * m];
    const [x, y, w] = [Math.cos(a) * r, Math.sin(a) * r, chance.between(0.8, 2.6) * m];
    const g = c.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, chance.next() < 0.5 ? "rgb(70 110 190 / 0.10)" : "rgb(4 8 30 / 0.16)");
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - w, y - w, w * 2, w * 2);
  }
  c.strokeStyle = c.fillStyle = GOLD;
  const ring = (r: number, wide: number): void => {
    c.lineWidth = wide * m;
    c.beginPath();
    c.arc(0, 0, r * m, 0, TAU);
    c.stroke();
  };
  const star = (x: number, y: number, r: number, points: number, deep = 0.4): void => {
    c.beginPath();
    for (let k = 0; k < points * 2; k++) {
      const a = (k / points / 2) * TAU - TAU / 4;
      const d = k % 2 ? r * deep : r;
      c.lineTo((x + Math.cos(a) * d) * m, (y + Math.sin(a) * d) * m);
    }
    c.closePath();
    c.fill();
  };
  // Stars between the rings, and lines that make pictures of some.
  const sky: [number, number][] = [];
  for (let i = 0; i < 230; i++) {
    const [a, r] = [chance.next() * TAU, chance.between(3.4, 7.7)];
    const at: [number, number] = [Math.cos(a) * r, Math.sin(a) * r];
    if (sky.length < 46 && sky.every(([x, y]) => Math.hypot(x - at[0], y - at[1]) > 0.75)) {
      sky.push(at);
      star(...at, chance.between(0.09, 0.17), chance.next() < 0.3 ? 8 : 4, 0.32);
    } else {
      c.beginPath();
      c.arc(at[0] * m, at[1] * m, chance.between(0.012, 0.035) * m, 0, TAU);
      c.fill();
    }
  }
  c.lineWidth = 0.022 * m;
  sky.forEach(([x, y], i) => {
    if (i % 4 === 3) return;
    const near = sky
      .filter((s) => s[0] !== x || s[1] !== y)
      .toSorted((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0]!;
    c.beginPath();
    c.moveTo(x * m, y * m);
    c.lineTo(near[0] * m, near[1] * m);
    c.stroke();
  });
  // The sun around the flame: here one is dazzled.
  c.save();
  for (let k = 0; k < 24; k++) {
    c.rotate(TAU / 24);
    c.beginPath();
    c.moveTo(-0.16 * m, 1.5 * m);
    if (k % 2) {
      c.lineTo(0, (GLARE.radius - 0.12) * m);
    } else {
      c.quadraticCurveTo(-0.2 * m, 2.2 * m, 0.1 * m, 2.7 * m);
      c.quadraticCurveTo(0.02 * m, 2.1 * m, 0.16 * m, 1.5 * m);
    }
    c.lineTo(0.16 * m, 1.5 * m);
    c.fill();
  }
  c.restore();
  ring(1.45, 0.07);
  ring(GLARE.radius, 0.09);
  ring(GLARE.radius + 0.17, 0.025);
  ring(7.95, 0.05);
  ring(8.08, 0.02);
  ring(9.75, 0.03);
  ring(10.32, 0.03);
  // Minutes as on a railway, hours as numbers.
  for (let k = 0; k < 60; k++) {
    c.save();
    c.rotate((k / 60) * TAU);
    if (k % 5 === 0) star(0, -10.03, 0.2, 4, 0.45);
    else c.fillRect(-0.022 * m, -10.32 * m, 0.044 * m, 0.57 * m);
    c.restore();
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `700 ${1.45 * m}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif`;
  ROMAN.forEach((n, k) => {
    c.save();
    c.rotate((k / 12) * TAU);
    c.translate(0, -8.88 * m);
    // Those below stand on their feet, too.
    if (k > 3 && k < 9) c.rotate(Math.PI);
    c.scale(0.86, 1);
    c.fillText(n, 0, 0.05 * m);
    c.restore();
  });
  return canvas;
}
