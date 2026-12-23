/** Where the props of the machine rooms on the ground floor are, by their id. */
import { floor, on, type Rule, stuck, wall } from "./rules";

export const MACHINE_ROOMS: Readonly<Record<string, readonly Rule[]>> = {
  // Nodes: the short ends of the racks are free below and above their names.
  "nodes-node-5-receipt": [stuck("node-5", "back", 0.75, 0.9)],
  "nodes-cattle": [wall("north", -23.5)],
  "nodes-node-5-spill": [stuck("node-5", "front", -0.5, 0.85, { give: 0.2 })],
  "nodes-cable": [wall("east", -11.4, 1.6)],
  "nodes-someone-else": [stuck("node-4", "front", 0.6, 0.95)],
  "nodes-penguin": [stuck("node-1", "top", 0.4, -1.35, { turn: 10 })],
  "ada-gpt-article": [on("bench", -0.2, 0, { turn: 12 })],
  "ada-seat-taken": [stuck("node-2", "front", 0.75, 0.95)],
  "ada-gpt-pod": [stuck("node-3", "back", -0.4, 0.8, { give: 0.2, turn: 0 })],
  "friday-reaper": [wall("north", -18.5)],
  "friday-alive-sticker": [stuck("node-2", "front", -0.7, 0.95)],
  "key-book": [stuck("control-1", "front", 0.6, 0.9)],
  "good-night-tag": [stuck("node-4", "front", -0.7, 0.98)],
  "good-night-tags": [stuck("node-1", "front", -0.6, 0.98)],
  scarf: [on("bench-2", 0, 0, { turn: 6 })],
  "towel-rules": [wall("south", -18.2, 1.6)],
  towel: [stuck("node-3", "front", 0, 0.62, { turn: 0, give: 0.2 })],
  "td-reserved": [stuck("node-3", "front", 0.7, 0.9)],
  "td-org-chart": [floor(-21, -14, 0, { give: 1 })],
};
