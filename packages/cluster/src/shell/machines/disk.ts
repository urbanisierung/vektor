/** A node's own disk under the terminal's files: what is in /etc, /var and /tmp is on the machine. */
import { Files } from "@vektor/kubectl";
import type { Cluster, NodeHost } from "../../api";

const MOUNTED = /^\/(etc|var|tmp)(\/|$)/;
const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** Files that are made when somebody looks at them. */
export class LazyFiles extends Files {
  private readonly promised: Map<string, () => string>;

  constructor(promised: Record<string, () => string>) {
    super();
    this.promised = new Map(Object.entries(promised));
    for (const path of this.promised.keys()) super.write(path, "");
  }
  override bytes(path: string): Uint8Array | undefined {
    const make = this.promised.get(path);
    if (make) this.write(path, make());
    return super.bytes(path);
  }
  override read(path: string): string | null {
    this.bytes(path);
    return super.read(path);
  }
  override write(path: string, content: string | Uint8Array): void {
    this.promised.delete(path);
    super.write(path, content);
  }
}

export class NodeFiles extends Files {
  private readonly cluster: Cluster;
  /** The node the terminal is on just now, if any. */
  private readonly node: () => string | undefined;

  constructor(cluster: Cluster, node: () => string | undefined) {
    super();
    this.cluster = cluster;
    this.node = node;
  }

  private disk(path: string): NodeHost | undefined {
    const node = MOUNTED.test(path) ? this.node() : undefined;
    return node === undefined ? undefined : this.cluster.host(node);
  }

  override read(path: string): string | null {
    const disk = this.disk(path);
    return disk ? (disk.file(path) ?? null) : super.read(path);
  }

  override bytes(path: string): Uint8Array | undefined {
    const disk = this.disk(path);
    if (!disk) return super.bytes(path);
    const text = disk.file(path);
    return text === undefined ? undefined : encoder.encode(text);
  }

  override write(path: string, content: string | Uint8Array): void {
    const disk = this.disk(path);
    if (!disk) return super.write(path, content);
    disk.write(path, typeof content === "string" ? content : decoder.decode(content));
    this.mkdir(path.slice(0, path.lastIndexOf("/")) || "/");
  }

  override isDir(path: string): boolean {
    return super.isDir(path) || (this.disk(path)?.files(path).length ?? 0) > 0;
  }

  override remove(path: string): boolean {
    return this.disk(path)?.remove(path) || super.remove(path);
  }

  override list(dir: string): string[] {
    const names = new Set(super.list(dir));
    // "/etc" itself is on the disk, "/" only holds the way there.
    for (const path of this.disk(dir)?.files(dir) ?? [])
      names.add(path.slice(dir.length + 1).split("/")[0]!);
    return [...names].toSorted();
  }
}
