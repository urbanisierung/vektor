import { expect, test, vi } from "vite-plus/test";
import { createWeather } from "../weather";
import { airOf, AIRS, airText, createAir } from "./air";

const ears = () => ({ wind: vi.fn(), hour: vi.fn(), real: vi.fn(), clouds: vi.fn() });
const sky = (says: string) => createWeather(new URLSearchParams(says));

test("wind and hour are said now and then, everything on say", () => {
  const pilot = ears();
  let real = false;
  const air = createAir(pilot, sky("hour=13&sky=clear"), () => real);
  air.say();
  expect(pilot.real).toHaveBeenLastCalledWith(false);
  expect(pilot.hour).toHaveBeenLastCalledWith(13);
  const [x, z, gusts, thermals] = pilot.wind.mock.calls[0]! as number[];
  expect(Math.hypot(x!, z!)).toBeGreaterThan(3);
  expect(gusts).toBeGreaterThan(0);
  expect(thermals).toBeGreaterThan(0.4);
  expect(thermals).toBeLessThan(1);
  for (let i = 0; i < 6; i++) air.update(0.1);
  expect(pilot.wind).toHaveBeenCalledTimes(2);
  real = true;
  air.say();
  expect(pilot.real).toHaveBeenLastCalledWith(true);
});

test("no thermals at night", () => {
  const pilot = ears();
  createAir(pilot, sky("hour=1"), () => false).say();
  expect(pilot.wind.mock.calls[0]![3]).toBe(0);
});

test("the pilot's share of the wind holds for all of it", () => {
  const weather = sky("hour=13&sky=rain");
  const said = (share: number) => {
    const pilot = ears();
    createAir(
      pilot,
      weather,
      () => false,
      () => share,
    ).say();
    expect(pilot.clouds).toHaveBeenCalledWith(620, 1700, 0.96);
    return pilot.wind.mock.calls[0]! as number[];
  };
  expect(said(0).map(Math.abs)).toEqual([0, 0, 0, 0]);
  const [gentle, all, rough] = [said(0.4), said(1), said(1.4)];
  expect(gentle[0]! / all[0]!).toBeCloseTo(0.4);
  expect(rough[2]).toBeGreaterThan(all[2]!);
  expect(rough[2]).toBeLessThanOrEqual(1);
});

test("the wind is told in words", () => {
  const weather = sky("hour=13&sky=overcast");
  expect(airText(weather, 0, "aviation")).toBe("The air stands still.");
  // From 80 degrees at the ground, a little more to the right above.
  expect(airText(weather, 1, "aviation")).toMatch(/^Wind 2\d kt from the east, bumpy\.$/);
  expect(airText(weather, 0.4, "metric")).toMatch(/km\/h from the east, light bumps\.$/);
  expect(airOf(0.5)).toBe(AIRS[1]);
});

test("a lesson has its own wind, whatever the pilot likes, and no bumps besides", () => {
  const pilot = ears();
  let taught = true;
  const air = createAir(
    pilot,
    sky("hour=13&sky=rain"),
    () => false,
    () => 1.4,
    (out) => {
      if (!taught) return null;
      [out[0], out[1]] = [3, -4];
      return 0.2;
    },
  );
  air.say();
  expect(pilot.wind).toHaveBeenLastCalledWith(3, -4, 0.2, 0);
  expect(pilot.clouds.mock.lastCall![2]).toBe(0);
  taught = false;
  air.say();
  expect(pilot.wind.mock.lastCall![3]).toBeGreaterThan(0);
  expect(pilot.clouds.mock.lastCall![2]).toBe(0.96);
});
