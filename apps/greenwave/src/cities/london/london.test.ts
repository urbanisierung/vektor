import { describe, expect, it } from "vite-plus/test";
import places from "../../../../../packages/cities/places/london.json";
import file from "../../../data/london.json";
import { readCourse, SPACING } from "../../course/course";
import { decks } from "./deck";
import { MODELS } from "./models";
import { crown } from "./models/westminster-bridge";
import { PLANES } from "./trees";

const course = readCourse(file);

describe("London", () => {
  it("has a model for every mark of the map, and none without", () => {
    const marks = MODELS.flatMap((m) => m.marks ?? []).toSorted((a, b) => a - b);
    expect(marks).toEqual(places.landmarks.map((l) => l.id).toSorted((a, b) => a - b));
  });

  it("lays Westminster Bridge under the wheels", () => {
    const bridge = MODELS.find((m) => m.id === "westminster-bridge")!;
    let seen = 0;
    for (const p of course.points) {
      const x = p.x - bridge.at[0];
      if (!p.deck || Math.hypot(x, p.z - bridge.at[2]) > 110) continue;
      seen++;
      // Never inside the model's own road, never hovering high above it.
      expect(p.y - crown(x)).toBeGreaterThan(-0.3);
      expect(p.y - crown(x)).toBeLessThan(1.4);
    }
    expect(seen).toBeGreaterThan(40);
  });

  it("covers what the course climbs above the ground", () => {
    const list = decks(course, () => 5);
    expect(list.length).toBeGreaterThan(1);
    list.forEach(({ from, to }, i) => {
      expect(to).toBeGreaterThan(from);
      if (i) expect(from).toBeGreaterThan(list[i - 1]!.to);
      // No further than it is in the air.
      for (const s of [from, to]) expect(course.points[s / SPACING]!.y).toBeGreaterThan(5);
    });
  });

  it("grows bare trees with few triangles", () => {
    const [, near, far] = PLANES.grow!(0).levels.map((l) => (l.wood?.indices.length ?? 0) / 3);
    expect(near).toBeLessThan(3200);
    expect(far).toBeLessThan(near! / 2);
  });
});
