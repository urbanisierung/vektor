import { describe, expect, it } from "vite-plus/test";
import { advance, createWeather, SKIES, turnTo, windAt } from "./weather";

const at = (query: string) => createWeather(new URLSearchParams(query));
const degrees = (v: number) => (v * 180) / Math.PI;
const height = (query: string) => degrees(Math.asin(at(query).sun[1]));
const bearing = ([x, , z]: readonly number[]) => (degrees(Math.atan2(x!, -z!)) + 360) % 360;

describe("the sun over New York", () => {
  it("stands as high at noon as the almanac says", () => {
    expect(height("hour=12.96&day=172")).toBeCloseTo(72.7, 0);
    expect(height("hour=11.93&day=355")).toBeCloseTo(25.8, 0);
  });
  it("is in the south at noon and in the west in the evening", () => {
    expect(Math.abs(bearing(at("hour=12.73&day=280").sun) - 180)).toBeLessThan(2);
    expect(Math.abs(bearing(at("hour=18.5&day=280").sun) - 263)).toBeLessThan(3);
  });
  it("sets at the right minute, with and without summer time", () => {
    // Its upper edge, lifted by the air, sets with the middle at -0.83 degrees.
    expect(Math.abs(height("hour=20.51&day=172") + 0.83)).toBeLessThan(0.6);
    expect(Math.abs(height("hour=16.53&day=355") + 0.83)).toBeLessThan(0.6);
  });
});

describe("the moon", () => {
  it("is full on 26 September 2026 and new on 11 September", () => {
    expect(at("day=269&hour=12.8").moonlit).toBeGreaterThan(0.99);
    expect(at("day=254&hour=0").moonlit).toBeLessThan(0.02);
  });
  it("stands opposite the sun when it is full", () => {
    const { sun, moon } = at("day=269&hour=12.8");
    expect(sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2]).toBeLessThan(-0.98);
  });
});

describe("weather", () => {
  it("starts settled in the sky that is asked for", () => {
    expect(at("sky=rain").rain).toBe(SKIES.rain.rain);
    expect(at("sky=rain").wetness).toBe(1);
    expect(at("sky=snow").lying).toBeGreaterThan(0.5);
    expect(at("sky=nonsense").sky).toBe("scattered");
  });
  it("keeps what the address asks for until the sky turns", () => {
    const weather = at("sky=overcast&base=200");
    advance(weather, 60);
    expect(weather.base).toBe(200);
  });
  it("changes smoothly and arrives", () => {
    const weather = at("sky=clear");
    turnTo(weather, "rain");
    advance(weather, 1 / 60);
    expect(weather.rain).toBeLessThan(0.02);
    for (let i = 0; i < 60 * 240; i++) advance(weather, 1 / 60);
    expect(weather.rain).toBeCloseTo(SKIES.rain.rain, 2);
    expect(weather.wetness).toBeGreaterThan(0.95);
  });
  it("dries slower than the rain stops", () => {
    const weather = at("sky=rain");
    turnTo(weather, "clear");
    for (let i = 0; i < 60 * 40; i++) advance(weather, 1 / 60);
    expect(weather.rain).toBeLessThan(0.1);
    expect(weather.wetness).toBeGreaterThan(0.5);
  });
  it("lets time stand or run, over midnight into the next day", () => {
    const weather = at("hour=23.9&day=365");
    advance(weather, 10);
    expect(weather.hour).toBeCloseTo(23.9);
    weather.pace = 60;
    for (let i = 0; i < 600; i++) advance(weather, 1);
    expect(weather.day).toBe(1);
    expect(weather.hour).toBeCloseTo(9.9, 5);
  });
  it("lights the lamps around sunset", () => {
    expect(at("hour=15&day=280").lamps).toBe(0);
    expect(at("hour=18.65&day=280").lamps).toBeGreaterThan(0);
    expect(at("hour=20&day=280").lamps).toBe(1);
  });
  it("blows harder the higher one flies", () => {
    const weather = at("sky=overcast");
    const low = windAt(weather, 10, [0, 0]);
    const high = windAt(weather, 1500, [0, 0]);
    expect(Math.hypot(...high)).toBeGreaterThan(Math.hypot(...low) * 1.5);
  });
});
