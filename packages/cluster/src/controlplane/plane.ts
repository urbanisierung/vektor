/** The control plane as a whole: which of its programs do their work, and what follows for everybody. */
import type { App, Manifest, Message, Reply } from "../api";
import type { Host } from "../kubelet/host";
import type { Process } from "../kubelet/process";
import { StatusError } from "../server/errors";
import type { Change, Store } from "../store/store";
import type { Json } from "../util/json";
import { type ApiServer, apiserverApp, sayRefused } from "./apiserver";
import { type Component, componentApp, MANAGER, SCHEDULER } from "./component";
import { etcdApp } from "./etcd/app";
import type { Etcd } from "./etcd/member";
import { Database, everything, seal, write } from "./etcd/database";
import { health } from "./health";

/** What the plane needs of the cluster around it. */
export interface Ground {
  store: Store;
  host(node: string): Host;
  address(node: string): string;
  /** No power. */
  dead(node: string): boolean;
  /** Makes what the API server makes at its start, where it is missing. */
  bootstrap(): void;
  /** The API server as an HTTP server. */
  handle(message: Message): Reply;
  /** An event about the Lease of a component. */
  elected(lease: Manifest, message: string): void;
  /** The API server is gone, and with it every open watch. */
  hangUp(): void;
}

const EXCEEDED = "etcdserver: mvcc: database space exceeded";
const TIMEOUT =
  "Timeout: request did not complete within requested timeout - context deadline exceeded";
/** Second at which the nightly backup is taken: that of a night without surprises. */
const NIGHT = 60;

const of = (name: string, status: "True" | "False", message?: string, error?: string): Json => ({
  apiVersion: "v1",
  kind: "ComponentStatus",
  metadata: { name },
  conditions: [{ type: "Healthy", status, ...(message && { message }), ...(error && { error }) }],
});

export class Plane {
  readonly store: Store;
  readonly ground: Ground;
  /** A cluster without a node for the control plane works by itself. */
  managed = false;
  etcd: Etcd | undefined;
  api: ApiServer | undefined;
  readonly components = new Map<string, Component>();
  /** The one whose objects are in the store. */
  database: Database;
  private served = true;
  private night: { objects: Manifest[]; revision: number } | undefined;

  constructor(ground: Ground) {
    this.ground = ground;
    this.store = ground.store;
    this.database = new Database([]);
    this.database.objects = undefined;
    this.store.listen((change) => this.wrote(change));
  }

  readonly apps = (): App[] => [
    etcdApp(this),
    apiserverApp(this),
    componentApp(this, SCHEDULER),
    componentApp(this, MANAGER),
  ];

  private wrote(change: Change): void {
    if (change.lost) return;
    const { database } = this;
    database.wrote(change);
    if (database.size > database.quota) database.alarm = true;
  }

  hostOf = (process: Process): Host => this.ground.host(process.pod["spec"].nodeName);
  addressOf = (process: Process): string => this.ground.address(process.pod["spec"].nodeName);
  alive(process: Process | undefined): boolean {
    return (
      process !== undefined &&
      process.exitCode === undefined &&
      !this.ground.dead(process.pod["spec"].nodeName)
    );
  }
  /** The etcd that answers. */
  get running(): Etcd | undefined {
    return this.etcd?.ready && this.alive(this.etcd.process) ? this.etcd : undefined;
  }

  /** Whether the API server answers at all. */
  get serving(): boolean {
    return (
      !this.managed ||
      (this.api?.ready === true && this.api.port === 6443 && this.alive(this.api.process))
    );
  }
  /** What a client reads that asks in vain; undefined when somebody answers. */
  offline(address = "10.0.0.10:6443"): string | undefined {
    if (this.serving) return undefined;
    const dead = this.api && this.ground.dead(this.api.process.pod["spec"].nodeName);
    return `dial tcp ${address}: ${dead ? "i/o timeout" : "connect: connection refused"}`;
  }
  /** Whether the API server has its etcd. */
  get stored(): boolean {
    return !this.managed || (this.api?.etcd !== undefined && this.api.etcd === this.running);
  }

  /** Why the API server fails with a request although it answers. */
  failure(writes: boolean): StatusError | undefined {
    if (!this.managed) return undefined;
    if (!this.stored) return new StatusError(504, "Timeout", TIMEOUT);
    if (writes && this.database.alarm) return new StatusError(500, "", EXCEEDED);
    return undefined;
  }
  refused(why: string): void {
    sayRefused(this.api, why);
  }
  /** Why a client inside the cluster cannot write; undefined when it can. */
  trouble(): string | undefined {
    return this.managed ? (this.offline() ?? this.failure(true)?.message) : undefined;
  }

  /** Whether the controllers of this component work. */
  leads(component: string): boolean {
    if (!this.managed) return true;
    const found = this.components.get(component);
    return found !== undefined && found.leads && this.alive(found.process) && !this.trouble();
  }

  health(path: string): { code: number; text: string } {
    return health(path, this.stored);
  }

  /** After everything else in a second: the API server shows what its etcd has. */
  step(): void {
    if (this.store.uptime === NIGHT) this.remember();
    if (this.served && !this.serving) this.ground.hangUp();
    this.served = this.serving;
    if (!this.managed || !this.serving || !this.stored) return;
    const { database } = this.running!;
    if (database !== this.database) this.show(database);
  }
  private show(database: Database): void {
    const { store } = this;
    // Whatever is lost now, the backup was made before.
    this.remember();
    this.database.objects = everything(store);
    const objects = database.objects ?? [];
    database.objects = undefined;
    this.database = database;
    store.replace(objects, database.bump);
    database.bump = 0;
    database.weighAll(everything(store));
    database.revision = store.revision;
    this.ground.bootstrap();
  }

  private remember(): { objects: Manifest[]; revision: number } {
    return (this.night ??= { objects: everything(this.store), revision: this.store.revision });
  }
  /** The database as a file, without a checksum. */
  dump(database: Database): string {
    const objects = database.objects ?? everything(this.store);
    const { revision, size } = database;
    return write(objects, { revision, size });
  }
  /** What the backup of 03:00 has saved. */
  nightly(): string {
    const { objects, revision } = this.remember();
    return seal(write(objects, { revision, size: new Database(objects).size }));
  }

  /** `kubectl get componentstatuses`. */
  statuses(): Manifest[] {
    const component = (name: string, program: string, port: number): Json => {
      const found = this.components.get(program);
      return !this.managed || (found?.serves && this.alive(found.process))
        ? of(name, "True", "ok")
        : of(
            name,
            "False",
            `Get "https://127.0.0.1:${port}/healthz": dial tcp 127.0.0.1:${port}: connect: connection refused`,
          );
    };
    return [
      component("scheduler", SCHEDULER.name, SCHEDULER.port),
      component("controller-manager", MANAGER.name, MANAGER.port),
      this.stored
        ? of("etcd-0", "True", "ok")
        : of(
            "etcd-0",
            "False",
            undefined,
            "etcd grpc connection not ready: context deadline exceeded",
          ),
    ];
  }
}
