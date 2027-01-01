import { expect, test } from "vite-plus/test";
import { PLACES } from "../places";
import { colourOf, northUp, plotted, skyColours } from "./drawings";
import { ROUTES } from "./route";

test("north is up, east is right, and all of it is on the picture", () => {
  const stops = ROUTES.flatMap((way) => way.stages).map(
    ({ clock }) => [clock.latitude, clock.longitude] as const,
  );
  const point = northUp(stops, 480, 270, 30);
  for (const stop of stops) {
    const [x, y] = point(stop);
    expect(x).toBeGreaterThan(29.9);
    expect(x).toBeLessThan(450.1);
    expect(y).toBeGreaterThan(29.9);
    expect(y).toBeLessThan(240.1);
  }
  const [a, b] = [point([49, 8]), point([45, 12])];
  expect(a[0]).toBeLessThan(b[0]);
  expect(a[1]).toBeLessThan(b[1]);
});

test("every place has something to draw", () => {
  for (const place of PLACES) {
    const spots = plotted(place.labels, 520, 180);
    expect(place.outline || spots.length > 2, place.id).toBeTruthy();
    for (const { x, y } of spots) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(520);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(180);
    }
  }
});

const light = (hour: number): number =>
  skyColours(hour)[1]
    .match(/\d+/g)!
    .reduce((sum, v) => sum + Number(v), 0);
test("the sky has a colour at every hour, dark at night, light at noon", () => {
  for (let hour = 0; hour < 24; hour += 0.25) expect(light(hour)).toBeGreaterThan(0);
  expect(light(12)).toBeGreaterThan(light(23) * 3);
});

test("neighbouring ways differ in colour", () => {
  ROUTES.forEach((_, i) => i > 0 && expect(colourOf(i)).not.toBe(colourOf(i - 1)));
});
