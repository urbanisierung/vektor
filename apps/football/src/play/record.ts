/** Who scored and when, read from the match as it goes. */
import { About, Match, NONE, Now, PLAYER_WORDS } from "@vektor/football-wasm";
import type { Seen } from "../part";

export interface Scored {
  /** 0 home, 1 away: the side the goal counts for. */
  side: 0 | 1;
  /** Index in the squad of who put it in, of the other side when `own`. */
  player: number;
  minute: number;
  own: boolean;
}

export function createRecord() {
  const goals: Scored[] = [];
  const score = [0, 0];
  return {
    goals: goals as readonly Scored[],
    /** Every frame. The goal that was just scored, else null. Replays are passed over. */
    update(seen: Seen): Scored | null {
      const { words, floats } = seen;
      if (seen.replay) return null;
      for (const side of [0, 1] as const) {
        const now = words[Now.score + side]!;
        if (now < score[side]!) {
          // Another match began.
          goals.length = score[0] = score[1] = 0;
        }
        if (now <= score[side]!) continue;
        score[side] = now;
        const who = words[Now.scorer]!;
        if (who === NONE) continue;
        const goal: Scored = {
          side,
          player: words[Now.players + who * PLAYER_WORDS + About.shirt]!,
          minute: Math.floor(floats[Match.clock]! / 60) + 1,
          own: (who < 11 ? 0 : 1) !== side,
        };
        goals.push(goal);
        return goal;
      }
      return null;
    },
  };
}
