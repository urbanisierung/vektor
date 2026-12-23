/** One run of a container: what an `App` gets as its `Container`. */
import type { App, Container, DiskSpace, Manifest, Message, Output, Reply } from "../api";
import type { Resolved } from "../network/network";
import type { Json } from "../util/json";
import { type Disk, File, spaceOf } from "./disk";
import { Log } from "./logs";
import type { Telemetry } from "./observe";
import { Mounts, type Volume } from "./volumes";

/** What a process needs from the world around it. */
export interface World {
  now(): number;
  uptime(): number;
  pod(): Manifest;
  dial(host: string, port: number, message: Message): Reply;
  resolve(host: string): Resolved;
  api: Container["api"];
  /** What our own registry has, for its app. */
  catalog(): Map<string, string[]>;
  /** The writable layer of a container, on the node's disk. */
  root(): Disk;
  /** For the programs of the monitoring. */
  observe(): Telemetry;
}

export class Process implements Container {
  readonly name: string;
  readonly tag: string;
  readonly app: App;
  /** `command` of the pod: it runs in place of the image's own program. */
  readonly command: readonly string[] | undefined;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly memory: Record<string, unknown> = {};
  readonly output = new Log();
  readonly mounts: Mounts;
  /** Files outside of all volumes, by their path without the first slash. Lost at a restart. */
  readonly root: Disk;
  readonly startedAt: number;
  readonly api: Container["api"];
  exitCode: number | undefined;
  /** Thousandths of a processor, and megabytes. */
  usage: { cpu: number; memory: number };
  private readonly world: World;

  constructor(
    world: World,
    app: App,
    spec: Json,
    start: {
      tag: string;
      command: string[] | undefined;
      args: string[];
      env: Record<string, string>;
    },
    volumes: ReadonlyMap<string, Volume>,
    usage: { cpu: number; memory: number },
  ) {
    this.world = world;
    this.app = app;
    this.name = spec.name;
    this.tag = start.tag;
    this.command = start.command;
    this.args = start.args;
    this.env = start.env;
    this.mounts = new Mounts(spec, volumes);
    this.root = world.root();
    this.startedAt = world.now();
    this.api = world.api;
    this.usage = usage;
  }

  get pod(): Manifest {
    return this.world.pod();
  }
  get now(): number {
    return this.world.now();
  }
  get uptime(): number {
    return this.world.uptime();
  }
  get age(): number {
    return this.now - this.startedAt;
  }

  file(path: string): string | undefined {
    const own = this.root[path.slice(1)];
    if (own instanceof File) return own.text;
    if (typeof own === "string") return own;
    return this.mounts.read(path);
  }
  space(path: string): DiskSpace | undefined {
    const disk = this.mounts.disk(path);
    return disk && spaceOf(disk);
  }
  disk(path: string): Disk | undefined {
    return this.mounts.disk(path);
  }
  log(line: string): void {
    this.output.write(this.now, line);
  }
  exit(code: number): void {
    this.exitCode ??= code;
  }
  use(cpu: number, memory: number): void {
    this.usage = { cpu, memory };
  }
  dial(host: string, port: number, message: Message): Reply {
    return this.world.dial(host, port, message);
  }
  /** For the registry. */
  catalog(): Map<string, string[]> {
    return this.world.catalog();
  }
  /** For Prometheus and Loki. */
  observe(): Telemetry {
    return this.world.observe();
  }
  /** For `nslookup`. */
  resolve(host: string): Resolved {
    return this.world.resolve(host);
  }
}

/** A program in a container, with the files that `Container` does not show. */
export type Usual = (c: Process, args: readonly string[], stdin: string) => Output;
