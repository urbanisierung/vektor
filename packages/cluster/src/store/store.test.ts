import { expect, test } from "vite-plus/test";
import { Random } from "../util/random";
import { matches, parseFields, parseLabels } from "./selectors";
import { Store } from "./store";

const map = (name: string, data = {}) => ({
  apiVersion: "v1",
  kind: "ConfigMap",
  metadata: { name, namespace: "a", labels: { app: name } },
  data,
});

test("changes and what is gone since a revision", () => {
  const store = new Store(new Random(1));
  store.create(map("x"));
  store.create(map("y"));
  const { revision } = store;
  store.update(map("x", { k: "v" }));
  store.remove(map("y"));
  const { changed, gone } = store.changed(revision);
  expect(changed.map((o) => o["data"])).toEqual([{ k: "v" }]);
  expect(gone).toEqual(["a/configmap/y"]);
  // The same again is no change.
  const now = store.revision;
  store.update(map("x", { k: "v" }));
  expect(store.revision).toBe(now);
});

test("a listener that writes does not mix up the order", () => {
  const store = new Store(new Random(1));
  const seen: string[] = [];
  store.listen(({ type, object }) => {
    if (type === "ADDED" && object.metadata.name === "x") store.create(map("y"));
  });
  store.listen(({ object }) => seen.push(object.metadata.name));
  store.create(map("x"));
  expect(seen).toEqual(["x", "y"]);
});

test("selectors", () => {
  const labels = { app: "web", tier: "front" };
  const cases: [string, boolean][] = [
    ["app=web", true],
    ["app==web,tier!=back", true],
    ["app in (a, web),!canary", true],
    ["tier notin (front)", false],
    ["canary", false],
  ];
  for (const [text, is] of cases) expect(parseLabels(text)!(labels), text).toBe(is);
  expect(parseLabels("a=(")).toBeNull();
  expect(matches({}, labels)).toBe(true);
  expect(matches(undefined, labels)).toBe(false);
  expect(parseFields("metadata.name=x,metadata.namespace!=b")(map("x"))).toBe(true);
});
