/** Everything one sees of a level. */
import type { Engine } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import { type Event, S, type World } from "../core/world";
import { Kit } from "../look/kit";
import { createFoes } from "./foes";
import { garden } from "./garden";
import { createKettle, type Kettle } from "./kettle";
import { cellar } from "./cellar";
import { roof } from "./roof";
import { glass } from "./glass";
import { clock } from "./clock";
import { harbour } from "./harbour";
import { frost } from "./frost";
import { train } from "./train";
import { createThings } from "./things";
import type { Theme } from "./types";

const THEMES: Readonly<Record<World["level"]["id"], Theme>> = {
  garden,
  cellar,
  roof,
  glass,
  clock,
  harbour,
  frost,
  train,
};

export interface Scene {
  readonly kettle: Kettle;
  show(event: Event): void;
  /** `x`, `y`: the kettle in the picture; `cx`, `cy`: the middle of the picture. */
  update(dt: number, time: number, x: number, y: number, cx: number, cy: number): void;
}

export async function createScene(engine: Engine, world: World, texels?: number): Promise<Scene> {
  const { level } = world;
  const kit = new Kit(engine, level.id, texels);
  const theme = THEMES[level.id];
  const backdrop = await inTurn(() => theme.build(kit, level));
  await breathe();
  const carriers = level.movers.map((m) => kit.mover(theme.carrier(kit, m)));
  const things = await inTurn(() => createThings(kit, world, theme.parts));
  const foes = await inTurn(() => createFoes(kit, world));
  const kettle = await inTurn(() => createKettle(kit, world));
  await kit.stuff.ready;
  return {
    kettle,
    show(event) {
      things.show(event);
      foes.show(event);
      kettle.show(event);
    },
    update(dt, time, x, y, cx, cy) {
      backdrop.update(dt, time, cx, cy);
      level.movers.forEach((_, i) => {
        const tick = world.state[S.tick]!;
        kit.put(carriers[i]!, world.moverX(i, tick), world.moverY(i, tick), 0);
      });
      things.update(dt, time);
      foes.update(dt, time);
      kettle.update(dt, time, x, y);
      kit.flush();
    },
  };
}
