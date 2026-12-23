/** After a `Forbidden`: who can do something about it. */
import type { CharacterId, Problem, TalkOption } from "@vektor/incidents";
import type { TalkView } from "./view";

const find = (all: readonly TalkOption[], id: string): TalkOption | undefined => {
  for (const o of all) {
    const found = o.id === id ? o : find(o.then ?? [], id);
    if (found) return found;
  }
  return undefined;
};

const gives = (o: TalkOption): boolean =>
  (o.grants?.length ?? 0) > 0 || (o.then?.some(gives) ?? false);

/** `open` are the talks that can still be had: one that has given is not among them. */
export function whoGrants(
  problem: Problem | undefined,
  open: readonly TalkView[],
): CharacterId | undefined {
  for (const talk of problem?.talks ?? []) {
    const now = open.find((t) => t.id === talk.id);
    const leads = now?.options.some(({ id }) => {
      const option = find(talk.options, id);
      return option && gives(option);
    });
    if (leads) return talk.with;
  }
  return undefined;
}
