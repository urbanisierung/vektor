/** What the Jungfrau is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Interlaken
  {
    id: "interlaken",
    name: "Interlaken",
    kind: "place",
    x: -2830,
    z: -9550,
    height: 567,
    view: [-900, 1150, -11600],
    text: "The name says it: the town lies between the lakes, on flat land that the rivers have piled up. A wide meadow in its middle has stayed free of houses since 1864, for the sake of the view of the Jungfrau.",
  },
  // https://en.wikipedia.org/wiki/Harder_Kulm
  {
    id: "harder-kulm",
    name: "Harder Kulm",
    kind: "place",
    x: -3681,
    z: -10831,
    height: 1322,
    view: [-3000, 1420, -10200],
    text: "A cable railway has climbed the wood above Interlaken since 1908. From the house with the pointed tower one sees both lakes at once.",
  },
  // https://en.wikipedia.org/wiki/Lauterbrunnen
  {
    id: "lauterbrunnen",
    name: "Lauterbrunnen",
    kind: "place",
    x: 535,
    z: 333,
    height: 797,
    view: [-100, 1350, -1700],
    text: "A glacier has cut this valley, and its walls are so steep that the streams fall off the edge. People here count seventy-two waterfalls.",
  },
  // https://en.wikipedia.org/wiki/Staubbach_Falls
  {
    id: "staubbach",
    name: "Staubbach Falls",
    kind: "place",
    x: 390,
    z: 1160,
    height: 1270,
    view: [900, 1200, 700],
    text: "The water falls almost three hundred metres, and the wind takes it apart on the way down. Goethe saw it in 1779 and wrote a poem about it.",
  },
  // https://en.wikipedia.org/wiki/M%C3%BCrren
  {
    id: "muerren",
    name: "Mürren",
    kind: "place",
    x: -574,
    z: 4553,
    height: 1638,
    view: [900, 1900, 3400],
    text: "The village stands on the edge of the cliff, and no public road leads up. Beside it the Mürrenbach drops more than four hundred metres in steps, the highest waterfall in Switzerland.",
  },
  // https://en.wikipedia.org/wiki/Schilthorn
  {
    id: "piz-gloria",
    name: "Schilthorn",
    kind: "tower",
    x: -4957,
    z: 4746,
    height: 2970,
    view: [-4200, 3080, 4200],
    text: "The round restaurant on the summit turns slowly while one eats. It was new and still empty when a spy film was made here in the winter of 1968.",
  },
  // https://en.wikipedia.org/wiki/Kleine_Scheidegg
  {
    id: "scheidegg",
    name: "Kleine Scheidegg",
    kind: "place",
    x: 4690,
    z: 1638,
    height: 2061,
    view: [3700, 2350, 500],
    text: "Trains climb to this pass from both valleys, and here one changes to the railway up the Jungfrau. The hotel has long rented out telescopes to watch climbers on the Eiger.",
  },
  // https://en.wikipedia.org/wiki/Eiger
  {
    id: "eiger",
    name: "Eiger",
    kind: "place",
    x: 8031,
    z: 2499,
    height: 3967,
    view: [7400, 3000, -600],
    text: "The north face is a wall of 1,800 metres, and it was climbed for the first time in July 1938, in four days. The railway runs through the inside of the mountain.",
  },
  // https://en.wikipedia.org/wiki/M%C3%B6nch
  {
    id: "moench",
    name: "Mönch",
    kind: "place",
    x: 7440,
    z: 4608,
    height: 4110,
    view: [5900, 3900, 2500],
    text: "The monk stands between the Eiger and the Jungfrau, and he is the least famous of the three. He was first climbed in 1857.",
  },
  // https://en.wikipedia.org/wiki/Jungfrau
  {
    id: "jungfrau",
    name: "Jungfrau",
    kind: "place",
    x: 4787,
    z: 7021,
    height: 4158,
    view: [4300, 4100, 3900],
    text: "Two brothers from Aarau, Johann Rudolf and Hieronymus Meyer, stood on top in 1811. It was the first mountain of four thousand metres in Switzerland to be climbed.",
  },
  // https://en.wikipedia.org/wiki/Jungfraujoch
  {
    id: "jungfraujoch",
    name: "Jungfraujoch",
    kind: "tower",
    x: 6504,
    z: 5831,
    height: 3571,
    view: [5700, 3700, 4800],
    text: "Europe's highest railway station lies inside the rock here, 3,454 metres up. Trains have come through the Eiger and the Mönch since 1912, and scientists have measured the air above since the 1930s.",
  },
  // https://en.wikipedia.org/wiki/Aletsch_Glacier
  {
    id: "aletsch",
    name: "Aletsch Glacier",
    kind: "place",
    x: 10478,
    z: 10807,
    height: 2720,
    view: [9200, 3700, 8600],
    text: "Four rivers of ice meet on this white square, called Concordia. From here the longest glacier of the Alps flows south, some twenty kilometres in all.",
  },
  // https://en.wikipedia.org/wiki/Grindelwald
  {
    id: "grindelwald",
    name: "Grindelwald",
    kind: "place",
    x: 10249,
    z: -2665,
    height: 1034,
    view: [8600, 1900, -3900],
    text: "Glaciers once came down almost to the houses of this village. They have withdrawn far up into their gorges since.",
  },
  // https://en.wikipedia.org/wiki/Giessbach_Falls
  {
    id: "giessbach",
    name: "Giessbach Falls",
    kind: "place",
    x: 9440,
    z: -15033,
    height: 680,
    view: [8600, 800, -15900],
    text: "The stream comes down to Lake Brienz in fourteen steps, right beside a grand hotel of the 1870s. A little cable railway has carried guests up from the landing stage since 1879.",
  },
  // https://en.wikipedia.org/wiki/Spiez_Castle
  {
    id: "spiez-castle",
    name: "Spiez Castle",
    kind: "tower",
    x: -16254,
    z: -9925,
    height: 605,
    view: [-15700, 700, -10500],
    text: "The castle stands on a small headland over its own bay, with vines on the hill behind. The church beside it is about a thousand years old.",
  },
  // https://en.wikipedia.org/wiki/Oberhofen_Castle
  {
    id: "oberhofen-castle",
    name: "Oberhofen Castle",
    kind: "tower",
    x: -17706,
    z: -14403,
    height: 590,
    view: [-17200, 650, -13900],
    text: "The keep is from the Middle Ages. The slim tower with its feet in the water is a whim of the nineteenth century.",
  },
];
