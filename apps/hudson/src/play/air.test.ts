import { expect, test, vi } from "vite-plus/test";
import { createWeather } from "../weather";
import { createAir } from "./air";

test("wind and hour are said now and then, everything on say", () => {
  const pilot = { wind: vi.fn(), hour: vi.fn(), real: vi.fn() };
  const weather = createWeather(new URLSearchParams("hour=13&sky=clear"));
  let real = false;
  const air = createAir(pilot, weather, () => real);
  air.say();
  expect(pilot.real).toHaveBeenLastCalledWith(false);
  expect(pilot.hour).toHaveBeenLastCalledWith(13);
  const [x, z, gusts, thermals] = pilot.wind.mock.calls[0]! as number[];
  expect(Math.hypot(x!, z!)).toBeGreaterThan(3);
  expect(gusts).toBeGreaterThan(0);
  expect(thermals).toBeGreaterThan(0);
  expect(thermals).toBeLessThan(0.4);
  for (let i = 0; i < 6; i++) air.update(0.1);
  expect(pilot.wind).toHaveBeenCalledTimes(2);
  real = true;
  air.say();
  expect(pilot.real).toHaveBeenLastCalledWith(true);
});

test("no thermals at night", () => {
  const pilot = { wind: vi.fn(), hour: vi.fn(), real: vi.fn() };
  createAir(pilot, createWeather(new URLSearchParams("hour=1")), () => false).say();
  expect(pilot.wind.mock.calls[0]![3]).toBe(0);
});
