/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-1764, 474], // The Mall
    [-1303, 182], // The Mall
    [-1155, 77], // Admiralty Arch
    [-992, 391], // Whitehall
    [-976, 718], // Parliament Square
    [-611, 742], // Westminster Bridge
    [-247, 457], // York Road
    [283, 59], // Stamford Street
    [1111, 291], // Southwark Street
    [1624, 132], // London Bridge station
    [2005, 390], // Tooley Street
    [2469, 357], // Tower Bridge
    [2651, -232], // Tower Hill
    [2050, -290], // Great Tower Street
    [1757, -378], // Eastcheap
    [1277, -547], // Cannon Street
    [879, -494], // St Paul's
    [548, -454], // Blackfriars
    [-15, -398], // Victoria Embankment
    [-727, 92], // Charing Cross
    [-827, 689], // Westminster
  ],
  // Where the leaves of Tower Bridge meet the towers.
  links: [
    [
      [2556, 178],
      [2552, 187],
    ],
    [
      [2524, 254],
      [2520, 263],
    ],
  ],
  centred: true,
  axes: [
    // Through the middle of Admiralty Arch, over Westminster Bridge, and between the towers of Tower Bridge.
    [
      [-1183.6, 103.9],
      [-1115.8, 59.8],
    ],
    [
      [-835, 728.9],
      [-525, 744.5],
    ],
    [
      [2475.3, 369.6],
      [2601.4, 71.1],
    ],
  ],
  passages: [],
};
