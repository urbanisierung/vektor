import {
  Button,
  LAYOUT,
  Role,
  Seat,
  SEAT_STRIDE,
  Turret,
  TURRET_STRIDE,
  TURRETS_AT,
} from "@vektor/heist-wasm";
import { beforeEach, expect, test } from "vite-plus/test";
import {
  actionOf,
  createNodeSwitch,
  cycleNode,
  deadzone,
  type Held,
  mix,
  nodeOfKey,
  Pad,
  pitchLimits,
} from "./controls";
import { DEFAULT_BINDINGS } from "./settings";
import { touchState } from "./touch";
import { ui } from "./ui";

const held = (keys: string[], more: Partial<Held> = {}): Held => ({
  keys: new Set(keys),
  mouse: 0,
  pad: null,
  muted: 0,
  touch: touchState(),
  ...more,
});
const pad = (down: number[], axes = [0, 0, 0, 0]): Held["pad"] => ({
  axes,
  buttons: Array.from({ length: 16 }, (_, i) => {
    const pressed = down.includes(i);
    return { pressed, touched: pressed, value: pressed ? 1 : 0 };
  }),
});
const run = (role: number, input: Held) => {
  const out = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  mix(role, input, DEFAULT_BINDINGS, out);
  return out;
};

test("the dead zone is continuous and reaches 1", () => {
  expect(deadzone(0.1)).toBe(0);
  expect(deadzone(0.15)).toBeCloseTo(0.0116, 3);
  expect(deadzone(-1)).toBe(-1);
});

test("keys, pad and touch add up and are clamped", () => {
  const out = run(Role.drone, held(["KeyW", "KeyD", "Space", "KeyE"], { pad: pad([], [1, -1]) }));
  expect(out).toMatchObject({ x: 1, y: 1, buttons: Button.up | Button.special });
  expect(run(Role.drone, held([], { pad: pad([Pad.rt]) })).buttons).toBe(Button.up);
  expect(run(Role.drone, held([], { pad: pad([Pad.lt]) })).buttons).toBe(Button.down);
});

test("only security fires, and never climbs", () => {
  expect(run(Role.drone, held(["KeyF"], { mouse: 1 })).buttons).toBe(0);
  expect(run(Role.security, held(["Space"], { mouse: 1 })).buttons).toBe(Button.fire);
  expect(run(Role.security, held([], { pad: pad([Pad.rt]) })).buttons).toBe(Button.fire);
});

test("a button that closed the menu stays quiet", () => {
  expect(run(Role.drone, held([], { pad: pad([Pad.a]), muted: 1 << Pad.a })).buttons).toBe(0);
});

test("keys map to actions and nodes", () => {
  expect(actionOf("KeyM", DEFAULT_BINDINGS)).toBe("map");
  expect(actionOf("KeyJ", DEFAULT_BINDINGS)).toBeNull();
  expect(["Digit1", "Digit8", "Digit9", "Digit0", "KeyA"].map(nodeOfKey)).toEqual([0, 7, 8, 9, -1]);
});

test("cycling skips nodes that others have", () => {
  const floats = new Float32Array(LAYOUT.floats);
  floats[TURRETS_AT + TURRET_STRIDE + Turret.operator] = 2;
  expect(cycleNode(floats, 0, 0, 1)).toBe(2);
  expect(cycleNode(floats, 1, 0, 1)).toBe(1);
  expect(cycleNode(floats, 0, 0, -1)).toBe(9);
});

test("turrets look down, drones both ways", () => {
  expect(pitchLimits(Role.drone, 0)).toEqual([-1.2, 1.2]);
  expect(pitchLimits(Role.security, 0)[1]).toBeCloseTo(Math.PI / 18);
  expect(pitchLimits(Role.security, 0)[0]).toBeCloseTo((-4 * Math.PI) / 9);
});

beforeEach(() => Object.assign(ui, { node: 0, yaw: 0, pitch: 0 }));

const floatsWithTurrets = () => {
  const floats = new Float32Array(LAYOUT.floats);
  floats.set([1, -0.5], TURRETS_AT + Turret.yaw);
  floats.set([2, -1], TURRETS_AT + 3 * TURRET_STRIDE + Turret.yaw);
  return floats;
};

test("a node is asked for with its own aim until the sim has it", () => {
  const floats = floatsWithTurrets();
  const node = createNodeSwitch();
  node.update(0.016, floats, 0);
  expect([ui.yaw, ui.pitch]).toEqual([1, -0.5]);
  ui.node = 4;
  node.update(0.016, floats, 0);
  expect(node.bits).toBe(4 << Button.nodeShift);
  expect([ui.yaw, ui.pitch]).toEqual([2, -1]);
  ui.yaw = 2.5; // the mouse goes on turning
  floats[Seat.node] = 3;
  node.update(0.016, floats, 0);
  expect([ui.node, node.bits, ui.yaw]).toEqual([0, 0, 2.5]);
});

test("an unanswered request is dropped after half a second", () => {
  const floats = floatsWithTurrets();
  const node = createNodeSwitch();
  node.update(0.016, floats, 0);
  ui.node = 4;
  node.update(0.016, floats, 0);
  node.update(0.4, floats, 0);
  expect(ui.node).toBe(4);
  node.update(0.2, floats, 0);
  expect([ui.node, ui.yaw, ui.pitch]).toEqual([0, 1, -0.5]);
});

test("a node given by the sim turns the view with it", () => {
  const floats = floatsWithTurrets();
  const node = createNodeSwitch();
  const seat = 1;
  node.update(0.016, floats, seat);
  floats[seat * SEAT_STRIDE + Seat.node] = 3;
  node.update(0.016, floats, seat);
  expect([ui.yaw, ui.pitch]).toEqual([2, -1]);
});
