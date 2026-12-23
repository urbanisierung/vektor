/** What a pod mounts: files from ConfigMaps and Secrets, and disks. */
import type { Manifest } from "../api";
import { decode } from "../store/defaults";
import { isActive } from "../control/pods";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { fieldRef } from "./env";
import { issue } from "../rbac/token";

type Files = Record<string, string>;
export type Disk = Record<string, unknown>;

export interface Volume {
  files?: Files;
  disk?: Disk;
}

export class MountError extends Error {
  readonly reason: "FailedMount" | "FailedAttachVolume";
  constructor(message: string, reason: "FailedMount" | "FailedAttachVolume" = "FailedMount") {
    super(message);
    this.reason = reason;
  }
}

/** All disks of the cluster. They outlive pods; a deleted PersistentVolume takes its data along. */
export class Disks {
  private readonly disks = new Map<string, Disk>();
  constructor(store: Store) {
    store.listen(({ type, kind, object }) => {
      if (type === "DELETED" && kind.singular === "persistentvolume")
        this.disks.delete(object.metadata.name);
    });
  }
  of(id: string): Disk {
    let disk = this.disks.get(id);
    if (!disk) this.disks.set(id, (disk = {}));
    return disk;
  }
}

function pickKeys(source: Json, all: Files, what: string): Files {
  if (!source.items) return all;
  return Object.fromEntries(
    source.items.map(({ key, path }: { key: string; path: string }) => {
      if (all[key] === undefined && !source.optional)
        throw new Error(`references non-existent ${what} key: ${key}`);
      return [path, all[key] ?? ""];
    }),
  );
}

function fromConfigMap(store: Store, pod: Manifest, source: Json): Files {
  const map = store.get("configmap", pod.metadata.namespace, source.name);
  if (!map && !source.optional) throw new Error(`configmap "${source.name}" not found`);
  return map ? pickKeys(source, map["data"] ?? {}, "config") : {};
}

function fromSecret(store: Store, pod: Manifest, source: Json, name: string): Files {
  const secret = store.get("secret", pod.metadata.namespace, name);
  if (!secret && !source.optional) throw new Error(`secret "${name}" not found`);
  const all = Object.entries((secret?.["data"] ?? {}) as Files).map(([k, v]) => [k, decode(v)]);
  return secret ? pickKeys(source, Object.fromEntries(all), "secret") : {};
}

const downward = (pod: Manifest, source: Json): Files =>
  Object.fromEntries(
    (source.items ?? []).map((i: Json) => [
      i.path,
      i.fieldRef ? fieldRef(pod, i.fieldRef.fieldPath) : "",
    ]),
  );

function fromProjected(store: Store, pod: Manifest, sources: Json[]): Files {
  const files: Files = {};
  for (const s of sources) {
    if (s.configMap) Object.assign(files, fromConfigMap(store, pod, s.configMap));
    if (s.secret) Object.assign(files, fromSecret(store, pod, s.secret, s.secret.name));
    if (s.downwardAPI) Object.assign(files, downward(pod, s.downwardAPI));
    if (s.serviceAccountToken)
      // For a year, as the API server does for the tokens that it projects.
      files[s.serviceAccountToken.path] = issue(store, {
        namespace: pod.metadata.namespace!,
        account: pod["spec"].serviceAccountName,
        audiences: s.serviceAccountToken.audience && [s.serviceAccountToken.audience],
        seconds: 31_536_000,
        pod,
      });
  }
  return files;
}

function fromClaim(store: Store, disks: Disks, pod: Manifest, name: string): Disk {
  const claim = store.get("persistentvolumeclaim", pod.metadata.namespace, name);
  const volume = store.get("persistentvolume", "", claim?.["spec"].volumeName ?? "");
  if (!claim || !volume) throw new MountError(`persistentvolumeclaim "${name}" not found`);
  if (!volume["spec"].accessModes.some((m: string) => m.endsWith("Many"))) {
    const others = store
      .list("pod", pod.metadata.namespace)
      .filter(
        (p) =>
          p["spec"].nodeName &&
          p["spec"].nodeName !== pod["spec"].nodeName &&
          (isActive(p) || p.metadata["deletionTimestamp"]) &&
          p["spec"].volumes?.some((v: Json) => v.persistentVolumeClaim?.claimName === name),
      );
    if (others.length)
      throw new MountError(
        `Multi-Attach error for volume "${volume.metadata.name}" Volume is already used by pod(s) ${others.map((p) => p.metadata.name).join(", ")}`,
        "FailedAttachVolume",
      );
  }
  return disks.of(volume.metadata.name);
}

/** Throws a `MountError` while something is missing. */
export function mount(store: Store, disks: Disks, pod: Manifest, v: Json): Volume {
  try {
    if (v.configMap) return { files: fromConfigMap(store, pod, v.configMap) };
    if (v.secret) return { files: fromSecret(store, pod, v.secret, v.secret.secretName) };
    if (v.projected) return { files: fromProjected(store, pod, v.projected.sources ?? []) };
    if (v.downwardAPI) return { files: downward(pod, v.downwardAPI) };
    if (v.persistentVolumeClaim)
      return { disk: fromClaim(store, disks, pod, v.persistentVolumeClaim.claimName) };
    if (v.hostPath) return { disk: disks.of(`${pod["spec"].nodeName}:${v.hostPath.path}`) };
    return { disk: {} };
  } catch (error) {
    if (error instanceof MountError) throw error;
    throw new MountError(
      `MountVolume.SetUp failed for volume "${v.name}" : ${(error as Error).message}`,
    );
  }
}

interface Point {
  path: string;
  volume: Volume;
  /** One file of the volume, as it was when the container started. */
  single?: string | undefined;
  readOnly: boolean;
}

/** The part of a container's file system that comes from volumes. */
export class Mounts {
  readonly points: Point[];
  constructor(container: Json, volumes: ReadonlyMap<string, Volume>) {
    this.points = (container.volumeMounts ?? []).map((m: Json): Point => {
      const volume = volumes.get(m.name) ?? {};
      return {
        path: m.mountPath.replace(/\/$/, "") || "/",
        volume,
        readOnly: Boolean(m.readOnly),
        ...(m.subPath && volume.files && { single: volume.files[m.subPath] }),
      };
    });
  }

  read(path: string): string | undefined {
    for (const { path: at, volume, single } of this.points) {
      if (single !== undefined) {
        if (path === at) return single;
        continue;
      }
      if (!path.startsWith(`${at}/`)) continue;
      const name = path.slice(at.length + 1);
      const found = volume.files ? volume.files[name] : volume.disk?.[name];
      if (found !== undefined) return typeof found === "string" ? found : JSON.stringify(found);
    }
    return undefined;
  }

  disk(path: string): Disk | undefined {
    const at = path.replace(/\/$/, "");
    return this.points.find((p) => p.path === at)?.volume.disk;
  }

  /** All paths, for `ls`. */
  paths(): string[] {
    return this.points.flatMap(({ path, volume, single }) =>
      single === undefined
        ? [
            `${path}/`,
            ...Object.keys(volume.files ?? volume.disk ?? {}).map((name) => `${path}/${name}`),
          ]
        : [path],
    );
  }
}
