/** Where the machines of a namespace stand: rows on the floor of its room. Follows building/plan.ts. */
import type { Place } from "@vektor/incidents";
import { areaOf, GLASS_ROOMS, roomOf } from "../building/plan";
import { Pose } from "./stage";

export interface Row {
  /** Left end, for somebody who stands in front of it. */
  x: number;
  z: number;
  length: number;
  /** Where the fronts look: 0 to +Z, half a turn to -Z. */
  yaw: number;
  /** Workloads that belong here, from left to right. */
  names?: readonly string[];
}

export interface Home {
  place: Place;
  rows: readonly Row[];
}

const SOUTH = 0;
const NORTH = Math.PI;
const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
/** Deep enough for a cabinet and what hangs in front of it. */
export const DEPTH = 0.8;

/** `x` metres from the east wall, where something else may stand. */
const suite = (name: keyof typeof GLASS_ROOMS, x = 0.5, length = 5.2): Home => {
  const [, to] = GLASS_ROOMS[name];
  return {
    place: "customers",
    rows: [
      { x: to - x, z: 14, length, yaw: NORTH, names: ["toaster-gateway", "toast-engine"] },
      { x: to - x, z: 17.4, length, yaw: NORTH, names: ["db", "archiver", "db-backup"] },
    ],
  };
};

const HOMES: Readonly<Record<string, Home>> = {
  console: {
    place: "console",
    rows: [
      { x: 22.8, z: 8.4, length: 9.8, yaw: NORTH, names: ["console-frontend", "console-backend"] },
      {
        x: 22.8,
        z: 12.6,
        length: 9.8,
        yaw: NORTH,
        names: ["accounts-db", "billing-worker", "mailer", "invoice-run"],
      },
      { x: 22.8, z: 16.8, length: 9.8, yaw: NORTH },
    ],
  },
  "loaf-grandma": suite("loaf-grandma"),
  "loaf-megacorp": suite("loaf-megacorp", 1.2, 4.6),
  "loaf-orbit": suite("loaf-orbit"),
  platform: {
    place: "platform",
    rows: [
      { x: -3.7, z: -6.8, length: 9.7, yaw: SOUTH, names: ["redis", "rabbitmq"] },
      {
        x: -4,
        z: -10.4,
        length: 10,
        yaw: SOUTH,
        names: ["sso", "vault", "external-secrets", "registry"],
      },
    ],
  },
  "loaf-system": {
    place: "operator",
    rows: [{ x: 10.8, z: -8.4, length: 3.6, yaw: SOUTH, names: ["loaf-operator"] }],
  },
  argocd: {
    place: "operator",
    rows: [
      {
        x: 14.6,
        z: -8.4,
        length: 2.7,
        yaw: SOUTH,
        names: ["argocd-server", "argocd-application-controller"],
      },
      { x: 14.8, z: -5.2, length: 2.8, yaw: SOUTH },
    ],
  },
  "cert-manager": {
    place: "security",
    rows: [{ x: 12.4, z: -8, length: 4, yaw: SOUTH }],
  },
  monitoring: {
    place: "noc",
    rows: [
      { x: -9.6, z: 6.4, length: 7, yaw: NORTH, names: ["prometheus", "alertmanager", "grafana"] },
      { x: -9.6, z: 9.8, length: 6, yaw: NORTH, names: ["loki", "node-exporter"] },
    ],
  },
  "ingress-nginx": {
    place: "lobby",
    rows: [{ x: -1.6, z: 8.4, length: 3.2, yaw: SOUTH }],
  },
  "kube-system": {
    place: "controlplane",
    rows: [
      { x: 23.4, z: -5.8, length: 5.2, yaw: SOUTH, names: ["coredns", "metrics-server"] },
      { x: 23.4, z: -10.6, length: 5.2, yaw: SOUTH, names: ["kube-proxy", "cni"] },
      { x: 24.4, z: -8.2, length: 3.5, yaw: SOUTH },
    ],
  },
  legacy: {
    place: "legacy",
    rows: [{ x: 26.5, z: -21.75, length: 2.4, yaw: WEST }],
  },
};
/** Namespaces that players and incidents make. A customer without a suite waits outside the others'. */
const NEW_CUSTOMER: Home = {
  place: "customers",
  rows: [
    { x: -12.6, z: 5.9, length: 9, yaw: NORTH },
    { x: -12.6, z: 8.7, length: 9, yaw: NORTH },
  ],
};
const ANY: Home = {
  place: "lobby",
  rows: [
    { x: -6, z: 10.5, length: 6, yaw: EAST },
    { x: 4.3, z: 4.6, length: 5, yaw: WEST },
  ],
};

export const homeOf = (namespace: string): Home =>
  HOMES[namespace] ?? (namespace.startsWith("loaf-") ? NEW_CUSTOMER : ANY);
export const ALL_HOMES: readonly Home[] = [...Object.values(HOMES), NEW_CUSTOMER, ANY];

/** The point `along` metres from the left end of a row, on the floor. */
export const inRow = (home: Home, row: Row, along: number): Pose =>
  new Pose(row.x, areaOf(home.place).min[1], row.z, row.yaw).pose(along, 0, 0);
export const roomOfHome = (home: Home): number => roomOf(home.place);
