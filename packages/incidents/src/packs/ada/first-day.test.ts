import { playPack } from "../playing";
import { FIRST_DAY } from "./first-day";

// One file each, so that they run side by side.
playPack({ author: "ada", incidents: [FIRST_DAY] });
