/** All controllers, in the order in which they get their turn. A new one goes into this list. */
import { cronJob } from "./cronjob";
import { daemonSet } from "./daemonset";
import { deployment } from "./deployment";
import { budgets } from "./disruption";
import { edge } from "./edge";
import { endpoints } from "./endpoints";
import { garbage } from "./garbage";
import { autoscaler } from "./hpa";
import { job } from "./job";
import type { Controller, Core } from "./loop";
import { namespaces } from "./namespace";
import { nodes } from "./node";
import { quotas } from "./quota";
import { replicaSet } from "./replicaset";
import { scheduler } from "./scheduler";
import { statefulSet } from "./statefulset";
import { volumes } from "./volumes";

const ALL: readonly ((core: Core) => Controller)[] = [
  namespaces,
  nodes,
  garbage,
  volumes,
  cronJob,
  job,
  deployment,
  replicaSet,
  statefulSet,
  daemonSet,
  autoscaler,
  scheduler,
  endpoints,
  edge,
  budgets,
  quotas,
];

export const controllers = (core: Core): Controller[] => ALL.map((make) => make(core));
