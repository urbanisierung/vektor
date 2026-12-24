import { expect, test } from "vite-plus/test";
import { includes, jsonPath } from "./json";
import { formatQuantity, quantity } from "./quantity";
import { human, iso, seconds } from "./time";

test("ages read as kubectl prints them", () => {
  const ages = [0, 119, 120, 599, 660, 10_800, 27_000, 172_800, 172_800 + 3600, 1987 * 86_400];
  expect(ages.map(human)).toEqual([
    "0s",
    "119s",
    "2m",
    "9m59s",
    "11m",
    "3h",
    "7h30m",
    "2d",
    "2d1h",
    "5y162d",
  ]);
  expect(seconds(iso(75))).toBe(75);
});

test("quantities", () => {
  expect(["250m", "128Mi", "1.5", "2e3", "1G"].map(quantity)).toEqual([
    0.25,
    2 ** 27,
    1.5,
    2000,
    1e9,
  ]);
  expect(quantity("much")).toBeNaN();
  expect(formatQuantity(0.25, "cpu")).toBe("250m");
  expect(formatQuantity(3 * 2 ** 30, "memory")).toBe("3Gi");
});

test("paths into objects, and one object within another", () => {
  const pod = { status: { conditions: [{ type: "Ready", status: "True" }], list: [{ a: 1 }] } };
  expect(jsonPath(pod, '.status.conditions[?(@.type=="Ready")].status')).toEqual(["True"]);
  expect(jsonPath(pod, ".status.list[0].a")).toEqual([1]);
  expect(includes(pod, { status: { list: [{}] } })).toBe(true);
  expect(includes(pod, { status: { list: [{ a: 2 }] } })).toBe(false);
});
