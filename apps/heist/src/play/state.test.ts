import { LAYOUT, Match, Role, Seat, SEAT_STRIDE } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import { clockText, createWatcher, DroneState, droneState, tally, timecode } from "./state";

const world = () => {
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Uint32Array(LAYOUT.words);
  for (let i = 0; i < 4; i++) floats.set([Role.drone, 1], i * SEAT_STRIDE + Seat.role);
  floats[4 * SEAT_STRIDE] = Role.security;
  words[Match.ticksLeft] = 1000;
  return { floats, words };
};

test("times", () => {
  expect([clockText(240), clockText(7), timecode(3723)]).toEqual(["4:00", "0:07", "01:02:03"]);
});

test("drone states and the count to win", () => {
  const { floats, words } = world();
  floats[SEAT_STRIDE + Seat.alive] = 0;
  words[Match.escaped] = 0b100;
  expect([0, 1, 2, 4].map((s) => droneState(floats, words, s))).toEqual([
    DroneState.alive,
    DroneState.down,
    DroneState.escaped,
    DroneState.absent,
  ]);
  expect(tally(floats, words)).toEqual({ drones: 4, escaped: 1, needed: 2 });
});

test("changes become events, once", () => {
  const { floats, words } = world();
  const seen: string[] = [];
  const watch = createWatcher((kind, i) => seen.push(`${kind} ${i}`));
  words[Match.terminals + 4] = 100;
  watch(floats, words);
  expect(seen).toEqual([]);
  words[Match.terminals] = 10;
  words[Match.terminals + 1] = 100;
  words[Match.alert] = 1;
  floats[SEAT_STRIDE + Seat.alive] = 0;
  words[Match.escaped] = 0b100;
  watch(floats, words);
  watch(floats, words);
  expect(seen).toEqual(["started 0", "decrypted 1", "down 1", "escaped 2", "alarm 0"]);
  words[Match.terminals] = 100;
  watch(floats, words);
  expect(seen.slice(5)).toEqual(["decrypted 0", "vent 0"]);
});

test("a new round starts silent", () => {
  const { floats, words } = world();
  const seen: string[] = [];
  const watch = createWatcher((kind) => seen.push(kind));
  watch(floats, words);
  words[Match.ticksLeft] = 14400;
  words[Match.alert] = 1;
  watch(floats, words);
  expect(seen).toEqual([]);
});
