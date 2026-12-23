/**
 * A stand-in until `landmarks` has its list. Places by latitude and longitude. The facts are from general knowledge
 * of the sources named beside each; they were NOT checked online (no access from where this was written).
 */
import type { Sight } from "./api";
import { at } from "./map-data";

const sight = (
  id: string,
  name: string,
  lat: number,
  lon: number,
  height: number,
  about: string,
): Sight => ({ id, name, ...at(lat, lon), height, about });

export const SIGHTS: readonly Sight[] = [
  // Source: nps.gov/stli
  sight(
    "liberty",
    "Statue of Liberty",
    40.6892,
    -74.0445,
    93,
    "The statue was a gift from the people of France and was dedicated in 1886. Gustave Eiffel's firm designed the iron frame that holds up its copper skin.",
  ),
  // Source: nps.gov/elis
  sight(
    "ellis",
    "Ellis Island",
    40.6995,
    -74.0396,
    30,
    "From 1892 to 1954 this was the main immigration station of the United States. About twelve million people passed through it.",
  ),
  // Source: esbnyc.com
  sight(
    "empire-state",
    "Empire State Building",
    40.7484,
    -73.9857,
    443,
    "It opened in 1931, little more than a year after construction began. It was the tallest building in the world for almost forty years.",
  ),
  // Source: Wikipedia, "Chrysler Building"
  sight(
    "chrysler",
    "Chrysler Building",
    40.7516,
    -73.9755,
    319,
    "The stainless steel crown with its sunburst arches was finished in 1930. Its spire was assembled inside the building and raised into place in about an hour and a half.",
  ),
  // Source: nyc.gov/dot, East River bridges
  sight(
    "brooklyn-bridge",
    "Brooklyn Bridge",
    40.7061,
    -73.9969,
    84,
    "When it opened in 1883 it was the longest suspension bridge in the world. Emily Warren Roebling saw the work through after her husband, the chief engineer, fell ill.",
  ),
  // Source: nyc.gov/dot, East River bridges
  sight(
    "manhattan-bridge",
    "Manhattan Bridge",
    40.7075,
    -73.9908,
    102,
    "It opened to traffic at the end of 1909, the last of the three lower East River crossings. Subway trains still run across it on both sides of its lower and upper decks.",
  ),
  // Source: nyc.gov/dot, East River bridges
  sight(
    "williamsburg-bridge",
    "Williamsburg Bridge",
    40.7136,
    -73.9723,
    102,
    "It opened in 1903 and took the title of longest suspension bridge from its neighbour in Brooklyn. Its towers are made of steel instead of stone.",
  ),
  // Source: grandcentralterminal.com
  sight(
    "grand-central",
    "Grand Central Terminal",
    40.7527,
    -73.9772,
    40,
    "The terminal opened in 1913 and has 44 platforms. The ceiling of its main hall is painted with the constellations.",
  ),
  // Source: Wikipedia, "Flatiron Building"
  sight(
    "flatiron",
    "Flatiron Building",
    40.7411,
    -73.9897,
    87,
    "Finished in 1902, it fills the narrow wedge where Broadway crosses Fifth Avenue. Its name comes from its likeness to a clothes iron.",
  ),
  // Source: centralparknyc.org
  sight(
    "central-park",
    "Central Park",
    40.7812,
    -73.9665,
    40,
    "Frederick Law Olmsted and Calvert Vaux won the competition to design the park in 1858. Almost all of its landscape, lakes included, was shaped by hand.",
  ),
  // Source: rockefellercenter.com
  sight(
    "rockefeller",
    "Rockefeller Center",
    40.7593,
    -73.9794,
    260,
    "Most of the buildings went up during the 1930s, when work was scarce. Each winter a tall spruce is lit above the skating rink.",
  ),
  // Source: guggenheim.org
  sight(
    "guggenheim",
    "Guggenheim Museum",
    40.783,
    -73.959,
    28,
    "Frank Lloyd Wright designed the museum as one continuous spiral. It opened in 1959, a few months after his death.",
  ),
  // Source: nycgovparks.org, Flushing Meadows Corona Park
  sight(
    "unisphere",
    "Unisphere",
    40.7465,
    -73.8448,
    43,
    "This steel globe was built for the World's Fair of 1964. Three rings around it recall the first flights into orbit.",
  ),
  // Source: govisland.com
  sight(
    "governors-island",
    "Governors Island",
    40.6895,
    -74.0168,
    20,
    "Much of the island's southern half was made from rock and earth dug for the subway. Today it is a park that one reaches by ferry.",
  ),
  // Source: nyc.gov, Roosevelt Island Operating Corporation
  sight(
    "tramway",
    "Roosevelt Island Tramway",
    40.7573,
    -73.954,
    76,
    "The red cabins began to carry people over the East River in 1976. They run beside the Queensboro Bridge between Manhattan and the island.",
  ),
  // Source: mta.info, Verrazzano-Narrows Bridge
  sight(
    "verrazzano",
    "Verrazzano-Narrows Bridge",
    40.6066,
    -74.0447,
    211,
    "Its opening in 1964 joined Staten Island to Brooklyn. It remains the longest suspension span in the Americas.",
  ),
  // Source: panynj.gov, George Washington Bridge
  sight(
    "george-washington",
    "George Washington Bridge",
    40.8517,
    -73.9527,
    184,
    "It opened in 1931 with a main span nearly twice as long as any before it. A second deck was added below the first in 1962.",
  ),
  // Source: 911memorial.org. A quiet place to see, never a goal to fly to; `height` 0 keeps it at the ground.
  sight(
    "memorial",
    "9/11 Memorial",
    40.7115,
    -74.0134,
    0,
    "Two pools lie where the Twin Towers stood. The names of those who died are cut into the bronze around them.",
  ),
];

/** Metres at which a sight appears, and beyond which it goes again. */
const NEAR = 600;
const GONE = 800;

const away = (s: Sight, x: number, z: number, y: number): number =>
  Math.hypot(s.x - x, s.z - z, Math.max(0, y - s.height));

/** The sight to tell of; `now` is the one told of so far. Does not allocate. */
export function nearSight(
  x: number,
  z: number,
  y: number,
  now: Sight | null = null,
  sights: readonly Sight[] = SIGHTS,
): Sight | null {
  let best: Sight | null = null;
  let nearest = NEAR;
  for (const s of sights) {
    const d = away(s, x, z, y);
    if (d < nearest) {
      nearest = d;
      best = s;
    }
  }
  if (now && away(now, x, z, y) < GONE) return now;
  return best;
}
