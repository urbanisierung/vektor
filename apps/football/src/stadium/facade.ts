/** The outside: what one sees on the way in and from the air. Each of the four plans has an outside of its own. */
import { steel, type Kit, line } from "./kit";
import type { Ground } from "./ground";
import type { Home } from "./homes";
import { bowl } from "./facade/bowl";
import { canopy } from "./facade/canopy";
import { harbour } from "./facade/harbour";
import { paving } from "./facade/paving";
import { tight } from "./facade/tight";
import { band, CAST, type Side, sideOfStand, Yard } from "./facade/yard";
import { rail } from "./stands";

const BUILD = { bowl, tight, canopy, harbour };

/** The inner side over the last row, the coping and the rail on it. */
function coping(yard: Yard, side: Side): void {
  const { home, lean } = yard;
  const { front, back, top } = side;
  const d = back - 0.4;
  band(yard, side, steel(home.steel), [d - 0.02, top], [d - 0.02, top - 1.6]);
  band(yard, side, CAST, [d - 0.02, top], [back + 0.25, top]);
  band(yard, side, CAST, [back + 0.25, top], [back + 0.25, top - 0.5]);
  band(yard, side, CAST, [back + 0.25, top - 0.5], [back, top - 0.5]);
  rail(yard.of(line(home.steel)), front, 0, front.length, back + 0.1, top, 0.9, 3, lean);
}

export function buildFacade(kit: Kit, ground: Ground, home: Home): void {
  const yard = new Yard(kit, ground, home);
  const sides = ground.stands.map(sideOfStand);
  for (const side of sides) coping(yard, side);
  BUILD[ground.kind](yard, sides);
  paving(yard, sides);
  yard.done();
}
