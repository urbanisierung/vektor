/** Where the things that spectators bring stand: pure, from the venue's fields and the spots on the hills. */
import { dice, type Field, outOf, type Spot } from "./plan";

export const Kind = {
  chair: 0,
  parasol: 1,
  dome: 2,
  tunnel: 3,
  caravan: 4,
  camper: 5,
  estate: 6,
  hatch: 7,
  van: 8,
  pavilion: 9,
  flag: 10,
} as const;

/** Width and length of each kind, in its own axes: across and front to back. */
export const FOOTPRINT: readonly (readonly [number, number])[] = [
  [0.6, 0.6],
  [2.2, 2.2],
  [2.4, 3],
  [2.4, 4.2],
  [2.3, 5.6],
  [2.3, 5.9],
  [1.85, 4.7],
  [1.82, 4.1],
  [1.95, 4.9],
  [3, 3],
  [0.9, 0.3],
];

/** `yaw` as a `Spot`'s: 0 looks along -z, grows to the left. */
export interface Item {
  kind: number;
  x: number;
  z: number;
  yaw: number;
  size: number;
  /** 0..1, picks the colour. */
  seed: number;
}

/** The crowd's heading, radians from +x towards +z, of a spot's yaw. */
export const headingOf = (yaw: number): number => -yaw - Math.PI / 2;

/** Puts things into a field by its own axes. */
function placer(field: Field, roll: () => number) {
  const items: Item[] = [];
  const origin: Spot = { x: field.at[0], y: 0, z: field.at[1], yaw: field.yaw };
  const put = (kind: number, right: number, back: number, turn = 0, size = 1): void => {
    const [x, z] = outOf(origin, right, back);
    items.push({ kind, x, z, yaw: field.yaw + turn, size, seed: roll() });
  };
  return { items, put };
}

/** Metres from bay to bay, and of a double row with its lane. */
const BAY_WIDE = 2.6;
const ROW = 5.2;
const MODULE = 2 * ROW + 6;
/** After so many bays a way across. */
const BLOCK = 24;

const carKind = (r: number): number => (r < 0.4 ? Kind.estate : r < 0.75 ? Kind.hatch : Kind.van);

/** Double rows of cars nose to nose with a lane between the pairs. `share`: of the bays that are taken. */
export function parking(field: Field, lean: boolean, seed: number, share = 0.88): Item[] {
  const roll = dice(seed);
  const { items, put } = placer(field, roll);
  const [wide, deep] = field.size;
  const taken = lean ? share / 2 : share;
  for (let top = -deep / 2 + 0.3; top + 2 * ROW <= deep / 2 - 0.2; top += MODULE)
    for (const row of [0, 1]) {
      let i = 0;
      for (let right = -wide / 2 + 1.5; right <= wide / 2 - 1.5; right += BAY_WIDE, i++) {
        if (i % (BLOCK + 2) >= BLOCK || roll() >= taken) continue;
        // Noses together: the near row looks back, the far one looks at the front.
        const turn = (row ? 0 : Math.PI) + (roll() - 0.5) * 0.05;
        put(
          carKind(roll()),
          right + (roll() - 0.5) * 0.24,
          top + ROW * (row + 0.5) + (roll() - 0.5) * 0.14,
          turn,
        );
      }
    }
  return items;
}

/** Metres from row to row of plots, the path included. */
const PITCH = 12.5;

/** One party's ground, `wide` by 9.5 m around (right, back): where they sleep at the back, their car to the right, the rest in front. */
function plot(
  put: ReturnType<typeof placer>["put"],
  roll: () => number,
  right: number,
  back: number,
  wide: number,
): void {
  const left = right - wide / 2;
  const home = left + (wide - 2.6) / 2;
  const car = right + wide / 2 - 1.3;
  const pick = roll();
  const kind =
    pick < 0.34 ? Kind.dome : pick < 0.6 ? Kind.tunnel : pick < 0.82 ? Kind.caravan : Kind.camper;
  const jitter = (): number => (roll() - 0.5) * 0.3;
  // A dome tent may stand any way round, the long ones point front or back.
  const turn = kind === Kind.dome ? jitter() : (roll() < 0.3 ? Math.PI : 0) + jitter() * 0.3;
  put(kind, home + jitter(), back + 1.6 + jitter(), turn);
  if (kind !== Kind.camper && roll() < 0.8)
    put(carKind(roll()), car, back + jitter(), (roll() < 0.5 ? Math.PI : 0) + jitter() * 0.1);
  const sits = back - 3;
  if (roll() < 0.3) put(Kind.pavilion, home + jitter(), sits, jitter() * 0.3);
  const chairs = Math.floor(roll() * 4.5);
  for (let i = 0; i < chairs; i++)
    put(
      Kind.chair,
      home - 1.1 + i * 0.75,
      sits + jitter(),
      Math.PI * (i < 2 ? 0.8 : 1.2) + jitter(),
    );
  if (roll() < 0.14) put(Kind.parasol, home + 1.4, sits - 0.3);
  if (roll() < 0.1) put(Kind.flag, left + 0.6, back - 4.2, jitter() * 3);
}

/** Irregular rows of plots with paths between the rows and here and there across them. */
export function camping(field: Field, lean: boolean, seed: number): Item[] {
  const roll = dice(seed);
  const { items, put } = placer(field, roll);
  const [wide, deep] = field.size;
  for (let front = -deep / 2 + 0.6; front + 10 <= deep / 2; front += PITCH) {
    let right = -wide / 2 + 0.5 + roll() * 3;
    let count = 0;
    for (;;) {
      const room = 7.8 + roll() * 2.4;
      if (right + room > wide / 2 - 0.5) break;
      // Rows wander a little, inside the slack between them.
      const back = front + 4.9 + (roll() - 0.5) * 0.8;
      const stays = roll() < 0.93;
      if (stays && (!lean || roll() < 0.5)) plot(put, roll, right + room / 2, back, room);
      right += room + (++count % 5 === 0 ? 3.5 : 0.4);
    }
  }
  return items;
}

/** What those on the hills brought. */
export function brought(
  { chairs, parasols }: { chairs: readonly Spot[]; parasols: readonly Spot[] },
  lean: boolean,
): Item[] {
  const roll = dice(31);
  const half = (_: Spot, i: number): boolean => !lean || i % 2 === 0;
  return [
    ...chairs
      .filter(half)
      .map(({ x, z, yaw }) => ({ kind: Kind.chair, x, z, yaw, size: 1, seed: roll() })),
    ...parasols.filter(half).map((spot) => {
      const [x, z] = outOf(spot, 0.6, 0);
      return { kind: Kind.parasol, x, z, yaw: spot.yaw, size: 1, seed: roll() };
    }),
  ];
}
