// @vitest-environment happy-dom
import { beforeEach, expect, test, vi } from "vite-plus/test";
import {
  createCoach,
  createKeysCard,
  during,
  keyLabels,
  learned,
  PATIENCE,
  PRAISE,
  wantsLesson,
} from "./coach";

beforeEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});
const press = (code: string, key = code): boolean =>
  document.body.dispatchEvent(
    new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }),
  );

function setup() {
  const world = { gas: 0, jumped: false, leave: vi.fn(), play: vi.fn(), begin: vi.fn() };
  const coach = createCoach(document.body, {
    game: "test",
    caps: {
      gas: { keys: ["W", "↑"], pad: "RT", touch: "Gas", down: () => world.gas > 0 },
      jump: { keys: "Space" },
    },
    steps: [
      { title: "Drive", say: "Hold {gas} to go.", hint: "Try {gas}.", done: () => world.gas },
      { title: "Fingers", say: "", done: () => false, not: ["keys"] },
      { title: "Jump", say: "Press {jump}.", begin: world.begin, done: () => world.jumped },
    ],
    play: { text: "Play", run: world.play },
    leave: world.leave,
  });
  const q = (s: string) => coach.element.querySelector<HTMLElement>(s)!;
  return { world, coach, q };
}

test("a step is over when the player has done it, and the last one is remembered", () => {
  const { world, coach, q } = setup();
  expect(q(".coach-say").textContent).toBe("Hold W↑ to go.");
  expect(q("header small").textContent).toBe("1 of 2");
  world.gas = 0.5;
  coach.update(0.1);
  expect(q(".coach-caps").classList.contains("down")).toBe(true);
  expect(coach.at).toBe(0);
  world.gas = 1;
  coach.update(0.1);
  expect(coach.element.dataset["good"]).toBe("");
  coach.update(PRAISE);
  // The step for fingers is left out.
  expect(coach.at).toBe(2);
  expect(world.begin).toHaveBeenCalledOnce();
  world.jumped = true;
  expect(learned("test")).toBe(false);
  coach.update(0.1);
  coach.update(PRAISE);
  expect(coach.at).toBe(3);
  expect(learned("test")).toBe(true);
  press("Enter");
  expect(world.play).toHaveBeenCalledOnce();
  coach.destroy();
});

test("who is stuck gets a hint, can skip, go back and leave", () => {
  const { world, coach, q } = setup();
  coach.update(PATIENCE - 0.1);
  expect(q(".coach-hint").hidden).toBe(true);
  coach.update(0.2);
  expect(q(".coach-hint").hidden).toBe(false);
  press("Enter");
  expect(coach.at).toBe(2);
  q(".coach-back").click();
  expect(coach.at).toBe(0);
  expect(q(".coach-back").hidden).toBe(true);
  press("Enter");
  press("Backspace");
  expect(coach.at).toBe(0);
  q(".coach-leave").click();
  expect(world.leave).toHaveBeenCalledOnce();
  coach.destroy();
});

test("the page of keys opens with ? and F1 and keeps keys from the game", () => {
  const changed = vi.fn();
  const learn = vi.fn();
  const card = createKeysCard(document.body, {
    groups: () => [
      {
        title: "Drive",
        rows: [
          { what: "Go", keys: "W" },
          { what: "Swipe", touch: "Drag" },
        ],
      },
      { title: "Touch only", rows: [{ what: "Swipe", touch: "Drag" }] },
    ],
    changed,
    learn,
  });
  const game = vi.fn();
  addEventListener("keydown", game);
  press("Minus", "?");
  expect(card.open).toBe(true);
  expect(document.querySelectorAll("dt")).toHaveLength(1);
  expect(document.querySelectorAll("h3")).toHaveLength(1);
  press("KeyW", "w");
  press("Escape");
  expect(card.open).toBe(false);
  expect(game).not.toHaveBeenCalled();
  press("F1");
  document.querySelector<HTMLElement>("footer button")!.click();
  expect(learn).toHaveBeenCalledOnce();
  expect(changed.mock.calls).toEqual([[true], [false], [true], [false]]);
  removeEventListener("keydown", game);
  card.destroy();
});

test("small things", () => {
  expect(keyLabels(["KeyW", "ArrowUp", "ShiftLeft", "ShiftRight", "Escape"])).toEqual([
    "W",
    "↑",
    "Shift",
    "Esc",
  ]);
  expect(wantsLesson("?learn")).toBe(true);
  expect(wantsLesson("?tier=low")).toBe(false);
  const held = during(1);
  expect(held(0.5, true)).toBe(0.5);
  expect(held(0.5, false)).toBe(0.5);
  expect(held(0.6, true)).toBe(1);
  // Taken again it begins anew.
  expect(held(0.1, true)).toBeCloseTo(0.1);
});
