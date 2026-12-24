import type { Manifest } from "../api";
import { apiVersion, type Kind } from "../store/kinds";
import { parseFields, parseLabels } from "../store/selectors";
import type { Change, Store } from "../store/store";
import { partial, partialList, table } from "../tables/table";
import type { Json } from "../util/json";
import { badRequest } from "./errors";
import { json, type Request, type Response } from "./request";
import { Pipe } from "./stream";

type Filter = (object: Manifest) => boolean;

function filter(query: URLSearchParams, name?: string): Filter {
  const labels = parseLabels(query.get("labelSelector") ?? "");
  if (!labels) throw badRequest(`unable to parse requirement: ${query.get("labelSelector")}`);
  const fields = parseFields(query.get("fieldSelector") ?? "");
  return (o) => labels(o.metadata.labels) && fields(o) && (!name || o.metadata.name === name);
}

const byKey = (a: Manifest, b: Manifest): number => {
  const [x, y] = [a.metadata, b.metadata];
  if (x.namespace !== y.namespace) return x.namespace! < y.namespace! ? -1 : 1;
  return x.name < y.name ? -1 : 1;
};

/** Into the version of the request. */
export type Convert = (objects: readonly Manifest[]) => Manifest[];

export function getOne(store: Store, kind: Kind, object: Manifest, r: Request): Response {
  const accept = r.headers["accept"] ?? "";
  const metadata = { resourceVersion: object.metadata["resourceVersion"] };
  if (accept.includes("as=Table"))
    return json(table(kind, [object], store.now, include(r), metadata));
  if (accept.includes("as=PartialObjectMetadata")) return json(partial(object));
  return json(object);
}

const include = (r: Request): string => r.query.get("includeObject") ?? "Metadata";

export function list(
  store: Store,
  kind: Kind,
  namespace: string | undefined,
  r: Request,
  convert: Convert = (o) => [...o],
  objects = store.list(kind.singular, namespace),
): Response {
  const all = objects.filter(filter(r.query)).toSorted(byKey);
  const from = Number(r.query.get("continue") ?? 0);
  const limit = Number(r.query.get("limit") ?? 0) || Infinity;
  const items = convert(all.slice(from, from + limit));
  const rest = all.length - from - items.length;
  const metadata = {
    resourceVersion: String(store.revision),
    ...(rest > 0 && { continue: String(from + limit), remainingItemCount: rest }),
  };
  const accept = r.headers["accept"] ?? "";
  if (accept.includes("as=Table")) return json(table(kind, items, store.now, include(r), metadata));
  if (accept.includes("as=PartialObjectMetadataList")) return json(partialList(items, metadata));
  return json({ kind: `${kind.kind}List`, apiVersion: apiVersion(kind), metadata, items });
}

/** One JSON object per line, for as long as the reader stays. */
export function watch(
  store: Store,
  kind: Kind,
  namespace: string | undefined,
  name: string | undefined,
  r: Request,
  convert: Convert = (o) => [...o],
): Response {
  const wanted = filter(r.query, name);
  const accept = r.headers["accept"] ?? "";
  const asTable = accept.includes("as=Table");
  const pipe = new Pipe();
  let first = true;
  const send = (type: string, object: Manifest): void => {
    object = convert([object])[0]!;
    let shown: Json = object;
    if (asTable) {
      const metadata = { resourceVersion: object.metadata["resourceVersion"] };
      shown = table(kind, [object], store.now, include(r), metadata, first);
      first = false;
    } else if (accept.includes("as=PartialObjectMetadata")) shown = partial(object);
    pipe.write(`${JSON.stringify({ type, object: shown })}\n`);
  };
  const tell = ({ type, kind: of, object, old }: Change): void => {
    if (of.singular !== kind.singular) return;
    if (namespace !== undefined && object.metadata.namespace !== namespace) return;
    const is = wanted(object);
    const was = old !== undefined && wanted(old);
    if (type === "DELETED" ? was || is : was && !is) send("DELETED", object);
    else if (is) send(was ? "MODIFIED" : "ADDED", object);
  };

  const since = r.query.get("resourceVersion") ?? "";
  const initial = r.query.get("sendInitialEvents") === "true";
  if (initial || since === "" || since === "0") {
    for (const o of store.list(kind.singular, namespace).toSorted(byKey))
      if (wanted(o)) send("ADDED", o);
    if (initial)
      pipe.write(
        `${JSON.stringify({
          type: "BOOKMARK",
          object: {
            kind: kind.kind,
            apiVersion: apiVersion(kind),
            metadata: {
              resourceVersion: String(store.revision),
              creationTimestamp: null,
              annotations: { "k8s.io/initial-events-end": "true" },
            },
          },
        })}\n`,
      );
  } else {
    const missed = store.since(Number(since));
    if (!missed) {
      const message = `too old resource version: ${since} (${store.revision})`;
      const status = {
        kind: "Status",
        apiVersion: "v1",
        metadata: {},
        status: "Failure",
        message,
        reason: "Expired",
        code: 410,
      };
      pipe.write(`${JSON.stringify({ type: "ERROR", object: status })}\n`);
      pipe.end();
      return { code: 200, type: "application/json", body: pipe };
    }
    for (const change of missed) tell(change);
  }
  pipe.onClose = store.listen(tell);
  return { code: 200, type: "application/json", body: pipe };
}
