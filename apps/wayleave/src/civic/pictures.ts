/** Small pictures of all that can be placed, for menus: one image, eight to a row in the order of `ITEMS`. Made by `tool/pictures.py` from stills. */
import sheet from "./pictures.webp";

const [COLUMNS, ROWS] = [8, 5];

/** Style for an element of 16 by 10 that shows the item. */
export const pictureOf = (item: number): Readonly<Record<string, string>> => ({
  backgroundImage: `url(${sheet})`,
  backgroundSize: `${COLUMNS * 100}% ${ROWS * 100}%`,
  backgroundPosition: `${((item % COLUMNS) / (COLUMNS - 1)) * 100}% ${(Math.floor(item / COLUMNS) / (ROWS - 1)) * 100}%`,
});
