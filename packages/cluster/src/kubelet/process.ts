/** One run of a container: what an `App` gets as its `Container`. */
import type { App, Container, Manifest, Message, Output, Reply } from "../api";
import type { Resolved } from "../network/network";
import type { Json } from "../util/json";
import { Log } from "./logs";
import { Rootfs } from "./rootfs";
import type { Disk, Volume } from "./volumes";

/** What a process needs from the world around it. */
export interface World {
  now(): number;
  pod(): Manifest;
  dial(host: string, port: number, message: Message): Reply;
  resolve(host: string): Resolved;
  api: Container["api"];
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
  readonly mounts: Rootfs;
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
    this.mounts = new Rootfs(spec, volumes);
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
  get age(): number {
    return this.now - this.startedAt;
  }

  file(path: string): string | undefined {
    return this.mounts.read(path);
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
  /** For `nslookup`. */
  resolve(host: string): Resolved {
    return this.world.resolve(host);
  }
}

/** A program in a container, with the files that `Container` does not show. */
export type Usual = (c: Process, args: readonly string[], stdin: string) => Output;
