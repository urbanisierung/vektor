/** What Paris and the towns around it are known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Eiffel_Tower
  {
    id: "eiffel",
    name: "Eiffel Tower",
    kind: "tower",
    x: -2029,
    z: 382,
    height: 342,
    view: [-1500, 150, 900],
    text: "Built for the fair of 1889 and meant to stand for twenty years. It was saved because it made a good mast for radio.",
  },
  // https://en.wikipedia.org/wiki/Notre-Dame_de_Paris
  {
    id: "notre-dame",
    name: "Notre-Dame",
    kind: "place",
    x: 2032,
    z: 967,
    height: 100,
    view: [1650, 110, 1250],
    text: "Begun in 1163, burnt in April 2019, open again since December 2024. The new spire is a copy of the one that fell.",
  },
  // https://en.wikipedia.org/wiki/Arc_de_Triomphe
  {
    id: "arc",
    name: "Arc de Triomphe",
    kind: "place",
    x: -1989,
    z: -1341,
    height: 86,
    view: [-1650, 130, -1050],
    text: "Napoleon ordered it in 1806 and did not live to see it finished. Twelve avenues meet around it.",
  },
  // https://en.wikipedia.org/wiki/Louvre
  {
    id: "louvre",
    name: "Louvre",
    kind: "place",
    x: 1000,
    z: 76,
    height: 40,
    view: [300, 150, 420],
    text: "Once a castle, then a palace of kings, and since 1793 a museum. Ieoh Ming Pei put the glass pyramid in its courtyard.",
  },
  // https://en.wikipedia.org/wiki/Luxor_Obelisks
  {
    id: "concorde",
    name: "Obelisk of Luxor",
    kind: "place",
    x: -78,
    z: -419,
    height: 35,
    view: [200, 80, -150],
    text: "It stood before the temple of Luxor for more than three thousand years. A ship brought it down the Nile and up the Seine, and in 1836 it was set up here.",
  },
  // https://en.wikipedia.org/wiki/Les_Invalides
  {
    id: "invalides",
    name: "Les Invalides",
    kind: "place",
    x: -707,
    z: 741,
    height: 120,
    view: [-350, 130, 1200],
    text: "Louis the Fourteenth built it for his old soldiers. Under the golden dome lies Napoleon.",
  },
  // https://en.wikipedia.org/wiki/Sacré-Cœur,_Paris
  {
    id: "sacre-coeur",
    name: "Sacré-Cœur",
    kind: "place",
    x: 1526,
    z: -2773,
    height: 172,
    view: [1750, 180, -2350],
    text: "The stone lets out a little lime in every rain and so stays white by itself. It crowns Montmartre, the highest hill within the city.",
  },
  // https://en.wikipedia.org/wiki/Panthéon
  {
    id: "pantheon",
    name: "Panthéon",
    kind: "place",
    x: 1752,
    z: 1722,
    height: 122,
    view: [1450, 140, 1400],
    text: "In 1851 Léon Foucault hung a pendulum under its dome and showed that the Earth turns. Voltaire, Victor Hugo and Marie Curie lie buried here.",
  },
  // https://en.wikipedia.org/wiki/Palais_Garnier
  {
    id: "opera-garnier",
    name: "Opéra Garnier",
    kind: "place",
    x: 698,
    z: -1147,
    height: 86,
    view: [900, 120, -700],
    text: "Charles Garnier won the contest for it at thirty-five and then built for fourteen years. Its phantom is invented, the water under the house is real.",
  },
  // https://en.wikipedia.org/wiki/Centre_Pompidou
  {
    id: "centre-pompidou",
    name: "Centre Pompidou",
    kind: "place",
    x: 2215,
    z: 130,
    height: 66,
    view: [1950, 110, 420],
    text: "Its pipes, stairs and beams are on the outside, so that the halls inside are free. Blue is for air, green for water, yellow for power, red for people.",
  },
  // https://en.wikipedia.org/wiki/Tour_Montparnasse
  {
    id: "montparnasse",
    name: "Montparnasse Tower",
    kind: "tower",
    x: -16,
    z: 2175,
    height: 241,
    view: [450, 230, 2600],
    text: "210 metres, finished in 1973. Soon after, the city forbade towers of this height in its middle.",
  },
  // https://en.wikipedia.org/wiki/Grande_Arche
  {
    id: "grande-arche",
    name: "Grande Arche",
    kind: "place",
    x: -6322,
    z: -3428,
    height: 142,
    view: [-5650, 190, -3100],
    text: "A cube that is open in the middle, finished in 1989. It closes the line that runs from the Louvre through the Arc de Triomphe.",
  },
  // https://en.wikipedia.org/wiki/Stade_de_France
  {
    id: "stade-de-france",
    name: "Stade de France",
    kind: "place",
    x: 2778,
    z: -6970,
    height: 85,
    view: [3100, 190, -6500],
    text: "Built for the World Cup of 1998, whose final France won here. Its roof is heavier than the Eiffel Tower and seems to float.",
  },
  // https://en.wikipedia.org/wiki/Château_de_Vincennes
  {
    id: "vincennes",
    name: "Castle of Vincennes",
    kind: "place",
    x: 8238,
    z: 2109,
    height: 81,
    view: [8560, 110, 2450],
    text: "Kings of France lived in this keep, 52 metres high, from around 1370. Four hundred years later Denis Diderot was locked up in it.",
  },
];
