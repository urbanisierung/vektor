/** Everything that has a name and a price: places, crops, finds, catches, dishes, buildings, tools. */

export const PLACES = ["marsh", "birch", "canyon", "snow", "lake", "coast"] as const;
export type Place = (typeof PLACES)[number];

export interface PlaceFacts {
  name: string;
  /** One line, for the map and the morning. */
  says: string;
  /** Names of roads through it. */
  roads: readonly string[];
  /** How thirsty it makes her, and what runs into the barrel by itself each night. */
  dry: number;
  spring: number;
  /** Chance of each weather. */
  rain: number;
  mist: number;
}
export const PLACE: Readonly<Record<Place, PlaceFacts>> = {
  marsh: {
    name: "the Salt Levels",
    says: "Flat, wet and full of opinions, most of them from geese.",
    roads: ["the Eel Road", "Low Causeway", "the Long Wet"],
    dry: 0.8,
    spring: 40,
    rain: 0.3,
    mist: 0.3,
  },
  birch: {
    name: "the Birch Hills",
    says: "White trunks, yellow leaves, and a smell of mushrooms being discussed.",
    roads: ["Paper Lane", "the Ridge Walk", "Yellow Mile"],
    dry: 1,
    spring: 28,
    rain: 0.25,
    mist: 0.15,
  },
  canyon: {
    name: "the Red Cut",
    says: "Rock the colour of a good roof. It last rained on a Tuesday, in a story.",
    roads: ["Kiln Road", "the Dry Stair", "Echo Way"],
    dry: 1.9,
    spring: 12,
    rain: 0.02,
    mist: 0,
  },
  snow: {
    name: "the High Pass",
    says: "Everything is quiet up here except your nose.",
    roads: ["the White Step", "Icicle Street", "Bellringers' Way"],
    dry: 0.7,
    spring: 24,
    rain: 0.35,
    mist: 0.15,
  },
  lake: {
    name: "the Lake of Lanterns",
    says: "They put a light on the water for everybody who is missed. She walks around each one.",
    roads: ["the Shallow Way", "Candle Ford", "the Mirror Road"],
    dry: 0,
    spring: 200,
    rain: 0.12,
    mist: 0.35,
  },
  coast: {
    name: "the Orchard Coast",
    says: "Fruit trees down to the sea. Nobody remembers planting them.",
    roads: ["the Blossom Road", "the Last Mile and a Bit", "Applecart Way"],
    dry: 1,
    spring: 28,
    rain: 0.15,
    mist: 0.1,
  },
};

export type Weather = "clear" | "rain" | "mist";

