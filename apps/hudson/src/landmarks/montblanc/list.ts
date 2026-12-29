/** What Mont Blanc is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Aiguille_du_Midi
  {
    id: "aiguille-du-midi",
    name: "Aiguille du Midi",
    kind: "tower",
    x: -976,
    z: 3465,
    height: 3842,
    view: [-1500, 3950, 2900],
    text: "A cable car climbs here from Chamonix, the second half in one span without a single pylon. The needle is named for noon, because seen from the town the sun stands above it at midday.",
  },
  // https://en.wikipedia.org/wiki/Aiguille_du_Dru
  {
    id: "les-drus",
    name: "Les Drus",
    kind: "place",
    x: 4337,
    z: -2532,
    height: 3754,
    view: [3300, 3600, -2100],
    text: "These two points of red granite stand a thousand metres above the glacier. Great slabs of the west face have fallen since 1950, and the fresh scar is paler than the rest.",
  },
  // https://en.wikipedia.org/wiki/Aiguille_Verte
  {
    id: "aiguille-verte",
    name: "Aiguille Verte",
    kind: "place",
    x: 5422,
    z: -2743,
    height: 4122,
    view: [4300, 4300, -3900],
    text: "The green needle is white for most of the year. It has no easy way up, and Edward Whymper first stood on it in 1865, a few weeks before the Matterhorn.",
  },
  // https://en.wikipedia.org/wiki/Dent_du_G%C3%A9ant
  {
    id: "dent-du-geant",
    name: "Dent du Géant",
    kind: "place",
    x: 4004,
    z: 5330,
    height: 4013,
    view: [3600, 4050, 5050],
    text: "The giant's tooth is a single crooked block of granite above a snowfield. An early suitor gave up and left a note that no fair means would ever get one to the top, and iron pegs did it in 1882.",
  },
  // https://en.wikipedia.org/wiki/Grandes_Jorasses
  {
    id: "grandes-jorasses",
    name: "Grandes Jorasses",
    kind: "place",
    x: 6824,
    z: 4564,
    height: 4208,
    view: [6100, 4250, 3200],
    text: "Six summits stand in a row on a ridge more than a kilometre long. The north face below them drops some 1,200 metres and was one of the last great walls of the Alps to be climbed, in the 1930s.",
  },
  // https://en.wikipedia.org/wiki/Aiguilles_de_Chamonix
  {
    id: "chamonix-needles",
    name: "Chamonix Needles",
    kind: "place",
    x: 1000,
    z: 1100,
    height: 3673,
    view: [-300, 3650, 200],
    text: "Grépon, Blaitière and Plan stand side by side like the teeth of a saw. Climbers of the 1880s thought the Grépon impossible, and later guidebooks called it an easy day for a lady.",
  },
  // https://en.wikipedia.org/wiki/Montenvers_Railway
  {
    id: "montenvers",
    name: "Montenvers",
    kind: "place",
    x: 1363,
    z: -2410,
    height: 1913,
    view: [1620, 2000, -2680],
    text: "A rack railway has crawled up here since 1908, to the balcony over the Mer de Glace. The ice has sunk so far since then that a cable car and many steps now lead down to it.",
  },
  // https://en.wikipedia.org/wiki/%C3%89mosson_Dam
  {
    id: "emosson-dam",
    name: "Emosson Dam",
    kind: "bridge",
    x: 2479,
    z: -17324,
    height: 1931,
    view: [2900, 2050, -16900],
    text: "This arch of concrete is about 180 metres high and more than half a kilometre long. It drowned an older dam, whose wall still stands somewhere under the lake.",
  },
  // https://en.wikipedia.org/wiki/Pointe_Helbronner
  {
    id: "punta-helbronner",
    name: "Punta Helbronner",
    kind: "tower",
    x: 2465,
    z: 7125,
    height: 3462,
    view: [2150, 3560, 7450],
    text: "The round station on this rock is the upper end of a cable car from Courmayeur, whose cabins turn on the way up. The border between Italy and France runs close by, and crystals found in the mountain are shown inside.",
  },
  // https://en.wikipedia.org/wiki/Mont_Blanc
  {
    id: "mont-blanc",
    name: "Mont Blanc",
    kind: "place",
    x: -2695,
    z: 8595,
    height: 4806,
    view: [-3800, 4900, 5600],
    text: "The summit is a cap of snow and ice, so its height changes by a few metres from survey to survey. A doctor and a crystal hunter from Chamonix first stood on it in 1786.",
  },
  // https://en.wikipedia.org/wiki/Mer_de_Glace
  {
    id: "mer-de-glace",
    name: "Mer de Glace",
    kind: "place",
    x: 2300,
    z: -300,
    height: 1900,
    view: [1100, 2700, -2600],
    text: "The sea of ice is the longest glacier of France. The dark and pale bands across it mark the years, one pair for each.",
  },
  // https://en.wikipedia.org/wiki/Chamonix
  {
    id: "chamonix",
    name: "Chamonix",
    kind: "place",
    x: -2370,
    z: -1521,
    height: 1035,
    view: [-3600, 1600, -2500],
    text: "Two Englishmen came to look at the glaciers in 1741, and visitors have not stopped since. In 1924 the first Winter Olympics were held here.",
  },
  // https://en.wikipedia.org/wiki/Lac_Blanc_(Chamonix)
  {
    id: "lac-blanc",
    name: "Lac Blanc",
    kind: "place",
    x: -697,
    z: -7962,
    height: 2352,
    view: [-1300, 2700, -8700],
    text: "The white lake lies high on the sunny side of the valley. On a still morning it holds the whole range opposite upside down, which is why so many people climb up before breakfast.",
  },
  // https://en.wikipedia.org/wiki/Courmayeur
  {
    id: "courmayeur",
    name: "Courmayeur",
    kind: "place",
    x: 5344,
    z: 12560,
    height: 1224,
    view: [6400, 2000, 13800],
    text: "On the Italian side the mountain shows walls of rock instead of domes of snow. A road tunnel of almost twelve kilometres has led from here to Chamonix since 1965.",
  },
];
