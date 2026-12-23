/** `completionMode: Indexed`: every pod has a number of its own. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";

export const INDEX = "batch.kubernetes.io/job-completion-index";

export const indexOf = (pod: Manifest): number => Number(pod.metadata.annotations?.[INDEX]);

/** The template of the pod with this index: it knows its number and has it as host name. */
export function indexEnv(template: Json, index: number): Json {
  const value = { fieldRef: { apiVersion: "v1", fieldPath: `metadata.labels['${INDEX}']` } };
  const add = (c: Json): Json => ({
    ...c,
    env: [...(c.env ?? []), { name: "JOB_COMPLETION_INDEX", valueFrom: value }],
  });
  const { spec } = template;
  return {
    ...template,
    spec: {
      ...spec,
      containers: spec.containers.map(add),
      ...(spec.initContainers && { initContainers: spec.initContainers.map(add) }),
    },
  };
}

/** Indexes that nobody has done or is doing, the lowest first. */
export function missing(
  completions: number,
  done: ReadonlySet<number>,
  active: readonly Manifest[],
): number[] {
  const busy = new Set(active.map(indexOf));
  return Array.from({ length: completions }, (_, i) => i).filter(
    (i) => !done.has(i) && !busy.has(i),
  );
}

/** "0-2,4". */
export function ranges(indexes: ReadonlySet<number>): string {
  const parts: [number, number][] = [];
  for (const i of [...indexes].toSorted((a, b) => a - b)) {
    const last = parts.at(-1);
    if (last && i === last[1] + 1) last[1] = i;
    else parts.push([i, i]);
  }
  return parts.map(([a, b]) => (a === b ? String(a) : `${a}${b === a + 1 ? "," : "-"}${b}`)).join();
}
