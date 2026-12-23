/** ControllerRevisions: the history of StatefulSets and DaemonSets. */
import type { Manifest } from "../api";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import { equal, type Json } from "../util/json";
import { safeHash } from "../util/random";
import { type Core, ownerReference } from "./loop";

export const REVISION = "controller-revision-hash";

const dataOf = (owner: Manifest): Json => ({
  spec: { template: { ...owner["spec"].template, $patch: "replace" } },
});

/** The revision of the present template, and the hash that its pods carry. */
export function revise(
  { store }: Core,
  owner: Manifest,
): { name: string; hash: string; all: Manifest[] } {
  const all = store
    .owned(uidOf(owner), "controllerrevision")
    .toSorted((a, b) => a["revision"] - b["revision"]);
  const data = dataOf(owner);
  const last = all.at(-1);
  const found = all.find((r) => equal(r["data"], data));
  let now = found;
  if (found && found !== last) now = store.update({ ...found, revision: last!["revision"] + 1 });
  if (!now) {
    const hash = safeHash(JSON.stringify(data));
    now = store.create({
      apiVersion: "apps/v1",
      kind: "ControllerRevision",
      metadata: {
        name: `${owner.metadata.name}-${hash}`,
        namespace: owner.metadata.namespace!,
        labels: { ...owner["spec"].template.metadata.labels, [REVISION]: hash },
        ...(owner.metadata.annotations && { annotations: owner.metadata.annotations }),
        ownerReferences: [ownerReference(owner)],
      },
      data,
      revision: (last?.["revision"] ?? 0) + 1,
    });
    all.push(now);
  }
  return { name: now.metadata.name, hash: now.metadata.labels![REVISION]!, all };
}

/** Removes old ones that no pod uses. */
export function forget(
  { store }: Core,
  owner: Manifest,
  all: readonly Manifest[],
  used: ReadonlySet<string>,
): void {
  const free = all.filter((r) => !used.has(r.metadata.name));
  for (const r of free.slice(0, Math.max(0, free.length - owner["spec"].revisionHistoryLimit)))
    remove(store, r);
}
