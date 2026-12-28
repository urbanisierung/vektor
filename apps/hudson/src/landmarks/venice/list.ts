/** What Venice is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/St_Mark%27s_Campanile
  {
    id: "san-marco-campanile",
    name: "Campanile of Saint Mark",
    kind: "tower",
    x: -74,
    z: 1773,
    height: 100,
    view: [160, 150, 2150],
    text: "On a July morning in 1902 the old tower sank into itself, and only the keeper's cat is said to have died. Ten years later it stood again, where it was and as it was.",
  },
  // https://en.wikipedia.org/wiki/St_Mark%27s_Basilica
  {
    id: "san-marco-basilica",
    name: "Saint Mark's Basilica",
    kind: "place",
    x: -7,
    z: 1714,
    height: 52,
    view: [-330, 120, 1830],
    text: "Two merchants stole the saint's bones from Alexandria in 828, hidden, as the story goes, under pork. The high domes one sees are shells of wood and lead, put over the low ones of brick inside.",
  },
  // https://en.wikipedia.org/wiki/Doge%27s_Palace
  {
    id: "doges-palace",
    name: "Doge's Palace",
    kind: "place",
    x: 30,
    z: 1770,
    height: 34,
    view: [-40, 120, 2120],
    text: "The heavy wall stands on top and the lace of arches below, the wrong way round on purpose. A small white bridge behind it led the prisoners from the court to their cells.",
  },
  // https://en.wikipedia.org/wiki/Piazza_San_Marco
  {
    id: "piazza-san-marco",
    name: "Saint Mark's Square",
    kind: "place",
    x: -150,
    z: 1775,
    height: 30,
    view: [-460, 190, 1900],
    text: "It is the only square in Venice that is called a piazza, all others are just a campo. It is also one of the lowest places in the city, and the first where the high tide comes up through the drains.",
  },
  // https://en.wikipedia.org/wiki/Santa_Maria_della_Salute
  {
    id: "santa-maria-della-salute",
    name: "Santa Maria della Salute",
    kind: "place",
    x: -412,
    z: 2146,
    height: 62,
    view: [-180, 130, 1880],
    text: "The city vowed this church in the plague of 1630, and more than a million piles of wood are said to carry it. On the customs house at the point two giants hold a golden ball, on which Fortune turns with the wind.",
  },
  // https://en.wikipedia.org/wiki/Rialto_Bridge
  {
    id: "rialto-bridge",
    name: "Rialto Bridge",
    kind: "bridge",
    x: -318,
    z: 1327,
    height: 20,
    view: [-460, 100, 1500],
    text: "For almost three centuries this was the only bridge over the Grand Canal. Its architect was really called Antonio da Ponte, and he won against drawings by far more famous men.",
  },
  // https://en.wikipedia.org/wiki/Ponte_dell%27Accademia
  {
    id: "accademia-bridge",
    name: "Accademia Bridge",
    kind: "bridge",
    x: -864,
    z: 2035,
    height: 12,
    view: [-1050, 110, 2150],
    text: "The wooden arch over the Grand Canal was meant to last a few years, until a real bridge was built. That was in 1933, and by now the city would miss it.",
  },
  // https://en.wikipedia.org/wiki/San_Giorgio_Maggiore_(church),_Venice
  {
    id: "san-giorgio-maggiore",
    name: "San Giorgio Maggiore",
    kind: "tower",
    x: 250,
    z: 2287,
    height: 74,
    view: [-60, 130, 2130],
    text: "Palladio set the front of one temple before another, a tall one for the nave and a broad one for the aisles. He died thirty years before the front was finished.",
  },
  // https://en.wikipedia.org/wiki/Il_Redentore
  {
    id: "il-redentore",
    name: "Il Redentore",
    kind: "place",
    x: -596,
    z: 2794,
    height: 52,
    view: [-420, 120, 2500],
    text: "Every year in July a bridge of boats leads across the wide canal to this church. The city thanks it so for the end of a plague that took almost a third of its people by 1577.",
  },
  // https://en.wikipedia.org/wiki/Santa_Maria_Gloriosa_dei_Frari
  {
    id: "frari",
    name: "Frari",
    kind: "tower",
    x: -1059,
    z: 1455,
    height: 71,
    view: [-820, 150, 1240],
    text: "The begging friars built plainly, in brick, but on the scale of a cathedral. Titian lies here under the same roof as the altarpiece that made his name.",
  },
  // https://en.wikipedia.org/wiki/Santi_Giovanni_e_Paolo,_Venice
  {
    id: "santi-giovanni-e-paolo",
    name: "Santi Giovanni e Paolo",
    kind: "place",
    x: 189,
    z: 1198,
    height: 55,
    view: [-60, 140, 1000],
    text: "Twenty-five doges lie buried in this church of the Dominicans. Venetians draw the names of its two saints together and simply say Zanipolo.",
  },
  // https://en.wikipedia.org/wiki/Molino_Stucky
  {
    id: "molino-stucky",
    name: "Molino Stucky",
    kind: "place",
    x: -1599,
    z: 2471,
    height: 53,
    view: [-1780, 130, 2150],
    text: "This castle of brick was a flour mill, once among the largest in Europe, with a noodle factory beside it. Today the rooms where grain was ground belong to a hotel.",
  },
  // https://en.wikipedia.org/wiki/Venetian_Arsenal
  {
    id: "arsenale",
    name: "Arsenale",
    kind: "place",
    x: 1000,
    z: 1500,
    height: 25,
    view: [620, 190, 1850],
    text: "Thousands of men built ships here behind high walls, step by step along a canal, centuries before the assembly line. In 1574 they are said to have finished a galley while the king of France had dinner.",
  },
  // https://en.wikipedia.org/wiki/Isola_di_San_Michele
  {
    id: "san-michele",
    name: "San Michele",
    kind: "place",
    x: 660,
    z: 300,
    height: 25,
    view: [330, 160, 600],
    text: "The city buries its dead on an island of its own, among cypresses and behind walls of brick. The composer Igor Stravinsky lies here, not far from Diaghilev, who made him famous.",
  },
  // https://en.wikipedia.org/wiki/Murano
  {
    id: "murano",
    name: "Murano",
    kind: "place",
    x: 1250,
    z: -800,
    height: 40,
    view: [850, 200, -350],
    text: "In 1291 all glassmakers had to move to these islands, for their furnaces were a danger to a city of wood. The secret was guarded so well that they were not allowed to leave.",
  },
  // https://en.wikipedia.org/wiki/Burano
  {
    id: "burano",
    name: "Burano",
    kind: "tower",
    x: 6129,
    z: -3778,
    height: 56,
    view: [5900, 100, -3570],
    text: "Every house here has a colour of its own, and whoever wants to paint asks the town which ones are allowed. The bell tower leans by almost two metres, and it is no trick of your horizon.",
  },
  // https://en.wikipedia.org/wiki/Torcello
  {
    id: "torcello",
    name: "Torcello",
    kind: "tower",
    x: 6195,
    z: -5367,
    height: 55,
    view: [5980, 110, -5120],
    text: "Long before Venice was rich, thousands of people lived on this island of reeds and salt. The river brought mud and fevers, and today hardly a dozen are left beside the cathedral of 639.",
  },
  // https://en.wikipedia.org/wiki/Venice-Lido_Airport
  {
    id: "lido-airfield",
    name: "Lido Airfield",
    kind: "airport",
    x: 3295,
    z: 2646,
    height: 20,
    view: [3050, 130, 2900],
    text: "In the 1930s the airliners of Italy left from this lawn between the lagoon and the sea. The terminal still has its furniture of that time, and small aircraft still land on the grass.",
  },
  // https://en.wikipedia.org/wiki/Ponte_della_Libert%C3%A0
  {
    id: "ponte-della-liberta",
    name: "Bridge to the Mainland",
    kind: "bridge",
    x: -3700,
    z: -400,
    height: 15,
    view: [-3300, 170, 100],
    text: "Until the railway came in 1846 one could reach Venice only by boat. The road beside the tracks is from 1933, and at its end every car has to stop for good.",
  },
];
