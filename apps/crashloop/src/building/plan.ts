/**
 * The building as data. Metres, y up; front is +Z, right is +X. A yaw of 0 looks along -Z and grows to
 * the left. Between neighbouring rooms are `GAP` metres of wall; `solids.ts` makes the walls.
 */
import type { Place, TerminalId } from "@vektor/incidents";

export type V3 = readonly [number, number, number];
/** Areas that are no `Place`: ways between places. */
export type Hall = "spine" | "upper" | "stairs" | "deadend";
export type AreaId = Place | Hall;
export type Side = "north" | "east" | "south" | "west";

export interface Spot {
  /** Unique within its area: "terminal", "shelf", "board", … */
  name: string;
  /** Where a person stands (feet) and looks to. The thing itself is `REACH` ahead, see `ahead`. */
  at: V3;
  yaw: number;
  /** There is a machine here. The same id at two spots is the same machine. */
  terminal?: TerminalId;
  /** What is `REACH` ahead: a wall (the default), or the top of a table at height `up` above the floor. */
  on?: "wall" | "table";
  up?: number;
}

export interface Box {
  min: V3;
  max: V3;
  /** About the vertical through its centre. */
  yaw?: number;
}

export interface Furniture extends Box {
  /** `machine` is solid but not drawn by the shell: whoever puts something there draws it. */
  kind: "furniture" | "glass" | "machine";
}

export interface Area<Id extends AreaId = AreaId> extends Box {
  id: Id;
  title: string;
  /** Under the open sky, with a parapet where there is no door. */
  open?: boolean;
  spots: readonly Spot[];
  furniture?: readonly Furniture[];
}

export const GAP = 0.3;
export const REACH = 0.9;
const [N, W, S, E] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** Floor heights. */
const UP = 4;
const ROOF = 8;

const spot = (
  name: string,
  x: number,
  y: number,
  z: number,
  yaw: number,
  terminal?: TerminalId,
): Spot => ({ name, at: [x, y, z], yaw, ...(terminal && { terminal }) });
/** A spot at a table: the thing lies on its top, `up` above the floor. */
const table = (name: string, x: number, y: number, z: number, yaw: number, up: number): Spot => ({
  ...spot(name, x, y, z, yaw),
  on: "table",
  up,
});
const machine = (min: V3, max: V3): Furniture => ({ kind: "machine", min, max });
const block = (min: V3, max: V3): Furniture => ({ kind: "furniture", min, max });
const pane = (min: V3, max: V3): Furniture => ({ kind: "glass", min, max });

/** The glass rooms of the customers' wing: x from, x to. All go from z 11 to the front wall. */
export const GLASS_ROOMS = {
  "loaf-grandma": [-29.7, -22.7],
  "loaf-megacorp": [-22.6, -15.4],
  "loaf-orbit": [-15.3, -8.3],
} as const;

