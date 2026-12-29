/** What Barcelona is known for: for the map, the sights to find and the models. As `list.ts` of New York. */
import type { Sight } from "../list";

export const SIGHTS: readonly Sight[] = [
  // https://en.wikipedia.org/wiki/Sagrada_Fam%C3%ADlia
  {
    id: "sagrada-familia",
    name: "Sagrada Família",
    kind: "tower",
    x: 12878,
    z: 5709,
    height: 220,
    view: [13350, 230, 5250],
    text: "The first stone was laid in 1882, and the cross on the middle tower was put in place in 2026. Gaudí chose a height just below that of Montjuïc, for he held that no work of man should rise above one of God.",
  },
  // https://en.wikipedia.org/wiki/Tibidabo
  {
    id: "tibidabo",
    name: "Tibidabo",
    kind: "place",
    x: 8243,
    z: 3654,
    height: 580,
    view: [8650, 600, 3950],
    text: "The town's old fun fair and a church for atonement share this summit, and neither seems to mind the other. One of its rides is a red aeroplane of 1928 that has flown in circles ever since.",
  },
  // https://en.wikipedia.org/wiki/Torre_de_Collserola
  {
    id: "torre-de-collserola",
    name: "Torre de Collserola",
    kind: "tower",
    x: 7865,
    z: 4191,
    height: 721,
    view: [8300, 620, 4600],
    text: "Thirteen floors hang on a stalk of concrete only four and a half metres thick. The ropes to the ground are of steel, but those above the floors are of a plastic fibre that does not disturb the radio.",
  },
  // https://en.wikipedia.org/wiki/W_Barcelona
  {
    id: "w-barcelona",
    name: "W Barcelona",
    kind: "tower",
    x: 14188,
    z: 9579,
    height: 108,
    view: [14750, 120, 9300],
    text: "It was planned much higher and had to be cut down before it was built. The harbour won the ground for it from the sea, so on old maps the hotel stands in the water.",
  },
  // https://en.wikipedia.org/wiki/Torre_Gl%C3%B2ries
  {
    id: "torre-glories",
    name: "Torre Glòries",
    kind: "tower",
    x: 14143,
    z: 5717,
    height: 156,
    view: [14600, 170, 6050],
    text: "Its architect thought of a geyser and of Montserrat, the people of the quarter of other things. More than 4,000 windows are strewn over it without any order that one could see from outside.",
  },
  // https://en.wikipedia.org/wiki/Port_Ol%C3%ADmpic
  {
    id: "port-olimpic",
    name: "Port Olímpic",
    kind: "place",
    x: 14763,
    z: 7654,
    height: 163,
    view: [15250, 130, 7950],
    text: "The two towers of 154 metres came with the Olympic Games of 1992, when the town turned from its rails to its beach. The golden fish before them was among the first works of its size to be drawn with software made for jets.",
  },
  // https://en.wikipedia.org/wiki/Columbus_Monument,_Barcelona
  {
    id: "columbus-monument",
    name: "Columbus Monument",
    kind: "tower",
    x: 13163,
    z: 8795,
    height: 68,
    view: [13420, 95, 9050],
    text: "Columbus points out to sea, though not towards America. A lift inside the iron column goes up to a ring of windows below his feet, where a handful of visitors make a crowd.",
  },
  // https://en.wikipedia.org/wiki/Barcelona_Cathedral
  {
    id: "barcelona-cathedral",
    name: "Barcelona Cathedral",
    kind: "place",
    x: 13047,
    z: 7893,
    height: 101,
    view: [12800, 130, 7600],
    text: "Thirteen white geese live in the cloister, one for each year in the life of Saint Eulalia. The Gothic front is younger than many a railway station and was finished in 1913.",
  },
  // https://en.wikipedia.org/wiki/Montju%C3%AFc_Castle
  {
    id: "montjuic-castle",
    name: "Montjuïc Castle",
    kind: "place",
    x: 12194,
    z: 10180,
    height: 206,
    view: [12600, 290, 10550],
    text: "Its guns looked over the harbour, but more than once they were turned on the town itself. In the 1790s the length of the metre was measured with the help of a sighting point on its tower.",
  },
  // https://en.wikipedia.org/wiki/Museu_Nacional_d%27Art_de_Catalunya
  {
    id: "palau-nacional",
    name: "Palau Nacional",
    kind: "place",
    x: 11148,
    z: 9622,
    height: 153,
    view: [10950, 180, 9050],
    text: "It was put up in three years for the fair of 1929 and was not meant to last. Inside hang whole church walls from the Pyrenees, peeled off with glue and cloth and carried down by mule.",
  },
  // https://en.wikipedia.org/wiki/Estadi_Ol%C3%ADmpic_Llu%C3%ADs_Companys
  {
    id: "anella-olimpica",
    name: "Olympic Ring",
    kind: "arena",
    x: 11319,
    z: 10021,
    height: 218,
    view: [10700, 220, 10400],
    text: "The stadium was built in 1929 in the hope of the Games, which came in 1992. The white mast beside it leans like the axis of the earth and throws its shadow on the square as a sundial.",
  },
  // https://en.wikipedia.org/wiki/Camp_Nou
  {
    id: "camp-nou",
    name: "Camp Nou",
    kind: "arena",
    x: 8577,
    z: 8230,
    height: 94,
    view: [8950, 230, 8550],
    text: "With close to a hundred thousand seats it is the largest football ground in Europe. At an earlier ground of the club people sat on the wall with their backs to the street, and its followers are named after that sight to this day.",
  },
  // https://en.wikipedia.org/wiki/Three_Chimneys
  {
    id: "three-chimneys",
    name: "Three Chimneys",
    kind: "tower",
    x: 17965,
    z: 3137,
    height: 209,
    view: [18450, 190, 3500],
    text: "The power station gave its last smoke in 2011, and the people of Sant Adrià voted to keep the chimneys. At two hundred metres they are taller than the Sagrada Família.",
  },
  // https://en.wikipedia.org/wiki/Park_G%C3%BCell
  {
    id: "park-guell",
    name: "Park Güell",
    kind: "place",
    x: 11071,
    z: 4498,
    height: 178,
    view: [11330, 230, 4780],
    text: "It was to be a garden suburb of some sixty villas, but only two plots found a buyer. Rain from the terrace runs down through the columns below into a cistern and out of the mouth of a salamander.",
  },
  // https://en.wikipedia.org/wiki/Montserrat_(mountain)
  {
    id: "montserrat",
    name: "Montserrat",
    kind: "place",
    x: -17335,
    z: -16495,
    height: 1236,
    view: [-15900, 1330, -17500],
    text: "The name means the sawn mountain, and its teeth are pebbles from an old river's mouth, baked together like nougat. Hermits once lived between the pillars in thirteen huts, some of which could only be reached by ladder.",
  },
  // https://en.wikipedia.org/wiki/Santa_Maria_de_Montserrat_Abbey
  {
    id: "montserrat-abbey",
    name: "Montserrat Abbey",
    kind: "place",
    x: -15230,
    z: -15360,
    height: 798,
    view: [-14600, 900, -14950],
    text: "The boys of its choir have sung here since at least the fourteenth century, which makes their school one of the oldest of its kind. The Black Madonna behind the altar is of poplar wood, and nobody is quite sure why she is black.",
  },
];
