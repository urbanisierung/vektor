/** Whose seats are whose: what `fans` gets from the stands. */
import { Camp, SeatFlag, SeatList, type Seats, Stand } from "../fans/seats";
import { type Ground, seatsOf } from "./ground";
import { spot } from "./front";

/** Corners belong to neither side. */
function standOf(x: number, z: number, yaw: number): number {
  const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
  if (Math.abs(nx) > 0.42 && Math.abs(nz) > 0.42)
    return x > 0
      ? z < 0
        ? Stand.farRight
        : Stand.nearRight
      : z < 0
        ? Stand.farLeft
        : Stand.nearLeft;
  if (Math.abs(nz) > Math.abs(nx)) return nz < 0 ? Stand.far : Stand.near;
  return nx > 0 ? Stand.right : Stand.left;
}

export function placesOf(ground: Ground): Seats {
  const { count, place, row, tier } = seatsOf(ground);
  const list = new SeatList();
  for (let i = 0; i < count; i++) {
    const [x, y, z, yaw] = [0, 1, 2, 3].map((k) => place[i * 4 + k]!) as [
      number,
      number,
      number,
      number,
    ];
    const stand = standOf(x, z, yaw);
    const behind = stand === Stand.left;
    // The guests: the corner that the gantry sees on the right, or where there is none the end of the bank beside it.
    const away =
      ground.kind === "tight"
        ? x > 57 && z < -12
        : ground.kind === "harbour"
          ? x > 34 && z < 0
          : x > 0 && z < 0 && stand === Stand.farRight;
    const camp = away
      ? Camp.away
      : behind || stand === Stand.nearLeft || stand === Stand.farLeft
        ? Camp.home
        : Camp.mixed;
    let flags = 0;
    if (behind && tier[i] === 0) flags |= SeatFlag.terrace;
    if (row[i] === 0) flags |= SeatFlag.front;
    if (ground.roofAt(x, z) === null) flags |= SeatFlag.open;
    list.add({
      at: [x - Math.sin(yaw) * 0.25, y, z - Math.cos(yaw) * 0.25],
      yaw,
      stand,
      camp,
      flags,
    });
  }
  const p = { x: 0, z: 0, nx: 0, nz: 0 };
  for (const stand of ground.stands)
    stand.tiers.forEach((t, level) => {
      // One stretch from aisle to aisle: straight enough for a banner.
      for (let b = 1; b < t.aisles.length; b++) {
        const ends = [t.aisles[b - 1]! + 0.05, t.aisles[b]! - 0.05].map((s) => {
          spot(stand.front, s, t.d - 0.12, p);
          return [p.x, t.y[0]! + 1.02, p.z] as const;
        });
        const [from, to] = ends as [
          readonly [number, number, number],
          readonly [number, number, number],
        ];
        const side = standOf(from[0], from[2], Math.atan2(p.nx, p.nz));
        list.rails.push({
          from,
          to,
          drop: level ? 1.1 : 1.6,
          camp: side === Stand.left ? Camp.home : Camp.mixed,
        });
      }
    });
  return list.done();
}
