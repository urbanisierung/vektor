/** The country around the bay: granite and grey plaster, steep roofs of slate. */
import { type Quarter, rgb, tiled } from "./tiled";

const PLASTER = [0xd8d0c0, 0xcdc4b2, 0xe2dccf, 0xc6bba8, 0xbfb29c].map(rgb);
const SLATE = [0x4a4f58, 0x565b63, 0x3f444c, 0x5d6168, 0x484c52].map(rgb);
const GRANITE = [0xa89a84, 0x9c8e78, 0xb5a894, 0x938570].map(rgb);
const ROWS: readonly Quarter[] = [
  [-3600, -8450, 800], // Granville
  [14_050, 8300, 700], // Avranches
];

export const dress = tiled({
  plaster: PLASTER,
  tiles: SLATE,
  stone: GRANITE,
  rows: ROWS,
  old: [],
  steep: 1.4,
  ashlar: 0.7,
  // Walls of rough granite look like dark brick from the air.
  brick: { share: 0.45, colours: [0x8f8270, 0xa09280, 0x857866, 0xab9d88].map(rgb) },
});