export interface Crop {
  name: string;
  /** Days with water in a place that it does not mind. */
  days: number;
  seed: number;
  price: number;
  thrives: Place;
  sulks: Place;
  /** Days until it bears again, 0: it is dug up. */
  again: number;
  says: string;
}
export const CROPS = {
  marshbeet: {
    name: "Marshbeet",
    days: 3,
    seed: 2,
    price: 5,
    thrives: "marsh",
    sulks: "canyon",
    again: 0,
    says: "Purple to the heart. Stains hands, cloths and reputations.",
  },
  paperleaf: {
    name: "Paperleaf",
    days: 2,
    seed: 2,
    price: 4,
    thrives: "birch",
    sulks: "coast",
    again: 0,
    says: "A salad one can write on. Birch schools do, and then eat the homework.",
  },
  frostick: {
    name: "Frostick",
    days: 3,
    seed: 3,
    price: 7,
    thrives: "snow",
    sulks: "canyon",
    again: 0,
    says: "A radish that has seen things. Cold in the hand even in July.",
  },
  tumblepea: {
    name: "Tumblepea",
    days: 4,
    seed: 3,
    price: 8,
    thrives: "canyon",
    sulks: "marsh",
    again: 0,
    says: "Lets go when it is ripe and rolls. Harvest briskly.",
  },
  bellroot: {
    name: "Bellroot",
    days: 4,
    seed: 4,
    price: 10,
    thrives: "lake",
    sulks: "birch",
    again: 0,
    says: "Knock on it. If it answers in F, it is ready.",
  },
  grannybean: {
    name: "Grandmother Bean",
    days: 5,
    seed: 8,
    price: 5,
    thrives: "birch",
    sulks: "snow",
    again: 2,
    says: "Climbs anything, bears all summer, and lets you know about it.",
  },
  hushwheat: {
    name: "Hushwheat",
    days: 5,
    seed: 4,
    price: 12,
    thrives: "coast",
    sulks: "lake",
    again: 0,
    says: "Rustles all day and stops an hour before rain. Better than a barometer, and you can bake it.",
  },
  moonleek: {
    name: "Moonleek",
    days: 5,
    seed: 6,
    price: 15,
    thrives: "snow",
    sulks: "marsh",
    again: 0,
    says: "Grows only at night, when it thinks nobody is looking.",
  },
  embersquash: {
    name: "Ember Squash",
    days: 6,
    seed: 7,
    price: 20,
    thrives: "canyon",
    sulks: "snow",
    again: 0,
    says: "Warm to sit on. Keep one in the bed in winter, but tell guests.",
  },
  lampgourd: {
    name: "Lamp Gourd",
    days: 6,
    seed: 8,
    price: 22,
    thrives: "lake",
    sulks: "canyon",
    again: 0,
    says: "Glows faintly when it is ripe, and a little when it is flattered.",
  },
  saltmelon: {
    name: "Salt Melon",
    days: 7,
    seed: 9,
    price: 27,
    thrives: "marsh",
    sulks: "birch",
    again: 0,
    says: "Sweet first and salt after, like most apologies.",
  },
  thornplum: {
    name: "Thornplum",
    days: 8,
    seed: 14,
    price: 14,
    thrives: "coast",
    sulks: "snow",
    again: 3,
    says: "Defends itself. Worth the argument.",
  },
} as const satisfies Readonly<Record<string, Crop>>;
export type CropId = keyof typeof CROPS;
export const CROP_IDS = Object.keys(CROPS) as CropId[];

interface Thing {
  name: string;
  price: number;
  says: string;
}
interface Placed extends Thing {
  place: Place;
}
/** Lie on the shell in the morning, where the road has left them. */
export const FINDS = {
  goosequill: { name: "Goose quill", price: 6, place: "marsh", says: "Dropped in an argument." },
  samphire: { name: "Samphire", price: 9, place: "marsh", says: "A salty little forest, to eat." },
  boglight: { name: "Bog light", price: 22, place: "marsh", says: "In a jar it is quite tame. Do not follow the jar." }, // prettier-ignore
  hatcap: { name: "Hat mushroom", price: 8, place: "birch", says: "Edible. Also fits a small head." }, // prettier-ignore
  birchbark: { name: "Birch letter", price: 6, place: "birch", says: "Bark with writing on it. Beetles, probably. It rhymes, though." }, // prettier-ignore
  amberdrop: { name: "Amber drop", price: 24, place: "birch", says: "There is a gnat in it that looks surprised to this day." }, // prettier-ignore
  redclay: { name: "Red clay", price: 7, place: "canyon", says: "Remembers every thumb." },
  sunstone: { name: "Sunstone", price: 11, place: "canyon", says: "Still warm at midnight." },
  bonewhistle: { name: "Wind whistle", price: 26, place: "canyon", says: "A hole in a stone. The wind has been practising." }, // prettier-ignore
  snowrose: { name: "Snow rose", price: 10, place: "snow", says: "Blooms out of spite." },
  pinecone: { name: "Closed cone", price: 6, place: "snow", says: "Opens near a fire, with a small remark." }, // prettier-ignore
  icelens: { name: "Ice lens", price: 25, place: "snow", says: "Never melts. Through it everything looks one day younger." }, // prettier-ignore
  reedflute: { name: "Reed flute", price: 8, place: "lake", says: "Has one note, and it is the right one." }, // prettier-ignore
  mothwing: { name: "Lantern moth wing", price: 11, place: "lake", says: "Lighter than a promise." }, // prettier-ignore
  stillwater: { name: "Bottle of stillness", price: 25, place: "lake", says: "Open only in noisy company." }, // prettier-ignore
  windfall: { name: "Windfall apple", price: 7, place: "coast", says: "One side bruised, the other perfect. Turn as needed." }, // prettier-ignore
  blossom: { name: "Spray of blossom", price: 9, place: "coast", says: "Falls off if you hurry." },
  seaglass: { name: "Sea glass", price: 23, place: "coast", says: "A bottle that has forgiven everybody." }, // prettier-ignore
} as const satisfies Readonly<Record<string, Placed>>;
export type FindId = keyof typeof FINDS;

