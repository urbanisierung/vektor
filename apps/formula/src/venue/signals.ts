/** What the circuit's lamps say: the five start lights, and the flag of every marshal post. */
import { Word } from "@vektor/formula-wasm";
import type { Part, Stage } from "../part";
import { FLAGS } from "./arrange";
import type { Placed } from "./index";

/** 0 none, else 1 + the index in `FLAGS`. The sim's flags by post are read here as soon as the contract has them. */
type FlagOf = (post: number) => number;

export function createSignals(
  { sim, params, still }: Stage,
  models: ReadonlyMap<string, Placed>,
  flagOf: FlagOf = () => 0,
): Part {
  /** Shows only the instances that `on` wants. Writes when something changed. */
  const switches = (name: string, on: (instance: number, time: number) => boolean) => {
    const placed = models.get(name);
    if (!placed) return () => {};
    const { matrices, transforms } = placed;
    const shown = new Float32Array(matrices.length);
    let last = -1;
    return (time: number): void => {
      let bits = 0;
      const count = matrices.length / 16;
      for (let i = 0; i < count; i++) if (on(i, time)) bits |= 1 << i;
      if (bits === last) return;
      last = bits;
      for (let i = 0; i < matrices.length; i++)
        shown[i] = (bits >> (i >> 4)) & 1 ? matrices[i]! : 0;
      transforms.write(shown);
    };
  };
  // For stills: `flag=1` shows yellow everywhere.
  const asked = still ? Number(params.get("flag") ?? 0) : 0;
  const all = [
    switches("start-light", (i) => i < sim.words[Word.lights]!),
    ...FLAGS.map((name, f) =>
      switches(`panel-${name}`, (post, time) => {
        const flag = asked || flagOf(post);
        // They blink, except for red.
        return flag === f + 1 && (name === "red" || time % 0.5 < 0.32);
      }),
    ),
  ];
  return {
    update(_, time) {
      for (const one of all) one(time);
    },
  };
}
