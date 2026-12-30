/** The wooden blocks on screen. Where they are comes from the physics as finished matrices. */
import type { MaterialId } from "@vektor/engine";
import { ALL, type Blocks, type Form, FORMS } from "../core/blocks";
import { type Kit, Model } from "../look/kit";
import { ball, turned } from "./forms";

const DEEP = 0.45;

function model(kit: Kit, form: Form, colour: MaterialId): Model {
  const out = new Model();
  const m = out.round(colour);
  switch (form) {
    case "cube":
      m.box([0, 0, 0], [0.45, 0.45, 0.45], 0.045);
      break;
    case "beam":
      m.box([0, 0, 0], [0.9, 0.225, 0.45], 0.04);
      break;
    case "pillar":
      turned(
        m,
        [0, 0, 0],
        [
          [-0.45, 0],
          [-0.45, 0.365],
          [-0.415, 0.4],
          [0.415, 0.4],
          [0.45, 0.365],
          [0.45, 0],
        ],
        36,
      );
      break;
    case "ball":
      ball(m, [0, 0, 0], [0.42, 0.42, 0.42], 32);
      break;
    case "roof": {
      // Three edges, each a little blunt.
      const [w, h, e] = [0.9, 0.3, 0.05];
      m.prism(
        [
          [-w + e, -h],
          [w - e, -h],
          [w - e * 0.6, -h + e * 0.8],
          [e, h - e * 0.45],
          [-e, h - e * 0.45],
          [-w + e * 0.6, -h + e * 0.8],
        ],
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        DEEP,
      );
      break;
    }
    case "arch": {
      const n = 16;
      const r = 0.5;
      const panel = (outline: [number, number][]): void =>
        out.flat(colour).prism(outline, [0, 0, 0], [1, 0, 0], [0, 1, 0], DEEP);
      for (const s of [-1, 1]) {
        const [a, b] = [Math.min(s * r, s * 0.9), Math.max(s * r, s * 0.9)];
        panel([
          [a, -0.45],
          [b, -0.45],
          [b, 0.45],
          [a, 0.45],
        ]);
      }
      const at = (i: number): [number, number] => {
        const a = Math.PI * (1 - i / n);
        return [Math.cos(a) * r, -0.45 + Math.sin(a) * r];
      };
      for (let i = 0; i < n; i++) {
        const [a, b] = [at(i), at(i + 1)];
        panel([a, b, [b[0], 0.45], [a[0], 0.45]]);
      }
    }
  }
  return out;
}

/** Returns what to call once per frame. */
export function createBlocks(kit: Kit, blocks: Blocks | null): () => void {
  if (!blocks) return () => {};
  const { m } = kit;
  const colours: Readonly<Record<Form, readonly MaterialId[]>> = {
    cube: [m.red, m.blue, m.yellow, m.green],
    beam: [m.birch, m.beech],
    pillar: [m.yellow, m.blue],
    roof: [m.red, m.red, m.blue],
    arch: [m.green, m.beech],
    ball: [m.red],
  };
  const slots = new Int32Array(ALL.length);
  // What looks the same is one batch.
  for (const form of Object.keys(FORMS) as Form[])
    for (const [c, colour] of colours[form].entries()) {
      const all = [...slots.keys()].filter((i) => {
        const block = ALL[i]!;
        return block.form === form && block.colour === c;
      });
      if (all.length === 0) continue;
      const first = kit.mover(model(kit, form, colour), all.length);
      for (const [k, i] of all.entries()) slots[i] = first + k;
    }
  return () => {
    const from = blocks.space.matrices;
    const { matrices } = kit;
    for (let i = 0; i < slots.length; i++) {
      const [a, b] = [blocks.bodies[i]! * 16, slots[i]! * 16];
      for (let k = 0; k < 16; k++) matrices[b + k] = from[a + k]!;
    }
  };
}