/** What comes up on the line, commonest first in each place. Not every place has water, and it does not matter. */
export const CATCHES = {
  mudperch: { name: "Mud perch", price: 9, place: "marsh", says: "Tastes better than it looks, which was the plan." }, // prettier-ignore
  gentleel: {
    name: "Gentle eel",
    price: 16,
    place: "marsh",
    says: "Shakes hands. All of it is hand.",
  },
  ferrybell: { name: "Somebody's boot", price: 30, place: "marsh", says: "Left foot, size nine, and in it a coin from a country that has closed." }, // prettier-ignore
  hat: { name: "Lost hat", price: 10, place: "birch", says: "The wind took it, the birch kept it, you hooked it." }, // prettier-ignore
  leaffish: { name: "Leaf trout", price: 16, place: "birch", says: "Swims down the hill in autumn, when there are enough leaves." }, // prettier-ignore
  kettle: { name: "Hanging kettle", price: 30, place: "birch", says: "Still warm. Better put it back? Too late." }, // prettier-ignore
  tumbleweed: { name: "Tumbleweed", price: 9, place: "canyon", says: "Put up a good fight for a dead bush." }, // prettier-ignore
  sandskate: { name: "Sand skate", price: 17, place: "canyon", says: "Flat, dry and offended." },
  kite: { name: "Runaway kite", price: 31, place: "canyon", says: "On its tail, in a child's hand: IF FOUND PLEASE LET GO AGAIN." }, // prettier-ignore
  mitten: { name: "Single mitten", price: 9, place: "snow", says: "The other one is two valleys back, looking for it." }, // prettier-ignore
  snowchar: { name: "Snow char", price: 17, place: "snow", says: "Lives in drifts. Arrives already chilled." }, // prettier-ignore
  sledge: { name: "Small sledge", price: 32, place: "snow", says: "Came up with a very small, very surprised rider, who has been sent home with soup." }, // prettier-ignore
  lampfish: {
    name: "Lampfish",
    price: 13,
    place: "lake",
    says: "You can read by it. It prefers novels.",
  },
  mirrorcarp: { name: "Mirror carp", price: 20, place: "lake", says: "You looked at each other for some time." }, // prettier-ignore
  moonlet: { name: "Reflection of the moon", price: 36, place: "lake", says: "Slipped off the hook, as always. You kept a bit of the shine." }, // prettier-ignore
  mackerel: { name: "Sunday mackerel", price: 12, place: "coast", says: "Dressed for it." },
  appleray: { name: "Apple ray", price: 19, place: "coast", says: "Feeds on windfalls. Comes with its own sauce." }, // prettier-ignore
  bottle: { name: "Bottle post", price: 34, place: "coast", says: "It says: DEAR FINDER, HOW ARE YOU? Nothing else. You are fine, thank you." }, // prettier-ignore
} as const satisfies Readonly<Record<string, Placed>>;
export type CatchId = keyof typeof CATCHES;

/** What the farm gives besides crops. */
export const STORES = {
  honey: {
    name: "Honey",
    price: 14,
    says: "From bees who have seen the world and are not impressed.",
  },
  egg: { name: "Duck egg", price: 6, says: "Blue, large and sure of itself." },
  quince: { name: "Tub quince", price: 9, says: "Hard as a doorknob until you are kind to it." },
} as const satisfies Readonly<Record<string, Thing>>;
export type StoreId = keyof typeof STORES;