export const PLACE_PLAN: readonly Area<Place>[] = [
  {
    id: "lobby",
    title: "Lobby (Ingress)",
    min: [-8, 0, 2.3],
    max: [8, 7.7, 22.2],
    spots: [
      spot("entrance", 0, 0, 20, N),
      spot("terminal", 5, 0, 21, S, "bastion"),
      spot("shelf", -6.8, 0, 14, W),
      spot("board", 6.8, 0, 14, E),
      // Parcel shelves, the lounge table and places on the walls.
      spot("parcel1", 6.7, 0, 16, E),
      spot("parcel2", 6.7, 0, 18.2, E),
      spot("parcel3", -6.7, 0, 11.3, W),
      table("reception", -1.5, 0, 10.35, S, 1.1),
      table("table1", -4.5, 0, 19.8, W, 0.42),
      spot("wall1", -7.1, 0, 4.6, W),
      spot("wall2", 7.1, 0, 3.8, E),
      spot("door", 2.6, 0, 3.2, N),
      spot("note1", -4.5, 0, 3.2, N),
      spot("note2", 4.5, 0, 3.2, N),
    ],
    // The sorting desk of the Ingress.
    furniture: [machine([-2.5, 0, 11], [2.5, 1.1, 12])],
  },
  {
    id: "console",
    title: "Console Hall",
    min: [8.3, 0, 2.3],
    max: [29.7, 3.7, 22.2],
    spots: [
      spot("terminal", 28.5, 0, 12, E, "bastion"),
      spot("database", 12, 0, 21, S, "database"),
      spot("shelf", 20, 0, 21, S),
      spot("board", 16, 0, 3.5, N),
      table("workbench", 12.8, 0, 18.9, E, 0.74),
      table("table2", 27.3, 0, 19.2, W, 0.74),
      table("table3", 28.4, 0, 6.2, E, 0.74),
      table("table4", 28.4, 0, 15.4, E, 0.74),
      table("podium", 20.4, 0, 5.4, N, 0.45),
      spot("wall1", 9.2, 0, 4.4, W),
      spot("wall2", 9.2, 0, 10.4, W),
      spot("wall3", 9.2, 0, 19.6, W),
      spot("note1", 13.4, 0, 3.2, N),
      spot("note2", 27, 0, 3.2, N),
      spot("door", 25.5, 0, 3.2, N),
    ],
  },
  {
    id: "customers",
    title: "Customers' Wing",
    min: [-29.7, 0, 2.3],
    max: [-8.3, 3.7, 22.2],
    spots: [
      spot("terminal", -28.5, 0, 6, W, "bastion"),
      spot("grandma", -26.2, 0, 21, S),
      spot("megacorp", -19, 0, 21, S, "database"),
      spot("orbit", -11.8, 0, 21, S),
      spot("shelf", -13, 0, 3.5, N),
      spot("board", -18, 0, 3.5, N),
      table("table1", -26.5, 0, 9, W, 0.42),
      spot("wall1", -27, 0, 3.2, N),
      spot("wall2", -10.5, 0, 3.2, N),
      spot("note1", -15.5, 0, 3.2, N),
      spot("grandma-door", -24.6, 0, 10, S),
      spot("megacorp-door", -17.4, 0, 10, S),
      spot("orbit-door", -10.2, 0, 10, S),
      table("parlour-table", -27.3, 0, 12, W, 0.73),
      table("grandma-sideboard", -28.6, 0, 15.2, W, 0.86),
      table("megacorp-table", -20, 0, 18.9, S, 0.78),
      spot("orbit-panel", -9.6, 0, 19.5, E),
    ],
    furniture: [
      ...Object.values(GLASS_ROOMS).flatMap(([from, to]) => {
        const middle = (from + to) / 2;
        return [
          pane([from, 0, 10.9], [middle - 0.8, 3.7, 11]),
          pane([middle + 0.8, 0, 10.9], [to, 3.7, 11]),
        ];
      }),
      pane([-22.7, 0, 10.9], [-22.6, 3.7, 22.2]),
      pane([-15.4, 0, 10.9], [-15.3, 3.7, 22.2]),
    ],
  },
  {
    id: "nodes",
    title: "Nodes Hall",
    min: [-29.7, 0, -22.2],
    max: [-12.3, 7.7, -2.3],
    spots: [
      spot("terminal", -28.5, 0, -12, W, "node"),
      spot("shelf", -13.5, 0, -14, E),
      spot("board", -24, 0, -3.5, S),
      table("table1", -15.55, 0, -15.05, N, 0.75),
      spot("wall1", -16.4, 0, -3.2, S),
      spot("wall2", -27, 0, -3.2, S),
      spot("wall3", -13.2, 0, -4.8, E),
      spot("wall4", -28.8, 0, -6.4, W),
      spot("note1", -25.4, 0, -20.35, N),
      spot("note2", -19.8, 0, -20.35, N),
      spot("door", -17.8, 0, -3.2, S),
    ],
    // Six racks: control-1, node-1 … node-5, see `RACKS`.
    furniture: [-26, -21, -16].flatMap((x) =>
      [-18, -9.5].map((z) => machine([x - 1, 0, z - 1.6], [x + 1, 2.4, z + 1.6])),
    ),
  },
  {
    id: "platform",
    title: "Platform",
    min: [-7.4, 0, -14],
    max: [9, 3.7, -2.3],
    spots: [
      spot("terminal", -6.2, 0, -8, W, "bastion"),
      spot("shelf", -4, 0, -12.8, N),
      spot("board", 5, 0, -3.5, S),
      table("workbench", 7.3, 0, -12.65, N, 0.92),
      spot("wall1", -5, 0, -3.2, S),
      spot("wall2", 8, 0, -3.2, S),
      spot("wall3", -6.5, 0, -3.4, W),
      spot("wall4", 8.1, 0, -4.4, E),
      spot("wall5", -0.6, 0, -13.1, N),
      spot("door", 3, 0, -3.2, S),
    ],
  },
  {
    id: "storage",
    title: "Storage",
    min: [-12, 0, -22.2],
    max: [9, 3.7, -14.3],
    spots: [
      spot("terminal", 7.8, 0, -18, E, "database"),
      spot("shelf", -4, 0, -21, N),
      spot("board", 1, 0, -21, N),
      table("drawers", 4.15, 0, -19.9, N, 0.88),
      spot("wall1", -8, 0, -21.3, N),
      spot("wall2", 2.6, 0, -20.6, N),
      spot("wall3", 0.6, 0, -15.2, S),
      spot("wall4", 8.1, 0, -20, E),
      spot("door", 5.7, 0, -15.2, S),
      spot("note1", -11.1, 0, -16.55, W),
      spot("note2", 5.3, 0, -16.1, E),
    ],
  },
  {
    id: "operator",
    title: "Operator",
    min: [9.3, 0, -12],
    max: [20, 3.7, -2.3],
    spots: [
      spot("terminal", 18.8, 0, -7, E, "bastion"),
      spot("shelf", 12, 0, -10.8, N),
      spot("board", 17.5, 0, -3.5, S),
      table("workbench", 17.9, 0, -8.65, N, 0.85),
      table("table2", 10.45, 0, -10.6, N, 0.95),
      spot("wall1", 10.2, 0, -8.6, W),
      spot("wall2", 10.2, 0, -5.6, W),
      spot("wall3", 19.1, 0, -2.9, E),
      spot("wall4", 12.6, 0, -3.2, S),
      spot("door", 15.3, 0, -3.2, S),
      table("table3", 13.2, 0, -10.6, N, 0.95),
    ],
  },
  {
    id: "vault",
    title: "Vault",
    min: [9.3, 0, -22.2],
    max: [20, 3.7, -12.3],
    spots: [
      spot("terminal", 14.6, 0, -21, N, "vault"),
      spot("shelf", 10.5, 0, -18, W),
      spot("board", 18.8, 0, -18, E),
      table("lectern", 13.9, 0, -14.8, S, 1.08),
      table("table1", 12.2, 0, -16.6, S, 0.9),
      table("table2", 13.1, 0, -14.6, N, 0.9),
      spot("door", 19, 0, -13.75, S),
      spot("note1", 11.4, 0, -21, N),
      spot("note2", 18, 0, -21, N),
      spot("wall1", 10.5, 0, -14.2, W),
      spot("wall2", 18.8, 0, -15.6, E),
    ],
  },
  {
    id: "controlplane",
    title: "Control Plane",
    min: [22.6, 0, -14],
    max: [29.7, 3.7, -2.3],
    spots: [
      spot("terminal", 28.5, 0, -8, E, "node"),
      spot("shelf", 26, 0, -12.8, N),
      spot("board", 23.8, 0, -8, W),
      table("machine", 26.75, 0, -12.4, N, 0.9),
      table("lectern", 23.7, 0, -12, N, 1.08),
      spot("note1", 24.2, 0, -3.2, S),
      spot("note2", 28.2, 0, -3.2, S),
      spot("niche", 28.5, 0, -4.5, E),
      spot("wall2", 28.5, 0, -11.7, E),
    ],
  },
  {
    id: "legacy",
    title: "Legacy (do not enter)",
    min: [22.6, 0, -22.2],
    max: [29.7, 3.7, -14.3],
    spots: [
      spot("terminal", 28.5, 0, -18, E, "legacy"),
      spot("shelf", 25, 0, -21, N),
      spot("board", 25, 0, -15.5, S),
      spot("note1", 23.5, 0, -18.5, W),
      spot("wall1", 28.8, 0, -20, E),
      spot("wall2", 23.5, 0, -16.4, W),
      spot("wall3", 23.5, 0, -15.6, W),
      spot("side", 26, 0, -14.85, E),
      table("table1", 28.2, 0, -19, E, 0.76),
      table("table2", 28.2, 0, -17.1, E, 0.76),
    ],
  },
  {
    id: "noc",
    title: "Network Operations Center",
    min: [-29.7, UP, 2.3],
    max: [-8.3, UP + 3.7, 14],
    spots: [
      spot("terminal", -20, UP, 9, W, "noc"),
      spot("screens", -28.5, UP, 8, W),
      spot("shelf", -25, UP, 3.5, N),
      spot("board", -25, UP, 12.8, S),
      spot("wall1", -9.2, UP, 13, E),
      spot("wall2", -16.2, UP, 3.2, N),
      spot("wall3", -10.5, UP, 13.1, S),
      spot("wall4", -21.5, UP, 13.1, S),
      spot("note1", -10.5, UP, 3.2, N),
      table("desk", -12.5, UP, 11.45, S, 0.75),
      table("table2", -24.35, UP, 8.1, W, 0.75),
    ],
  },
  {
    id: "warroom",
    title: "War Room",
    min: [-29.7, UP, 14.3],
    max: [-8.3, UP + 3.7, 22.2],
    spots: [
      spot("terminal", -9.5, UP, 18, E, "bastion"),
      spot("shelf", -28.5, UP, 18, W),
      spot("board", -19, UP, 21, S),
      spot("wall1", -22, UP, 15.2, N),
      spot("whiteboard1", -25.5, UP, 15.2, N),
      spot("whiteboard2", -13.5, UP, 15.2, N),
      spot("whiteboard3", -28.8, UP, 20.4, W),
      spot("note1", -9.2, UP, 15.9, E),
      table("table", -18.7, UP, 19.9, N, 0.75),
      table("table2", -21, UP, 16.55, S, 0.75),
      table("phone", -10.2, UP, 15.55, N, 0.72),
      table("box1", -28.9, UP, 16.55, N, 0.8),
    ],
  },
  {
    id: "kitchen",
    title: "Kitchen",
    min: [8.3, UP, 2.3],
    max: [18, UP + 3.7, 14],
    spots: [
      spot("fridge", 10, UP, 12.8, S),
      spot("coffee", 13, UP, 12.8, S),
      spot("shelf", 16, UP, 12.8, S),
      spot("board", 16, UP, 3.5, N),
      spot("wall1", 9.8, UP, 3.2, N),
      spot("wall2", 17.1, UP, 12.4, E),
      spot("note1", 17.1, UP, 9.5, E),
      table("shelf2", 16.85, UP, 4.3, E, 1.45),
      table("table", 12, UP, 9.6, N, 0.76),
      table("table2", 15.2, UP, 8, W, 0.76),
      table("table3", 14.2, UP, 6.35, S, 0.76),
      table("bar1", 9.7, UP, 7.5, W, 1.06),
      table("counter1", 11.4, UP, 12.7, S, 0.91),
    ],
  },
  {
    id: "desk",
    title: "Your Desk",
    min: [18.3, UP, 2.3],
    max: [29.7, UP + 3.7, 14],
    spots: [
      spot("start", 24, UP, 7, S),
      spot("terminal", 24, UP, 10, S, "laptop"),
      spot("shelf", 28.5, UP, 6, E),
      spot("board", 20.5, UP, 12.8, S),
      spot("wall1", 27.5, UP, 3.2, N),
      spot("wall2", 22.4, UP, 3.2, N),
      spot("wall3", 19.2, UP, 4.6, W),
      spot("wall4", 19.2, UP, 12.6, W),
      spot("note1", 28.8, UP, 4.4, E),
      spot("locker1", 20, UP, 3.7, N),
      table("desk", 22.6, UP, 10, S, 0.75),
      table("table2", 19.2, UP, 9.9, E, 0.74),
      table("table3", 28.35, UP, 4.6, W, 0.74),
      table("table4", 26.5, UP, 12.8, S, 0.66),
    ],
  },
  {
    id: "security",
    title: "Security",
    min: [9.3, UP, -12],
    max: [20, UP + 3.7, -2.3],
    spots: [
      spot("terminal", 18.8, UP, -7, E, "bastion"),
      spot("shelf", 10.5, UP, -7, W),
      spot("board", 14.6, UP, -10.8, N),
      table("desk", 16.9, UP, -3.8, N, 0.76),
      table("table2", 12, UP, -4.3, W, 0.45),
      table("cabinet", 17.6, UP, -10.6, N, 1.25),
      spot("door", 15.7, UP, -3.2, S),
      spot("wall1", 11.6, UP, -3.2, S),
      spot("wall2", 19.1, UP, -9.45, E),
      spot("note1", 10.2, UP, -8.4, W),
    ],
  },
  {
    id: "rooftop",
    title: "Rooftop",
    min: [-7.4, ROOF, -14],
    max: [20, ROOF + 3.7, -2.3],
    open: true,
    spots: [
      spot("shelf", 0, ROOF, -12.8, N),
      spot("board", 18.8, ROOF, -8, E),
      spot("edge", 8, ROOF, -3.5, S),
      spot("wall1", -6.5, ROOF, -6, W),
      spot("wall2", -6.5, ROOF, -9.6, W),
      spot("wall3", -6.5, ROOF, -12.2, W),
      spot("wall4", 17.5, ROOF, -11.1, N),
      spot("note1", -6.5, ROOF, -2.95, W),
      table("table1", 13.8, ROOF, -4.95, S, 0.5),
      table("table2", 16.2, ROOF, -5.6, E, 0.9),
      table("table3", 9.2, ROOF, -6.3, N, 0.75),
    ],
  },
];

