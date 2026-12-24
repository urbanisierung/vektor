/** All controllers, in the order in which they get their turn. A new one goes into this list. */
import { apiServices } from "./apiservice";
import { cronJob } from "./cronjob";
import { daemonSet } from "./daemonset";
import { definitions } from "./definitions";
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
  definitions,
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
  apiServices,
  edge,
  budgets,
  quotas,
];

export const controllers = (core: Core): Controller[] => ALL.map((make) => make(core));
