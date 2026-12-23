/** The machines behind the nodes: their files, containers and units, with or without an API server. */
import type { HostContainer, NodeHost } from "../api";
import type { Store } from "../store/store";
import { uidOf } from "../store/store";
import type { Json } from "../util/json";
import { seconds } from "../util/time";
import { attach, type Disk, File, type Medium } from "./disk";
import { Log } from "./logs";
import { MountError, type Volume } from "./volumes";
import type { Worker } from "./pod";

const annotation = (unit: string): string => `hyperloaf.example/${unit}`;

const bare = (id: string | undefined): string => (id ?? "").replace("containerd://", "");

function containersOf(worker: Worker): HostContainer[] {
  const { name, namespace } = worker.pod.metadata;
  const pod = { pod: `${namespace}/pod/${name}`, podId: uidOf(worker.pod).replaceAll("-", "") };
  const found: HostContainer[] = [];
  for (const slot of worker.slots) {
    const { image, name: container } = slot.spec;
    const common = { name: container, image, ...pod };
    if (slot.process)
      found.push({
        ...common,
        id: bare(slot.id),
        state: "Running",
        startedAt: slot.process.startedAt,
        attempt: slot.restarts,
        log: slot.process.output.lines.map((l) => l.text),
      });
    const ended = slot.state.terminated ?? slot.last.terminated;
    if (ended)
      found.push({
        ...common,
        id: bare(ended.containerID),
        state: "Exited",
        startedAt: seconds(ended.startedAt),
        attempt: slot.process ? slot.restarts - 1 : slot.restarts,
        exitCode: ended.exitCode,
        log: slot.previous?.lines.map((l) => l.text) ?? [],
      });
  }
  return found;
}

const UNITS = ["kubelet", "containerd"] as const;
/** What a unit that somebody has stopped leaves in the annotations of a Node. */
const marks = (stopped: Iterable<string>): Record<string, string> =>
  Object.fromEntries([...stopped].map((unit) => [annotation(unit), "stopped"]));

export class Host implements NodeHost {
  readonly name: string;
  private readonly store: Store;
  private readonly workers: () => Iterable<Worker>;
  /** Texts, texts that are made when somebody reads them, `File`s, and what programs keep in objects. */
  private readonly content = new Map<string, unknown>();
  private readonly dirs = new Set<string>();
  private readonly journals = new Map<string, Log>();
  /** While there is no Node object to say so. */
  private readonly stopped = new Set<string>();
  /** Units that were told to start while they ran. */
  private readonly restarts = new Set<string>();
  /** Of the Node that was here last: the hardware does not change. */
  capacity: Json = {};
  /** Rises when a file changes. */
  revision = 0;

  constructor(name: string, store: Store, workers: () => Iterable<Worker>) {
    this.name = name;
    this.store = store;
    this.workers = workers;
  }

  /** The value at `path`, with a text that was only promised written out. */
  private value(path: string): unknown {
    const found = this.content.get(path);
    if (typeof found !== "function") return found;
    const text: unknown = found();
    this.content.set(path, text);
    return text;
  }
  has(path: string): boolean {
    return this.content.has(path);
  }
  file(path: string): string | undefined {
    const found = this.value(path);
    return found instanceof File ? found.text : typeof found === "string" ? found : undefined;
  }
  /** As `file`, but with its size and its age when they are known. */
  entry(path: string): unknown {
    return this.value(path);
  }
  write(path: string, text: string): void {
    this.put(path, text);
  }
  put(path: string, value: string | File | (() => string)): void {
    this.content.set(path, value);
    this.revision++;
  }
  remove(path: string): boolean {
    this.revision++;
    return this.content.delete(path);
  }
  files(directory: string): string[] {
    const start = `${directory.replace(/\/$/, "")}/`;
    return [...this.content]
      .filter(([p, v]) => p.startsWith(start) && (typeof v !== "object" || v instanceof File))
      .map(([p]) => p)
      .toSorted();
  }
  isDirectory(path: string): boolean {
    return this.dirs.has(path) || this.files(path).length > 0;
  }