/** The stairwell: two lanes beside a wall, a landing at each floor in front and at half height behind. */
const LANES = { west: [-12, -9.95], east: [-9.75, -7.7], front: -5.3, back: -8.8 } as const;
const stairs: readonly Furniture[] = [
  block([LANES.west[1], 0, LANES.back], [LANES.east[0], 11.7, LANES.front]),
  ...[0, UP].flatMap((base) => [
    ...Array.from({ length: 10 }, (_, i) => {
      const z = LANES.front - i * 0.35;
      const y = base + (i + 1) * 0.2;
      return block([LANES.west[0], y - 0.3, z - 0.35], [LANES.west[1], y, z]);
    }),
    block([-12, base + 1.7, -14], [-7.7, base + 2, LANES.back]),
    ...Array.from({ length: 10 }, (_, i) => {
      const z = LANES.back + i * 0.35;
      const y = base + 2 + (i + 1) * 0.2;
      return block([LANES.east[0], y - 0.3, z], [LANES.east[1], y, z + 0.35]);
    }),
    block([-12, base + UP - 0.3, LANES.front], [-7.7, base + UP, -2.3]),
  ]),
  // Nobody falls from the top landing down the first lane.
  block([LANES.west[0], ROOF, LANES.front], [LANES.west[1], ROOF + 1.1, LANES.front + 0.1]),
];

