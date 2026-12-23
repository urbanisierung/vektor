import { describe, expect, test } from "vite-plus/test";
import { tokenize } from "./rich";

describe("tokenize", () => {
  test("plain text stays one token", () => {
    expect(tokenize("toast is cold")).toEqual([{ kind: "text", text: "toast is cold" }]);
  });
  test("finds code and bold", () => {
    expect(tokenize("run `kubectl get pods` **now**!")).toEqual([
      { kind: "text", text: "run " },
      { kind: "code", text: "kubectl get pods" },
      { kind: "text", text: " " },
      { kind: "bold", text: "now" },
      { kind: "text", text: "!" },
    ]);
  });
  test("keeps stars inside code and code inside bold", () => {
    expect(tokenize("`ls **`")).toEqual([{ kind: "code", text: "ls **" }]);
    expect(tokenize("**use `k`**")).toEqual([{ kind: "bold", text: "use `k`" }]);
  });
  test("leaves unclosed marks and markup alone", () => {
    expect(tokenize("a ` b ** <b>")).toEqual([{ kind: "text", text: "a ` b ** <b>" }]);
    expect(tokenize("")).toEqual([]);
  });
});

test("sighs, but leaves globs and products alone", () => {
  expect(tokenize("*sigh* 2 * 3 * 4 *.yaml")).toEqual([
    { kind: "italic", text: "sigh" },
    { kind: "text", text: " 2 * 3 * 4 *.yaml" },
  ]);
});
