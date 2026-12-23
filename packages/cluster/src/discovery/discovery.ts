/** Which kinds there are, in the old form (/api, /apis, /apis/…) and in the aggregated one. */
import { apiVersion, type Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";

export const AGGREGATED = "application/json;g=apidiscovery.k8s.io;v=v2;as=APIGroupDiscoveryList";
const VERBS = ["create", "delete", "deletecollection", "get", "list", "patch", "update", "watch"];
const SUBVERBS: Record<string, string[]> = {
  attach: ["create", "get"],
  eviction: ["create"],
  exec: ["create", "get"],
  log: ["get"],
  portforward: ["create", "get"],
  token: ["create"],
};
/** Kinds that are only questions to the API server. */
const REVIEWS: [group: string, plural: string, kind: string][] = [
  ["authentication.k8s.io", "selfsubjectreviews", "SelfSubjectReview"],
  ["authorization.k8s.io", "selfsubjectaccessreviews", "SelfSubjectAccessReview"],
  ["authorization.k8s.io", "selfsubjectrulesreviews", "SelfSubjectRulesReview"],
];

/** What a subresource takes, where that is not the object itself. */
const responseKind = (group: string, kind: string, sub: string): Json => {
  if (sub === "scale") return { group: "autoscaling", version: "v1", kind: "Scale" };
  // `kubectl drain` looks for exactly this before it evicts.
  if (sub === "eviction") return { group: "policy", version: "v1", kind: "Eviction" };
  return { group, version: "v1", kind };
};

interface Resource {
  plural: string;
  singular: string;
  kind: string;
  short: readonly string[];
  categories: readonly string[];
  namespaced: boolean;
  verbs: string[];
  subresources: readonly string[];
}
type Groups = Map<string, { version: string; resources: Resource[] }>;

const resourceOf = (k: Kind): Resource => ({ ...k, verbs: VERBS });

/** The core group is "". */
function groups(store: Store, metrics: boolean): Groups {
  const all: Groups = new Map([["", { version: "v1", resources: [] }]]);
  const into = (group: string, version: string, resource: Resource): void => {
    const found = all.get(group);
    if (found) found.resources.push(resource);
    else all.set(group, { version, resources: [resource] });
  };
  const plain = { short: [], categories: [], subresources: [], namespaced: false };
  for (const kind of store.kinds.all()) into(kind.group, kind.version, resourceOf(kind));
  for (const [group, plural, kind] of REVIEWS)
    into(group, "v1", { ...plain, plural, kind, singular: kind.toLowerCase(), verbs: ["create"] });
  if (metrics)
    for (const [plural, kind] of [
      ["nodes", "NodeMetrics"],
      ["pods", "PodMetrics"],
    ] as const)
      into("metrics.k8s.io", "v1beta1", {
        ...plain,
        plural,
        kind,
        singular: "",
        namespaced: plural === "pods",
        verbs: ["get", "list"],
      });
  return all;
}

const aggregated = (all: Groups, core: boolean): Json => ({
  kind: "APIGroupDiscoveryList",
  apiVersion: "apidiscovery.k8s.io/v2",
  metadata: {},
  items: [...all]
    .filter(([group]) => (group === "") === core)
    .map(([group, { version, resources }]) => ({
      metadata: { name: group, creationTimestamp: null },
      versions: [
        {
          version,
          freshness: "Current",
          resources: resources.map((r) => ({
            resource: r.plural,
            responseKind: { group, version, kind: r.kind },
            scope: r.namespaced ? "Namespaced" : "Cluster",
            singularResource: r.singular,
            verbs: r.verbs,
            shortNames: r.short,
            categories: r.categories,
            subresources: r.subresources.map((name) => ({
              subresource: name,
              responseKind: responseKind(group, r.kind, name),
              verbs: SUBVERBS[name] ?? ["get", "patch", "update"],
            })),
          })),
        },
      ],
    })),
});

const group = (name: string, version: string): Json => {
  const v = { groupVersion: `${name}/${version}`, version };
  return { name, versions: [v], preferredVersion: v };
};

/** Null for a path that is none of these. */
export function discover(
  store: Store,
  path: string,
  accept: string,
  metrics: boolean,
): Json | null {
  const all = groups(store, metrics);
  const whole = accept.includes("as=APIGroupDiscoveryList");
  if (path === "/api") {
    if (whole) return aggregated(all, true);
    return {
      kind: "APIVersions",
      versions: ["v1"],
      serverAddressByClientCIDRs: [{ clientCIDR: "0.0.0.0/0", serverAddress: "10.0.0.10:6443" }],
    };
  }
  if (path === "/apis") {
    if (whole) return aggregated(all, false);
    all.delete("");
    return {
      kind: "APIGroupList",
      apiVersion: "v1",
      groups: [...all].map(([name, g]) => group(name, g.version)),
    };
  }
  const [, name = "", version] = /^\/api(?:s\/([^/]+))?(?:\/([^/]+))?$/.exec(path) ?? [];
  const found = all.get(name);
  if (!found) return null;
  if (!version) return { kind: "APIGroup", apiVersion: "v1", ...group(name, found.version) };
  if (version !== found.version) return null;
  return {
    kind: "APIResourceList",
    apiVersion: "v1",
    groupVersion: name ? `${name}/${version}` : version,
    resources: found.resources.flatMap((r) => [
      {
        name: r.plural,
        singularName: r.singular,
        namespaced: r.namespaced,
        kind: r.kind,
        verbs: r.verbs,
        ...(r.short.length && { shortNames: r.short }),
        ...(r.categories.length && { categories: r.categories }),
      },
      ...r.subresources.map((sub) => ({
        name: `${r.plural}/${sub}`,
        singularName: "",
        namespaced: r.namespaced,
        ...(sub === "eviction" ? responseKind("", r.kind, sub) : { kind: r.kind }),
        verbs: SUBVERBS[sub] ?? ["get", "patch", "update"],
      })),
    ]),
  };
}

export const groupVersions = (store: Store): string[] => [
  ...new Set(store.kinds.all().map(apiVersion)),
];
