/**
 * The machines of the healthy cluster as boxes, where `machines/seating.ts` lets them stand: what hangs
 * on them must know it before the game runs.
 */
import { APPS, BASELINE, createCluster } from "@vektor/cluster";
import { type AreaId, AREAS, type V3 } from "../building/plan";
import { createView } from "../cluster/view";
import { Seating } from "../machines/seating";
import { type Obb, upright } from "./geometry";

export interface Gear {
  /** "redis", "redis service", "orbit-db", or what stands beside one: "fridge", "orbit cards". */
  name: string;
  area: AreaId;
  box: Obb;
}

/** Until all jobs and pods of the baseline have their seats. */
const SECONDS = 60;
const HEIGHT = 2.06;
/** Half the depth of a cabinet and of a switchboard. */
const [CABINET, BOARD] = [0.37, 0.3];

/** What stands beside a cabinet: from and to, as seen from its front. */
const COMPANIONS: Readonly<Record<string, readonly (readonly [string, V3, V3])[]>> = {
  fridge: [["fridge", [-0.34, 0, -0.29], [0.34, 1.8, 0.34]]],
  conveyor: [
    ["conveyor", [-1.35, 0, -0.42], [1.35, 0.79, 0.3]],
    ["conveyor sign", [-0.66, 1.62, -0.425], [0.66, 2.04, -0.375]],
  ],
  robot: [
    ["robot", [-0.74, 0, -0.3], [0.01, 1.2, 0.32]],
    ["drawing board", [0.04, 0.78, -0.28], [0.74, 2.02, -0.25]],
  ],
  cards: [["cards", [-0.4, 0, -0.24], [0.4, 1.95, 0.23]]],
};

/** "loaf-orbit/statefulset/db" is "orbit-db", "console/service/console-backend" "backend service". */
function nameOf(ref: string): string {
  const [namespace, kind, name] = ref.split("/") as [string, string, string];
  const customer = /^loaf-(?!system)(.*)/.exec(namespace)?.[1];
  const short = customer ? `${customer}-${name}` : name.replace(/^console-/, "");
  return kind === "service" ? `${short} service` : short;
}

let made: Gear[] | undefined;

export function allGear(): readonly Gear[] {
  if (made) return made;
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  const view = createView();
  const seating = new Seating(view.get);
  view.onChange((changed, gone) => seating.take(changed, gone));
  let sent = 0;
  for (let i = 0; i < SECONDS; i++) {
    cluster.advance(1);
    view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(sent) });
    sent = cluster.revision;
  }
  made = [];
  for (const { ref, room, pose, width, companion } of seating.stands.values()) {
    const area = AREAS[room]!.id;
    const box = (at: typeof pose, min: V3, max: V3): Obb => {
      const { a, h, c } = upright(min, max, at.yaw);
      const [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)];
      return {
        c: [at.x + cos * c[0] + sin * c[2], at.y + c[1], at.z + cos * c[2] - sin * c[0]],
        a,
        h,
      };
    };
    const name = nameOf(ref);
    const w = width / 2;
    const d = name.endsWith(" service") ? BOARD : CABINET;
    made.push({ name, area, box: box(pose, [-w, 0, -d], [w, HEIGHT, d]) });
    if (!companion) continue;
    const own = companion.kind === "cards" ? `${name.replace(/-db$/, "")} ` : "";
    for (const [what, min, max] of COMPANIONS[companion.kind] ?? [])
      made.push({ name: own + what, area, box: box(companion.pose, min, max) });
  }
  return made;
}

export const gearOf = (area: AreaId): readonly Gear[] => allGear().filter((g) => g.area === area);
