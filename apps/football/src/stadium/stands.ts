import type { Ground } from "./ground";
import type { Home } from "./homes";
import { concrete, Kit, type Piece } from "./kit";

export function buildStands(ground: Ground, _home: Home, lean: boolean): Piece[] {
  const kit = new Kit(lean);
  void ground;
  kit.of(concrete([0.45, 0.44, 0.42])).box([0, 1, -45], [100, 2, 1]);
  return kit.pieces();
}
