import { playPack } from "../playing";
import { FULL_DISK } from "./full-disk";

// One file each, so that they run side by side.
playPack({ author: "ada", incidents: [FULL_DISK] });
