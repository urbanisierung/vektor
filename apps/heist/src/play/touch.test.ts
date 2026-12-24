import { LAYOUT, Role, Seat } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import { padKind, usable } from "./touch";

const seat = (values: Partial<Record<keyof typeof Seat, number>>) => {
  const floats = new Float32Array(LAYOUT.floats);
  for (const [name, v] of Object.entries(values)) floats[Seat[name as keyof typeof Seat]] = v;
  return floats;
};

test("each role and node has its own pad", () => {
  expect(padKind(seat({ role: Role.drone }), 0)).toBe("drone");
  expect(padKind(seat({ role: Role.security, node: 7 }), 0)).toBe("turret");
  expect(padKind(seat({ role: Role.security, node: 8 }), 0)).toBe("rover");
});

test("buttons show only when they can do something", () => {
  const drone = seat({ role: Role.drone, alive: 1, cloak: 1 });
  expect(usable(drone, 0, 0, true)).toMatchObject({ up: true, down: true, special: true });
  drone[Seat.cloak] = 0.4;
  expect(usable(drone, 0, 0, true).special).toBe(false);
  // Shot down, escaped, stunned or before the start: nothing to press.
  expect(usable(seat({ role: Role.drone }), 0, 0, true).up).toBe(false);
  expect(usable(drone, 0, 1, true).up).toBe(false);
  expect(usable(drone, 0, 0, false).up).toBe(false);
  drone[Seat.stunned] = 1;
  expect(usable(drone, 0, 0, true).up).toBe(false);
});

test("the EMP shows when it is charged, the laser always", () => {
  const guard = seat({ role: Role.security, node: 0 });
  expect(usable(guard, 0, 0, true)).toMatchObject({ fire: true, special: false });
});
