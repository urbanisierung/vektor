import { expect, test } from "vite-plus/test";
import { createCuts } from "./cuts";

const scene = () => {
  const camera = { position: new Float32Array([0, 300, 0]) };
  const weather = { hour: 12, cover: 0.3, fog: 0 };
  const lens = { cut: false };
  const cuts = createCuts({ camera, lens }, weather);
  const frame = (): boolean => {
    lens.cut = false;
    cuts.update();
    return lens.cut;
  };
  frame();
  return { camera, weather, frame };
};

test("a flight is no cut, the fastest neither", () => {
  const { camera, weather, frame } = scene();
  for (let i = 0; i < 50; i++) {
    camera.position[0]! += 12;
    weather.hour += 0.0005;
    weather.cover += 0.001;
    expect(frame()).toBe(false);
  }
});

test("another place, hour or sky at once is a cut, for one frame", () => {
  const { camera, weather, frame } = scene();
  camera.position[2] = 4000;
  expect([frame(), frame()]).toEqual([true, false]);
  weather.hour = 18;
  expect([frame(), frame()]).toEqual([true, false]);
  weather.cover = 0.8;
  expect([frame(), frame()]).toEqual([true, false]);
  weather.fog = 0.5;
  expect([frame(), frame()]).toEqual([true, false]);
});

test("midnight is none", () => {
  const { weather, frame } = scene();
  weather.hour = 23.999;
  frame();
  weather.hour = 0.001;
  expect(frame()).toBe(false);
});
