import { describe, expect, it } from "vite-plus/test";
import { LightKind, type Portal, type Room } from "../api";
import { createLights, setLight } from "../lights";
import { lookAt, mat4, multiply, perspective } from "../math";
import { ALL_ROOMS, createRooms } from "./rooms";

type Vec = [number, number, number];

const room = (x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 4): Room => ({
  min: [x0, y0, z0],
  max: [x1, y1, z1],
});
const door = (a: number, b: number, x0: number, x1: number, z0: number, z1: number): Portal => ({
  rooms: [a, b],
  min: [x0, 0, z0],
  max: [x1, 3, z1],
});

const view = (eye: Vec, target: Vec, fov = Math.PI / 2): Float32Array =>
  multiply(mat4(), perspective(mat4(), fov, 1, 0.1), lookAt(mat4(), eye, target));

const plan = (boxes: Room[], portals: Portal[] = []) => {
  const rooms = createRooms();
  const { open } = rooms.set(boxes, portals);
  const look = (eye: Vec, target: Vec): number => rooms.look(view(eye, target), eye);
  return { rooms, open, look };
};

// Three rooms in a row along -Z, the eye in the first. `x` places the second door.
const row = (x = 0) =>
  plan(
    [room(-10, 10, 0, 10), room(-10, 10, -10, 0), room(-10, 10, -20, -10)],
    [door(0, 1, -1, 1, -0.1, 0.1), door(1, 2, x - 1, x + 1, -10.1, -9.9)],
  );
const EYE: Vec = [0, 1.5, 5];
const AHEAD: Vec = [0, 1.5, 0];

describe("look", () => {
  it("sees the one room it is in", () => {
    expect(plan([room(-10, 10, 0, 10)]).look(EYE, AHEAD)).toBe(1);
  });

  it("sees through two portals in a row, within the first one's window", () => {
    expect(row().look(EYE, AHEAD)).toBe(0b111);
    // The second door is in the frustum but beside the first one.
    expect(row(6).look(EYE, AHEAD)).toBe(0b011);
  });

  it("does not come back through a wall it has crossed", () => {
    // A side room with a second opening back into the wide hall, which ends at the same wall.
    const { look } = plan(
      [room(-10, 10, 0, 10), room(-10, 0, -10, 0), room(0, 10, -10, 0), room(-10, 10, 0, 10, 5, 9)],
      [
        door(0, 1, -3, -1, -0.1, 0.1),
        door(1, 2, -0.1, 0.1, -9, -1),
        { rooms: [2, 3], min: [1, 0, -0.1], max: [3, 3, 0.1] },
      ],
    );
    expect(look([-4, 1.5, 5], [0, 1.5, -4])).toBe(0b0111);
  });

  it("reads `open` live", () => {
    const { open, look } = row();
    open[0] = 0;
    expect(look(EYE, AHEAD)).toBe(0b001);
    open[0] = 1;
    expect(look(EYE, AHEAD)).toBe(0b111);
  });

  it("starts in both rooms on their border", () => {
    const { look } = row();
    // Facing A: B is behind the eye and counts all the same.
    expect(look([8, 1.5, 0], [8, 1.5, 5])).toBe(0b011);
  });

  it("starts on both sides of a closed portal the eye is in", () => {
    const { open, look } = plan(
      [room(-10, 10, 1, 10), room(-10, 10, -10, -1)],
      [door(0, 1, -1, 1, -1, 1)],
    );
    open[0] = 0;
    expect(look([0, 1.5, 0], [0, 1.5, -5])).toBe(0b11);
  });

  it("answers ALL_ROOMS outside, and without rooms", () => {
    expect(row().look([0, 1.5, 50], AHEAD)).toBe(ALL_ROOMS);
    expect(plan([]).look(EYE, AHEAD)).toBe(ALL_ROOMS);
  });

  it("skips a portal behind the camera", () => {
    expect(row().look(EYE, [0, 1.5, 10])).toBe(0b001);
  });

  it("keeps the window for a portal that passes behind the eye", () => {
    const { look } = plan(
      [room(-2, 2, -10, 10), room(2, 10, -10, 10)],
      [door(0, 1, 1.9, 2.1, -3, 3)],
    );
    expect(look([0, 1.5, 0], [0, 1.5, -5])).toBe(0b11);
  });

  it("ends on a cycle of four rooms", () => {
    const { look } = plan(
      [room(-10, 0, 0, 10), room(0, 10, 0, 10), room(0, 10, -10, 0), room(-10, 0, -10, 0)],
      [
        door(0, 1, -0.1, 0.1, 1, 9),
        door(1, 2, 1, 9, -0.1, 0.1),
        door(2, 3, -0.1, 0.1, -9, -1),
        door(3, 0, -9, -1, -0.1, 0.1),
      ],
    );
    expect(look([-9, 1.5, 9], AHEAD)).toBe(0b1111);
  });

  it("joins the windows of two ways into a room", () => {
    const { open, look } = plan(
      [room(-10, 10, 0, 10), room(-10, 10, -10, 0), room(-10, 10, -20, -10)],
      [
        door(0, 1, -4, -3, -0.1, 0.1),
        door(0, 1, 3, 4, -0.1, 0.1),
        // Between the two windows: only their union holds it.
        door(1, 2, -0.5, 0.5, -10.1, -9.9),
      ],
    );
    expect(look(EYE, AHEAD)).toBe(0b111);
    open[1] = 0;
    expect(look(EYE, AHEAD)).toBe(0b011);
  });

  it("uses all 32 bits", () => {
    const { rooms, open, look } = plan(
      Array.from({ length: 32 }, (_, i) => room(-5, 5, -2 * i - 2, -2 * i)),
      Array.from({ length: 31 }, (_, i) => door(i, i + 1, -1, 1, -2 * i - 2, -2 * i - 2)),
    );
    expect(look([0, 1.5, -1], [0, 1.5, -5])).toBe(0xffffffff);
    open[30] = 0;
    expect(look([0, 1.5, -1], [0, 1.5, -5])).toBe(0x7fffffff);
    expect(rooms.reach(0, 1.5, -63, 0.5)).toBe(0x80000000);
    expect(rooms.around([0, 1.5, -63])).toBe(0xe0000000);
  });
});

