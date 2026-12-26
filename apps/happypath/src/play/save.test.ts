import { expect, test } from "vite-plus/test";
import { closeCase, load, save } from "./save";

const refuse = () => {
  throw new Error("no");
};

test("keeps the best way through a case", () => {
  let kept = "";
  const store = { getItem: () => kept, setItem: (_: string, v: string) => void (kept = v) };
  save(closeCase(closeCase(load(store), "letter", 14), "letter", 17), store);
  expect(load(store)).toEqual({ best: { letter: 14 }, muted: false });
});

test("broken or forbidden storage is an empty one", () => {
  expect(load({ getItem: () => "{oh" }).best).toEqual({});
  expect(load({ getItem: () => '{"best":7}' }).best).toEqual({});
  expect(load({ getItem: refuse }).best).toEqual({});
  expect(() => save(load(undefined), { setItem: refuse })).not.toThrow();
});
