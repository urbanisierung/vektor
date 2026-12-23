/** The machines behind the nodes: their files, containers and units, with or without an API server. */
import type { HostContainer, NodeHost } from "../api";
import type { Store } from "../store/store";
import { uidOf } from "../store/store";
import { seconds } from "../util/time";
import { Log } from "./logs";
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

export class Host implements NodeHost {
  readonly name: string;
  private readonly store: Store;
  private readonly workers: () => Iterable<Worker>;
  private readonly content = new Map<string, string>();
  private readonly journals = new Map<string, Log>();
  /** Rises when a file changes. */
  revision = 0;

  constructor(name: string, store: Store, workers: () => Iterable<Worker>) {
    this.name = name;
    this.store = store;
    this.workers = workers;
  }

  file(path: string): string | undefined {
    return this.content.get(path);
  }
  write(path: string, text: string): void {
    this.content.set(path, text);
    this.revision++;
  }
  remove(path: string): boolean {
    this.revision++;
    return this.content.delete(path);
  }
  files(directory: string): string[] {
    const start = `${directory.replace(/\/$/, "")}/`;
    return [...this.content.keys()].filter((p) => p.startsWith(start)).toSorted();
  }

  containers(): HostContainer[] {
    return [...this.workers()]
      .filter((w) => w.pod["spec"].nodeName === this.name)
      .flatMap(containersOf)
      .toSorted((a, b) => b.startedAt - a.startedAt);
  }

  running(unit: string): boolean {
    const node = this.store.get("node", "", this.name);
    return node?.metadata.annotations?.[annotation(unit)] !== "stopped";
  }
  setRunning(unit: string, running: boolean): void {
    const node = this.store.get("node", "", this.name);
    if (!node || this.running(unit) === running) return;
    const { [annotation(unit)]: _, ...rest } = node.metadata.annotations ?? {};
    const annotations = running ? rest : { ...rest, [annotation(unit)]: "stopped" };
    this.store.update({ ...node, metadata: { ...node.metadata, annotations } });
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
