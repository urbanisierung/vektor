/** What the circuit's lamps say: the five start lights, and the flag of every marshal post. */
import { Word } from "@vektor/formula-wasm";
import type { Part, Stage } from "../part";
import { FLAGS } from "./arrange";
import type { Placed } from "./index";

export function createSignals(
  { sim, params, still }: Stage,
  models: ReadonlyMap<string, Placed>,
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
        const { words } = sim;
        const yellow = words[Word.yellow]!;
        const flag = (yellow >> post) & 1 ? 1 : (words[Word.green]! >> post) & 1 ? 2 : 0;
        // They blink, for two yellow flags twice as fast.
        const pace = (yellow >> (post + 16)) & 1 ? 0.25 : 0.5;
        return (asked || flag) === f + 1 && (still || time % pace < pace * 0.62);
      }),
    ),
  ];
  return {
    update(_, time) {
      for (const one of all) one(time);
    },
  };
}
