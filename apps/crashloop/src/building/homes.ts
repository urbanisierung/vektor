/** Where the pods of a namespace stand. */
import type { Place } from "@vektor/incidents";
import { areaOf, GLASS_ROOMS } from "./plan";

export interface Home {
  place: Place;
  /** Part of the floor: x and z. */
  min: readonly [number, number];
  max: readonly [number, number];
}

const glass = (name: keyof typeof GLASS_ROOMS): Home => {
  const [from, to] = GLASS_ROOMS[name];
  return { place: "customers", min: [from + 0.8, 13], max: [to - 0.8, 18.6] };
};

const HOMES: Readonly<Record<string, Home>> = {
  console: { place: "console", min: [12, 7], max: [26, 17] },
  "loaf-system": { place: "operator", min: [12, -9], max: [16, -6] },
  "loaf-grandma": glass("loaf-grandma"),
  "loaf-megacorp": glass("loaf-megacorp"),
  "loaf-orbit": glass("loaf-orbit"),
  platform: { place: "platform", min: [-3, -11], max: [6, -6] },
  argocd: { place: "platform", min: [6.4, -11], max: [7.8, -9] },
  monitoring: { place: "noc", min: [-18, 5], max: [-11, 11] },
  "ingress-nginx": { place: "lobby", min: [-5, 14], max: [5, 17] },
  "cert-manager": { place: "security", min: [12, -9], max: [16, -6] },
  "kube-system": { place: "controlplane", min: [24.4, -11.4], max: [27, -5] },
  legacy: { place: "legacy", min: [24.4, -19.4], max: [26.6, -17] },
};
/** Namespaces that players and incidents make. A customer without a room waits outside the others'. */
const NEW_CUSTOMER: Home = { place: "customers", min: [-22, 5.4], max: [-13, 9] };
const ANY: Home = { place: "lobby", min: [-6, 4.5], max: [-3, 9.5] };

export const homeOf = (namespace: string): Home =>
  HOMES[namespace] ?? (namespace.startsWith("loaf-") ? NEW_CUSTOMER : ANY);

export const ALL_HOMES: readonly Home[] = [...Object.values(HOMES), NEW_CUSTOMER, ANY];

export const PITCH = 1.2;

/** Middle of place `index` on the floor of a home, row by row. When full, it starts again higher up. */
export function slotAt(home: Home, index: number, out: Float32Array | number[]): void {
  const columns = Math.floor((home.max[0] - home.min[0]) / PITCH) + 1;
  const rows = Math.floor((home.max[1] - home.min[1]) / PITCH) + 1;
  const layer = Math.floor(index / (columns * rows));
  const i = index % (columns * rows);
  out[0] = home.min[0] + (i % columns) * PITCH;
  out[1] = areaOf(home.place).min[1] + layer * PITCH;
  out[2] = home.min[1] + Math.floor(i / columns) * PITCH;
}
