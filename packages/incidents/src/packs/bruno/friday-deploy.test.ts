import { playPack } from "../playing";
import { FRIDAY_DEPLOY } from "./friday-deploy";

// One file each, so that they run side by side.
playPack({ author: "bruno", incidents: [FRIDAY_DEPLOY] });
