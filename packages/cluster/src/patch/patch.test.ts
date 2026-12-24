import { expect, test } from "vite-plus/test";
import { jsonPatch } from "./json";
import { mergePatch, strategicPatch } from "./merge";

const deployment = () => ({
  spec: {
    template: {
      spec: {
        containers: [
          {
            name: "a",
            image: "a:1",
            env: [{ name: "X", value: "1" }],
            ports: [{ containerPort: 80 }],
          },
          { name: "b", image: "b:1" },
        ],
        tolerations: [{ key: "x" }],
      },
    },
  },
});

test("strategic merge: lists by their key", () => {
  const { spec } = strategicPatch(deployment(), {
    spec: {
      template: {
        spec: {
          $setElementOrder: undefined,
          "$setElementOrder/containers": [{ name: "b" }, { name: "a" }],
          containers: [
            {
              name: "a",
              image: "a:2",
              env: [
                { name: "Y", value: "2" },
                { name: "X", $patch: "delete" },
              ],
            },
          ],
          tolerations: [{ key: "y" }],
        },
      },
    },
  }).spec.template;
  expect(spec.containers).toEqual([
    { name: "b", image: "b:1" },
    { name: "a", image: "a:2", env: [{ name: "Y", value: "2" }], ports: [{ containerPort: 80 }] },
  ]);
  // Without a merge key a list is replaced.
  expect(spec.tolerations).toEqual([{ key: "y" }]);
});

test("strategic merge: replace, retain, sets", () => {
  expect(strategicPatch({ a: { b: 1, c: 2 } }, { a: { $patch: "replace", d: 3 } })).toEqual({
    a: { d: 3 },
  });
  expect(
    strategicPatch({ s: { type: "R", r: {} } }, { s: { $retainKeys: ["type"], type: "X" } }),
  ).toEqual({ s: { type: "X" } });
  expect(
    strategicPatch({ finalizers: ["a", "b"] }, { "$deleteFromPrimitiveList/finalizers": ["a"] }),
  ).toEqual({ finalizers: ["b"] });
});

test("JSON merge patch and JSON patch", () => {
  expect(mergePatch({ a: 1, l: [1, 2] }, { a: null, l: [3] })).toEqual({ l: [3] });
  const patched = jsonPatch({ a: { "x/y": 1 }, l: [1, 2] }, [
    { op: "test", path: "/a/x~1y", value: 1 },
    { op: "replace", path: "/a/x~1y", value: 2 },
    { op: "add", path: "/l/-", value: 3 },
    { op: "remove", path: "/l/0" },
  ]);
  expect(patched).toEqual({ a: { "x/y": 2 }, l: [2, 3] });
  expect(() => jsonPatch({}, [{ op: "remove", path: "/a" }])).toThrow("missing value");
});
