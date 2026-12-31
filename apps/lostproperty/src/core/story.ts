/** The whole story, read once. */
import bank from "./story/bank.txt?raw";
import cab from "./story/cab.txt?raw";
import corridor from "./story/corridor.txt?raw";
import far from "./story/far.txt?raw";
import forgood from "./story/forgood.txt?raw";
import garden from "./story/garden.txt?raw";
import hints from "./story/hints.txt?raw";
import lobby from "./story/lobby.txt?raw";
import notes from "./story/notes.txt?raw";
import office from "./story/office.txt?raw";
import opera from "./story/opera.txt?raw";
import platform from "./story/platform.txt?raw";
import pools from "./story/pools.txt?raw";
import room31 from "./story/room31.txt?raw";
import shelves from "./story/shelves.txt?raw";
import sleeper from "./story/sleeper.txt?raw";
import square from "./story/square.txt?raw";
import things from "./story/things.txt?raw";
import tomorrow from "./story/tomorrow.txt?raw";
import tower from "./story/tower.txt?raw";
import waiting from "./story/waiting.txt?raw";
import { parse } from "./parse";

export const STORY = parse({ office, shelves, platform, waiting, square, bank, tower, opera, lobby, garden, corridor, room31, sleeper, cab, forgood, far, tomorrow, things, notes, hints, pools }); // prettier-ignore
/** The scenes in the order in which one comes to them. */
export const SCENES = ["office", "shelves", "platform", "waiting", "square", "bank", "tower", "opera", "lobby", "garden", "corridor", "room31", "sleeper", "cab", "forgood", "far", "tomorrow"] as const; // prettier-ignore
export type SceneId = (typeof SCENES)[number];
