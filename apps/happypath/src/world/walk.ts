/** Where one can go: the place one stands at and the ways out of it, as far as their gates are open. */
import type { Door } from "../rules/play";
import {
  gapTo,
  HALF_WAY,
  nearestOn,
  type Place,
  type Plan,
  type Spot,
  spotOn,
  type Way,
} from "./plan";

/** Metres after which a closed gate stands in the way. */
export const GATE = 1.7;

/** A turned box on the ground, half its sizes along its own axes. */
export interface Block {
  x: number;
  z: number;
  yaw: number;
  hw: number;
  hd: number;
}
/** Room that somebody needs beside a block. */
const ROOM = 0.38;

/** Metres from a point to a block, negative inside; `out` leads away from it. */
export function gapToBlock(b: Block, x: number, z: number, out: { x: number; z: number }): number {
  const [s, c] = [Math.sin(b.yaw), Math.cos(b.yaw)];
  const [dx, dz] = [x - b.x, z - b.z];
  const [u, v] = [dx * c - dz * s, dx * s + dz * c];
  const [ou, ov] = [Math.abs(u) - b.hw, Math.abs(v) - b.hd];
  let nu = 0;
  let nv = 0;
  let gap: number;
  if (ou > 0 && ov > 0) {
    gap = Math.hypot(ou, ov);
    nu = (ou / gap) * Math.sign(u);
    nv = (ov / gap) * Math.sign(v);
  } else if (ou > ov) {
    gap = ou;
    nu = Math.sign(u) || 1;
  } else {
    gap = ov;
    nv = Math.sign(v) || 1;
  }
  out.x = nu * c + nv * s;
  out.z = -nu * s + nv * c;
  return gap;
}

/** Where one stands at ease on a place: away from what is built there. */
export function restOf(p: Place, blocks: readonly Block[] = []): { x: number; z: number } {
  if (p.form !== "slab" || !blocks.length) return { x: p.x, z: p.z };
  const away = { x: 0, z: 0 };
  let best = { x: p.x, z: p.z };
  let most = -Infinity;
  for (const u of [-0.45, 0, 0.45])
    for (const v of [-0.4, 0, 0.45]) {
      const [x, z] = [p.x + u * p.hw, p.z + v * p.hd];
      const gap = Math.min(1.6, ...blocks.map((b) => gapToBlock(b, x, z, away)));
      // The middle, if there is a choice.
      const worth = gap - 0.3 * (Math.abs(u) + Math.abs(v));
      if (worth > most) [most, best] = [worth, { x, z }];
    }
  return best;
}

interface Lane {
  door: Door;
  way: Way;
  /** How far one gets. */
  end: number;
}

