/**
 * One sitting with a case: the state now, everything before it for undo, and the recordings of the
 * twins. While there are two, the state is worked out again from the split: each twin's moves are a
 * list, and time stands where the list of the one being played ends.
 */
import type { Case } from "./bpmn";
import { begin, doors, type Edit, type Event, redraw, type State, step } from "./play";

/** A flow to take, or null for waiting a beat. */
export type Move = string | null;

export interface Split {
  base: State;
  moves: Record<string, Move[]>;
  live: string;
}

export interface Session {
  state: State;
  split: Split | null;
  /** Moves of the twins that are already played at this time. */
  played: Record<string, number>;
  past: Session | null;
}

export interface Moved {
  session: Session;
  events: Event[];
}

/** Longer than any recording a person makes. */
const LONG = 400;

export const open = (c: Case): Session => ({
  state: begin(c),
  split: null,
  played: {},
  past: null,
});

export const undo = (s: Session): Session => s.past ?? s;

const isOpen = (c: Case, state: State, id: string, flow: string): boolean => {
  const token = state.tokens.find((t) => t.id === id);
  return !!token && doors(c, state, token).some((d) => d.open && d.flow.id === flow);
};

/** One beat of the recordings. A recorded move that finds its door closed waits there. */
function beat(c: Case, state: State, split: Split, played: Record<string, number>) {
  const orders: Record<string, string | null> = {};
  const now = { ...played };
  for (const [id, moves] of Object.entries(split.moves)) {
    const at = played[id]!;
    if (at >= moves.length) continue;
    const move = moves[at]!;
    if (move !== null && !isOpen(c, state, id, move)) continue;
    orders[id] = move;
    now[id] = at + 1;
  }
  return { ...step(c, state, orders), played: now };
}

/** The session at the moment the recording of the live twin ends. */
function rewind(c: Case, split: Split, past: Session): Session {
  let state = split.base;
  let played = Object.fromEntries(Object.keys(split.moves).map((id) => [id, 0]));
  for (let n = 0; n < LONG && played[split.live]! < split.moves[split.live]!.length; n++) {
    ({ state, played } = beat(c, state, split, played));
    if (state.tokens.length < 2) return { state, split: null, played: {}, past };
  }
  return { state, split, played, past };
}

/** Takes a flow, or waits a beat. A closed door changes nothing. */
export function go(c: Case, s: Session, move: Move): Moved {
  const live = liveOf(s);
  if (s.state.over || (move !== null && !isOpen(c, s.state, live, move)))
    return { session: s, events: [] };
  if (!s.split) {
    const { state, events } = step(c, s.state, { [live]: move });
    const twins = state.tokens.length > 1;
    const none = (): [string, never][] => state.tokens.map((t) => [t.id, [] as never]);
    return {
      events,
      session: {
        state,
        split: twins
          ? { base: state, moves: Object.fromEntries(none()), live: state.tokens[0]!.id }
          : null,
        played: twins ? Object.fromEntries(state.tokens.map((t) => [t.id, 0])) : {},
        past: s,
      },
    };
  }
  const split = {
    ...s.split,
    moves: { ...s.split.moves, [live]: [...s.split.moves[live]!, move] },
  };
  const { state, events, played } = beat(c, s.state, split, s.played);
  const together = state.tokens.length < 2;
  return {
    events,
    session: {
      state,
      split: together ? null : split,
      played: together ? {} : played,
      past: s,
    },
  };
}

/** The token the player leads. */
export const liveOf = (s: Session): string => s.split?.live ?? s.state.tokens[0]!.id;

/** Leads the other twin, from where its own recording ends. */
export function swap(c: Case, s: Session): Session {
  if (!s.split) return s;
  const live = Object.keys(s.split.moves).find((id) => id !== s.split!.live)!;
  return rewind(c, { ...s.split, live }, s);
}

/** Leads a twin again from one of its beats on; the rest of its recording is gone. */
export function takeOver(c: Case, s: Session, live: string, from: number): Session {
  if (!s.split) return s;
  const moves = { ...s.split.moves, [live]: s.split.moves[live]!.slice(0, from) };
  return rewind(c, { ...s.split, live, moves }, s);
}

/** Draws a line anew, or says why not. */
export function change(c: Case, s: Session, edit: Edit): Session | string {
  const state = redraw(c, s.state, edit);
  return typeof state === "string" ? state : { ...s, state, past: s };
}

const ways = (c: Case, state: State, id: string): boolean =>
  doors(
    c,
    state,
    state.tokens.find((t) => t.id === id)!,
  ).some((d) => d.open);

/** Whether something would still happen by itself. */
function moving(c: Case, s: Session): boolean {
  if (s.state.others.some((t) => doors(c, s.state, t).some((d) => d.open))) return true;
  if (s.state.tokens.some((t) => t.clock !== null)) return true;
  return Object.entries(s.split?.moves ?? {}).some(([id, moves]) => {
    const next = moves[s.played[id]!];
    return next === null || (next !== undefined && isOpen(c, s.state, id, next));
  });
}

/** The live token can only wait, and waiting changes something. */
export const idle = (c: Case, s: Session): boolean =>
  !s.state.over && !ways(c, s.state, liveOf(s)) && moving(c, s);

/** Nobody has a way on and nothing will change that. */
export const stuck = (c: Case, s: Session): boolean =>
  !s.state.over && !moving(c, s) && s.state.tokens.every((t) => !ways(c, s.state, t.id));
