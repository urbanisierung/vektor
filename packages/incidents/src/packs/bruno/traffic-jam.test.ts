import { playPack } from "../playing";
import { TRAFFIC_JAM } from "./traffic-jam";

// One file each, so that they run side by side.
playPack({ author: "bruno", incidents: [TRAFFIC_JAM] });
