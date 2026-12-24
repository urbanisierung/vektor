/** What a pod mounts: files from ConfigMaps and Secrets, and disks. */
import type { Manifest } from "../api";
import { decode } from "../store/defaults";
import { isActive } from "../control/pods";
import { isTrue } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { attach, type Disk, File, type Medium } from "./disk";
import { fieldRef } from "./env";
import { issue } from "../rbac/token";

type Files = Record<string, string>;
export type { Disk };

export interface Volume {
  files?: Files;
  disk?: Disk;
  /** The volume is one file of the node. */
  single?: () => string | undefined;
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
  /** The file system of a node, for what lies on it. */
  readonly node: (name: string) => Medium;
  constructor(store: Store, node: (name: string) => Medium) {
    this.node = node;
    store.listen(({ type, kind, object, lost }) => {
      if (lost) return;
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
  if (!map) return {};
  const binary = Object.entries((map["binaryData"] ?? {}) as Files).map(([k, v]) => [k, decode(v)]);
  return pickKeys(source, { ...map["data"], ...Object.fromEntries(binary) }, "config");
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
  if (volume["spec"].accessModes.includes("ReadWriteOncePod")) {
    const taken = store
      .list("pod", pod.metadata.namespace)
      .some(
        (p) =>
          p.metadata.name !== pod.metadata.name &&
          p["spec"].nodeName &&
          isActive(p) &&
          p["status"]?.containerStatuses?.some((s: Json) => s.state.running) &&
          p["spec"].volumes?.some((v: Json) => v.persistentVolumeClaim?.claimName === name),
      );
    if (taken)
      throw new MountError(
        `MountVolume.SetUp failed for volume "${volume.metadata.name}" : rpc error: code = FailedPrecondition desc = volume uses the ReadWriteOncePod access mode and is already in use by another pod`,
      );
  }
  if (!volume["spec"].accessModes.some((m: string) => m.endsWith("Many"))) {
    const others = store.list("pod", pod.metadata.namespace).filter(
      (p) =>
        p["spec"].nodeName &&
        p["spec"].nodeName !== pod["spec"].nodeName &&
        (isActive(p) || p.metadata["deletionTimestamp"]) &&
        // Who came first has it; others that wait for it do not count.
        isTrue(p, "PodReadyToStartContainers") &&
        p["spec"].volumes?.some((v: Json) => v.persistentVolumeClaim?.claimName === name),
    );
    if (others.length)
      throw new MountError(
        `Multi-Attach error for volume "${volume.metadata.name}" Volume is already used by pod(s) ${others.map((p) => p.metadata.name).join(", ")}`,
        "FailedAttachVolume",
      );
  }
  // The file system grows when the claim says so, not when the volume does.
  const id = volume.metadata.name;
  return attach(disks.of(id), {
    reserved: 0.05,
    size() {
      const now = store.get("persistentvolume", "", id);
      const ref = now?.["spec"].claimRef;
      const own = ref && store.get("persistentvolumeclaim", ref.namespace, ref.name);
      return quantity(own?.["status"]?.capacity?.storage ?? now?.["spec"].capacity.storage);
    },
  });
}

/** An emptyDir lies on the node, or in its memory. */
function scratch(disks: Disks, pod: Manifest, source: Json): Disk {
  const node = disks.node(pod["spec"].nodeName);
  if (source.medium !== "Memory") return attach({}, node);
  const size = (): number => quantity(source.sizeLimit) || 8 * 2 ** 30;
  return attach({}, { size });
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
    return { disk: scratch(disks, pod, v.emptyDir ?? {}) };
  } catch (error) {
    if (error instanceof MountError) throw error;
    throw new MountError(
      `MountVolume.SetUp failed for volume "${v.name}" : ${(error as Error).message}`,
    );
  }
}

export interface Point {
  path: string;
  volume: Volume;
  /** One file of the volume, as it was when the container started. */
  single?: string | undefined;
  /** The volume is a file, and so is the mount. */
  file?: (() => string | undefined) | undefined;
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
        ...(volume.single && { file: volume.single }),
        ...(m.subPath && volume.files && { single: volume.files[m.subPath] }),
      };
    });
  }

  read(path: string): string | undefined {
    for (const { path: at, volume, single, file } of this.points) {
      if (file) {
        if (path === at) return file();
        continue;
      }
      if (single !== undefined) {
        if (path === at) return single;
        continue;
      }
      if (!path.startsWith(`${at}/`)) continue;
      const name = path.slice(at.length + 1);
      const found = volume.files ? volume.files[name] : volume.disk?.[name];
      if (found !== undefined) return text(found);
    }
    return undefined;
  }

  disk(path: string): Disk | undefined {
    const at = path.replace(/\/$/, "");
    return this.points.find((p) => p.path === at)?.volume.disk;
  }

  /** The mount that holds `path`: the deepest one. */
  holds(path: string): Point | undefined {
    return this.points
      .filter((p) => path === p.path || path.startsWith(`${p.path}/`))
      .toSorted((a, b) => b.path.length - a.path.length)[0];
  }

  /** All paths, for `ls`. */
  paths(): string[] {
    return this.points.flatMap(({ path, volume, single, file }) =>
      single === undefined && !file
        ? [`${path}/`, ...names(volume.files ?? volume.disk ?? {}).map((n) => `${path}/${n}`)]
        : [path],
    );
  }
}

const text = (found: unknown): string =>
  typeof found === "string" ? found : found instanceof File ? found.text : JSON.stringify(found);

/** What programs keep in objects is not a file of its own. */
export const names = (disk: Disk): string[] =>
  Object.keys(disk).filter((n) => typeof disk[n] !== "object" || disk[n] instanceof File);