export const HALL_PLAN: readonly Area<Hall>[] = [
  {
    id: "spine",
    title: "Service Mesh Corridor",
    min: [-29.7, 0, -2],
    max: [29.7, 3.7, 2],
    spots: [
      spot("wall1", -26, 0, -1.1, N),
      spot("wall2", -15.5, 0, -1.1, N),
      spot("wall3", -5, 0, -1.1, N),
      spot("wall4", 7.5, 0, -1.1, N),
      spot("wall5", 17, 0, -1.1, N),
      spot("wall6", -18, 0, 1.1, S),
      spot("wall7", -8, 0, 1.1, S),
      spot("wall8", 9, 0, 1.1, S),
      spot("wall9", 27, 0, 1.1, S),
      spot("note1", 21.9, 0, 1.1, S),
    ],
  },
  {
    id: "upper",
    title: "Upper Corridor",
    min: [-29.7, UP, -2],
    max: [29.7, UP + 3.7, 2],
    spots: [
      spot("wall1", -12, UP, -1.1, N),
      spot("wall2", -5, UP, -1.1, N),
      spot("wall3", 4, UP, -1.1, N),
      spot("wall4", 10, UP, -1.1, N),
      spot("wall5", 22, UP, -1.1, N),
      spot("wall6", -22, UP, 1.1, S),
      spot("wall7", -10, UP, 1.1, S),
      spot("wall8", 17, UP, 1.1, S),
      spot("wall9", 27, UP, 1.1, S),
      table("table1", -18.6, UP, 0.35, S, 0.44),
      table("table2", 7.6, UP, -0.75, N, 0.92),
      table("table3", 15.6, UP, -0.85, N, 0.8),
    ],
  },
  {
    id: "stairs",
    title: "Stairs",
    min: [-12, 0, -14],
    max: [-7.7, ROOF + 3.7, -2.3],
    spots: [
      spot("wall1", -11.1, 0, -3.6, W),
      spot("wall2", -8.6, 0, -4.4, E),
      spot("wall3", -11.1, 2, -13.1, N),
      spot("wall4", -8.6, 2, -13.1, N),
      spot("wall5", -11.1, UP, -3.6, W),
      spot("wall6", -8.6, UP, -3.6, E),
      spot("wall7", -11.1, UP + 2, -13.1, N),
      spot("wall8", -11.1, ROOF, -3.6, W),
    ],
    furniture: stairs,
  },
  {
    id: "deadend",
    title: "Corridor to Legacy",
    min: [20.3, 0, -22.2],
    max: [22.3, 3.7, -2.3],
    spots: [
      spot("door", 21.4, 0, -18.7, E),
      spot("wall1", 21.2, 0, -5.5, W),
      spot("wall2", 21.4, 0, -11, E),
      spot("wall3", 21.4, 0, -16.4, E),
      spot("wall4", 21.3, 0, -21.3, N),
      spot("note1", 21.2, 0, -19, W),
      table("table1", 21.1, 0, -6.4, E, 0.74),
    ],
  },
];

