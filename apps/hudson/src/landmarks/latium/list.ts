/** What Rome is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Colosseum
  {
    id: "colosseum",
    name: "Colosseum",
    kind: "arena",
    x: 9314,
    z: -5574,
    height: 70,
    view: [9600, 230, -5150],
    text: "Travellers of the nineteenth century counted hundreds of kinds of plants in its ruin, some of them otherwise at home in Africa. The gaps in its walls are mostly the work of later builders, who came here for ready-cut stone.",
  },
  // https://en.wikipedia.org/wiki/Roman_Forum
  {
    id: "roman-forum",
    name: "Roman Forum",
    kind: "place",
    x: 8850,
    z: -5850,
    height: 52,
    view: [9150, 230, -6200],
    text: "For centuries cattle grazed on the buried middle of the empire, and people called it the cow field. The three tall columns of the temple of Castor kept standing through all of it.",
  },
  // https://en.wikipedia.org/wiki/Victor_Emmanuel_II_Monument
  {
    id: "vittoriano",
    name: "Vittoriano",
    kind: "place",
    x: 8519,
    z: -6071,
    height: 101,
    view: [8250, 230, -6450],
    text: "A whole quarter of old houses was pulled down for this mountain of white marble from Brescia. Before the bronze king was put on his horse, twenty-odd founders sat down to a meal inside its belly.",
  },
  // https://en.wikipedia.org/wiki/Theatre_of_Marcellus
  {
    id: "theatre-of-marcellus",
    name: "Theatre of Marcellus",
    kind: "place",
    x: 8235,
    z: -5739,
    height: 50,
    view: [8000, 200, -5400],
    text: "Families of the Middle Ages made a fortress of this theatre and later a palace, and there are still flats above its arches. It was finished some ninety years before the Colosseum, which borrowed much of its front.",
  },
  // https://en.wikipedia.org/wiki/Pantheon,_Rome
  {
    id: "pantheon",
    name: "Pantheon",
    kind: "place",
    x: 8031,
    z: -6498,
    height: 60,
    view: [7850, 210, -6900],
    text: "Its dome of unreinforced concrete is still the largest of its kind after nineteen hundred years. The hole in the middle has never been glazed, so rain falls in and runs off through drains in the floor.",
  },
  // https://en.wikipedia.org/wiki/Piazza_Navona
  {
    id: "piazza-navona",
    name: "Piazza Navona",
    kind: "place",
    x: 7720,
    z: -6560,
    height: 91,
    view: [7450, 240, -6950],
    text: "The square has kept the exact shape of the stadium that Domitian built here for runners. In hot summers its drains were once stopped up, and carriages drove through the water for fun.",
  },
  // https://en.wikipedia.org/wiki/St._Peter%27s_Basilica
  {
    id: "st-peters",
    name: "St Peter's Basilica",
    kind: "tower",
    x: 6085,
    z: -6903,
    height: 172,
    view: [6550, 260, -6500],
    text: "It took about 120 years and a long row of architects who seldom agreed. From the ground to the tip of the cross it measures some 136 metres, and no dome in the world is taller.",
  },
  // https://en.wikipedia.org/wiki/St._Peter%27s_Square
  {
    id: "st-peters-square",
    name: "St Peter's Square",
    kind: "place",
    x: 6408,
    z: -6911,
    height: 62,
    view: [6800, 240, -7150],
    text: "From two stones in the pavement the four rows of columns stand one behind the other and look like one. The obelisk in the middle came from Egypt by ship and has no writing on it.",
  },
  // https://en.wikipedia.org/wiki/Castel_Sant%27Angelo
  {
    id: "castel-sant-angelo",
    name: "Castel Sant'Angelo",
    kind: "tower",
    x: 7161,
    z: -7001,
    height: 72,
    view: [7400, 190, -6700],
    text: "Hadrian built it as his tomb, and the popes made it a fortress, a prison and a set of good rooms. The wall that runs from here to the Vatican hides a corridor, through which one of them fled in 1527.",
  },
  // https://en.wikipedia.org/wiki/Palazzo_della_Civilt%C3%A0_Italiana
  {
    id: "palazzo-della-civilta",
    name: "Palazzo della Civiltà Italiana",
    kind: "tower",
    x: 7076,
    z: 366,
    height: 110,
    view: [7420, 190, 720],
    text: "Romans call it the Square Colosseum, for its 216 arches all of one size. It was meant for a world's fair in 1942 that never opened.",
  },
  // https://en.wikipedia.org/wiki/Basilica_of_Saint_Paul_Outside_the_Walls
  {
    id: "st-paul-outside-the-walls",
    name: "St Paul Outside the Walls",
    kind: "place",
    x: 8032,
    z: -2076,
    height: 82,
    view: [7750, 200, -1720],
    text: "A workman mending the roof left a fire burning in 1823, and by morning most of the old church was gone. Rulers from the Tsar to the Viceroy of Egypt sent stone for the new one.",
  },
  // https://en.wikipedia.org/wiki/Stadio_Olimpico
  {
    id: "stadio-olimpico",
    name: "Stadio Olimpico",
    kind: "arena",
    x: 6202,
    z: -10432,
    height: 53,
    view: [6600, 260, -10050],
    text: "The white roof was added over the old stands for the World Cup of 1990. Next door is a smaller stadium with a ring of marble athletes, one for each province that paid.",
  },
  // https://en.wikipedia.org/wiki/Ostia_Antica
  {
    id: "ostia-antica",
    name: "Ostia Antica",
    kind: "place",
    x: -7480,
    z: 9420,
    height: 23,
    view: [-7250, 200, 9750],
    text: "The Tiber filled this harbour town with mud and then moved away, so its streets lie nearly as they were left. In one of its bars the menu is still painted on the wall.",
  },
  // https://en.wikipedia.org/wiki/Leonardo_da_Vinci%E2%80%93Fiumicino_Airport
  {
    id: "fiumicino",
    name: "Fiumicino Airport",
    kind: "airport",
    x: -10880,
    z: 4820,
    height: 61,
    view: [-10300, 260, 4300],
    text: "It opened in a hurry for the Olympic Games of 1960 and closed again until the next winter. It is named after Leonardo da Vinci, who drew flying machines but is not known to have left the ground.",
  },
  // https://en.wikipedia.org/wiki/Portus
  {
    id: "trajans-harbour",
    name: "Harbour of Trajan",
    kind: "place",
    x: -9700,
    z: 6750,
    height: 5,
    view: [-9200, 380, 7250],
    text: "This lake is a harbour basin with six equal sides, dug around the year 110 for the ships that brought the grain of Egypt. The coast has since moved some three kilometres away, and only ducks land here now.",
  },
];
