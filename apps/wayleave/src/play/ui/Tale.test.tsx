// @vitest-environment happy-dom
import { act as render } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { TALES } from "../../story";
import type { TaleState } from "../scenario/read";
import { Goals, Story } from "./Tale";
import { type Actions, events, tale } from "./store";

const state: TaleState = {
  number: 1,
  ended: 0,
  medal: 1,
  day: 40,
  days: 720,
  step: 12,
  steps: 12,
  stepPlace: null,
  stepNow: 0,
  stepWant: 0,
  question: { n: 0, until: 90, prices: [500, -800] },
  locks: [0, 0, 0],
  purse: 0,
  goals: [
    {
      most: false,
      lasting: false,
      now: 700,
      want: [600, 1000, 1500],
      medal: 1,
      held: 0,
      hold: 0,
      by: 0,
    },
    {
      most: false,
      lasting: false,
      now: 10,
      want: [-200, 0, 200],
      medal: 1,
      held: 0,
      hold: 30,
      by: 0,
    },
  ],
  said: [],
};

beforeAll(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));
afterEach(() => {
  tale.value = null;
  events.value = [];
});

function show(node: React.ReactNode): HTMLElement {
  const root = document.createElement("div");
  render(() => createRoot(root).render(node));
  return root;
}

describe("what a scenario asks and wants", () => {
  it("puts the question with its answers, and sends the one chosen", () => {
    tale.value = state;
    const answer = vi.fn();
    const root = show(<Story act={{ answer } as unknown as Actions} />);
    const [asks, choices] = [TALES[1]!.questions[0]!.asks[1], TALES[1]!.questions[0]!.answers];
    expect(root.textContent).toContain(asks);
    const second = [...root.querySelectorAll("button")].find((b) =>
      b.textContent!.includes(choices[1]!.choice),
    )!;
    render(() => second.click());
    expect(answer).toHaveBeenCalledWith(0, 1);
  });

  it("asks only when what happened has been read: the news explains the question", () => {
    tale.value = state;
    events.value = [{ key: 0, n: 0 }];
    const root = show(<Story act={{} as Actions} />);
    expect(root.textContent).toContain(TALES[1]!.events[0]![0]![1]);
    expect(root.textContent).not.toContain(TALES[1]!.questions[0]!.asks[1]);
  });

  it("speaks of the date where all three medals want the same", () => {
    const stadium = { ...state.goals[0]!, now: 0, want: [1, 1, 1], medal: 0, by: 1440 };
    tale.value = { ...state, goals: [stadium, state.goals[1]!] };
    const root = show(<Goals act={{} as Actions} />);
    expect(root.textContent).not.toContain("Silver: 1");
    expect(root.textContent).toContain("The sooner, the better the medal.");
    expect(root.textContent).toContain("Next medal by day 1,440.");
  });

  it("does not call reached what only the last day decides", () => {
    tale.value = { ...state, goals: [{ ...state.goals[0]!, lasting: true }, state.goals[1]!] };
    const root = show(<Goals act={{} as Actions} />);
    expect(root.textContent).toContain("Bronze: 600 (so far)");
  });

  it("shows the next medal's number in the goal", () => {
    tale.value = state;
    const root = show(<Goals act={{} as Actions} />);
    expect(root.textContent).toContain("1,000 people");
    expect(root.textContent).toContain("Bronze: 600 (reached)");
    expect(root.textContent).toContain("Day 40 of 720");
  });
});
