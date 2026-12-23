/**
 * The machines of the healthy cluster as boxes. `machines/seating.ts` decides where they stand when
 * the game runs; what hangs on them needs to know it before that. A test compares the two.
 */
import type { AreaId, V3 } from "../building/plan";
import { type Obb, upright } from "./geometry";

export interface Gear {
  name: string;
  box: Obb;
}

/** Name, x, z, and columns of seats: none for a switchboard. Fronts look as their rows do. */
export const STANDS: Readonly<
  Partial<Record<AreaId, readonly (readonly [string, number, number, number])[]>>
> = {
  controlplane: [
    ["cni", 26.91, -10.6, 3],
    ["kube-proxy", 24.45, -10.6, 3],
    ["kube-dns service", 27.83, -5.8, 0],
    ["metrics-server", 26.83, -5.8, 1],
    ["metrics-server service", 26.07, -5.8, 0],
    ["coredns", 24.74, -5.8, 2],
    ["coredns service", 23.65, -5.8, 0],
  ],
  platform: [
    ["registry", 2.33, -10.4, 1],
    ["registry service", 1.57, -10.4, 0],
    ["external-secrets", 0.57, -10.4, 1],
    ["vault", -0.57, -10.4, 1],
    ["vault service", -1.33, -10.4, 0],
    ["sso", -2.66, -10.4, 2],
    ["sso service", -3.75, -10.4, 0],
    ["rabbitmq", -0.25, -6.8, 1],
    ["rabbitmq service", -1.01, -6.8, 0],
    ["redis", -2.99, -6.8, 1],
    ["redis service", -3.75, -6.8, 0],
  ],
  console: [
    ["frontend service", 25.75, 8.4, 0],
    ["frontend", 24.66, 8.4, 2],
    ["backend service", 23.33, 8.4, 0],
    ["backend", 21.91, 8.4, 3],
    ["accounts-db service", 25.75, 12.6, 0],
    ["accounts-db", 24.99, 12.6, 1],
    ["billing-worker", 22.6, 12.6, 2],
    ["mailer", 21.13, 12.6, 1],
    ["invoice-run", 19.99, 12.6, 1],
  ],
  operator: [
    ["argocd-server", 15.81, -8.4, 1],
    ["argocd-server service", 15.05, -8.4, 0],
    ["loaf-operator", 11.81, -8.4, 1],
    ["loaf-operator service", 11.05, -8.4, 0],
    ["argocd-repo-server", 15.81, -5.2, 1],
    ["argocd-repo-server service", 15.05, -5.2, 0],
  ],
  noc: [
    ["prometheus service", -9.85, 6.4, 0],
    ["prometheus", -10.61, 6.4, 1],
    ["alertmanager service", -11.61, 6.4, 0],
    ["alertmanager", -12.37, 6.4, 1],
    ["grafana service", -13.37, 6.4, 0],
    ["grafana", -14.13, 6.4, 1],
    ["loki service", -9.85, 9.8, 0],
    ["loki", -10.61, 9.8, 1],
    ["node-exporter", -12.41, 9.8, 3],
  ],
  customers: [
    ["orbit-toaster-gateway service", -9.05, 14, 0],
    ["orbit-toaster-gateway", -10.14, 14, 2],
    ["orbit-toast-engine service", -11.47, 14, 0],
    ["orbit-toast-engine", -12.89, 14, 3],
    ["megacorp-toaster-gateway service", -16.15, 14, 0],
    ["megacorp-toaster-gateway", -17.24, 14, 2],
    ["megacorp-toast-engine service", -18.57, 14, 0],
    ["megacorp-toast-engine", -19.99, 14, 3],
    ["grandma-toaster-gateway service", -23.45, 14, 0],
    ["grandma-toaster-gateway", -24.21, 14, 1],
    ["grandma-toast-engine service", -25.21, 14, 0],
    ["grandma-toast-engine", -25.97, 14, 1],
    ["orbit-db service", -9.05, 17.4, 0],
    ["orbit-db", -9.81, 17.4, 1],
    ["orbit-archiver", -11.87, 17.4, 1],
    ["orbit-db-backup", -13.01, 17.4, 1],
    ["megacorp-db service", -16.15, 17.4, 0],
    ["megacorp-db", -16.91, 17.4, 1],
    ["megacorp-archiver", -18.97, 17.4, 1],
    ["megacorp-db-backup", -20.11, 17.4, 1],
    ["grandma-db service", -23.45, 17.4, 0],
    ["grandma-db", -24.21, 17.4, 1],
    ["grandma-archiver", -26.27, 17.4, 1],
    ["grandma-db-backup", -27.41, 17.4, 1],
  ],
  lobby: [
    ["ingress-nginx-controller", -0.26, 8.4, 2],
    ["ingress-nginx-controller service", -1.35, 8.4, 0],
  ],
  security: [["cert-manager", 12.79, -8, 1]],
  legacy: [
    ["toastmaster-2000 service", 26, -19.15, 0],
    ["toastmaster-2000", 26, -18.39, 1],
  ],
};
/** Rows look to +Z in these places, in all others to -Z. */
const SOUTHWARD: readonly AreaId[] = ["platform", "operator", "security", "lobby", "controlplane"];
export const yawOf = (area: AreaId): number =>
  area === "legacy" ? -Math.PI / 2 : SOUTHWARD.includes(area) ? 0 : Math.PI;

