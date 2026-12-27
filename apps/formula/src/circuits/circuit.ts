/** All that the page knows about a circuit and the sim does not. One file per circuit beside this one; places are metres `s` along its road. */
import type { BarrierPlaces, Span, Side } from "../road/barriers";
import type { Crossing } from "../road/bridge";
import type { Terrace } from "../land/terraces";
import type { Tunnel } from "../road/tunnel";
import type { Painted } from "../road/lay";
import type { Marked } from "../road/marks";
import type { MoodName } from "../part";
import type { Hours } from "../sky";
import type { Dress, Rows } from "../land/ground";
import type { LeafTints } from "../land/trees";
import type { WallColours } from "../land/houses";
import type { Stuff as Mould } from "../venue/kit";
import type { Town } from "../land/city";
import type { Venue } from "../venue/plan";

export interface Circuit {
  /** Under public/, and the key of records and ghosts: never change it. */
  readonly folder: string;
  /** Ours, as `FACTS` in crates/formula/src/track.rs has it. Never the circuit's own. */
  readonly name: string;
  /** Of its race in the championship. */
  readonly laps: number;
  /** Seconds of a flying lap alone, dry, on medium tyres. */
  readonly medals: Medals;
  readonly venue: Venue;
  readonly barriers: BarrierPlaces;
  /** Stripes on the asphalt outside of the bends. */
  readonly painted: readonly Painted[];
  /** Raised blocks behind the kerb inside of tight bends, so that nobody cuts them. Only seen: the sim has none. */
  readonly humps: readonly (Span & { readonly side: Side })[];
  /** Where the road crosses itself. */
  readonly crossing?: Crossing;
  /** Colours of the ground, linear, where they are not Styria's. */
  readonly colours?: Partial<Colours>;
  /** What its country looks like, where that is not Styria's. */
  readonly look?: Look;
  /** Rows of large arrows painted on the asphalt outside of the bends, `road/marks.ts`. */
  readonly marks?: readonly Marked[];
  /** Where the road runs under a terrace. The sim must know it, too: `roof` in crates/formula/src/track.rs. */
  readonly tunnel?: Tunnel;
  /** Walls that hold the hill beside the road, or the road over the slope. */
  readonly terraces?: readonly Terrace[];
}
export interface Look {
  /** The hour at which its races are driven; evening unless it says so. */
  readonly first?: MoodName;
  /** Light and haze by hour. */
  readonly hours?: Hours;
  /** By the names of `STUFF` in land/ground.ts: fields, meadows, the floor of the woods. */
  readonly ground?: Dress;
  /** Times the usual colour of leaves and needles. */
  readonly trees?: LeafTints;
  /** How the crops of `STUFF` stand, where that is not Styria's way. */
  readonly rows?: Rows;
  /** Linear colours of the villages' walls and roofs. */
  readonly houses?: WallColours;
  /** Degrees of their roofs; Styria's have 38. */
  readonly roofs?: number;
  /** Pits, stands and paddock in other colours: a stuff of venue/kit.ts or of a model, and its new linear colour. */
  readonly venue?: readonly (readonly [Mould, Colour])[];
  /** Tints of the leaves of beeches, one per shape of the tree. Phones have one shape. Default green. */
  readonly leaves?: readonly Colour[];
  /** sRGB, 0..1: shirts and second colours of the two camps, 12 numbers. */
  readonly crowd?: readonly number[];
  /** What the grass between the walls is drawn as. Only seen: for the sim it stays grass. */
  readonly verge?: "gravel";
  /** The country lies in sand: the crops of `STUFF` are drawn as sand, see land/sand.wgsl. */
  readonly sand?: boolean;
  /** What a metre of water in ponds and rivers lets through. Default a clear stream. */
  readonly ponds?: Colour;
  /** Metres per second along x and z. */
  readonly wind?: readonly [number, number];
  /** Where country.bin has a sea. */
  readonly offshore?: {
    /** What a metre of it lets through, and its colour on phones. */
    readonly clarity?: Colour;
    readonly colour?: Colour;
    /** x and z of wind turbines; of ships also their yaw. Metres. */
    readonly mills?: readonly (readonly [number, number])[];
    readonly ships?: readonly (readonly [number, number, number])[];
  };
  /** It lies in a city: walls and roofs of land/city.ts instead of a village's. Its json has "city", too. */
  readonly city?: boolean | "riviera";
  /** What covers the far land where neither wood nor rock is: a name of `STUFF` in land/ground.ts. Meadow unless it says so. */
  readonly far?: string;
  /** How much broader the crowns of its trees are; 1.3 makes umbrellas. */
  readonly crowns?: number;
  /** Real water on phones, too, for 8 MB: where it is close by and half the picture. */
  readonly water?: boolean;
  /** No black gap where asphalt, gravel and grass meet beside the road. */
  readonly closed?: boolean;
  /** A coping of stone in this colour all round ponds and lakes; its json has "edge", too. */
  readonly edge?: Colour;
  /** Trees of the kind larch are eucalypts here: pale trunks, these leaves. Its json has "gums", too. */
  readonly gums?: Colour;
  /** Times the colour of concrete: the three of `Circuit.marks`. Default red, white, blue. */
  readonly arrows?: readonly [Colour, Colour, Colour];
  /** Metres above the start line from which snow lies far away. Default Styria's. */
  readonly snow?: number;
  /** Colours of a city's walls and tanks, linear, and whether all its roofs are flat. */
  readonly town?: Town;
  /** Boats in the harbour that country.bin has quays for: x, z, metres around it, and how much of the free places they take, 0..1. */
  readonly boats?: readonly (readonly [number, number, number, number])[];
  /** How the high buildings of its `city` look, by day and at night. Without it: plaster, and warm lamps behind the windows. */
  readonly towers?: Towers;
}
/** For land/city.ts. Windows and lines burn as far as the hour's `lamps` do, not by day. */
export interface Towers {
  /** Light behind the windows of all buildings; about [1.5, 1.1, 0.6]. */
  readonly windows?: Colour;
  /** Tints of the glass that covers all from nine storeys on. */
  readonly glass?: readonly Colour[];
  /** Lines of light along every second high roof and on halls: HDR, about 3 to 8. */
  readonly edges?: readonly Colour[];
  /** Street lamps along all roads of the map, HDR, about [9, 6, 3], and the roads in their light. */
  readonly streets?: Colour;
  /** Towers of glass end in steps, slopes and crowns, not all of them flat. */
  readonly tops?: boolean;
}
export interface Medals {
  readonly gold: number;
  readonly silver: number;
  readonly bronze: number;
}
type Colour = [number, number, number];
export interface Colours {
  grass: Colour;
  gravel: Colour;
  kerbs: [Colour, Colour];
  paint: [Colour, Colour];
}
