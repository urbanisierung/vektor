/** What Cinque Terre is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Monterosso_al_Mare
  {
    id: "monterosso",
    name: "Monterosso",
    kind: "place",
    x: -11603,
    z: -6290,
    height: 45,
    view: [-11500, 220, -5750],
    text: "The only one of the five with a proper beach, and so the one with the deck chairs. The giant at its western end held up a dance floor in the shape of a shell, until war and the sea took his arms.",
  },
  // https://en.wikipedia.org/wiki/Vernazza
  {
    id: "vernazza",
    name: "Vernazza",
    kind: "place",
    x: -9400,
    z: -4990,
    height: 45,
    view: [-9700, 180, -4700],
    text: "Its harbour is the only natural one of the five, and Genoa took a keen interest in it. The piazza doubles as the parking space for the boats.",
  },
  // https://en.wikipedia.org/wiki/Corniglia
  {
    id: "corniglia",
    name: "Corniglia",
    kind: "place",
    x: -7300,
    z: -3300,
    height: 110,
    view: [-7500, 230, -2850],
    text: "The one village of the five without a harbour, being some way above the water. From the station one climbs a stair of 33 flights and 382 steps.",
  },
  // https://en.wikipedia.org/wiki/Manarola
  {
    id: "manarola",
    name: "Manarola",
    kind: "place",
    x: -5810,
    z: -1820,
    height: 45,
    view: [-6150, 180, -1600],
    text: "Having no beach, the village keeps its boats in the main street. The vineyards above are held by walls of dry stone, laid without any mortar.",
  },
  // https://en.wikipedia.org/wiki/Riomaggiore
  {
    id: "riomaggiore",
    name: "Riomaggiore",
    kind: "place",
    x: -4990,
    z: -1020,
    height: 55,
    view: [-5330, 190, -800],
    text: "The stream that gave the village its name now runs under the main street. The houses grew upwards because there was no room to grow sideways.",
  },
  // https://en.wikipedia.org/wiki/Porto_Venere
  {
    id: "portovenere",
    name: "Portovenere",
    kind: "place",
    x: 2718,
    z: 4331,
    height: 75,
    view: [3060, 200, 4420],
    text: "The houses along the quay stand wall to wall and served as the town's own fortification. The Genoese castle above took some five hundred years to reach its present shape.",
  },
  // https://en.wikipedia.org/wiki/Porto_Venere
  {
    id: "san-pietro",
    name: "San Pietro",
    kind: "place",
    x: 2587,
    z: 4635,
    height: 40,
    view: [2380, 110, 4800],
    text: "The church stands where a temple to Venus is said to have been, which gave the town its name. The striped part was added in the thirteenth century, in the colours of Genoa.",
  },
  // https://en.wikipedia.org/wiki/Tino_(island)
  {
    id: "tino",
    name: "Tino",
    kind: "island",
    x: 4078,
    z: 6996,
    height: 125,
    view: [3650, 260, 7450],
    text: "The island belongs to the navy and is open to visitors only a few days a year. Its hermit saint is said to have warned sailors with a fire on the summit, where the lighthouse now does the job.",
  },
  // https://en.wikipedia.org/wiki/Lerici
  {
    id: "lerici",
    name: "Lerici",
    kind: "place",
    x: 8875,
    z: 1555,
    height: 65,
    view: [8600, 200, 1850],
    text: "Pisa built the castle, Genoa took it and enlarged it, as neighbours will. Shelley lived across the bay in 1822 and did not return from his last sail.",
  },
  // https://en.wikipedia.org/wiki/La_Spezia
  {
    id: "la-spezia",
    name: "La Spezia",
    kind: "place",
    x: 2735,
    z: -250,
    height: 55,
    view: [3500, 320, 500],
    text: "The gulf has been the home of an Italian navy since the 1860s. The long breakwater across it keeps out both waves and visitors.",
  },
  // https://en.wikipedia.org/wiki/Carrara_marble
  {
    id: "carrara",
    name: "Carrara",
    kind: "place",
    x: 18949,
    z: 1222,
    height: 900,
    view: [14000, 900, 3000],
    text: "What looks like snow on these mountains in August is white stone. Michelangelo came here in person to choose his blocks.",
  },
  // https://en.wikipedia.org/wiki/Palmaria
  {
    id: "palmaria",
    name: "Palmaria",
    kind: "island",
    x: 3438,
    z: 5441,
    height: 190,
    view: [2700, 400, 6100],
    text: "The largest island of Liguria is less than two square kilometres. One of its caves held bones of people from the Stone Age.",
  },
  // https://en.wikipedia.org/wiki/Punta_Mesco
  {
    id: "punta-mesco",
    name: "Punta Mesco",
    kind: "place",
    x: -13353,
    z: -4900,
    height: 320,
    view: [-13200, 500, -3900],
    text: "This headland closes the Cinque Terre to the west and was quarried for its sandstone. On top lie the remains of a hermitage that also served as a lighthouse.",
  },
];
