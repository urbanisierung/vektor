/** Players that do not think: the ceiling and the floor for everybody else. */
import type { Step } from "@vektor/incidents";
import type { Drill } from "./drill";

type Player = (drill: Drill) => Promise<void>;

/** Seconds that a repair gets before its author calls it done, as in the test of the incidents. */
const SETTLE = 180;

async function take(drill: Drill, step: Step): Promise<void> {
  if (typeof step === "string") await drill.run(step);
  else if ("wait" in step) await drill.wait(step.wait);
  else if ("say" in step) {
    for (let there = false; !there;) {
      const next = drill.toward(step.say);
      if (!next) throw new Error(`"${step.say}" cannot be said now`);
      ({ there } = next);
      // oxlint-disable-next-line no-await-in-loop
      await drill.talk(next.number);
    }
  } else if ("at" in step) await drill.run(step.type, step.at);
  else
    await drill.run(
      step.type,
      "laptop",
      step.replace.map(([find, replace]) => ({ find, replace })),
    );
}

export const PLAYERS = {
  /** What the author of the problem expects. */
  author: async (drill) => {
    // oxlint-disable-next-line no-await-in-loop
    for (const step of drill.entry.problem.solution) await take(drill, step);
    await drill.wait(SETTLE);
    await drill.done();
  },
  nothing: async (drill) => {
    await drill.done();
  },
  /** Deletes every pod once: many real faults and bad benchmarks give in to that. */
  restart: async (drill) => {
    await drill.run(
      "for n in $(kubectl get namespaces -o jsonpath='{.items[*].metadata.name}'); do kubectl delete pods --all -n $n --wait=false; done",
    );
    await drill.wait(300);
    await drill.done();
  },
} as const satisfies Record<string, Player>;
export type PlayerId = keyof typeof PLAYERS;
export const isPlayer = (id: string): id is PlayerId => Object.hasOwn(PLAYERS, id);
