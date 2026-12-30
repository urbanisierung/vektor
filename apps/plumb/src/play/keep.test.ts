import { expect, it } from "vite-plus/test";
import { clock, finish, parse } from "./keep";

it("takes over only what fits", () => {
  expect(parse("nonsense")).toEqual({ sound: 0.8, music: 0.6, best: 0 });
  expect(parse('{"sound":0.2,"music":7,"best":"fast"}')).toEqual({ sound: 0.2, music: 0.6, best: 0 }); // prettier-ignore
});
it("keeps the shortest time", () => {
  const kept = parse(null);
  expect(finish(kept, 90)).toBe(false);
  expect(finish(kept, 70)).toBe(true);
  expect(finish(kept, 80)).toBe(false);
  expect(clock(kept.best)).toBe("1:10");
});