type Raw = CropId | FindId | CatchId | StoreId;
export interface Dish extends Thing {
  /** `catch` is any catch that can be eaten. */
  from: readonly (readonly [Raw | "fish", number])[];
  /** Marrow likes it: so much better she feels. */
  treat: number;
}
export const FISH: readonly CatchId[] = ["mudperch", "gentleel", "leaffish", "sandskate", "snowchar", "lampfish", "mirrorcarp", "mackerel", "appleray"]; // prettier-ignore
export const DISHES = {
  beetsoup: { name: "Ferryman's beet soup", price: 24, treat: 5, from: [["marshbeet", 3]], says: "Red as a stop sign, and as effective on hunger." }, // prettier-ignore
  leafrolls: { name: "Paperleaf rolls", price: 25, treat: 9, from: [["paperleaf", 4]], says: "Eaten with the fingers and read beforehand." }, // prettier-ignore
  peapot: { name: "Rolling pea pot", price: 38, treat: 5, from: [["tumblepea", 3]], says: "Serve in deep bowls. They still try." }, // prettier-ignore
  frostsalad: { name: "Cold comfort", price: 44, treat: 12, from: [["frostick", 2], ["paperleaf", 2]], says: "A salad that crunches like a walk in January." }, // prettier-ignore
  beanstew: { name: "Second-helping stew", price: 48, treat: 5, from: [["grannybean", 4], ["marshbeet", 1]], says: "One cannot refuse it. One can try." }, // prettier-ignore
  hushbread: { name: "Hush bread", price: 46, treat: 7, from: [["hushwheat", 2]], says: "People stop talking when it is cut." }, // prettier-ignore
  fishpie: { name: "Pie of whatever bit", price: 56, treat: 3, from: [["fish", 1], ["hushwheat", 1], ["bellroot", 1]], says: "Do not ask it questions." }, // prettier-ignore
  bellglaze: { name: "Bellroot in honey", price: 52, treat: 8, from: [["bellroot", 2], ["honey", 1]], says: "Rings faintly on the way down." }, // prettier-ignore
  leektart: { name: "Midnight tart", price: 66, treat: 7, from: [["moonleek", 2], ["egg", 1]], says: "Bakes itself if left in the dark, but the crust suffers." }, // prettier-ignore
  squashpan: { name: "Ember pan", price: 62, treat: 8, from: [["embersquash", 1], ["grannybean", 2]], says: "Keeps itself warm until Thursday." }, // prettier-ignore
  gourdsoup: { name: "Soup to read by", price: 70, treat: 8, from: [["lampgourd", 1], ["moonleek", 1]], says: "Put out the lamp first." }, // prettier-ignore
  quincejam: { name: "Patient jam", price: 50, treat: 6, from: [["quince", 2], ["honey", 1]], says: "Took four hours. It says so on the jar, twice." }, // prettier-ignore
  meloncup: { name: "Apology cup", price: 78, treat: 14, from: [["saltmelon", 2]], says: "Has ended two feuds and a lawsuit." }, // prettier-ignore
  plumcake: { name: "Thornplum cake", price: 92, treat: 10, from: [["thornplum", 2], ["hushwheat", 1], ["egg", 1]], says: "For the day when somebody comes home." }, // prettier-ignore
} as const satisfies Readonly<Record<string, Dish>>;
export type DishId = keyof typeof DISHES;
export const DISH_IDS = Object.keys(DISHES) as DishId[];

export type Item = Raw | DishId;
export const ITEMS: Readonly<Record<Item, Thing>> = {
  ...CROPS,
  ...FINDS,
  ...CATCHES,
  ...STORES,
  ...DISHES,
};
export const isItem = (id: string): id is Item => Object.hasOwn(ITEMS, id);
export const findsOf = (place: Place): FindId[] =>
  (Object.keys(FINDS) as FindId[]).filter((f) => FINDS[f].place === place);