describe("set", () => {
  it("rejects too many rooms and unknown ones, keeping the old plan", () => {
    const { rooms, look } = row();
    const box = room(0, 1, 0, 1);
    expect(() =>
      rooms.set(
        Array.from({ length: 33 }, () => box),
        [],
      ),
    ).toThrow(RangeError);
    for (const b of [1, -1, 0.5]) {
      expect(() => rooms.set([box], [door(0, b, 0, 1, 0, 1)])).toThrow(RangeError);
    }
    expect(look(EYE, AHEAD)).toBe(0b111);
  });

  it("replaces the plan before it", () => {
    const { rooms, open, look } = row();
    const next = rooms.set(
      [room(-10, 10, 0, 10), room(-10, 10, -10, 0)],
      [door(0, 1, -1, 1, -0.1, 0.1)],
    );
    expect([rooms.count, next.open.length, next.open[0]]).toEqual([2, 1, 1]);
    open[0] = 0; // the old doors are gone
    expect(look(EYE, AHEAD)).toBe(0b11);
    rooms.set([], []);
    expect(rooms.count).toBe(0);
    expect(look(EYE, AHEAD)).toBe(ALL_ROOMS);
    expect(rooms.reach(0, 1, 5, 1)).toBe(ALL_ROOMS);
    expect(rooms.around(EYE)).toBe(ALL_ROOMS);
  });
});

describe("home of a light", () => {
  it("is both sides of a doorway, not the vent above it", () => {
    const { rooms } = plan(
      [room(-10, 10, 1, 10), room(-10, 10, -10, -1), room(-10, 10, -1, 1, 3.2, 4)],
      [door(0, 1, -1, 1, -1, 1)],
    );
    expect(rooms.reach(0, 2.95, 0, 0.5)).toBe(0b011);
    expect(rooms.reach(0, 3.5, 0, 0.1)).toBe(0b100);
  });
});

