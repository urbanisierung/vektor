import type { Json } from "../util/json";
import { iso } from "../util/time";

export interface Condition {
  type: string;
  status: "True" | "False" | "Unknown";
  reason?: string;
  message?: string;
}

export const condition = (object: Json, type: string): Json | undefined =>
  object?.status?.conditions?.find((c: Json) => c.type === type);
export const isTrue = (object: Json, type: string): boolean =>
  condition(object, type)?.status === "True";

/** The list with `next` in it. The transition time only moves when the status does. */
export function withCondition(list: Json[] | undefined, next: Condition, now: number): Json[] {
  const old = list?.find((c) => c.type === next.type);
  const lastTransitionTime = old?.status === next.status ? old.lastTransitionTime : iso(now);
  const made = { ...next, lastTransitionTime };
  return old
    ? list!.map((c) =>
        c === old
          ? {
              ...("lastProbeTime" in c && { lastProbeTime: null }),
              ...("lastHeartbeatTime" in c && { lastHeartbeatTime: c.lastHeartbeatTime }),
              ...made,
            }
          : c,
      )
    : [...(list ?? []), made];
}
