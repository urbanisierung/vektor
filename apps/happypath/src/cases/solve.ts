import type { Case } from "../rules/bpmn";
import { begin, doors, type Edit, inkLeft, redraw, type State, step } from "../rules/play";

export interface Solution {
  beats: number;
  edits: number;
  /** Edits and orders, in the order they are made. */
  way: (Edit | Record<string, string | null>)[];
  end: string;
}

const keyOf = (s: State): string =>
  JSON.stringify([
    [...s.tokens, ...s.others].map((t) => [t.at, t.only, t.ready, t.clock]),
    Object.entries(s.bag).map(([p, b]) => [p, b.toSorted()]),
    Object.entries(s.targets).toSorted(),
    Object.keys(s.turned).toSorted(),
  ]);

function editsOf(c: Case, s: State): Edit[] {
  if (s.tokens.length > 1) return [];
  const turns = [...c.nodes.values()].filter((n) => n.loose).map((n) => ({ turn: n.id }));
  const lines = [...c.flows.values()]
    .filter((f) => f.loose)
    .flatMap((f) => [...c.nodes.keys()].map((to) => ({ flow: f.id, to })));
  return [...turns, ...lines];
}

/** Every pair of orders the twins could be given in this beat; for one token just its open doors. */
function ordersOf(c: Case, s: State): Record<string, string | null>[] {
  return s.tokens.reduce<Record<string, string | null>[]>(
    (lists, token) => {
      const moves = [
        null,
        ...doors(c, s, token)
          .filter((d) => d.open)
          .map((d) => d.flow.id),
      ];
      return lists.flatMap((orders) => moves.map((move) => ({ ...orders, [token.id]: move })));
    },
    [{}],
  );
}

/**
 * The happiest path: fewest beats, then fewest changes. Null when there is none. With `pen` false
 * nothing may be redrawn. Tries every state, so it is for tests, not for the game.
 */
export function solve(c: Case, pen = true, wanted = (s: State) => s.over!.good): Solution | null {
  type Step = { state: State; edits: number; way: Solution["way"] };
  let now: Step[] = [{ state: begin(c), edits: 0, way: [] }];
  const seen = new Set<string>();
  for (let beats = 0; now.length && beats < 60; beats++) {
    const next: Step[] = [];
    let best: Solution | null = null;
    // Fewer edits first: the list grows at its end while it is walked.
    for (const at of now) {
      const key = keyOf(at.state);
      if (seen.has(key)) continue;
      seen.add(key);
      if (pen)
        for (const edit of editsOf(c, at.state)) {
          const state = redraw(c, at.state, edit);
          if (typeof state !== "string" && inkLeft(c, state) >= 0)
            now.push({ state, edits: at.edits + 1, way: [...at.way, edit] });
        }
      for (const orders of ordersOf(c, at.state)) {
        const { state } = step(c, at.state, orders);
        const way = [...at.way, orders];
        if (!state.over) next.push({ state, edits: at.edits, way });
        else if (wanted(state) && (!best || at.edits < best.edits))
          best = { beats: beats + 1, edits: at.edits, way, end: state.over.node };
      }
    }
    if (best) return best;
    now = next.toSorted((a, b) => a.edits - b.edits);
  }
  return null;
}
