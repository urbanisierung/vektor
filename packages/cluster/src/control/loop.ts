/** Runs the controllers: each has a queue of keys, filled by changes in the store and by timers. */
import type { Manifest } from "../api";
import type { Kubelet } from "../kubelet/kubelet";
import type { Objects } from "../server/objects";
import { type Change, controllerOf, keyOf, type Store } from "../store/store";
import type { Recorder } from "./events";

export interface Core {
  store: Store;
  objects: Objects;
  events: Recorder;
  /** What metrics.k8s.io is made of. */
  usage: Kubelet["usage"];
}

export interface Controller {
  name: string;
  /** Adds what a change concerns, usually "namespace/name" of the object to look at. */
  watch(change: Change, add: (key: string) => void): void;
  /** Brings one object nearer to what it should be. `again` asks for another look later. */
  sync(key: string, again: (seconds: number) => void): void;
}

/** `watch` for the usual case: objects of `kind` themselves and what they control. */
export const watchOwned =
  (kind: string, ...parts: string[]): Controller["watch"] =>
  ({ kind: { singular }, object, old }, add) => {
    if (singular === kind) add(keyOf(object));
    else if (parts.includes(singular))
      for (const o of old ? [object, old] : [object]) {
        const owner = controllerOf(o);
        if (owner?.kind.toLowerCase() === kind) add(`${o.metadata.namespace ?? ""}/${owner.name}`);
      }
  };

export const ownerReference = (owner: Manifest): object => ({
  apiVersion: owner.apiVersion,
  kind: owner.kind,
  name: owner.metadata.name,
  uid: owner.metadata["uid"],
  controller: true,
  blockOwnerDeletion: true,
});

/** Enough for any chain of controllers; a second one ends a quarrel between two of them. */
const ROUNDS = 50;

export class Loop {
  private readonly store: Store;
  private readonly entries: {
    controller: Controller;
    queue: Set<string>;
    due: Map<string, number>;
  }[];

  private readonly works: (controller: string) => boolean;

  /** `works`: whether the program that runs this controller does. Until it does, the keys wait. */
  constructor(
    store: Store,
    controllers: readonly Controller[],
    works: (controller: string) => boolean = () => true,
  ) {
    this.store = store;
    this.works = works;
    this.entries = controllers.map((controller) => ({
      controller,
      queue: new Set(),
      due: new Map(),
    }));
    store.listen((change) => {
      for (const { controller, queue } of this.entries)
        controller.watch(change, (key) => queue.add(key));
    });
  }

  /** Until all are content. */
  run(): void {
    const { now } = this.store;
    const entries = this.entries.filter(({ controller }) => this.works(controller.name));
    if (entries.length === 0) return;
    for (const { queue, due } of entries)
      for (const [key, at] of due)
        if (at <= now) {
          due.delete(key);
          queue.add(key);
        }
    for (let round = 0; round < ROUNDS; round++) {
      let idle = true;
      for (const { controller, queue, due } of entries) {
        if (queue.size === 0) continue;
        idle = false;
        const keys = [...queue];
        queue.clear();
        for (const key of keys)
          controller.sync(key, (seconds) => {
            const at = now + Math.max(1, Math.ceil(seconds));
            due.set(key, Math.min(at, due.get(key) ?? Infinity));
          });
      }
      if (idle) return;
    }
  }
}