describe("reflect", () => {
  const mirror = { height: 0, min: [-5, -5], max: [5, 5] } as const;
  const eye: Vec = [0, 2, 4];
  // A hole in the ceiling, above what the camera sees of the hall.
  const hole: Portal = { rooms: [0, 1], min: [-1, 2.9, -1], max: [1, 3.1, 1] };
  const viewProj = view(eye, [0, 0, 0], Math.PI / 3);
  const flip = mat4();
  flip[0] = flip[10] = flip[15] = 1;
  flip[5] = -1;
  const mirrored = multiply(mat4(), viewProj, flip);
  const hall = () => plan([room(-10, 10, -10, 10, 0, 3), room(-10, 10, -10, 10, 3, 6)], [hole]);

  it("sees an upper room that the camera does not", () => {
    const { rooms, open } = hall();
    const seen = rooms.look(viewProj, eye);
    expect(seen).toBe(0b01);
    expect(rooms.reflect(mirrored, eye, seen, mirror)).toBe(0b11);
    open[0] = 0;
    expect(rooms.reflect(mirrored, eye, seen, mirror)).toBe(0b01);
  });

  it("counts the floor of a deep doorway to both rooms", () => {
    // The gap between the rooms is 2 m deep, and all of the floor in view lies in it.
    const { rooms, open } = plan(
      [room(-10, 10, 1, 10), room(-10, 10, -10, -1)],
      [door(0, 1, -1, 1, -1, 1)],
    );
    const at: Vec = [0, 1.5, 1.1];
    const down = view(at, [0, 0, 0.1], 0.3);
    const whole = { height: 0, min: [-20, -20], max: [20, 20] } as const;
    const seen = rooms.look(down, at);
    const mirrorView = multiply(mat4(), down, flip);
    expect(rooms.reflect(mirrorView, at, seen, whole)).toBe(0b11);
    open[0] = 0;
    expect(rooms.reflect(mirrorView, at, 0b01, whole)).toBe(0b01);
  });

  it("answers 0 for a mirror in no seen room", () => {
    const { rooms } = hall();
    expect(rooms.reflect(mirrored, eye, 0b01, { ...mirror, min: [20, 20], max: [30, 30] })).toBe(0);
    expect(rooms.reflect(mirrored, eye, 0b10, mirror)).toBe(0);
  });

  it("answers ALL_ROOMS when everything is seen", () => {
    expect(hall().rooms.reflect(mirrored, eye, ALL_ROOMS, mirror)).toBe(ALL_ROOMS);
    expect(plan([]).rooms.reflect(mirrored, eye, 0, mirror)).toBe(ALL_ROOMS);
  });
});

describe("lights", () => {
  const white: Vec = [1, 1, 1];
  const lamp = (position: Vec, range: number, color = white) => ({
    kind: LightKind.point,
    position,
    direction: [1, 0, 0] as Vec,
    color,
    range,
  });

  it("reaches through open portals in range", () => {
    const { rooms, open } = row();
    expect(rooms.reach(0, 1.5, -2, 3)).toBe(0b011);
    expect(rooms.reach(0, 1.5, -2, 9)).toBe(0b111);
    expect(rooms.reach(0, 1.5, -2, 1)).toBe(0b010);
    expect(rooms.reach(0, 1.5, 50, 1)).toBe(ALL_ROOMS);
    open[0] = 0;
    expect(rooms.reach(0, 1.5, -2, 3)).toBe(0b010);
  });

  it("marks the lamps that can get into the rooms", () => {
    const { rooms, open } = row();
    const lights = createLights();
    [
      lamp([0, 1.5, 5], 1), // in the room
      lamp([0, 1.5, -2], 3), // through the door
      lamp([0, 1.5, -2], 1), // out of range
      { ...lamp([0, 1.5, -2], 1), kind: LightKind.tube, halfLength: 1 },
      lamp([0, 1.5, 5], 0),
      lamp([0, 1.5, 5], 1, [0, 0, 0]),
      lamp([0, 1.5, 50], 1), // outside all rooms
    ].forEach((light, i) => setLight(lights, i, light));
    const out = new Uint8Array(lights.count);
    expect(rooms.lamps(out, lights, 0b001)).toBe(4);
    expect([...out]).toEqual([1, 1, 0, 1, 0, 0, 1]);
    open[0] = 0;
    expect(rooms.lamps(out, lights, 0b001)).toBe(2);
    expect([...out]).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(rooms.lamps(out, lights, ALL_ROOMS)).toBe(5);
    expect([...out]).toEqual([1, 1, 1, 1, 0, 0, 1]);
  });

  it("finds the rooms up to two portals around a point, shut or not", () => {
    const { rooms, open } = row();
    expect(rooms.around([0, 1.5, 5])).toBe(0b111);
    expect(rooms.around([0, 1.5, -5])).toBe(0b111);
    expect(rooms.around([0, 1.5, 50])).toBe(ALL_ROOMS);
    open[0] = 0;
    expect(rooms.around([0, 1.5, 5])).toBe(0b111);
  });
});