/** The index is the room of `Engine.setRooms`, of batches and of solids. */
export const AREAS: readonly Area[] = [...PLACE_PLAN, ...HALL_PLAN];
export const roomOf = (id: AreaId): number => AREAS.findIndex((a) => a.id === id);
export const areaOf = (id: AreaId): Area => AREAS[roomOf(id)]!;

/** A hole in the wall between two areas. */
export interface Opening {
  between: readonly [AreaId, AreaId];
  /** Middle of its lower edge. */
  at: V3;
  width: number;
  height: number;
  /** A window: nobody gets through. */
  glass?: boolean;
  /** What closes a door. Default: nothing. All but `glass` and `grille` hide the room behind when shut. */
  leaf?: Leaf;
  /** The badge right that opens it. */
  needs?: Right;
}
export type Leaf = "glass" | "steel" | "oak" | "grille";
export type Right = "security" | "vault" | "controlplane";

const door = (
  a: AreaId,
  b: AreaId,
  at: V3,
  leaf: Leaf | null,
  width = 1.6,
  height = 2.4,
  needs?: Right,
): Opening => ({
  between: [a, b],
  at,
  width,
  height,
  ...(leaf && { leaf }),
  ...(needs && { needs }),
});

export const DOORS: readonly Opening[] = [
  door("lobby", "spine", [0, 0, 2.15], "glass", 3, 3),
  door("lobby", "console", [8.15, 0, 7], "glass", 2.4),
  door("lobby", "customers", [-8.15, 0, 7], "glass", 2.4),
  door("console", "spine", [24, 0, 2.15], "glass"),
  door("customers", "spine", [-24, 0, 2.15], "glass"),
  door("nodes", "spine", [-20, 0, -2.15], "glass", 2.4),
  door("nodes", "storage", [-12.15, 0, -18], "steel"),
  door("stairs", "spine", [-9.85, 0, -2.15], "steel", 1.8),
  door("platform", "spine", [1, 0, -2.15], "steel", 2),
  door("platform", "storage", [4, 0, -14.15], null, 2),
  door("platform", "operator", [9.15, 0, -7], null),
  door("operator", "spine", [14, 0, -2.15], "glass"),
  door("operator", "vault", [16, 0, -12.15], "grille", 1.4, 2.4, "vault"),
  door("controlplane", "spine", [26, 0, -2.15], "steel", 1.6, 2.4, "controlplane"),
  door("deadend", "spine", [21.3, 0, -2.15], "steel", 1.4),
  door("deadend", "legacy", [22.45, 0, -20], null, 1.2),
  door("stairs", "upper", [-9.85, UP, -2.15], "steel", 1.8),
  door("noc", "upper", [-14, UP, 2.15], "steel"),
  door("noc", "warroom", [-18, UP, 14.15], "glass"),
  door("kitchen", "upper", [12, UP, 2.15], null),
  door("kitchen", "desk", [18.15, UP, 8], null),
  door("desk", "upper", [24, UP, 2.15], "oak"),
  door("security", "upper", [14, UP, -2.15], "steel", 1.6, 2.4, "security"),
  door("stairs", "rooftop", [-7.55, ROOF, -3.8], "steel", 1.4),
];

