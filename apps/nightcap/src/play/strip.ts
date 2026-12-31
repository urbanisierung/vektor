/** The whole stage as a small strip, for screens that show a part of it: where everybody is, and what of it one sees. A finger on it goes there. */
import type { NightSim } from "../core/sim";
import { DREAMS, M, MATERIALS, S } from "../core/tuning";
import { F } from "../core/world";
import { COLOURS, css } from "../look/icons";
import { CELL } from "../look/ground";
import { el } from "./dom";
import type { Eye } from "./eye";

const TINTS = new Uint8ClampedArray(MATERIALS * 4);
for (const [m, r, g, b] of [
  [M.snow, 214, 226, 255],
  [M.thatch, 208, 160, 84],
  [M.pillow, 240, 160, 190],
  [M.loose, 180, 205, 255],
  [M.slide, 180, 205, 255],
  [M.hard, 84, 98, 158],
  [M.glass, 130, 226, 226],
  [M.board, 150, 106, 74],
  [M.water, 36, 104, 170],
] as const)
  TINTS.set([r, g, b, 255], m * 4);
/** Pictures between two looks at the town: people walk a cell in eight steps. */
const REST = 5;
/** Cells of air above what matters. */
const SKY = 6;

export interface Strip {
  readonly element: HTMLElement;
  /** Once a frame while it can be seen. */
  update(chosen: number): void;
}
export function createStrip(sim: NightSim, eye: Eye, moved: () => void): Strip {
  const canvas = el("canvas");
  const element = el("div", { cls: "strip", title: "The whole stage", aria: { hidden: "true" } }, canvas); // prettier-ignore
  const ink = canvas.getContext("2d")!;
  const small = document.createElement("canvas");
  const print = small.getContext("2d", { willReadFrequently: true })!;
  const dreams = DREAMS.map((d) => css(COLOURS[d]));
  let picture: ImageData | null = null;
  let [round, revision, wait] = [-1, -1, 0];
  let [wide, high] = [1, 1];
  new ResizeObserver(([entry]) => {
    const { width, height } = entry!.contentRect;
    const dots = Math.min(2, devicePixelRatio);
    [wide, high] = [Math.max(1, Math.round(width * dots)), Math.max(1, Math.round(height * dots))];
    [canvas.width, canvas.height, wait] = [wide, high, 0];
  }).observe(element);
  const go = (e: PointerEvent): void => {
    const box = element.getBoundingClientRect();
    eye.x = ((e.clientX - box.left) / box.width) * sim.night.world.level.w * CELL;
    eye.y = (1 - (e.clientY - box.top) / box.height) * (eye.used + SKY) * CELL;
    moved();
  };
  element.addEventListener("pointerdown", (e) => {
    element.setPointerCapture(e.pointerId);
    go(e);
  });
  element.addEventListener("pointermove", (e) => element.hasPointerCapture(e.pointerId) && go(e));

  const draw = (): void => {
    const { world } = sim.night;
    const { w, h } = world.level;
    const tall = eye.used + SKY;
    if (!picture || picture.width !== w || picture.height !== h) {
      [small.width, small.height] = [w, h];
      picture = print.createImageData(w, h);
      revision = -1;
    }
    if (round !== sim.round || revision !== world.revision) {
      [round, revision] = [sim.round, world.revision];
      const { data } = picture;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const [from, to] = [world.cells[y * w + x]! * 4, ((h - 1 - y) * w + x) * 4];
          for (let k = 0; k < 4; k++) data[to + k] = TINTS[from + k]!;
        }
      print.putImageData(picture, 0, 0);
    }
    const [sx, sy] = [wide / w, high / tall];
    ink.clearRect(0, 0, wide, high);
    ink.imageSmoothingEnabled = false;
    ink.drawImage(small, 0, h - tall, w, tall, 0, 0, wide, high);
    const dot = Math.max(2.5, high * 0.055);
    ink.fillStyle = "#ffcf6e";
    for (const b of world.level.beds) ink.fillRect((b.x + 0.5) * sx - dot * 1.4, high - b.y * sy - dot * 2.6, dot * 2.8, dot * 2.6); // prettier-ignore
    for (let i = 0; i < world.count; i++) {
      if (!world.active(i)) continue;
      const dream = world.get(i, F.dream);
      ink.fillStyle = world.get(i, F.state) === S.awake ? "#ff6a48" : dream ? dreams[dream - 1]! : "#fffbe8"; // prettier-ignore
      ink.beginPath();
      ink.arc((world.get(i, F.x) + 0.5) * sx, high - (world.get(i, F.y) + 2) * sy, i === chosenNow ? dot * 1.5 : dot, 0, 7); // prettier-ignore
      ink.fill();
      if (i !== chosenNow) continue;
      ink.lineWidth = dot * 0.5;
      ink.strokeStyle = "#0e1640";
      ink.stroke();
    }
    // What the picture shows of it.
    ink.lineWidth = Math.max(2, high * 0.035);
    ink.strokeStyle = "#ffcf6e";
    const [x0, x1] = [Math.max(0, (eye.left / CELL) * sx), Math.min(wide, (eye.right / CELL) * sx)];
    ink.strokeRect(x0 + 1, 1, x1 - x0 - 2, high - 2);
  };
  let chosenNow = -1;
  return {
    element,
    update(chosen) {
      chosenNow = chosen;
      if (--wait > 0) return;
      wait = REST;
      draw();
    },
  };
}
