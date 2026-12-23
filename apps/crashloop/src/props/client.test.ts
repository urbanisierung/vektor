import type { Engine, MeshData } from "@vektor/engine";
import { expect, test, vi } from "vite-plus/test";
import { areaOf } from "../building/plan";
import { startProps, type PropsWorker } from "./client";
import type { Plan, SheetSpec } from "./plan";
import type { Answer, Ask } from "./worker";

const { min, max } = areaOf("spine");
const eye = [(min[0] + max[0]) / 2, min[1] + 1.6, (min[2] + max[2]) / 2] as const;
const ahead = [0, 0, -1];
const mesh: MeshData = { vertices: new Float32Array(24), indices: new Uint32Array([0, 1, 2]) };
const sheet = (from?: string): SheetSpec => ({
  mesh,
  paper: { width: 300, height: 200 },
  below: { baseColor: [1, 1, 1] },
  middle: [eye[0], eye[1], eye[2] - 1],
  radius: 0.2,
  normal: [0, 0, 1],
  room: 0,
  ...(from && { from }),
});

function run(sheets: SheetSpec[]) {
  const asks: Ask[] = [];
  const pictures: { width: number; updates: number }[] = [];
  const batches: { visible: boolean }[] = [];
  const engine = {
    context: { quality: { tier: "high" } },
    createTransforms: () => ({ write() {} }),
    addMesh: () => 0,
    addMaterial: () => 0,
    addBatch: () => batches[batches.push({ visible: true }) - 1],
    createPicture(width: number, height: number) {
      const picture = { width, height, updates: 0, update: () => picture.updates++, destroy() {} };
      pictures.push(picture);
      return picture;
    },
    setPicture() {},
  } as unknown as Engine;
  const worker = Object.assign(new EventTarget(), {
    postMessage: (ask: Ask) => void asks.push(ask),
  });
  const props = startProps(engine, worker as PropsWorker);
  const say = (data: Answer) => worker.dispatchEvent(new MessageEvent("message", { data }));
  const close = vi.fn();
  return {
    props,
    asks,
    pictures,
    batches,
    close,
    frames(count: number) {
      for (let i = 0; i < count; i++) props.update(1 / 60, eye, ahead);
    },
    plan: () => say({ plan: { items: [], solids: [], sheets } satisfies Plan }),
    painted: () => say({ picture: { close } as unknown as ImageBitmap }),
  };
}

test("the props come later, as the story then has them", () => {
  const { props, plan, frames, batches } = run([sheet(), sheet("first-day"), sheet("toast-day")]);
  frames(2);
  props.show(new Set(["first-day"]));
  expect(props.inspect(eye, ahead)).toBeNull();
  plan();
  frames(5);
  expect(batches.map((b) => b.visible)).toEqual([true, true, false]);
});

test("one drawing is asked for at a time, and no frame waits for it", () => {
  const { plan, frames, asks, pictures, painted, close } = run([sheet()]);
  plan();
  frames(10);
  expect(asks).toHaveLength(1);
  painted();
  expect(pictures[0]!.updates).toBe(1);
  expect(close).toHaveBeenCalledOnce();
  frames(10);
  expect(asks).toHaveLength(2);
  expect(asks[1]!.width).toBeGreaterThan(asks[0]!.width);
  // The sharp picture takes its room only once it is painted.
  expect(pictures).toHaveLength(1);
  painted();
  expect(pictures[1]).toMatchObject({ width: asks[1]!.width, updates: 1 });
});

test("what is hidden while its sharp drawing is made gets none", () => {
  const { props, plan, frames, painted, pictures } = run([sheet("first-day")]);
  props.show(new Set(["first-day"]));
  plan();
  frames(5);
  painted();
  frames(5);
  props.show(new Set());
  painted();
  expect(pictures).toHaveLength(1);
});
