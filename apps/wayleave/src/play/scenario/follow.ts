/** What is new in the tale since the last look: events to say, help to offer, the end. */
import { medalOf } from "./medals";

/** Seconds on the same step of the lesson before its help is shown. */
export const HELP_AFTER = 25;

interface Seen {
  number: number;
  ended: number;
  medal: number;
  step: number;
  said: readonly { event: number; day: number }[];
  goals: readonly { lasting: boolean }[];
}

export function createFollower() {
  let said: Set<string> | null = null;
  let [ended, step, waited] = [0, -1, 0];
  return {
    /** Another city stands there: what it has said already is old news. */
    reset(): void {
      said = null;
    },
    /** `dt`: seconds of play since the last look. */
    step<S extends Seen>(tale: S, dt: number) {
      const keys = tale.said.map((s) => `${s.event}@${s.day}`);
      const first = said === null;
      const events = first ? [] : tale.said.filter((_, i) => !said!.has(keys[i]!));
      const ending = !first && tale.ended !== ended ? tale.ended : 0;
      said = new Set(keys);
      ended = tale.ended;
      const moved = tale.step !== step;
      waited = moved || first ? 0 : waited + dt;
      step = tale.step;
      // A goal that only counts on the last day can still be lost until then.
      const sure = !tale.goals.some((g) => g.lasting);
      return {
        events: events as S["said"][number][],
        ending,
        moved,
        help: waited >= HELP_AFTER,
        medal: tale.ended > 0 ? medalOf(tale.ended) : sure ? tale.medal : 0,
      };
    },
  };
}
