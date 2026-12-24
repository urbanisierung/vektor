import type { Manifest } from "../api";
import { decode } from "../store/defaults";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";

/** `metadata.name`, `metadata.labels['app']`, `status.podIP`. */
export function fieldRef(pod: Manifest, path: string): string {
  const [, map, key] = /^metadata\.(labels|annotations)\['(.+)'\]$/.exec(path) ?? [];
  if (map) return String((pod.metadata[map] as Record<string, string> | undefined)?.[key!] ?? "");
  let at: Json = pod;
  for (const part of path.split(".")) at = at?.[part];
  return String(at ?? "");
}

const expand = (text: string, env: Record<string, string>): string =>
  text.replaceAll(/\$\$|\$\((\w+)\)/g, (all, name) => (all === "$$" ? "$" : (env[name] ?? all)));

/** Throws with the message of CreateContainerConfigError. */
function sourceOf(store: Store, pod: Manifest, container: Json, from: Json): string | undefined {
  const { namespace } = pod.metadata;
  if (from.fieldRef) return fieldRef(pod, from.fieldRef.fieldPath);
  if (from.resourceFieldRef) {
    const [side = "", name = ""] = from.resourceFieldRef.resource.split(".");
    return String(
      quantity(container.resources?.[side]?.[name]) /
        (quantity(from.resourceFieldRef.divisor) || 1),
    );
  }
  const { configMapKeyRef: map, secretKeyRef: secret } = from;
  const { name, key, optional } = map ?? secret;
  const found = store.get(map ? "configmap" : "secret", namespace, name);
  const value = found?.["data"]?.[key];
  if (value !== undefined) return map ? value : decode(value);
  if (optional) return undefined;
  if (!found) throw new Error(`${map ? "configmap" : "secret"} "${name}" not found`);
  throw new Error(
    `couldn't find key ${key} in ${map ? "ConfigMap" : "Secret"} ${namespace}/${name}`,
  );
}

export function environment(store: Store, pod: Manifest, container: Json): Record<string, string> {
  const env: Record<string, string> = {
    PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
    HOSTNAME: pod["spec"].hostname ?? pod.metadata.name,
    HOME: "/root",
    KUBERNETES_SERVICE_HOST: "10.96.0.1",
    KUBERNETES_SERVICE_PORT: "443",
  };
  if (pod["spec"].enableServiceLinks !== false)
    for (const s of store.list("service", pod.metadata.namespace)) {
      const { clusterIP, ports } = s["spec"];
      if (!clusterIP || clusterIP === "None" || !ports?.length) continue;
      const name = s.metadata.name.toUpperCase().replaceAll("-", "_");
      env[`${name}_SERVICE_HOST`] = clusterIP;
      env[`${name}_SERVICE_PORT`] = String(ports[0].port);
    }
  for (const { prefix = "", configMapRef: map, secretRef: secret } of container.envFrom ?? []) {
    const { name, optional } = map ?? secret;
    const found = store.get(map ? "configmap" : "secret", pod.metadata.namespace, name);
    if (!found && !optional) throw new Error(`${map ? "configmap" : "secret"} "${name}" not found`);
    for (const [key, value] of Object.entries((found?.["data"] ?? {}) as Record<string, string>))
      env[prefix + key] = map ? value : decode(value);
  }
  for (const { name, value, valueFrom } of container.env ?? []) {
    const found = valueFrom ? sourceOf(store, pod, container, valueFrom) : expand(value ?? "", env);
    if (found !== undefined) env[name] = found;
  }
  return env;
}

/** Command or args, with `$(NAME)` filled in. */
export const expandAll = (list: string[] | undefined, env: Record<string, string>): string[] =>
  (list ?? []).map((text) => expand(text, env));
