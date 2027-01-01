import type { ImageMetadata } from "astro";
import type { Game } from "./game";
import crashloop from "../stills/crashloop-hero.webp";
import deck9 from "../stills/hero.webp";
import fairshare from "../stills/fairshare-hero.webp";
import football from "../stills/football-hero.webp";
import formula from "../stills/formula-hero.webp";
import gallery from "../stills/gallery-hero.webp";
import greenwave from "../stills/greenwave-hero.webp";
import happypath from "../stills/happypath-hero.webp";
import heist from "../stills/heist-drone.webp";
import hudson from "../stills/hudson-hero.webp";
import hueandcry from "../stills/hueandcry-hero.webp";
import keeplight from "../stills/keeplight-hero.webp";
import kettlerun from "../stills/kettlerun-hero.webp";
import knell from "../stills/knell-hero.webp";
import longshadow from "../stills/longshadow-haverley.webp";
import lostproperty from "../stills/lostproperty-hero.webp";
import nightcap from "../stills/nightcap-hero.webp";
import plumb from "../stills/plumb-hero.webp";
import rugrailway from "../stills/rugrailway-hero.webp";
import secondhand from "../stills/secondhand-hero.webp";
import shortcut from "../stills/shortcut-hero.webp";
import slowacre from "../stills/slowacre-hero.webp";
import tag from "../stills/tag-runner.webp";
import thaw from "../stills/thaw-hero.webp";
import tidewright from "../stills/tidewright-hero.webp";
import tubthumpers from "../stills/tubthumpers-hero.webp";
import wayleave from "../stills/wayleave-hero.webp";

/** What the front page and the list of games show of a game. */
export interface Card {
  game: Game;
  /** What sort of game it is, in words that somebody would search for. */
  kind: string;
  text: string;
  still: ImageMetadata;
  alt: string;
  stripe: string;
}

