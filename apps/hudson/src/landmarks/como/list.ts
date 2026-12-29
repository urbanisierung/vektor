/** What Lake Como is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Bellagio,_Lombardy
  {
    id: "bellagio",
    name: "Bellagio",
    kind: "place",
    x: 1702,
    z: -777,
    height: 120,
    view: [1200, 190, -700],
    text: "The town sits on the point where the lake splits into two arms. It has lent its name to a hotel in Las Vegas, which put a lake of its own in front.",
  },
  // https://en.wikipedia.org/wiki/Varenna
  {
    id: "varenna",
    name: "Varenna",
    kind: "tower",
    x: 3365,
    z: -3387,
    height: 185,
    view: [2800, 220, -3000],
    text: "The castle of Vezio watches from the spur above the coloured houses. Villa Monastero on the shore began as a convent, which was closed in the 16th century amid talk about the nuns.",
  },
  // https://en.wikipedia.org/wiki/Villa_Carlotta
  {
    id: "villa-carlotta",
    name: "Villa Carlotta",
    kind: "place",
    x: -743,
    z: -700,
    height: 50,
    view: [-560, 130, -420],
    text: "A Prussian princess bought this house in the 1840s as a wedding present for her daughter Charlotte. The garden is known for azaleas and rhododendrons, which flower all at once in spring.",
  },
  // https://en.wikipedia.org/wiki/Villa_del_Balbianello
  {
    id: "villa-balbianello",
    name: "Villa del Balbianello",
    kind: "place",
    x: -2885,
    z: 1677,
    height: 27,
    view: [-2700, 110, 1830],
    text: "The loggia on the tip of the point looks to two arms of the lake at once. Film makers like it, and one secret agent recovered here in an armchair.",
  },
  // https://en.wikipedia.org/wiki/Isola_Comacina
  {
    id: "isola-comacina",
    name: "Isola Comacina",
    kind: "place",
    x: -4951,
    z: 1777,
    height: 34,
    view: [-4550, 150, 1950],
    text: "This is the only island in the lake, and it once held a fortified town. Como destroyed it in 1169, and a curse was laid on whoever built there again.",
  },
  // https://en.wikipedia.org/wiki/Como_Cathedral
  {
    id: "como-cathedral",
    name: "Como Cathedral",
    kind: "tower",
    x: -12083,
    z: 18690,
    height: 95,
    view: [-12300, 160, 18860],
    text: "Building began in 1396 and the dome was only finished in 1744, so the styles changed on the way. The two Plinys, both pagans, sit in marble beside the main door.",
  },
  // https://en.wikipedia.org/wiki/Tempio_Voltiano
  {
    id: "tempio-voltiano",
    name: "Tempio Voltiano",
    kind: "place",
    x: -12710,
    z: 18301,
    height: 29,
    view: [-12660, 80, 18430],
    text: "The temple by the water honours Alessandro Volta, who was born in Como and built the first electric battery. It opened in 1928, a hundred years after his death.",
  },
  // https://en.wikipedia.org/wiki/Aero_Club_Como
  {
    id: "aero-club",
    name: "Seaplane Base",
    kind: "airport",
    x: -13088,
    z: 18440,
    height: 12,
    view: [-12990, 70, 18300],
    text: "The flying club here has taught on floats since the 1930s. Its aircraft share the water with ferries and rowing boats, and the ferries do not give way out of politeness.",
  },
  // https://en.wikipedia.org/wiki/Como%E2%80%93Brunate_funicular
  {
    id: "brunate-funicular",
    name: "Brunate Funicular",
    kind: "bridge",
    x: -11480,
    z: 17929,
    height: 345,
    view: [-11900, 420, 18300],
    text: "Since 1894 a car has climbed from the lake to the village of Brunate, about five hundred metres higher. At its steepest it rises more than one metre in every two.",
  },
  // https://en.wikipedia.org/wiki/Faro_Voltiano
  {
    id: "volta-lighthouse",
    name: "Volta Lighthouse",
    kind: "tower",
    x: -10797,
    z: 17095,
    height: 712,
    view: [-10950, 760, 17200],
    text: "A lighthouse on a mountain, far from any sea, built in 1927 for Volta. By night it shines in the green, white and red of the flag.",
  },
  // https://en.wikipedia.org/wiki/Lecco
  {
    id: "lecco-campanile",
    name: "Lecco's Bell Tower",
    kind: "tower",
    x: 11536,
    z: 13661,
    height: 119,
    view: [11300, 160, 13850],
    text: "At 96 metres the tower of San Nicolò is among the tallest bell towers in Italy. It stands on a bastion of the town walls, which saved somebody a foundation.",
  },
  // https://en.wikipedia.org/wiki/Madonna_del_Ghisallo
  {
    id: "ghisallo",
    name: "Madonna del Ghisallo",
    kind: "place",
    x: 2148,
    z: 6190,
    height: 580,
    view: [2080, 620, 6080],
    text: "In 1949 this hill chapel was given to cyclists as the place of their patron. It is full of bicycles and jerseys, and the races up here have never been gentle.",
  },
  // https://en.wikipedia.org/wiki/Grigna
  {
    id: "grigna",
    name: "Grigna",
    kind: "place",
    x: 11433,
    z: 2965,
    height: 2410,
    view: [9000, 2600, 2000],
    text: "A ragged mountain of pale limestone stands over the eastern arm of the lake. The story goes that it was a cruel lady warrior, turned to stone for having a suitor shot.",
  },
  // https://en.wikipedia.org/wiki/Nesso
  {
    id: "nesso",
    name: "Nesso",
    kind: "place",
    x: -6343,
    z: 7662,
    height: 200,
    view: [-6000, 350, 7300],
    text: "Two streams join in a gorge and fall into the lake between the houses. Under the waterfall a little stone bridge has been standing since Roman times, or so the village likes to say.",
  },
];
