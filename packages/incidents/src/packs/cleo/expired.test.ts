import { playPack } from "../playing";
import { EXPIRED } from "./expired";

// One file each, so that they run side by side.
playPack({ author: "cleo", incidents: [EXPIRED] });