export const catchesOf = (place: Place): CatchId[] =>
  (Object.keys(CATCHES) as CatchId[]).filter((f) => CATCHES[f].place === place);

export interface Building {
  name: string;
  says: string;
  buttons: number;
  boards: number;
  /** How heavy it lies on her. */
  weight: number;
  most: number;
}
export const BUILDINGS = {
  field: { name: "Field", says: "Twelve beds of black soil.", buttons: 40, boards: 2, weight: 1, most: 5 }, // prettier-ignore
  moss: { name: "Moss garden", says: "She likes how it feels. More comfort, every day.", buttons: 80, boards: 3, weight: 0.5, most: 1 }, // prettier-ignore
  cistern: { name: "Cistern", says: "Room for 80 more cans of water, and it catches rain and dew.", buttons: 110, boards: 7, weight: 1.8, most: 1 }, // prettier-ignore
  hives: { name: "Beehives", says: "Everything grows a fifth faster. Honey every third day.", buttons: 170, boards: 5, weight: 0.5, most: 1 }, // prettier-ignore
  pond: { name: "Duck pond", says: "An egg or two each morning, and she drinks from it at night.", buttons: 210, boards: 5, weight: 1.6, most: 1 }, // prettier-ignore
  tubs: { name: "Tub orchard", says: "Four quinces in tubs. They bear every fourth day, wherever you are.", buttons: 240, boards: 10, weight: 1.2, most: 2 }, // prettier-ignore
  shed: { name: "Workshop", says: "A better can, a better broom, better boots, a better line.", buttons: 120, boards: 6, weight: 1, most: 1 }, // prettier-ignore
  stage: { name: "Bandstand", says: "Evening songs carry further. Twice the comfort from each.", buttons: 290, boards: 14, weight: 0.9, most: 1 }, // prettier-ignore
  loft: { name: "Drying loft", says: "Crops and catches hang here first and sell for a third more.", buttons: 380, boards: 14, weight: 1, most: 1 }, // prettier-ignore
  teahouse: { name: "Tea house", says: "Guests who sit down pay a fifth more and talk about the road.", buttons: 440, boards: 16, weight: 1.1, most: 1 }, // prettier-ignore
  glass: { name: "Glasshouse", says: "In here nobody sulks: every crop grows as if it were at home. Twelve beds.", buttons: 620, boards: 20, weight: 1.3, most: 1 }, // prettier-ignore
} as const satisfies Readonly<Record<string, Building>>;
export type BuildingId = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const hasBeds = (kind: BuildingId | null): boolean => kind === "field" || kind === "glass";
export const HOUSE = { buttons: 70, boards: 5, weight: 0.8 } as const;

export interface Tool {
  name: string;
  /** What each step costs and does; the first is what one begins with. */
  steps: readonly { says: string; buttons: number; boards: number }[];
}
export const TOOLS = {
  can: {
    name: "Watering can",
    steps: [
      { says: "Eight beds to a filling.", buttons: 0, boards: 0 },
      { says: "Sixteen beds to a filling.", buttons: 60, boards: 1 },
      { says: "Thirty beds, and it waters two at once.", buttons: 260, boards: 4 },
    ],
  },
  broom: {
    name: "Broom",
    steps: [
      { says: "Reaches most itches.", buttons: 0, boards: 0 },
      { says: "Bristles from the north. An itch is gone in half the time.", buttons: 70, boards: 2 }, // prettier-ignore
    ],
  },
  boots: {
    name: "Boots",
    steps: [
      { says: "Two of them.", buttons: 0, boards: 0 },
      { says: "New soles. You are a quarter faster.", buttons: 110, boards: 1 },
    ],
  },
  line: {
    name: "Fishing line",
    steps: [
      { says: "String, mostly.", buttons: 0, boards: 0 },
      { says: "Spun silk. They bite sooner, and the odd ones more often.", buttons: 130, boards: 2 }, // prettier-ignore
    ],
  },
} as const satisfies Readonly<Record<string, Tool>>;
export type ToolId = keyof typeof TOOLS;
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];
export const BOARD = 6;
