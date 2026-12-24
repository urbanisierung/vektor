/** Where the props of the machine rooms on the ground floor are, by their id. */
import { at, floor, on, press, type Rule, stuck, wall } from "./rules";

export const MACHINE_ROOMS: Readonly<Record<string, readonly Rule[]>> = {
  // Nodes: the short ends of the racks are free below and above their names.
  "nodes-node-5-receipt": [stuck("node-5", "back", 0.75, 0.9)],
  "nodes-cattle": [wall("south", -22.1, 1.65, { scale: 1.2 })],
  "nodes-node-5-spill": [stuck("node-5", "front", -0.5, 0.85, { give: 0.2 })],
  "nodes-cable": [wall("east", -11.4, 1.6)],
  "nodes-someone-else": [stuck("node-4", "front", 0.6, 0.95)],
  "nodes-penguin": [stuck("node-1", "top", 0.4, -1.35, { turn: 10 })],
  "ada-gpt-article": [at("table1", -0.2, 0.06, { turn: 12, give: 0.3 })],
  "ada-seat-taken": [stuck("node-2", "front", 0.75, 0.95)],
  "ada-gpt-pod": [stuck("node-3", "back", -0.4, 0.8, { give: 0.2, turn: 0 })],
  "friday-reaper": [press([-13.2, 1.65, -13.2], -90)],
  "friday-alive-sticker": [stuck("node-2", "front", -0.7, 0.95)],
  "key-book": [stuck("control-1", "front", 0.6, 0.9)],
  "good-night-tag": [stuck("node-4", "front", -0.7, 0.98)],
  "good-night-tags": [stuck("node-1", "front", -0.6, 0.98)],
  scarf: [on("bench", 0.1, -0.05, { turn: 2 })],
  "towel-rules": [wall("south", -18.2, 1.6)],
  towel: [stuck("node-3", "front", 0, 0.62, { turn: 0, give: 0.2 })],
  "td-reserved": [stuck("node-3", "front", 0.7, 0.9)],
  "td-org-chart": [floor(-21, -14, 0, { give: 1 })],
};
