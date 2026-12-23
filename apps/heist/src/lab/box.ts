import type { Kit, Part } from "../art/kit";
export function build(kit: Kit): Part {
  kit.mesh(kit.materials.gold, 0).box([0, 1, 0], [0.3, 0.3, 0.3], 0.05);
  return { update() {} };
}
