/** Which kinds there are, in the old form (/api, /apis, /apis/…) and in the aggregated one. */
import { apiVersion, type Kind, preference } from "../store/kinds";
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
/** Subresources that are objects of another kind. `kubectl drain` evicts only when it sees this. */
const OTHER: Record<string, { group: string; version: string; kind: string }> = {
  eviction: { group: "policy", version: "v1", kind: "Eviction" },
  scale: { group: "autoscaling", version: "v1", kind: "Scale" },
};
/** Kinds that are only questions to the API server. */
const REVIEWS: [group: string, plural: string, kind: string][] = [
  ["authentication.k8s.io", "selfsubjectreviews", "SelfSubjectReview"],
  ["authentication.k8s.io", "tokenreviews", "TokenReview"],
  ["authorization.k8s.io", "selfsubjectaccessreviews", "SelfSubjectAccessReview"],
  ["authorization.k8s.io", "selfsubjectrulesreviews", "SelfSubjectRulesReview"],
];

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
type Freshness = "Current" | "Stale" | undefined;

/** Group to version to resources; the preferred version first. */
type Groups = Map<string, Map<string, Resource[]>>;

const resourceOf = (k: Kind): Resource => ({ ...k, verbs: VERBS });

/** The core group is "". */
function groups(store: Store, metrics: Freshness): Groups {
  const all: Groups = new Map([["", new Map([["v1", []]])]]);
  const into = (group: string, version: string, resource: Resource): void => {
    let versions = all.get(group);
    if (!versions) all.set(group, (versions = new Map()));
    const found = versions.get(version);
    if (found) found.push(resource);
    else versions.set(version, [resource]);
  };
  const plain = { short: [], categories: [], subresources: [], namespaced: false };
  for (const kind of store.kinds.all())
    for (const v of kind.versions ?? [kind]) into(v.group, v.version, resourceOf(v));
  for (const [group, plural, kind] of REVIEWS)
    into(group, "v1", { ...plain, plural, kind, singular: kind.toLowerCase(), verbs: ["create"] });
  // An APIService that nobody answers is listed, without resources.
  if (metrics === "Stale") all.set("metrics.k8s.io", new Map([["v1beta1", []]]));
  if (metrics === "Current")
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

const ordered = (versions: Map<string, Resource[]>): [string, Resource[]][] =>
  [...versions].toSorted(([a], [b]) => preference(a, b));

const aggregated = (all: Groups, core: boolean, metrics: Freshness): Json => ({
  kind: "APIGroupDiscoveryList",
  apiVersion: "apidiscovery.k8s.io/v2",
  metadata: {},
  items: [...all]
    .filter(([group]) => (group === "") === core)
    .map(([group, versions]) => ({
      metadata: { name: group, creationTimestamp: null },
      versions: ordered(versions).map(([version, resources]) => ({
        version,
        freshness: group === "metrics.k8s.io" && metrics === "Stale" ? "Stale" : "Current",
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
            responseKind: OTHER[name] ?? { group, version: "v1", kind: r.kind },
            verbs: SUBVERBS[name] ?? ["get", "patch", "update"],
          })),
        })),
      })),
    })),
});

const group = (name: string, versions: Map<string, Resource[]>): Json => {
  const all = ordered(versions).map(([version]) => ({
    groupVersion: `${name}/${version}`,
    version,
  }));
  return { name, versions: all, preferredVersion: all[0] };
};

/** Null for a path that is none of these. */
export function discover(
  store: Store,
  path: string,
  accept: string,
  metrics: Freshness,
): Json | null {
  const all = groups(store, metrics);
  const whole = accept.includes("as=APIGroupDiscoveryList");
  if (path === "/api") {
    if (whole) return aggregated(all, true, metrics);
    return {
      kind: "APIVersions",
      versions: ["v1"],
      serverAddressByClientCIDRs: [{ clientCIDR: "0.0.0.0/0", serverAddress: "10.0.0.10:6443" }],
    };
  }
  if (path === "/apis") {
    if (whole) return aggregated(all, false, metrics);
    all.delete("");
    return {
      kind: "APIGroupList",
      apiVersion: "v1",
      groups: [...all].map(([name, versions]) => group(name, versions)),
    };
  }
  const [, name = "", version] = /^\/api(?:s\/([^/]+))?(?:\/([^/]+))?$/.exec(path) ?? [];
  const found = all.get(name);
  if (!found) return null;
  if (!version) return { kind: "APIGroup", apiVersion: "v1", ...group(name, found) };
  const resources = found.get(version);
  if (!resources) return null;
  return {
    kind: "APIResourceList",
    apiVersion: "v1",
    groupVersion: name ? `${name}/${version}` : version,
    resources: resources.flatMap((r) => [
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
        kind: r.kind,
        ...OTHER[sub],
        verbs: SUBVERBS[sub] ?? ["get", "patch", "update"],
      })),
    ]),
  };
}

export const groupVersions = (store: Store): string[] => [
  ...new Set(store.kinds.all().flatMap((k) => (k.versions ?? [k]).map(apiVersion))),
];
