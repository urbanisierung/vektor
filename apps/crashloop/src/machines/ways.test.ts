import { expect, test } from "vite-plus/test";
import { AREAS, DOORS, roomOf } from "../building/plan";
import { ALL_HOMES, homeOf, inRow } from "./places";
import { Pose } from "./stage";
import { FOOT, LINE, Lines, ROOT, route, stretches, wayTo } from "./ways";

const NAMESPACES = [
  "console",
  "loaf-grandma",
  "loaf-megacorp",
  "loaf-orbit",
  "loaf-new",
  "platform",
  "loaf-system",
  "argocd",
  "cert-manager",
  "monitoring",
  "kube-system",
  "legacy",
  "anything",
];
const all = NAMESPACES.flatMap((ns) => {
  const home = homeOf(ns);
  return home.rows.flatMap((row) =>
    [0.4, row.length - 0.4].map((along) => ({ ns, pose: inRow(home, row, along) })),
  );
});

test("every place can be reached, along the axes and only through walls above doors", () => {
  expect(new Set(NAMESPACES.map(homeOf)).size).toBe(ALL_HOMES.length - 1); // all but the desk's own
  for (const { ns, pose } of all) {
    const { points } = wayTo(ns, pose);
    expect(points[0]).toEqual(ROOT);
    expect(points.at(-1)).toEqual([pose.x, pose.y + FOOT, pose.z]);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      expect(a.filter((v, k) => Math.abs(v - b[k]!) > 1e-6)).toHaveLength(1);
      const parts = stretches(a, b);
      expect(parts.length).toBeGreaterThan(0);
      for (let k = 1; k < parts.length; k++) {
        const [p, q] = [parts[k - 1]!.b, parts[k]!.a];
        if (p[1] !== q[1]) continue; // through a floor
        const middle = p.map((v, n) => (v + q[n]!) / 2);
        const door = DOORS.find(
          (d) =>
            Math.hypot(d.at[0] - middle[0]!, d.at[2] - middle[2]!) < d.width / 2 &&
            Math.abs(d.at[1] + LINE - middle[1]!) < 1e-6,
        );
        expect(door, `${ns} ${middle}`).toBeDefined();
        expect(door!.height).toBeLessThan(LINE - 0.15);
      }
    }
  }
});

const at = (ns: string, row: number, along: number) => {
  const home = homeOf(ns);
  return wayTo(ns, inRow(home, home.rows[row]!, along)).points;
};

test("the way between two machines does not lead back to the desk", () => {
  // Neighbours in a row: up, over, down.
  const near = route(at("console", 0, 1), at("console", 0, 3));
  expect(near).toHaveLength(4);
  // The next row: along the trunk of the room only.
  const rows = route(at("console", 0, 1), at("console", 1, 1));
  expect(rows.map((p) => p[2])).toEqual([8.4, 8.4, 8.4, 12.6, 12.6, 12.6]);
  expect(rows.every((p) => p[0] >= 12)).toBe(true);
  // To another room: over the hall.
  const far = route(at("console", 0, 1), at("platform", 0, 1));
  expect(far).toContainEqual([1, LINE, 7]);
  expect(far).not.toContainEqual(ROOT);
  expect(route([ROOT], near)[0]).toEqual(ROOT);
});

test("tubes are cut at walls and shared between neighbours", () => {
  const parts = stretches([1, LINE, 7], [12, LINE, 7]);
  expect(parts.map((p) => p.room)).toEqual([roomOf("lobby"), roomOf("console")]);
  expect(parts[0]!.b[0]).toBe(AREAS[roomOf("lobby")]!.max[0]);
  const lines = new Lines();
  expect(lines.add("a", [0, 3, 0], [5, 3, 0])).toHaveLength(1);
  expect(lines.add("a", [0, 3, 0], [3, 3, 0])).toHaveLength(0);
  expect(lines.add("a", [0, 3, 0], [7, 3, 0])).toEqual([
    [
      [5, 3, 0],
      [7, 3, 0],
    ],
  ]);
  expect(lines.add("b", [0, 3, 0], [3, 3, 0])).toHaveLength(1);
  expect(wayTo("console", new Pose(20, 0, 8.4, Math.PI)).trunk).toBe(4);
});
