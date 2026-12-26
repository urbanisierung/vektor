import { afterEach, expect, test, vi } from "vite-plus/test";
import { caption, LINES, MOMENTS, newCommentator, speak } from "./commentary";

const who = { player: "Till Havemann", club: "Spree Berlin" };
afterEach(() => vi.unstubAllGlobals());

test("several variants each, never the same twice in a row, same for a seed", () => {
  for (const moment of MOMENTS) {
    expect(LINES[moment].length).toBeGreaterThanOrEqual(4);
    for (const context of [who, {}]) {
      let state = newCommentator(5);
      const said: string[] = [];
      for (let i = 0; i < 30; i++) {
        const next = caption(state, moment, context);
        expect(next.text).not.toBe(said.at(-1));
        expect(next.text).not.toMatch(/[{}]|undefined/);
        said.push(next.text);
        state = JSON.parse(JSON.stringify(next.state));
      }
      expect(new Set(said).size).toBeGreaterThanOrEqual(2);
    }
  }
  expect(caption(newCommentator(5), "goal", who)).toEqual(caption(newCommentator(5), "goal", who));
});

test("names are used", () => {
  let state = newCommentator(1);
  let all = "";
  for (let i = 0; i < 20; i++) {
    const next = caption(state, "goal", who);
    all += next.text;
    state = next.state;
  }
  expect(all).toContain("Havemann");
  expect(all).toContain("Spree Berlin");
});

test("speaks only if on, and is silent where there is no voice", () => {
  expect(() => speak("Goal", true)).not.toThrow();
  const said = vi.fn();
  vi.stubGlobal("speechSynthesis", { speak: said, cancel: vi.fn() });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      lang = "";
    },
  );
  speak("Goal", false);
  expect(said).not.toHaveBeenCalled();
  speak("Goal", true);
  expect(said).toHaveBeenCalledOnce();
});
