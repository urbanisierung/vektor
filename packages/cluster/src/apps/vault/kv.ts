/** The KV secrets engine, version 2, under `secret/`. */
import type { Container, Reply } from "../../api";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { type Entry, fail, none, send, type State, type Version } from "./state";

const MAX_VERSIONS = 10;
const missing = (): Reply => fail(404);

const metadata = (v: Version, version: number): object => ({
  created_time: v.created,
  custom_metadata: null,
  deletion_time: v.deleted,
  destroyed: v.destroyed,
  version,
});

export function write(c: Container, state: State, key: string, data: Record<string, Json>): number {
  const now = iso(c.now);
  const entry: Entry = (state.kv[key] ??= { created: now, updated: now, current: 0, versions: {} });
  entry.current++;
  entry.updated = now;
  entry.versions[entry.current] = { data, created: now, deleted: "", destroyed: false };
  delete entry.versions[entry.current - MAX_VERSIONS];
  return entry.current;
}

/** The keys right below a folder, sub-folders with a slash. */
function below(state: State, folder: string): string[] {
  const start = folder ? `${folder.replace(/\/$/, "")}/` : "";
  const found = Object.keys(state.kv)
    .filter((k) => k.startsWith(start))
    .map((k) => k.slice(start.length).replace(/\/.*/, "/"));
  return [...new Set(found)].toSorted();
}

/** `section` is data, metadata, delete, undelete or destroy. */
export function kv(
  c: Container,
  state: State,
  section: string,
  key: string,
  method: string,
  query: URLSearchParams,
  body: Json,
): Reply {
  const entry = state.kv[key];
  if (section === "data") {
    if (method === "GET") {
      const version = Number(query.get("version")) || entry?.current || 0;
      const found = entry?.versions[version];
      if (!found) return missing();
      const gone = found.deleted || found.destroyed;
      const data = { data: gone ? null : found.data, metadata: metadata(found, version) };
      return gone ? send(c, data, null, 404) : send(c, data);
    }
    if (method === "DELETE") {
      const found = entry?.versions[entry.current];
      if (found) found.deleted ||= iso(c.now);
      return none();
    }
    const cas = body.options?.cas;
    if (cas !== undefined && cas !== (entry?.current ?? 0))
      return fail(400, "check-and-set parameter did not match the current version");
    if (!body.data) return fail(400, "no data provided");
    const version = write(c, state, key, body.data);
    return send(c, metadata(state.kv[key]!.versions[version]!, version));
  }
  if (section === "metadata") {
    if (method === "LIST" || query.get("list") === "true") {
      const keys = below(state, key);
      return keys.length ? send(c, { keys }) : missing();
    }
    if (method === "DELETE") {
      delete state.kv[key];
      return none();
    }
    if (!entry) return missing();
    return send(c, {
      cas_required: false,
      created_time: entry.created,
      current_version: entry.current,
      custom_metadata: null,
      delete_version_after: "0s",
      max_versions: 0,
      oldest_version: Math.min(...Object.keys(entry.versions).map(Number)),
      updated_time: entry.updated,
      versions: Object.fromEntries(
        Object.entries(entry.versions).map(([n, v]) => [
          n,
          { created_time: v.created, deletion_time: v.deleted, destroyed: v.destroyed },
        ]),
      ),
    });
  }
  const versions: number[] = [body.versions ?? []].flat().map(Number);
  if (!versions.length) return fail(400, "no version number provided");
  for (const n of versions) {
    const found = entry?.versions[n];
    if (!found) continue;
    if (section === "delete") found.deleted ||= iso(c.now);
    else if (section === "undelete") found.deleted = "";
    else Object.assign(found, { destroyed: true, data: null });
  }
  return none();
}
