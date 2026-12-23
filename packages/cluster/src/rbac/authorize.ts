import type { Manifest } from "../api";
import { StatusError } from "../server/errors";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { ADMINS } from "./roles";

export interface User {
  name: string;
  groups: readonly string[];
}

export interface Access {
  verb: string;
  group: string;
  /** Plural. */
  resource: string;
  subresource?: string | undefined;
  /** "" for all namespaces and for cluster scope. */
  namespace: string;
  name?: string | undefined;
}

export const ACCOUNT = "system:serviceaccount:";
export const accountUser = (namespace: string, name: string): User =>
  userOf(`${ACCOUNT}${namespace}:${name}`);

/**
 * `Bearer <username>`. Without a token nobody in particular. A signed token is turned into its user
 * name before it comes here: see `token.ts`.
 */
export function userOf(token: string | undefined): User {
  const name = token?.replace(/^Bearer /i, "").trim();
  if (!name) return { name: "system:anonymous", groups: ["system:unauthenticated"] };
  const groups = ["system:authenticated"];
  if (name === "admin") groups.unshift(ADMINS);
  if (name.startsWith(ACCOUNT)) {
    const namespace = name.slice(ACCOUNT.length).split(":")[0]!;
    groups.unshift("system:serviceaccounts", `system:serviceaccounts:${namespace}`);
  }
  return { name, groups };
}

function isMeant(user: User, subject: Json, bindingNamespace: string): boolean {
  if (subject.kind === "User") return subject.name === user.name;
  if (subject.kind === "Group") return user.groups.includes(subject.name);
  return user.name === `${ACCOUNT}${subject.namespace ?? bindingNamespace}:${subject.name}`;
}

const has = (list: string[] | undefined, value: string): boolean =>
  Boolean(list?.includes("*") || list?.includes(value));

function allows(rule: Json, a: Access): boolean {
  const resource = a.subresource ? `${a.resource}/${a.subresource}` : a.resource;
  return (
    has(rule.verbs, a.verb) &&
    has(rule.apiGroups, a.group) &&
    (has(rule.resources, resource) ||
      Boolean(a.subresource && rule.resources?.includes(`*/${a.subresource}`))) &&
    (!rule.resourceNames?.length || (a.name !== undefined && rule.resourceNames.includes(a.name)))
  );
}

/** The rules of a user where they count, and the roles that bindings name but nobody has made. */
export function rulesOf(
  store: Store,
  user: User,
  namespace: string,
): { rules: Json[]; missing: string[] } {
  const rules: Json[] = [];
  const missing: string[] = [];
  const bindings: Manifest[] = [
    ...store.list("clusterrolebinding"),
    ...(namespace ? store.list("rolebinding", namespace) : []),
  ];
  for (const b of bindings) {
    const home = b.metadata.namespace ?? "";
    if (!b["subjects"]?.some((s: Json) => isMeant(user, s, home))) continue;
    const { kind, name } = b["roleRef"];
    const role = store.get(kind.toLowerCase(), kind === "Role" ? home : "", name);
    if (role) rules.push(...(role["rules"] ?? []));
    else missing.push(`${kind.toLowerCase()}.rbac.authorization.k8s.io "${name}" not found`);
  }
  return { rules, missing };
}

/** Undefined when allowed, else the reason in the words of Kubernetes. */
export function denial(store: Store, user: User, a: Access): string | undefined {
  if (user.groups.includes(ADMINS)) return undefined;
  const { rules, missing } = rulesOf(store, user, a.namespace);
  if (rules.some((r) => allows(r, a))) return undefined;
  const resource = a.subresource ? `${a.resource}/${a.subresource}` : a.resource;
  const where = a.namespace ? `in the namespace "${a.namespace}"` : "at the cluster scope";
  const broken = missing.length
    ? `: RBAC: ${missing.length > 1 ? `[${missing.join(", ")}]` : missing[0]}`
    : "";
  return `User "${user.name}" cannot ${a.verb} resource "${resource}" in API group "${a.group}" ${where}${broken}`;
}

export function authorize(store: Store, user: User, a: Access): void {
  const why = denial(store, user, a);
  if (why === undefined) return;
  const resource = a.group ? `${a.resource}.${a.group}` : a.resource;
  throw new StatusError(
    403,
    "Forbidden",
    `${resource} ${a.name ? `"${a.name}" ` : ""}is forbidden: ${why}`,
    { ...(a.name && { name: a.name }), ...(a.group && { group: a.group }), kind: a.resource },
  );
}
