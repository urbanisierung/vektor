import { playPack } from "../playing";
import { ZERO_TRUST } from "./zero-trust";

// One file each, so that they run side by side.
playPack({ author: "ada", incidents: [ZERO_TRUST] });
