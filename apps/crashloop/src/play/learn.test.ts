import { expect, test } from "vite-plus/test";
import { boxes, buildingBoxes, passableDoors } from "../building/solids";
import { spotOf } from "../building/plan";
import { ACTIONS, defaultSettings, keyName } from "../settings";
import { readControls } from "../walk/controls";
import { createWalk } from "../walk/walk";
import { type Given, keyGroups, lessonSteps, SHOWS_PODS } from "./learn";

const DT = 1 / 60;

/** The real walk through the real building, at the own desk; the screens are only said to be open. */
function shift() {
  const solids = boxes(buildingBoxes());
  const start = spotOf("desk", "start");
  const sim = createWalk(solids, start, passableDoors(solids));
  const look = { yaw: start.yaw, pitch: 0 };
  const keys = new Set<string>();
  const input = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const { bindings } = defaultSettings(false);
  const given: Given & { screen: boolean; side: string | null; dialog: string | null } = {
    floats: sim.floats,
    yaw: () => look.yaw,
    screen: false,
    side: null,
    dialog: null,
    did: new Set(),
  };
  sim.view(1);
  const steps = lessonSteps(given);
  const step = (title: string) => {
    const found = steps.find((s) => s.title === title)!;
    found.begin?.();
    return found;
  };
  /** Holds keys for some seconds, turning, and says how much of the step is done then. */
  const hold = (of: ReturnType<typeof step>, codes: string[], seconds: number, turn = 0) => {
    for (const code of codes) keys.add(code);
    let share = 0;
    for (let t = 0; t < seconds && share < 1; t += DT) {
      look.yaw += turn * DT;
      readControls({ keys }, look, true, input, bindings);
      sim.setControls(input);
      sim.step();
      sim.view(1);
      share = Number(of.done(DT));
    }
    keys.clear();
    return share;
  };
  return { given, sim, steps, step, hold };
}

test("walking, looking and running, with the keys that the steps name", () => {
  const { step, hold } = shift();
  const walk = step("Walk");
  expect(hold(walk, [], 2)).toBe(0);
  expect(hold(walk, ["KeyW"], 4)).toBe(1);
  const look = step("Look round");
  expect(hold(look, ["KeyW"], 2)).toBe(0);
  expect(hold(look, [], 4, 1)).toBeGreaterThanOrEqual(1);
  const run = step("Run");
  expect(hold(run, ["KeyA"], 1.5)).toBe(0);
  expect(hold(run, ["KeyD", "ShiftLeft"], 4)).toBe(1);
});

test("a terminal: down, a command, and up again", () => {
  const { given, step } = shift();
  const sit = step("Sit down");
  expect(sit.done(DT)).toBe(0);
  given.screen = true;
  expect(sit.done(DT)).toBe(1);
  const pods = step("Your first kubectl");
  expect(pods.done(DT)).toBeLessThan(1);
  given.did.add("pods");
  expect(pods.done(DT)).toBe(1);
  // Taken again, it is typed again.
  expect(step("Your first kubectl").done(DT)).toBeLessThan(1);
  const up = step("Stand up");
  expect(up.done(DT)).toBeLessThan(1);
  given.screen = false;
  expect(up.done(DT)).toBe(1);
  // Who skipped the terminal has nothing to leave.
  expect(step("Stand up").done(DT)).toBe(0);
});

test("only a kubectl that asks for pods counts", () => {
  expect(SHOWS_PODS.test("kubectl get pods -n console")).toBe(true);
  expect(SHOWS_PODS.test("k get po -A")).toBe(true);
  expect(SHOWS_PODS.test("kubectl get nodes")).toBe(false);
});

test("handbook, phone and map", () => {
  const { given, step } = shift();
  const book = step("Handbook");
  expect(book.done(DT)).toBe(false);
  given.side = "book";
  expect(book.done(DT)).toBe(true);
  const phone = step("Phone");
  expect(phone.done(DT)).toBe(0);
  given.side = "phone";
  expect(phone.done(DT)).toBe(0.5);
  given.did.add("talk");
  expect(phone.done(DT)).toBe(1);
  const map = step("Map");
  expect(map.done(DT)).toBe(false);
  given.dialog = "map";
  expect(map.done(DT)).toBe(true);
});

test("the board is over once it is open, and the bar grows on the way there", () => {
  const { given, sim, step } = shift();
  const board = step("The incident board");
  const far = Number(board.done(DT));
  sim.place(spotOf("noc", "board"));
  sim.view(1);
  const near = Number(board.done(DT));
  expect(far).toBeLessThan(0.2);
  expect(near).toBeGreaterThan(0.8);
  expect(near).toBeLessThan(1);
  given.dialog = "board";
  expect(board.done(DT)).toBe(1);
});

test("the page of keys names every key, as the player has set it", () => {
  const settings = defaultSettings(false);
  settings.bindings.map = ["KeyN"];
  const keys = keyGroups(settings).flatMap((g) => g.rows.flatMap((r) => r.keys ?? []));
  for (const action of ACTIONS) expect(keys).toContain(keyName(settings.bindings[action][0]!));
  expect(keys).not.toContain("M");
});
