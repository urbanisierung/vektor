/** What everybody knows of New York: for the map, the sights to find and the models. */
export interface Sight {
  id: string; // kebab-case, stable: progress is saved by it
  name: string;
  kind: "tower" | "bridge" | "place" | "island" | "arena" | "airport";
  /** Metres: x east, z south of the city's origin. */
  x: number;
  z: number;
  /** Of its top above the sea or ground, metres. */
  height: number;
  /** Where one sees it best from the air: place of the aircraft, metres. */
  view: readonly [number, number, number];
  /** Two sentences worth knowing. */
  text: string;
}

export const SIGHTS: readonly Sight[] = [
  // https://www.nps.gov/stli/faqs.htm
  {
    id: "statue-of-liberty",
    name: "Statue of Liberty",
    kind: "island",
    x: -6288,
    z: 4526,
    height: 93,
    view: [-5850, 140, 4850],
    text: "Her copper skin is only about as thick as two pennies pressed together. A broken chain and shackle lie at her feet, where nobody standing below can see them.",
  },
  // https://www.history.com/articles/10-surprising-facts-about-the-empire-state-building
  {
    id: "empire-state",
    name: "Empire State Building",
    kind: "tower",
    x: -1321,
    z: -2048,
    height: 443,
    view: [-1850, 320, -1500],
    text: "Its steel frame went up in only 410 days. The mast on top was meant as a mooring post for airships, but the winds up there made docking all but impossible.",
  },
  // https://old.skyscraper.org/EXHIBITIONS/TEN_TOPS/chrysler.php
  {
    id: "chrysler",
    name: "Chrysler Building",
    kind: "tower",
    x: -452,
    z: -2401,
    height: 319,
    view: [-60, 290, -2050],
    text: "The spire was put together in secret inside the crown, then hoisted into place in about ninety minutes. It let the building slip past a rival downtown in the race for height.",
  },
  // https://www.som.com/?p=16265
  {
    id: "one-world-trade",
    name: "One World Trade Center",
    kind: "tower",
    x: -3643,
    z: 1888,
    height: 541,
    view: [-4750, 350, 2250],
    text: "Its height of 1,776 feet recalls the year of the Declaration of Independence. The edges are cut back as it rises, so that halfway up the square tower becomes an octagon.",
  },
  // https://911memorial.org/about-memorial
  {
    id: "memorial",
    name: "9/11 Memorial pools",
    kind: "place",
    x: -3638,
    z: 2045,
    height: 10,
    view: [-4680, 350, 2350],
    text: "The two pools sit where the towers stood, and water falls without pause into each. The names around their edges are placed beside those of the people they were with.",
  },
  // https://www.history.com/articles/brooklyn-bridge
  {
    id: "brooklyn-bridge",
    name: "Brooklyn Bridge",
    kind: "bridge",
    x: -2222,
    z: 2700,
    height: 84,
    view: [-2650, 120, 3150],
    text: "When its chief engineer fell ill, Emily Roebling carried his work to the building site and saw the bridge through. She was the first to ride across, with a rooster in her lap.",
  },
  // https://en.wikipedia.org/wiki/Manhattan_Bridge
  {
    id: "manhattan-bridge",
    name: "Manhattan Bridge",
    kind: "bridge",
    x: -1727,
    z: 2558,
    height: 102,
    view: [-1250, 160, 2950],
    text: "The grand arch at its Manhattan end was modelled on a gate in Paris. The curving colonnade beside it takes after the one around Saint Peter's Square in Rome.",
  },
  // https://asce.org/about-civil-engineering/history-and-heritage/historic-landmarks/williamsburg-bridge
  {
    id: "williamsburg-bridge",
    name: "Williamsburg Bridge",
    kind: "bridge",
    x: -180,
    z: 1824,
    height: 102,
    view: [-250, 150, 2400],
    text: "Its towers are steel, a bold choice when its older neighbour downriver stood on stone. From 1903 until 1924 no suspension bridge anywhere had a longer span.",
  },
  // https://en.wikipedia.org/wiki/Flatiron_Building
  {
    id: "flatiron",
    name: "Flatiron Building",
    kind: "tower",
    x: -1658,
    z: -1222,
    height: 87,
    view: [-1590, 180, -1650],
    text: "It was built as the Fuller Building, but people preferred to name it after the household iron it resembles. At its sharp end it is only about six feet wide.",
  },
  // https://www.amny.com/opinion/how-did-the-rockefeller-center-christmas-tree-tradition-start-1-12691897
  {
    id: "rockefeller",
    name: "Rockefeller Center",
    kind: "tower",
    x: -813,
    z: -3238,
    height: 260,
    view: [-250, 300, -2900],
    text: "In 1931, while the place was still a building site, workmen stood a small fir in the mud and hung it with foil from blasting caps. The great Christmas tree here grew out of that.",
  },
  // https://www.kpf.com/story/edge-30-hudson-yards
  {
    id: "hudson-yards-edge",
    name: "The Edge at Hudson Yards",
    kind: "tower",
    x: -2581,
    z: -2659,
    height: 335,
    view: [-3150, 340, -2450],
    text: "The outdoor deck juts 80 feet out from the hundredth floor, some 1,100 feet above the street. Part of its floor is glass, for those who care to look straight down.",
  },
  // https://en.wikipedia.org/wiki/Vessel_(structure)
  {
    id: "vessel",
    name: "Vessel",
    kind: "place",
    x: -2713,
    z: -2643,
    height: 46,
    view: [-3100, 160, -2450],
    text: "This copper-coloured honeycomb is made of 154 flights of stairs and 80 landings. Its pattern is often compared to the ancient stepwells of India.",
  },
  // https://www.structuremag.org/article/the-unfinished-bridge/
  {
    id: "george-washington-bridge",
    name: "George Washington Bridge",
    kind: "bridge",
    x: 1464,
    z: -13511,
    height: 184,
    view: [900, 220, -12900],
    text: "The bare steel towers were meant to be wrapped in concrete and stone, but the covering never came. The lower deck was added some thirty years after the bridge opened.",
  },
  // https://www.mta.info/bridges-and-tunnels/about/verrazzano-narrows-bridge
  {
    id: "verrazzano",
    name: "Verrazzano-Narrows Bridge",
    kind: "bridge",
    x: -6364,
    z: 13733,
    height: 211,
    view: [-5900, 250, 14450],
    text: "The towers stand a little farther apart at the top than at the base, because the earth is round. In summer the warm cables stretch and the roadway hangs about 12 feet lower than in winter.",
  },
  // https://columbia.edu/~brennan/abandoned/qborobr.html
  {
    id: "queensboro",
    name: "Queensboro Bridge",
    kind: "bridge",
    x: 1074,
    z: -3118,
    height: 107,
    view: [700, 170, -2600],
    text: "Trolleys once ran over it and stopped partway across, high above the island in the river. Until 1954 that stop was the way onto the island.",
  },
  // https://www.brownstoner.com/history/happy-birthday-hell-gate-bridge
  // https://www.structuremag.org/article/hell-gate-bridge/
  {
    id: "hell-gate",
    name: "Hell Gate Bridge",
    kind: "bridge",
    x: 4050,
    z: -5835,
    height: 93,
    view: [3650, 150, -5200],
    text: "This railway arch wears its own colour, known as Hell Gate Red. It was the longest arch bridge in the world until another one in New York harbour opened in 1931.",
  },
  // https://www.nyc.gov/assets/records/pdf/Education/Uniting_the_Boroughs_Teachers_Guide.pdf
  // https://mta.info/bridges-and-tunnels/about/rfk-bridge
  {
    id: "triborough",
    name: "Robert F. Kennedy Bridge",
    kind: "bridge",
    x: 3654,
    z: -5516,
    height: 96,
    view: [3200, 200, -4900],
    text: "What looks like one bridge is really three, tying together Manhattan, Queens and the Bronx. Its span over the Harlem River lifts straight up to let boats through.",
  },
  // https://www.enr.com/articles/41611-the-bayonne-bridges-new-and-higher-road-deck
  {
    id: "bayonne-bridge",
    name: "Bayonne Bridge",
    kind: "bridge",
    x: -14529,
    z: 9789,
    height: 99,
    view: [-13950, 180, 10100],
    text: "To make room for bigger ships, its roadway was raised by 64 feet inside the old arch. Cars kept crossing on the lower deck while the new one was built above them.",
  },
  // https://en.wikipedia.org/wiki/Time_Square
  {
    id: "times-square",
    name: "Times Square",
    kind: "place",
    x: -1340,
    z: -3040,
    height: 110,
    view: [-1000, 300, -2450],
    text: "It was called Longacre Square until a newspaper moved in and lent it a new name in 1904. The first New Year's Eve ball came down here at the end of 1907.",
  },
  // https://untappedcities.com/2016/06/03/the-hidden-history-of-grand-central-terminals-celestial-ceiling/
  {
    id: "grand-central",
    name: "Grand Central Terminal",
    kind: "place",
    x: -608,
    z: -2521,
    height: 38,
    view: [-330, 250, -2130],
    text: "The stars painted on the ceiling of the main hall run backwards, with east and west swapped. Orion is the odd one out, and so the only figure facing the right way.",
  },
  // https://www.metmuseum.org/en/essays/temple-of-dendur-gift-to-the-met
  {
    id: "met-museum",
    name: "Metropolitan Museum of Art",
    kind: "place",
    x: 554,
    z: -5490,
    height: 30,
    view: [100, 200, -5150],
    text: "Inside stands a whole Egyptian temple, a gift from Egypt in 1965. It was moved to save it from the lake that rose behind the Aswan High Dam.",
  },
  // https://www.history.com/this-day-in-history/october-21/guggenheim-museum-opens-in-new-york-city
  {
    id: "guggenheim",
    name: "Guggenheim Museum",
    kind: "place",
    x: 937,
    z: -5885,
    height: 28,
    view: [550, 170, -5700],
    text: "Frank Lloyd Wright worked on this white spiral for sixteen years and died six months before it opened. Inside, one long ramp winds up around an open hall.",
  },
  // https://www.amnh.org/exhibitions/permanent/ocean-life/blue-whale-model
  {
    id: "natural-history",
    name: "American Museum of Natural History",
    kind: "place",
    x: -344,
    z: -5685,
    height: 46,
    view: [120, 220, -5950],
    text: "A blue whale 94 feet long hangs from a ceiling inside, complete with a belly button. Once a year it gets a thorough dusting that takes three days.",
  },
  // https://en.wikipedia.org/wiki/St._Patrick's_Cathedral,_New_York
  {
    id: "st-patricks",
    name: "St. Patrick's Cathedral",
    kind: "place",
    x: -533,
    z: -3173,
    height: 100,
    view: [-250, 260, -2800],
    text: "When its cornerstone was laid in 1858, this stretch of Fifth Avenue was still fairly rural. The twin spires were not finished until thirty years later.",
  },
  // https://en.wikipedia.org/wiki/Madison_Square_Garden
  {
    id: "madison-square-garden",
    name: "Madison Square Garden",
    kind: "arena",
    x: -1982,
    z: -2280,
    height: 45,
    view: [-2450, 250, -1900],
    text: "This round arena sits right on top of a busy railway station. It is the fourth Garden, and only the first two stood anywhere near Madison Square.",
  },
  // https://en.wikipedia.org/wiki/Yankee_Stadium
  {
    id: "yankee-stadium",
    name: "Yankee Stadium",
    kind: "arena",
    x: 3674,
    z: -11061,
    height: 40,
    view: [3350, 220, -10600],
    text: "The white frieze along the top copies the copper one that crowned the old ballpark. The new stadium stands just one block north of where that one was.",
  },
  // https://www.mlb.com/mets/news/mets-home-run-apple-history
  {
    id: "citi-field",
    name: "Citi Field",
    kind: "arena",
    x: 10475,
    z: -3005,
    height: 42,
    view: [10900, 220, -2600],
    text: "When the home team moved here in 2009, the old giant apple came along from the previous ballpark. It now sits outside the entrance, where fans arrange to meet.",
  },
  // https://en.wikipedia.org/wiki/Arthur_Ashe_Stadium
  {
    id: "tennis-centre",
    name: "Arthur Ashe Stadium",
    kind: "arena",
    x: 10372,
    z: -2209,
    height: 40,
    view: [9950, 200, -1850],
    text: "The stadium is named for Arthur Ashe, who won the first US Open that admitted professionals, in 1968. A roof that slides shut against rain was added in 2016.",
  },
  // https://en.wikipedia.org/wiki/Unisphere
  {
    id: "unisphere",
    name: "Unisphere",
    kind: "place",
    x: 10538,
    z: -1821,
    height: 43,
    view: [10200, 120, -1450],
    text: "This steel globe was the emblem of the World's Fair of 1964 and stands 140 feet tall. Its three rings are said to trace the first journeys into orbit, two by people and one by a satellite.",
  },
  // https://www.guinnessworldrecords.com/world-records/634446-most-slender-building
  {
    id: "billionaires-row",
    name: "Billionaires' Row",
    kind: "tower",
    x: -775,
    z: -3950,
    height: 472,
    view: [-700, 330, -4750],
    text: "One of these towers is about 24 times as tall as it is wide. It rises 1,428 feet from a base only 59 feet across.",
  },
  // https://en.wikipedia.org/wiki/UNHQ
  {
    id: "united-nations",
    name: "United Nations Headquarters",
    kind: "place",
    x: 175,
    z: -2130,
    height: 154,
    view: [700, 220, -1900],
    text: "Architects from many countries shaped it together, Le Corbusier and Oscar Niemeyer among them. The ground is run by the United Nations itself, which even issues its own stamps.",
  },
  // https://en.wikipedia.org/wiki/Roosevelt_Island_Tramway
  {
    id: "roosevelt-tram",
    name: "Roosevelt Island Tramway",
    kind: "place",
    x: 912,
    z: -3249,
    height: 76,
    view: [1100, 160, -2750],
    text: "The cable cars began in 1976 as a stopgap until the subway reached the island. The trains arrived in 1989, and the tram was too well loved and useful to give up.",
  },
  // https://en.wikipedia.org/wiki/Ellis_Island
  {
    id: "ellis-island",
    name: "Ellis Island",
    kind: "island",
    x: -5862,
    z: 3427,
    height: 35,
    view: [-5400, 160, 3700],
    text: "About 12 million immigrants passed through here between 1892 and 1954. The island grew with landfill as they came, and most of that new ground now belongs to New Jersey.",
  },
  // https://www.govisland.com/history
  {
    id: "governors-island",
    name: "Governors Island",
    kind: "island",
    x: -4140,
    z: 4573,
    height: 20,
    view: [-4650, 250, 5150],
    text: "More than half of this island is made ground, much of it rock and soil dug out for a subway line. Soldiers and then the Coast Guard had it to themselves for about two centuries.",
  },
  // https://en.wikipedia.org/wiki/Intrepid_Museum
  {
    id: "intrepid",
    name: "Intrepid Museum",
    kind: "place",
    x: -2605,
    z: -3862,
    height: 45,
    view: [-3050, 180, -3550],
    text: "This aircraft carrier once fished returning astronauts' capsules out of the sea. In 2006, leaving her berth for repairs, she stuck fast in the river mud and had to try again.",
  },
  // https://en.wikipedia.org/wiki/Wonder_Wheel
  // https://www.denoswonderwheel.com/history
  {
    id: "wonder-wheel",
    name: "Wonder Wheel",
    kind: "place",
    x: -771,
    z: 17321,
    height: 46,
    view: [-700, 130, 17750],
    text: "Built in 1920, the wheel is 150 feet tall. Some of its cabins do not hang still but roll along curved tracks, swinging in and out as it turns.",
  },
  // https://php1-84.nycgovparks.org/parks/B368/history
  {
    id: "cyclone",
    name: "Cyclone",
    kind: "place",
    x: -648,
    z: 17259,
    height: 26,
    view: [-300, 120, 17600],
    text: "This wooden roller coaster has been rattling along since 1927. Charles Lindbergh is said to have called a ride on it a greater thrill than flying at top speed.",
  },
  // https://portfolio.panynj.gov/2016/04/27/port-newarkmalcom-mcleans-box-changes-the-world/
  {
    id: "port-newark",
    name: "Port Newark",
    kind: "place",
    x: -15310,
    z: 5040,
    height: 75,
    view: [-15750, 220, 5450],
    text: "In 1956 a ship called the Ideal X left here for Houston with 58 metal boxes on board. That voyage began the container trade that now carries goods all over the world.",
  },
  // https://www.architecturalrecord.com/articles/16504-after-two-decades-dormant-brooklyns-domino-sugar-refinery-reopens-its-doors
  {
    id: "domino",
    name: "Domino Refinery",
    kind: "place",
    x: 227,
    z: 1730,
    height: 65,
    view: [-250, 140, 1500],
    text: "A new glass building stands inside the brick walls of the old sugar works, with a gap of some ten feet between them. Sugar was refined on this shore for more than a century.",
  },
  // https://en.wikipedia.org/wiki/Belvedere_Castle
  {
    id: "belvedere-castle",
    name: "Belvedere Castle",
    kind: "place",
    x: 94,
    z: -5478,
    height: 20,
    view: [-150, 120, -5150],
    text: "This little castle was designed as a folly, a pretty thing to look at and look out from. Since 1919 it has also housed the official weather station of Central Park.",
  },
  // https://en.wikipedia.org/wiki/Bow_Bridge,_Central_Park
  {
    id: "bow-bridge",
    name: "Bow Bridge",
    kind: "bridge",
    x: -149,
    z: -5081,
    height: 5,
    view: [-400, 100, -4800],
    text: "This slender cast iron bridge has crossed the Lake since 1862. It spans 87 feet in one gentle curve.",
  },
  // https://www.history.com/articles/woolworth-building
  {
    id: "woolworth",
    name: "Woolworth Building",
    kind: "tower",
    x: -3232,
    z: 1950,
    height: 241,
    view: [-2750, 260, 1550],
    text: "Its owner had made his fortune in small change and paid for the whole tower in cash. For 17 years no other building in the world was taller.",
  },
  // https://www.archdaily.com/917431/jfks-iconic-twa-terminal-reopens-as-vintage-hotel-by-beyer-blinder-belle
  {
    id: "jfk",
    name: "TWA Terminal at JFK",
    kind: "airport",
    x: 16218,
    z: 9355,
    height: 23,
    view: [15750, 180, 9800],
    text: "Eero Saarinen gave this 1962 terminal a roof of sweeping concrete shells that seem ready for take-off. Since 2019 it has welcomed overnight guests as a hotel.",
  },
  // https://www.nps.gov/articles/marine-air-terminal.htm
  {
    id: "laguardia",
    name: "LaGuardia Airport",
    kind: "airport",
    x: 8287,
    z: -4780,
    height: 30,
    view: [7700, 250, -4250],
    text: "Flying boats once set out from the round Marine Air Terminal at the edge of this field. A mural inside, 237 feet long, tells the story of human flight.",
  },
  // https://www.nps.gov/articles/newark-metropolitan-airport.htm
  {
    id: "newark",
    name: "Newark Liberty Airport",
    kind: "airport",
    x: -17286,
    z: 4308,
    height: 30,
    view: [-16700, 300, 4850],
    text: "In the late 1920s this field laid the first hard runway at any commercial airport in the country. Amelia Earhart came to open its new main building in 1935.",
  },
  // https://en.wikipedia.org/wiki/Brooklyn_Tower
  {
    id: "brooklyn-tower",
    name: "Brooklyn Tower",
    kind: "tower",
    x: -1045,
    z: 4397,
    height: 325,
    view: [-1550, 300, 4850],
    text: "Brooklyn's first supertall rises behind a domed old savings bank. Its six sides take their cue from the hexagonal banking hall below.",
  },
];
