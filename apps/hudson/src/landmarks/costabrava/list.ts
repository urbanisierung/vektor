/** What Costa Brava is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Cap_de_Creus
  {
    id: "cap-de-creus",
    name: "Cap de Creus",
    kind: "place",
    x: 12027,
    z: -13205,
    height: 89,
    view: [12500, 200, -12850],
    text: "Here the Pyrenees end by walking into the sea, and this is the first place on the Spanish mainland to see the sun. The wind has carved the folded rock into shapes that Dalí kept recognising as things.",
  },
  // https://en.wikipedia.org/wiki/Cadaqu%C3%A9s
  {
    id: "cadaques",
    name: "Cadaqués",
    kind: "place",
    x: 8906,
    z: -9885,
    height: 47,
    view: [9200, 150, -9650],
    text: "Until the road over the mountain was improved, it was easier to reach the town by boat. The white church was rebuilt after pirates had burned the old one, and keeps a large gilded altar inside.",
  },
  // https://en.wikipedia.org/wiki/Salvador_Dal%C3%AD_House-Museum
  {
    id: "portlligat",
    name: "Portlligat",
    kind: "place",
    x: 9560,
    z: -10355,
    height: 15,
    view: [9760, 110, -10200],
    text: "Dalí bought one fisherman's hut here and went on adding huts for about forty years. The eggs on the roof are not a sign that anything is being raised inside.",
  },
  // https://en.wikipedia.org/wiki/Medes_Islands
  {
    id: "medes",
    name: "Medes Islands",
    kind: "island",
    x: 4262,
    z: 16888,
    height: 74,
    view: [3800, 220, 17350],
    text: "Fishing has been forbidden around these rocks since 1983, and the groupers have noticed. Thousands of yellow-legged gulls hold the land above.",
  },
  // https://en.wikipedia.org/wiki/Ciutadella_de_Roses
  {
    id: "roses-citadel",
    name: "Citadel of Roses",
    kind: "place",
    x: 20,
    z: -7470,
    height: 30,
    view: [200, 260, -7000],
    text: "Charles V had the star of walls built around what was then the whole town. Inside lie Greek, Roman and medieval remains on top of one another.",
  },
  // https://en.wikipedia.org/wiki/Sant_Pere_de_Rodes
  {
    id: "sant-pere-de-rodes",
    name: "Sant Pere de Rodes",
    kind: "tower",
    x: -330,
    z: -13692,
    height: 546,
    view: [100, 620, -13400],
    text: "The monks built this high to be safe from the sea, and had the view of it all day. The great relics they guarded were said to include the head of Saint Peter.",
  },
  // https://en.wikipedia.org/wiki/Dal%C3%AD_Theatre-Museum
  {
    id: "dali-museum",
    name: "Dalí Theatre-Museum",
    kind: "place",
    x: -17364,
    z: -7558,
    height: 82,
    view: [-17150, 170, -7450],
    text: "The town theatre burned in the civil war, and Dalí made the ruin into his museum, opened in 1974. He is buried under the floor, so visitors walk about on the artist.",
  },
  // https://en.wikipedia.org/wiki/Sant_Ferran_Castle
  {
    id: "sant-ferran",
    name: "Castle of Sant Ferran",
    kind: "place",
    x: -18380,
    z: -8150,
    height: 118,
    view: [-18000, 500, -7600],
    text: "It is the largest fortress of the eighteenth century in Europe, built to hold several thousand men. Its cisterns can be visited by boat.",
  },
  // https://en.wikipedia.org/wiki/Castell%C3%B3_d%27Emp%C3%BAries
  {
    id: "castello-dempuries",
    name: "Castelló d'Empúries",
    kind: "place",
    x: -7727,
    z: -6609,
    height: 57,
    view: [-7950, 160, -6420],
    text: "The counts of Empúries hoped that a bishop would make this church a cathedral, which did not happen. People call it the cathedral of the Empordà all the same.",
  },
  // https://en.wikipedia.org/wiki/Emp%C3%BAries
  {
    id: "empuries",
    name: "Empúries",
    kind: "place",
    x: -4250,
    z: 7400,
    height: 32,
    view: [-3950, 200, 7750],
    text: "Greeks from Marseille traded here some 2,500 years ago, and Roman armies later landed to fight Carthage. Much of the Roman town still lies unexcavated under the fields.",
  },
  // https://en.wikipedia.org/wiki/Montgr%C3%AD_Castle
  {
    id: "montgri",
    name: "Castle of Montgrí",
    kind: "tower",
    x: -3164,
    z: 16425,
    height: 287,
    view: [-2900, 380, 16800],
    text: "King James II had it started in 1294 to watch over a troublesome count. The work stopped within a few years, so the fine castle never got an inside.",
  },
  // https://en.wikipedia.org/wiki/Empuriabrava
  {
    id: "empuriabrava",
    name: "Empuriabrava",
    kind: "place",
    x: -4041,
    z: -5219,
    height: 20,
    view: [-3200, 400, -4300],
    text: "More than twenty kilometres of canals were dug into the marsh, so that one can moor a boat at the kitchen door. It also has an aerodrome, in case the boat is too slow.",
  },
  // https://en.wikipedia.org/wiki/Aiguamolls_de_l%27Empord%C3%A0
  {
    id: "aiguamolls",
    name: "Aiguamolls de l'Empordà",
    kind: "place",
    x: -6900,
    z: -1500,
    height: 10,
    view: [-6000, 300, -500],
    text: "What is left of the great marshes was saved after protests against another marina. White storks, once gone from here, nest again.",
  },
];