/** All games, in the order in which they are shown. */
export const SHELF: readonly Card[] = [
  {
    game: "deck9",
    kind: "Car chase",
    text: "Drift through a wet garage at 2 am. One car is infected, and a touch passes it on.",
    still: deck9,
    alt: "A red coupe parked under a fluorescent tube in a parking garage, headlights on",
    stripe: "#f2b11c",
  },
  {
    game: "football",
    kind: "Football",
    text: "Eleven against eleven with invented clubs from European cities. Alone, or two at one screen.",
    still: football,
    alt: "Two teams walk out in evening rain, one in amber and black, one in dark green, before a full stand",
    stripe: "#ffd35c",
  },
  {
    game: "formula",
    kind: "Formula racing",
    text: "Fifteen circuits with the shapes of real ones. Qualify, then race nineteen others.",
    still: formula,
    alt: "A violet and orange single-seater next to a pink one at full speed, evening sun behind clouds over a wooded valley",
    stripe: "#b44cff",
  },
  {
    game: "hudson",
    kind: "Flight simulator",
    text: "Fly a small aircraft over New York, or from Karlsruhe over the Alps to Rome and down the Rhine to Amsterdam.",
    still: hudson,
    alt: "Lower Manhattan from over the harbour in late afternoon light, under scattered clouds",
    stripe: "#8fc7de",
  },
  {
    game: "longshadow",
    kind: "Open world",
    text: "A valley where the light has stood still for 23 years. Walk, climb, glide, swim and turn the sun.",
    still: longshadow,
    alt: "Cottages with thatched and slate roofs on a green meadow, with mountains behind",
    stripe: "#7fa8d8",
  },
  {
    game: "greenwave",
    kind: "Street racing",
    text: "Night races through ten real cities. The traffic lights run in waves: ride the green.",
    still: greenwave,
    alt: "A green coupe chases five rivals down an avenue in Manhattan at night, lit windows and shops on both sides",
    stripe: "#3df08a",
  },
  {
    game: "crashloop",
    kind: "Kubernetes rescue",
    text: "You are on call in a building that is a cluster. Walk to what broke and fix it with the real kubectl.",
    still: crashloop,
    alt: "A high lobby with globe lamps, a giant toaster hanging over the reception desk and a sign, Hyperloaf",
    stripe: "#5ee08a",
  },
  {
    game: "wayleave",
    kind: "City builder",
    text: "Draw roads, paint zones and watch a city grow. Ten scenarios, or free play on fifteen lands.",
    still: wayleave,
    alt: "A small town with a wide crossing, a yellow tram, cars, shops and gardens in morning light",
    stripe: "#7fc8a9",
  },
  {
    game: "tag",
    kind: "Parkour",
    text: "Tag in first person in a sunlit concrete courtyard. Run along walls, slide and lunge.",
    still: tag,
    alt: "A robot runner on a concrete wall, mid stride, with blue sky behind",
    stripe: "#d4661c",
  },
  {
    game: "heist",
    kind: "Stealth",
    text: "Fly a drone through a museum after midnight and steal its data, or guard it with turrets.",
    still: heist,
    alt: "A drone with magenta lights hovering in front of a bronze ring sculpture",
    stripe: "#ff5c62",
  },
  {
    game: "kettlerun",
    kind: "Jump and run",
    text: "Tilly the otter carries the forgotten kettle home from a picnic. Puff steam, jump, be home by tea time.",
    still: kettlerun,
    alt: "Tilly, a young otter in a yellow raincoat and blue rubber boots, runs through the grass with a kettle on her back",
    stripe: "#e8894a",
  },
  {
    game: "hueandcry",
    kind: "City caper from above",
    text: "The police only know what somebody saw. Paint the car, change your coat, and it was somebody else.",
    still: hueandcry,
    alt: "A red open sports car passes the market square, and the people on the pavement, in bright coats and large hats, point at it",
    stripe: "#d8412f",
  },
  {
    game: "thaw",
    kind: "Cinematic platformer",
    text: "A palace of ice stands for one hour. Run, climb and fence to its heart before the sun has it.",
    still: thaw,
    alt: "Sunniva in a red coat, her blade glowing, crosses it with a guard of ice in a gallery full of rose light at dawn",
    stripe: "#7fc4ee",
  },
  {
    game: "nightcap",
    kind: "Crowd puzzle",
    text: "A whole town sleepwalks over the roofs. Lead it to bed with dreams that pass on like a yawn, and wake nobody.",
    still: nightcap,
    alt: "Sleepwalkers in nightshirts and nightcaps walk in a line over a snowy roof before a huge full moon, the first one steps off the edge dreaming of a feather",
    stripe: "#ffcf6e",
  },
  {
    game: "lostproperty",
    kind: "Point-and-click comedy",
    text: "First day at the office where all that is lost arrives: tempers, voices, the thread. Somebody lost tomorrow.",
    still: lostproperty,
    alt: "A small green office with a long wooden counter reading Lost Property, a clerk in a blue coat on a red rug, and a black boiler with a glowing face",
    stripe: "#b5362d",
  },
  {
    game: "shortcut",
    kind: "A maze to be mown",
    text: "Mow a hedge maze by night while its topiary animals hunt you. Long grass hides you, short grass is quick.",
    still: shortcut,
    alt: "A gnome with a white beard and a tall red hat rides a small red mower through high grass by moonlight, a fox clipped from rust-red hedge close beside",
    stripe: "#c23a26",
  },
  {
    game: "tidewright",
    kind: "Island building",
    text: "Islands of six-sided columns. Every night the sea comes higher, and what your dikes keep dry is yours.",
    still: tidewright,
    alt: "An old bell tower on a cliff of six-sided columns above the sea",
    stripe: "#1f6f7c",
  },
  {
    game: "knell",
    kind: "Third-person duels",
    text: "Duels in a drowned cathedral city. Every foe counts its blow in with a bell. Listen, and you can still it.",
    still: knell,
    alt: "A bell-founder with a long hammer faces a blindfolded giant who swings a church bell, under a ceiling of sea",
    stripe: "#d08a34",
  },
  {
    game: "fairshare",
    kind: "First-person puzzle",
    text: "A glove takes size from one thing and gives it to another. The sum never changes. 34 rooms.",
    still: fairshare,
    alt: "A large yellow ruler over a deep brick shaft, a string of blue light from a parcel to the glove, a sunny corridor behind",
    stripe: "#c8553d",
  },
  {
    game: "tubthumpers",
    kind: "Toy boat sport",
    text: "Wind up a boat, make waves, and send the big ball down their pipe. Alone, or two at one screen.",
    still: tubthumpers,
    alt: "Toy boats chase a big striped ball across a sunlit bathtub",
    stripe: "#d5341f",
  },
  {
    game: "slowacre",
    kind: "A farm that walks",
    text: "A small farm on the back of a very old tortoise who is on her way somewhere.",
    still: slowacre,
    alt: "Evening on a lake: a giant tortoise wades through it with lit houses on her shell, and lanterns float on the water",
    stripe: "#b0482a",
  },
  {
    game: "secondhand",
    kind: "Time-loop defence",
    text: "The same thirty seconds, again and again. Each time you fight beside everybody you have been before.",
    still: secondhand,
    alt: "A keeper in a red coat with a lamp on a staff stands among blue ghosts of the same keeper before the burning lamp in the middle of a giant clock face",
    stripe: "#e6b557",
  },
  {
    game: "plumb",
    kind: "Balance puzzle",
    text: "Pim the dormouse crosses a world that hangs on one giant mobile. Every step tips the balance. A first test.",
    still: plumb,
    alt: "Pim, a dormouse in blue dungarees with goggles, on a round garden island that hangs on threads over a sea of clouds",
    stripe: "#f3b06a",
  },
  {
    game: "happypath",
    kind: "BPMN puzzle",
    text: "A BPMN diagram becomes a world. You are the hare that runs through it, and redraws what is wrong.",
    still: happypath,
    alt: "A hare in a teal courier's coat and a red scarf runs through an open gate and over a stone bridge",
    stripe: "#e0523a",
  },
  {
    game: "rugrailway",
    kind: "For ages 4 to 7",
    text: "Draw a line on the rug and it becomes wooden track. One tap, and you ride the train.",
    still: rugrailway,
    alt: "A wooden toy train on a patterned rug in morning sun, with a knitted bear beside the track",
    stripe: "#e9ae3a",
  },
  {
    game: "keeplight",
    kind: "Learning cards",
    text: "Your own words and sums as lamps on an island. Each one burns as brightly as you know it.",
    still: keeplight,
    alt: "A small island at night, full of lit lamps, with a striped lighthouse behind it",
    stripe: "#ffc566",
  },
  {
    game: "gallery",
    kind: "Museum",
    text: "Real paintings and sculptures after closing time, and a lift to five stranger places.",
    still: gallery,
    alt: "A long marble hall under a glass vault, stripes of sun on the floor and a seated marble figure at the end",
    stripe: "#d9b36a",
  },
];
