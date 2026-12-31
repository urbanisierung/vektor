import type { SceneId } from "../../core/story";
import type { Build } from "../stage";
import { corridor, garden, lobby, room31 } from "./hotel";
import { cab, far, forgood, sleeper } from "./line";
import { office } from "./office";
import { platform, station } from "./platform";
import { shelves } from "./shelves";
import { bank, opera, square, tower, waiting } from "./town";

export const BUILD: Readonly<Record<SceneId, Build>> = {
  office,
  shelves,
  platform,
  waiting,
  square,
  bank,
  tower,
  opera,
  lobby,
  garden,
  corridor,
  room31,
  sleeper,
  cab,
  forgood,
  far,
  tomorrow: (s) => station(s, true),
};
