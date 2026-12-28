/** What a city is to the game. */
import type { LandmarkSet } from "@vektor/hudson/landmarks";
import type { SurfaceSet } from "@vektor/hudson/surfaces";
import type { Town } from "@vektor/newyork/tile";
import type { Course } from "../course/course";
import type { Vehicles } from "../cars/traffic";
import type { Part, Stage } from "../part";

/** A place to come by: x and z in metres from the city's origin, x east, z south. */
export type Waypoint = readonly [number, number];
export interface Way {
  waypoints: readonly Waypoint[];
  /** Straight over a square, where the map leads around its islands: from one of its points to another. */
  links: readonly (readonly [Waypoint, Waypoint])[];
  /** Streets that the map has only for people on foot, or not at all: each begins and ends at the nearest point of the map's roads. */
  streets?: readonly (readonly Waypoint[])[];
  /** Buildings of the map that stand in the way, by the first point of the outline: left out of the picture. */
  passages: readonly Waypoint[];
  /** In the middle between the fronts where the map's line runs close to one of them. */
  centred?: boolean;
  /** Lines that the course is moved onto where it runs within 12 m of them: the middle of a bridge that the map has as two carriageways. */
  axes?: readonly (readonly Waypoint[])[];
  /** Less room than between the fronts, metres to each side: where posts stand in the street. Within 15 m of the line from one place to the other. */
  narrow?: readonly { from: Waypoint; to: Waypoint; half: number }[];
  /** Nowhere below the land, for a city of hills whose road is drawn once more by `build`. */
  above?: boolean;
}

export interface City {
  /** Where its files are, with a slash at the end. */
  base: string;
  course: Course;
  passages: Way["passages"];
  /** Raised roads whose corners all lie within 7 m of these or of the course's own ramps are left out of the picture. */
  bare?: readonly Waypoint[];
  /** Not New York. */
  town?: Town;
  /** Metres around the origin with houses. */
  reach?: number;
  /** Without it the landmarks of New York. */
  landmarks?: LandmarkSet;
  /** As the query of hudson's weather. */
  weather: string;
  /** Its models carry the bridges that the course runs over: the map's get no posts there. */
  ownBridges?: boolean;
  /** WGSL of its own house fronts, see `Engine.setCityFronts`. */
  fronts?: string;
  /** Layers of the surface array beside those that all cities have: `[PLANTS]` for `createTrees`. */
  surfaces?: readonly SurfaceSet[];
  /** Who crosses at red, New York's cab, van and bus without it. */
  traffic?: () => Vehicles;
  /** What only this city has: signals, lamps, bridges, signs. Called once the city is loaded. */
  build(stage: Stage): Part[];
}
