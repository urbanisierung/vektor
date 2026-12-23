/** Where on its machine the files of a container lie. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";

/** `path` in the container as a path on the node; undefined when it is on no hostPath volume. */
export function onHost(pod: Manifest, container: string, path: string): string | undefined {
  const spec = pod["spec"];
  const mounts: Json[] =
    spec.containers.find((c: Json) => c.name === container)?.volumeMounts ?? [];
  const [mount] = mounts
    .filter(({ mountPath: at }) => path === at || path.startsWith(`${at.replace(/\/$/, "")}/`))
    .toSorted((a, b) => b.mountPath.length - a.mountPath.length);
  const volume = spec.volumes?.find((v: Json) => v.name === mount?.name);
  if (!volume?.hostPath) return undefined;
  const inside = [mount.subPath, path.slice(mount.mountPath.replace(/\/$/, "").length + 1)];
  return [volume.hostPath.path.replace(/\/$/, ""), ...inside.filter(Boolean)].join("/");
}