export class Walk {
  x = 0;
  y = 0;
  z = 0;
  /** Grass around the paving that one can still stand on. */
  readonly rim = 0.55;
  place!: Place;
  lanes: Lane[] = [];
  /** The flow whose end has been reached. */
  reached: string | null = null;
  /** A flow to walk along by itself. */
  follow: string | null = null;
  private readonly near = { along: 0, gap: 0 };
  private readonly spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };

  private readonly away = { x: 0, z: 0 };
  /** Whether something stood in the way of the last step. */
  private touched = false;
  /** Metres walked by itself along what stands in the way. */
  private around = 0;

  constructor(
    readonly plan: Plan,
    private readonly blocks: ReadonlyMap<string, readonly Block[]> = new Map(),
  ) {}

  /** Where one stands at ease here. */
  rest(id = this.place.id): { x: number; z: number } {
    return restOf(this.plan.places.get(id)!, this.blocks.get(id));
  }

  /** `stay`: keeps where one is, if that belongs to the place. */
  at(id: string, doors: readonly Door[], stay = false): void {
    this.place = this.plan.places.get(id)!;
    this.reached = this.follow = null;
    this.around = 0;
    this.doors(doors);
    if (!stay || gapTo(this.place, this.x, this.z) > 1.2) {
      ({ x: this.x, z: this.z } = this.rest());
    }
    this.settle();
  }
  doors(doors: readonly Door[]): void {
    this.lanes = doors.map((door) => {
      const way = this.plan.route(door.flow, door.to, this.place.id);
      return { door, way, end: door.open ? way.length : GATE };
    });
  }

  /** The way of a flow out of here. */
  lane(flow: string): Lane | undefined {
    return this.lanes.find((l) => l.door.flow.id === flow);
  }

  move(dx: number, dz: number): void {
    this.x += dx;
    this.z += dz;
    this.settle();
  }

  /** One step of `distance` along `follow`. Returns the direction. */
  auto(distance: number): Spot | null {
    const lane = this.follow === null ? undefined : this.lane(this.follow);
    if (!lane) return null;
    nearestOn(lane.way, this.x, this.z, this.near);
    // First onto the way, then along it.
    const ahead = this.near.gap > 0.4 ? this.near.along + 0.5 : this.near.along + distance + 0.8;
    const to = spotOn(lane.way, ahead, this.spot);
    return this.to(to.x, to.z, distance);
  }
  /** One step of `distance` towards a point. */
  to(x: number, z: number, distance: number): Spot | null {
    const [dx, dz] = [x - this.x, z - this.z];
    const l = Math.hypot(dx, dz);
    if (l < 0.01) return null;
    const k = Math.min(1, distance / l);
    const { x: ax, z: az } = this;
    this.move(dx * k, dz * k);
    const short = Math.min(distance, l) - Math.hypot(this.x - ax, this.z - az);
    if (short > distance * 0.05 && this.touched) {
      // Something stands between: along its side, and the other way round if that takes long.
      const side = this.around % 12 < 6 ? 1 : -1;
      this.around += distance;
      this.move(-this.away.z * side * short, this.away.x * side * short);
    }
    this.spot.yaw = Math.atan2(this.x - ax, this.z - az);
    return this.spot;
  }

  /** Back onto the ground that is allowed, if this is none. */
  private settle(): void {
    const { near, place, away } = this;
    this.touched = false;
    for (const b of this.blocks.get(place.id) ?? []) {
      const gap = gapToBlock(b, this.x, this.z, away) - ROOM;
      if (gap >= 0) continue;
      this.touched = true;
      this.x -= away.x * gap;
      this.z -= away.z * gap;
    }
    let least = gapTo(place, this.x, this.z) - this.rim;
    let best: Lane | null = null;
    for (const lane of this.lanes) {
      nearestOn(lane.way, this.x, this.z, near);
      const beyond = Math.max(0, near.along - lane.end);
      const gap = Math.max(near.gap - HALF_WAY * 0.8, beyond);
      if (gap < least || (gap <= 0 && least > 0)) {
        least = gap;
        best = lane;
      }
      if (lane.door.open && near.gap < HALF_WAY && near.along > lane.way.length - 0.35)
        this.reached = lane.door.flow.id;
    }
    if (least > 0) {
      if (best) {
        nearestOn(best.way, this.x, this.z, near);
        const to = spotOn(best.way, Math.min(near.along, best.end), this.spot);
        const [dx, dz] = [this.x - to.x, this.z - to.z];
        const l = Math.hypot(dx, dz) || 1;
        const k = Math.min(l, HALF_WAY * 0.8) / l;
        this.x = to.x + dx * k;
        this.z = to.z + dz * k;
      } else {
        // Along the way the distance to the edge grows fastest.
        for (let i = 0; i < 4 && least > 0.001; i++) {
          const e = 0.01;
          const gx =
            (gapTo(place, this.x + e, this.z) - gapTo(place, this.x - e, this.z)) / (2 * e);
          const gz =
            (gapTo(place, this.x, this.z + e) - gapTo(place, this.x, this.z - e)) / (2 * e);
          this.x -= gx * least;
          this.z -= gz * least;
          least = gapTo(place, this.x, this.z) - this.rim;
        }
      }
    }
    this.y = this.height();
  }

  private height(): number {
    const { place, near } = this;
    const gap = gapTo(place, this.x, this.z);
    if (gap <= 0) return place.y;
    let y = place.y;
    let least = HALF_WAY;
    for (const { way } of this.lanes) {
      nearestOn(way, this.x, this.z, near);
      if (near.gap < least) {
        least = near.gap;
        y = spotOn(way, near.along, this.spot).y;
      }
    }
    return y;
  }
}
