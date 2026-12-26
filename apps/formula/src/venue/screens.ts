/** What the big screens show: the game's own picture, with the first five below; on phones and `low` the running order alone. */
import { type Engine, isLean, type MeshData } from "@vektor/engine";
import { CAR_STRIDE, CARS, Car, lapOf, Word } from "@vektor/formula-wasm";
import { Shape } from "@vektor/shell/shape";
import type { Part, Stage } from "../part";
import { TEAMS } from "./brands";
import type { Placed } from "./index";
import { SCREEN } from "./models/circuit";

const [WIDTH, HEIGHT] = [512, 288];
/** Metres from which a screen is worth new pictures, and how many a second. */
const SEEN = 420;
const RATE = 12;
const LEAN_RATE = 1.5;

function face(): MeshData {
  const [x, y] = [SCREEN.width / 2, SCREEN.height / 2];
  const shape = new Shape();
  shape.face(
    [
      [x, SCREEN.y - y, SCREEN.z],
      [-x, SCREEN.y - y, SCREEN.z],
      [-x, SCREEN.y + y, SCREEN.z],
      [x, SCREEN.y + y, SCREEN.z],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
  );
  return shape.build();
}

export function addScreens(engine: Engine, placed: Placed) {
  const picture = engine.createPicture(WIDTH, HEIGHT);
  const count = placed.matrices.length / 16;
  engine.addBatch({
    mesh: engine.addMesh(face()),
    material: engine.addMaterial({
      baseColor: [0.012, 0.012, 0.014],
      roughness: 0.35,
      emissive: [2.6, 2.6, 2.7],
      picture,
    }),
    transforms: placed.transforms,
    instances: Uint32Array.from({ length: count }, (_, i) => i),
    castsShadow: false,
  });
  return picture;
}

export function createScreens({ engine, sim, still }: Stage, placed: Placed | undefined): Part {
  if (!placed) return { update() {} };
  const picture = addScreens(engine, placed);
  const { matrices } = placed;
  const lean = isLean(engine.context.quality.tier);
  const sheet = new OffscreenCanvas(WIDTH, HEIGHT);
  const c = sheet.getContext("2d", { alpha: false })!;
  c.textBaseline = "middle";
  const canvas = document.querySelector("canvas");
  let waits = 0;

  const draw = (): void => {
    const { words, floats } = sim;
    // A canvas that nothing was drawn on yet would spoil the whole sheet.
    const shows = !lean && canvas !== null && engine.stats.drawCalls > 0;
    c.fillStyle = "#0b0f18";
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (shows) {
      const high = (canvas.width * HEIGHT) / WIDTH;
      const top = Math.max(0, (canvas.height - high) / 2);
      c.drawImage(canvas, 0, top, canvas.width, Math.min(high, canvas.height), 0, 0, WIDTH, HEIGHT);
    }
    const rows = Math.min(shows ? 5 : 8, words[Word.count]!);
    const leader = words[Word.order]!;
    const lap = Math.max(1, lapOf(words[Word.cars + leader]!));
    const step = 33;
    c.fillStyle = "rgba(8, 10, 16, 0.78)";
    c.fillRect(10, 10, shows ? 148 : WIDTH - 20, step * rows + 32);
    c.fillStyle = "#fff";
    c.font = "700 19px Arial, sans-serif";
    c.textAlign = "left";
    c.fillText(`LAP ${Math.min(lap, words[Word.laps]!)} / ${words[Word.laps]!}`, 20, 27);
    for (let place = 0; place < rows; place++) {
      const car = words[Word.order + place]!;
      const team = TEAMS[car % TEAMS.length]!;
      const y = 58 + place * step - 2;
      c.fillStyle = team.back;
      c.fillRect(44, y - 12, shows ? 50 : 210, 25);
      c.fillStyle = team.ink;
      c.font = "900 18px Arial, sans-serif";
      c.fillText(shows ? `${car + 1}` : `${team.name}   ${car + 1}`, 52, y + 1);
      c.fillStyle = "#fff";
      c.fillText(`${place + 1}`, 18, y + 1);
      const gap = floats[car * CAR_STRIDE + Car.gap]!;
      if (place > 0 && gap > 0 && gap < 200) {
        c.font = "600 16px Arial, sans-serif";
        c.fillText(`+${gap.toFixed(1)}`, shows ? 102 : 380, y + 1);
      }
    }
    picture.update(sheet);
  };
  const near = (): boolean => {
    const [x, , z] = engine.camera.position;
    for (let i = 0; i < matrices.length; i += 16)
      if (Math.hypot(matrices[i + 12]! - x!, matrices[i + 14]! - z!) < SEEN) return true;
    return false;
  };
  return {
    update(dt) {
      waits -= dt;
      if (waits > 0 && !still) return;
      if (sim.words[Word.count]! > CARS || !near()) return;
      waits = 1 / (lean ? LEAN_RATE : RATE);
      // After this frame is drawn and before the browser takes the picture away from the canvas.
      queueMicrotask(draw);
    },
  };
}