const windowed = (a: AreaId, b: AreaId, at: V3, width: number): Opening => ({
  between: [a, b],
  at,
  width,
  height: 2,
  glass: true,
});

export const WINDOWS: readonly Opening[] = [
  windowed("noc", "lobby", [-8.15, UP + 1, 8], 9),
  windowed("kitchen", "lobby", [8.15, UP + 1, 8], 9),
  windowed("upper", "lobby", [0, UP + 1, 2.15], 13),
  windowed("upper", "nodes", [-21, UP + 1, -2.15], 14),
];
/** Holes in the outer wall of one area, glazed. The lobby's go down to the ground. */
export interface Glazing {
  area: AreaId;
  at: V3;
  width: number;
  height: number;
}
const FRONT = 22.35;
export const FACADE: readonly Glazing[] = [
  { area: "lobby", at: [0, 0, FRONT], width: 15, height: 7.2 },
  { area: "console", at: [19, 0.6, FRONT], width: 19.6, height: 2.7 },
  ...Object.values(GLASS_ROOMS).map(([from, to]): Glazing => ({
    area: "customers",
    at: [(from + to) / 2, 0.9, FRONT],
    width: to - from - 1.6,
    height: 2.2,
  })),
  { area: "warroom", at: [-19, UP + 0.9, FRONT], width: 18, height: 2.3 },
  { area: "kitchen", at: [13.15, UP + 1.15, 14.15], width: 8, height: 2 },
  { area: "desk", at: [24, UP + 0.7, 14.15], width: 10, height: 2.5 },
  { area: "desk", at: [29.85, UP + 0.7, 9.6], width: 7, height: 2.5 },
];
export const OPENINGS: readonly Opening[] = [...DOORS, ...WINDOWS];

