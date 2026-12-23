import { expect, test } from "vite-plus/test";
import { HOUSE } from "./surfaces";

test("each building surface has its size and its paint function", () => {
  expect(HOUSE.layers).toEqual({
    rubble: 2.4,
    plaster: 3,
    timber: 1.2,
    planks: 1.6,
    thatch: 1.8,
    slate: 2,
    floor: 2.5,
    iron: 0.5,
    wicker: 0.4,
    beech: 2,
    moss: 1,
  });
  for (const name of Object.keys(HOUSE.layers))
    expect(HOUSE.wgsl).toContain(`fn paint_${name}(uv: vec2f, px: f32) -> Surf`);
});