  /** A directory of the machine as a disk: what a container writes there is on the machine. */
  private disk(directory: string, medium: Medium): Disk {
    const start = `${directory.replace(/\/$/, "")}/`;
    const { content } = this;
    const at = (name: string | symbol): string => start + String(name);
    const change = (): void => void this.revision++;
    return attach(
      new Proxy<Disk>(
        {},
        {
          get: (own, name) =>
            typeof name === "symbol" ? Reflect.get(own, name) : this.value(at(name)),
          set(own, name, value) {
            if (typeof name === "symbol") return Reflect.set(own, name, value);
            content.set(at(name), value);
            change();
            return true;
          },
          has: (own, name) => (typeof name === "symbol" ? name in own : content.has(at(name))),
          deleteProperty(_own, name) {
            content.delete(at(name));
            change();
            return true;
          },
          ownKeys: (own) => [
            ...Reflect.ownKeys(own),
            ...[...content.keys()]
              .filter((p) => p.startsWith(start))
              .map((p) => p.slice(start.length)),
          ],
          getOwnPropertyDescriptor: (own, name) =>
            typeof name === "symbol"
              ? Reflect.getOwnPropertyDescriptor(own, name)
              : content.has(at(name))
                ? {
                    value: this.value(at(name)),
                    enumerable: true,
                    configurable: true,
                    writable: true,
                  }
                : undefined,
        },
      ),
      medium,
    );
  }

  /** A hostPath volume. Throws a `MountError` when the path is not what the volume asks for. */
  volume({ name, hostPath: { path, type = "" } }: Json, medium: Medium): Volume {
    const fail = (what: string): never => {
      throw new MountError(
        `MountVolume.SetUp failed for volume "${name}" : hostPath type check failed: ${path} is not a ${what}`,
      );
    };
    const isFile = this.content.has(path);
    const isDirectory = this.isDirectory(path);
    if (type.startsWith("File")) {
      if (isDirectory || (type === "File" && !isFile)) fail("file");
      if (!isFile) this.write(path, "");
    } else if (type.startsWith("Directory")) {
      if (isFile || (type === "Directory" && !isDirectory)) fail("directory");
      this.dirs.add(path);
    }
    if (this.content.has(path)) return { single: () => this.file(path) };
    return { disk: this.disk(path, medium) };
  }

  containers(): HostContainer[] {
    return [...this.workers()]
      .filter((w) => w.pod["spec"].nodeName === this.name)
      .flatMap(containersOf)
      .toSorted((a, b) => b.startedAt - a.startedAt);
  }
  stop(id: string): boolean {
    for (const worker of this.workers())
      for (const slot of worker.slots)
        if (worker.pod["spec"].nodeName === this.name && slot.process && bare(slot.id) === id) {
          slot.quit(137);
          return true;
        }
    return false;
  }

  running(unit: string): boolean {
    const node = this.store.get("node", "", this.name);
    if (!node) return !this.stopped.has(unit);
    return node.metadata.annotations?.[annotation(unit)] !== "stopped";
  }
  setRunning(unit: string, running: boolean): void {
    if (running && this.running(unit)) this.restarts.add(unit);
    if (running) this.stopped.delete(unit);
    else this.stopped.add(unit);
    const node = this.store.get("node", "", this.name);
    if (!node || this.running(unit) === running) return;
    const { [annotation(unit)]: _, ...rest } = node.metadata.annotations ?? {};
    const annotations = running ? rest : { ...rest, ...marks([unit]) };
    this.store.update({ ...node, metadata: { ...node.metadata, annotations } });
  }
  /** Once for each restart. */
  restarted(unit: string): boolean {
    return this.restarts.delete(unit);
  }
  /** For a Node object that is made anew. */
  get marks(): Record<string, string> {
    return marks(this.stopped);
  }
  /** Follows the annotations: they may be changed there, too. */
  follow(annotations: Record<string, string> = {}): void {
    for (const unit of UNITS)
      if (annotations[annotation(unit)] === "stopped") this.stopped.add(unit);
      else this.stopped.delete(unit);
  }

  journal(unit: string): string[] {
    return this.logOf(unit).lines.map((l) => l.text);
  }
  logOf(unit: string): Log {
    let log = this.journals.get(unit);
    if (!log) this.journals.set(unit, (log = new Log()));
    return log;
  }
}