/** The place where the thing of a spot is, `up` metres above the floor. */
export const ahead = ({ at, yaw }: Pick<Spot, "at" | "yaw">, up: number, reach = REACH): V3 => [
  at[0] - Math.sin(yaw) * reach,
  at[1] + up,
  at[2] - Math.cos(yaw) * reach,
];

export function spotOf(area: AreaId, name: string): Spot {
  const found = areaOf(area).spots.find((s) => s.name === name);
  if (!found) throw new Error(`no spot ${area}/${name}`);
  return found;
}

/** A screen to walk up to. */
export interface Station {
  id: TerminalId;
  area: AreaId;
  spot: Spot;
  /** Middle of the screen; it faces the person at the spot. */
  screen: V3;
}
export const SCREEN_HEIGHT = 1.3;
export const STATIONS: readonly Station[] = AREAS.flatMap((area) =>
  area.spots.flatMap((s) =>
    s.terminal ? [{ id: s.terminal, area: area.id, spot: s, screen: ahead(s, SCREEN_HEIGHT) }] : [],
  ),
);

/** Which machine of the cluster stands where in the nodes hall: middle of the rack's top. */
export const RACKS: Readonly<Record<string, V3>> = {
  "control-1": [-26, 2.4, -9.5],
  "node-1": [-26, 2.4, -18],
  "node-2": [-21, 2.4, -9.5],
  "node-3": [-21, 2.4, -18],
  "node-4": [-16, 2.4, -9.5],
  "node-5": [-16, 2.4, -18],
};