/** What stands beside a cabinet: x, y, z from and to, as seen from its front. */
const COMPANIONS: readonly (readonly [string, AreaId, number, number, V3, V3])[] = [
  ["fridge", "platform", -2.05, -6.8, [-0.34, 0, -0.29], [0.34, 1.8, 0.34]],
  ["conveyor", "platform", 1.61, -6.8, [-1.35, 0, -0.42], [1.35, 0.79, 0.3]],
  ["conveyor sign", "platform", 1.61, -6.8, [-0.66, 1.62, -0.425], [0.66, 2.04, -0.375]],
  ["robot", "operator", 13.07, -8.4, [-0.74, 0, -0.3], [0.01, 1.2, 0.32]],
  ["drawing board", "operator", 13.07, -8.4, [0.04, 0.78, -0.28], [0.74, 2.02, -0.25]],
  ["accounts cards", "console", 24.08, 12.6, [-0.4, 0, -0.24], [0.4, 1.95, 0.23]],
  ["grandma cards", "customers", -25.12, 17.4, [-0.4, 0, -0.24], [0.4, 1.95, 0.23]],
  ["megacorp cards", "customers", -17.82, 17.4, [-0.4, 0, -0.24], [0.4, 1.95, 0.23]],
  ["orbit cards", "customers", -10.72, 17.4, [-0.4, 0, -0.24], [0.4, 1.95, 0.23]],
];

const HEIGHT = 2.06;
/** Half the depth of a cabinet and of a switchboard. */
const [CABINET, BOARD] = [0.37, 0.3];

export function gearOf(area: AreaId, floor: number): Gear[] {
  const yaw = yawOf(area);
  const box = (x: number, z: number, min: V3, max: V3): Obb => {
    const { a, h, c } = upright(min, max, yaw);
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    return {
      c: [x + cos * c[0] + sin * c[2], floor + c[1], z + cos * c[2] - sin * c[0]],
      a,
      h,
    };
  };
  return [
    ...(STANDS[area] ?? []).map(([name, x, z, columns]) => {
      const w = columns > 0 ? columns * 0.33 + 0.06 : 0.25;
      const d = columns > 0 ? CABINET : BOARD;
      return { name, box: box(x, z, [-w, 0, -d], [w, HEIGHT, d]) };
    }),
    ...COMPANIONS.filter((c) => c[1] === area).map(([name, , x, z, min, max]) => ({
      name,
      box: box(x, z, min, max),
    })),
  ];
}
