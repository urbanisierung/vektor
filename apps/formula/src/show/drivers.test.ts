import { bone } from "@vektor/people";
import { expect, test } from "vite-plus/test";
import { createDriver, GRIP, mouldDriver, ROLES, trophyAt } from "./drivers";

const FEET = [bone("footL"), bone("footR")];
const places = [0, 1, 2] as const;

test("the winner's hands hold the trophy's grips", () => {
  const driver = createDriver(0);
  const cup = new Float32Array(3);
  for (const t of [3.5, 4.1, 6, 8.5, 9.5]) {
    driver.update(t);
    trophyAt(t, cup);
    for (const s of [0, 1]) {
      const off = Math.hypot(
        driver.palms[s * 3]! - (cup[0]! + (s ? 1 : -1) * GRIP.across),
        driver.palms[s * 3 + 1]! - (cup[1]! + GRIP.up),
        driver.palms[s * 3 + 2]! - cup[2]!,
      );
      expect(off, `t ${t} hand ${s}`).toBeLessThan(0.03);
    }
  }
});

test("the trophy is over the helmet while it is held up", () => {
  const cup = new Float32Array(3);
  trophyAt(6, cup);
  expect(cup[1]).toBeGreaterThan(1.75);
  trophyAt(2, cup);
  expect(cup[1]).toBeCloseTo(0);
});

test("feet stay where they stand", () => {
  for (const place of places) {
    const driver = createDriver(place);
    driver.update(0);
    const at = FEET.map((f) => [...driver.at.subarray(f * 3, f * 3 + 3)]);
    for (let t = 0; t < 40; t += 0.37) {
      driver.update(t);
      FEET.forEach((f, i) => {
        for (let c = 0; c < 3; c++)
          expect(Math.abs(driver.at[f * 3 + c]! - at[i]![c]!)).toBeLessThan(0.02);
      });
    }
  }
});

test("any time gives numbers, and the same ones after a jump", () => {
  for (const place of places) {
    const driver = createDriver(place);
    for (let t = -1; t <= 60; t += 0.1) {
      driver.update(t);
      expect(driver.matrices.every(Number.isFinite), `t ${t}`).toBe(true);
    }
    driver.update(6);
    const first = driver.matrices.slice();
    driver.update(31);
    driver.update(6);
    expect(driver.matrices).toEqual(first);
  }
});

test("a driver is moulded whole, and what carries the picture is small enough for one", () => {
  const { skins, helmet, badges } = mouldDriver();
  for (const role of ROLES) {
    expect(skins[role].mesh.indices.length, role).toBeGreaterThan(0);
    expect(skins[role].mesh.vertices.every(Number.isFinite), role).toBe(true);
  }
  for (const mesh of [helmet, badges]) expect(mesh.indices.length / 3).toBeLessThanOrEqual(4096);
});

test("no mesh brings vertices that nothing uses", () => {
  for (const { mesh, joints } of Object.values(mouldDriver(0.62).skins)) {
    expect(new Set(mesh.indices).size).toBe(mesh.vertices.length / 8);
    expect(joints.length).toBe(mesh.vertices.length / 2);
  }
});
