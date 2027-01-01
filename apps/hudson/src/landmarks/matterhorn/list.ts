/** What the Matterhorn is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Matterhorn
  {
    id: "matterhorn",
    name: "Matterhorn",
    kind: "place",
    x: -7841,
    z: 2618,
    height: 4478,
    view: [-5000, 3700, 600],
    text: "Four ridges lead up it, one towards each corner of the compass. Edward Whymper's rope reached the top on 14 July 1865 as the first, and four of the seven fell on the way down.",
  },
  // https://en.wikipedia.org/wiki/H%C3%B6rnli_Hut
  {
    id: "hoernli-hut",
    name: "Hörnli Hut",
    kind: "place",
    x: -6419,
    z: 1980,
    height: 3260,
    view: [-5700, 3450, 1300],
    text: "From here climbers set out in the dark, with lamps on their heads. They mean to be up and down again before the afternoon.",
  },
  // https://en.wikipedia.org/wiki/Zermatt
  {
    id: "zermatt",
    name: "Zermatt",
    kind: "place",
    x: -950,
    z: -2250,
    height: 1608,
    view: [400, 2250, -3600],
    text: "No car with an engine that burns petrol may drive here: visitors leave theirs down the valley and come by train. Small electric carts do the rest.",
  },
  // https://en.wikipedia.org/wiki/Gornergrat
  {
    id: "gornergrat",
    name: "Gornergrat",
    kind: "tower",
    x: 1823,
    z: 1838,
    height: 3089,
    view: [1100, 3250, 800],
    text: "The rack railway up to this ridge has run on electricity since its first day in 1898. The two domes on the roof of the hotel were built for telescopes.",
  },
  // https://en.wikipedia.org/wiki/Gorner_Glacier
  {
    id: "gorner-glacier",
    name: "Gorner Glacier",
    kind: "place",
    x: 3000,
    z: 3600,
    height: 2550,
    view: [900, 3500, 2600],
    text: "Ice from Monte Rosa, Lyskamm, the Twins and the Breithorn comes together here. The dark stripes are stones from the ridges between them, and each marks where two streams of ice met.",
  },
  // https://en.wikipedia.org/wiki/Dufourspitze
  {
    id: "monte-rosa",
    name: "Monte Rosa",
    kind: "place",
    x: 8230,
    z: 7000,
    height: 4634,
    view: [6000, 4400, 4700],
    text: "The highest summit of Switzerland is called Dufourspitze, for the general whose office drew the first exact map of the country. It was first climbed in 1855.",
  },
  // https://en.wikipedia.org/wiki/Margherita_Hut
  {
    id: "margherita-hut",
    name: "Margherita Hut",
    kind: "tower",
    x: 9049,
    z: 8099,
    height: 4559,
    view: [8300, 4650, 7600],
    text: "Europe's highest building stands on a summit of 4,554 metres. Queen Margherita of Italy climbed up here herself in 1893, and it bears her name.",
  },
  // https://en.wikipedia.org/wiki/Klein_Matterhorn
  {
    id: "klein-matterhorn",
    name: "Klein Matterhorn",
    kind: "tower",
    x: -2360,
    z: 6880,
    height: 3883,
    view: [-3000, 3950, 6100],
    text: "Cabins have come up to this rock from the Swiss side since 1979, to the highest cable car station in Europe. A tunnel leads through the top to the snow.",
  },
  // https://en.wikipedia.org/wiki/Breithorn_(Zermatt)
  {
    id: "breithorn",
    name: "Breithorn",
    kind: "place",
    x: -949,
    z: 6551,
    height: 4164,
    view: [-1200, 4100, 4900],
    text: "From the north it is a wall of ice, from the south a gentle hill of snow. That is why so many people have it as their first summit of four thousand metres.",
  },
  // https://en.wikipedia.org/wiki/Weisshorn
  {
    id: "weisshorn",
    name: "Weisshorn",
    kind: "place",
    x: -3397,
    z: -11244,
    height: 4506,
    view: [-900, 3700, -10200],
    text: "A pyramid with three clean ridges, white from most sides. John Tyndall climbed it first, in 1861: the physicist who also asked why the sky is blue.",
  },
  // https://en.wikipedia.org/wiki/Dom_(mountain)
  {
    id: "dom",
    name: "Dom",
    kind: "place",
    x: 7655,
    z: -10439,
    height: 4546,
    view: [5000, 4000, -12000],
    text: "The highest mountain that stands wholly in Switzerland. It is named for a canon of the cathedral of Sion, not for its shape.",
  },
  // https://en.wikipedia.org/wiki/Randa,_Switzerland
  {
    id: "randa-slide",
    name: "Rockslide of Randa",
    kind: "place",
    x: 1568,
    z: -12377,
    height: 1700,
    view: [2600, 2300, -12900],
    text: "In spring 1991 the mountainside came down here in two falls, some thirty million cubic metres. It buried the railway and dammed up the river, but no one was killed.",
  },
  // https://en.wikipedia.org/wiki/Mattmark_Dam
  {
    id: "mattmark",
    name: "Lake Mattmark",
    kind: "bridge",
    x: 15400,
    z: -5700,
    height: 2204,
    view: [14900, 2500, -7400],
    text: "No concrete wall holds this lake but a mountain of earth and stones, 120 metres high. It was finished in 1967.",
  },
  // https://en.wikipedia.org/wiki/Breuil-Cervinia
  {
    id: "breuil-cervinia",
    name: "Breuil-Cervinia",
    kind: "place",
    x: -10000,
    z: 7000,
    height: 2050,
    view: [-9000, 2800, 8600],
    text: "Here the mountain is called Cervino. Jean-Antoine Carrel climbed it from this side only three days after Whymper.",
  },
];
