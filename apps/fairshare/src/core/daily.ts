/**
 * The room of the day: a chain of two or three halls, each shut by a riddle of a kind that the house knows, all paid from one parcel that is
 * only just large enough. Whatever is made here has been played to its end by the program before anybody sees it; a chain that fails is
 * thrown away and the next is made.
 */
import { play } from "./bot";
import { Chance, seedOf } from "./chance";
import { type DoorData, type PlateData, type RoomData, type SolidData, type ThingData, type Tint } from "./room"; // prettier-ignore
import { World } from "./world";

const WIDE = 16;
const HIGH = 12;
interface Draft {
  readonly things: ThingData[];
  readonly solids: SolidData[];
  readonly plates: PlateData[];
  readonly doors: DoorData[];
  readonly pits: [number, number, number, number][];
}
/** One hall from `far` to `near` in z. What it costs, how it is done; `door` is where one leaves it. */
interface Hall {
  readonly long: number;
  readonly cost: number;
  build(d: Draft, far: number, id: string, tint: Tint, chance: Chance): readonly string[];
}
const MID = WIDE / 2;
/** A wall across, with an opening of the usual size in its middle. */
const wall = (d: Draft, z: number): void => {
  d.solids.push(
    { kind: "wall", at: [0, 0, z], by: [MID - 1.7, HIGH, 1] },
    { kind: "wall", at: [MID + 1.7, 0, z], by: [MID - 1.7, HIGH, 1] },
    { kind: "wall", at: [MID - 1.7, 5.2, z], by: [3.4, HIGH - 5.2, 1] },
  );
};
/** The payer is behind one: its string has to reach through open doors, so it is carried along where it can be, or stands in line. */
const HALLS: readonly ((n: number) => Hall)[] = [
  // An opening that is too small.
  (n) => ({
    long: 9,
    cost: n,
    build(d, far, id, tint) {
      d.solids.push({ kind: "wall", at: [0, 0, far], by: [WIDE, HIGH, 1] });
      d.things.push({ id, kind: "hole", s: 4 - n, at: [MID, 0, far + 0.5], tint, way: "n" });
      return [`flow purse ${id} ${n}`, `go ${MID} ${far - 1.6}`];
    },
  }),
  // A drop and a ruler.
  (n) => ({
    long: 9 + 2 * n,
    cost: n,
    build(d, far, id, tint) {
      const deep = 5 + 2 * n;
      wall(d, far);
      d.pits.push([0, far + 3, WIDE, deep + 2]);
      d.things.push({
        id,
        kind: "ruler",
        s: 1,
        at: [MID, 0, far + 5 + deep],
        tint,
        way: "n",
        max: 6,
      });
      // What is left is jumped.
      return [`flow purse ${id} ${n}`, `go ${MID} ${far + 5 + deep - 2 * (n + 1) + 1}`, `hop ${MID} ${far + 2}`, `go ${MID} ${far - 1.6}`]; // prettier-ignore
    },
  }),
  // A scale beside the way.
  (n) => ({
    long: 9,
    cost: n,
    build(d, far, id, tint, chance) {
      const x = chance.next() < 0.5 ? 3 : WIDE - 3;
      wall(d, far);
      d.things.push({ id, kind: "parcel", s: 1, at: [x, 0.25, far + 4], tint, bolted: true });
      d.plates.push({ id: `scale-${id}`, at: [x, 0, far + 4], needs: n + 1, exact: chance.next() < 0.5 }); // prettier-ignore
      d.doors.push({
        id: `door-${id}`,
        at: [MID, 0, far + 0.5],
        along: "z",
        needs: [`scale-${id}`],
      });
      return [`flow purse ${id} ${n}`, `until door-${id}`, `go ${MID} ${far - 1.6}`];
    },
  }),
];
const TINTS: readonly Tint[] = ["red", "green", "yellow", "violet", "orange"];
/** The purse stays at the start and pays through all doors: it stands in the middle axis, high enough to be seen over one's shoulder. */
export function draft(seed: number, name: string): RoomData {
  const chance = new Chance(seed);
  const count = chance.whole(2, 3);
  const halls: Hall[] = [];
  let last = -1;
  for (let i = 0; i < count; i++) {
    let kind = chance.below(HALLS.length);
    if (kind === last) kind = (kind + 1) % HALLS.length;
    last = kind;
    halls.push(HALLS[kind]!(chance.whole(1, 3)));
  }
  const d: Draft = { things: [], solids: [], plates: [], doors: [], pits: [] };
  const cost = halls.reduce((n, h) => n + h.cost, 0);
  // The first hall is the nearest: from the far end backwards.
  const front = 4;
  const deep = front + halls.reduce((n, h) => n + h.long, 0) + 7;
  let near = deep - 7;
  const solve: string[] = [];
  let short = 0;
  // What was paid may be taken back once one is through: `spare` is how much one has to do that.
  const spare = Math.min(chance.whole(0, 2), halls[0]!.cost - (halls[0]!.cost > 1 ? 1 : 0));
  halls.forEach((hall, i) => {
    near -= hall.long;
    const plan = hall.build(d, near, TINTS[i]!, TINTS[i]!, chance);
    if (i === 1 && spare > 0) {
      const back = Math.min(spare, d.things[0]!.kind === "parcel" ? 0 : halls[0]!.cost);
      if (back > 0) {
        solve.push(`flow ${TINTS[0]} ${TINTS[1]} ${back}`, ...plan.map((p) => (p.startsWith("flow purse") ? (hall.cost - back > 0 ? `flow purse ${TINTS[1]} ${hall.cost - back}` : "wait 0.1") : p))); // prettier-ignore
        short = back;
        return;
      }
    }
    solve.push(...plan);
  });
  d.things.push({ id: "purse", kind: "parcel", s: 1 + cost - short, at: [MID + 4.6, 0, deep - 3.6], tint: "blue", bolted: true }); // prettier-ignore
  return {
    id: name,
    name: "Room of the Day",
    wing: chance.below(6),
    size: [WIDE, HIGH, deep],
    start: { x: MID, z: deep - 2.5 },
    ...d,
    exit: { side: "n", at: MID },
    par: cost,
    solve: [...solve, "exit"],
  };
}
/** The `i`th try at the room of a date; null when the program cannot finish it. */
export function tryRoom(day: string, i: number): RoomData | null {
  const room = draft(seedOf(`${day}/${i}`), `day-${day}`);
  return room.things.at(-1)!.s <= 8 && play(new World(room), room.solve) === null ? room : null;
}
/** The room of a date, the same for everybody. */
export function roomOf(day: string): RoomData {
  for (let i = 0; i < 60; i++) {
    const room = tryRoom(day, i);
    if (room) return room;
  }
  throw new Error(`no room for ${day}`);
}
