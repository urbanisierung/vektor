/** How fast an autoscaler may go: stabilisation windows and rate policies, as in Kubernetes. */
import type { Json } from "../util/json";

export interface History {
  /** What the metrics asked for, lately. */
  wanted: { at: number; replicas: number }[];
  /** Changes made: positive up, negative down. */
  made: { at: number; change: number }[];
}

export interface Limited {
  replicas: number;
  /** `AbleToScale`, when a window held it back. */
  stabilized?: [reason: string, message: string];
  /** `ScalingLimited`. */
  limited: [status: "True" | "False", reason: string, message: string];
}

const DOWN = 300;
const HIGHER =
  "recent recommendations were higher than current one, applying the highest recent recommendation";
const LOWER =
  "recent recommendations were lower than current one, applying the lowest recent recommendation";

const within = (at: number, now: number, seconds: number): boolean => now - at < seconds;

/** The most or least that the policies allow from here. */
function limit(history: History, now: number, current: number, rules: Json, up: boolean): number {
  if (rules.selectPolicy === "Disabled") return current;
  const proposals: number[] = rules.policies.map((p: Json) => {
    const changes = history.made.filter((m) => within(m.at, now, p.periodSeconds));
    const start = current - changes.reduce((n, m) => n + m.change, 0);
    if (p.type === "Pods") return start + (up ? p.value : -p.value);
    const factor = 1 + (up ? p.value : -p.value) / 100;
    return up ? Math.ceil(start * factor) : Math.floor(start * factor);
  });
  const most = (rules.selectPolicy === "Min") !== up ? Math.max : Math.min;
  return most(...proposals);
}

export function normalize(
  history: History,
  now: number,
  current: number,
  asked: number,
  bounds: { min: number; max: number },
  behavior: Json | undefined,
): Limited {
  const up = behavior?.scaleUp?.stabilizationWindowSeconds ?? 0;
  const down = behavior?.scaleDown?.stabilizationWindowSeconds ?? DOWN;
  history.wanted = history.wanted.filter((w) => within(w.at, now, Math.max(up, down)));
  history.made = history.made.filter((m) => within(m.at, now, 1800));
  const recent = (seconds: number): number[] => [
    asked,
    ...history.wanted.filter((w) => within(w.at, now, seconds)).map((w) => w.replicas),
  ];
  const low = behavior ? Math.min(...recent(up)) : asked;
  const stable = Math.min(Math.max(current, low), Math.max(...recent(down)));
  history.wanted.push({ at: now, replicas: asked });
  const held: Limited["stabilized"] =
    stable === asked
      ? undefined
      : asked >= current
        ? ["ScaleUpStabilized", LOWER]
        : ["ScaleDownStabilized", HIGHER];

  let floor = bounds.min;
  let ceiling = bounds.max;
  let under: [string, string] = [
    "TooFewReplicas",
    "the desired replica count is less than the minimum replica count",
  ];
  let over: [string, string] = [
    "TooManyReplicas",
    "the desired replica count is more than the maximum replica count",
  ];
  const fast: [string, string] = [
    "ScaleUpLimit",
    "the desired replica count is increasing faster than the maximum scale rate",
  ];
  if (!behavior) {
    const most = Math.max(2 * current, 4);
    if (bounds.max > most) [ceiling, over] = [most, fast];
  } else if (stable > current) {
    const most = Math.max(current, limit(history, now, current, behavior.scaleUp, true));
    if (bounds.max > most) [ceiling, over] = [most, fast];
  } else if (stable < current) {
    const least = Math.min(current, limit(history, now, current, behavior.scaleDown, false));
    if (bounds.min < least)
      [floor, under] = [
        least,
        [
          "ScaleDownLimit",
          "the desired replica count is decreasing faster than the maximum scale rate",
        ],
      ];
  }
  const replicas = Math.max(floor, Math.min(ceiling, stable));
  return {
    replicas,
    ...(held && { stabilized: held }),
    limited:
      replicas === stable
        ? ["False", "DesiredWithinRange", "the desired count is within the acceptable range"]
        : ["True", ...(replicas < stable ? over : under)],
  };
}
