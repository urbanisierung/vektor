/** What the fans hold up, and a few words on each club and its city. */
import { type Club, type Hex } from "./list";

export interface Banner {
  text: string;
  /** How the cloth is painted behind the words: plain, or `ground` with bands of `second`. */
  design: "plain" | "stripes" | "hoops" | "quarters" | "rays" | "border";
  ground: Hex;
  second: Hex;
  ink: Hex;
  /** Painted beside the words with `crestOf`. */
  crest: boolean;
}

/** Three each: the big one of the standing end, one on the fence, one on two poles. */
const WORDS: Readonly<Record<string, readonly [string, string, string]>> = {
  lanterns: ["KEEP THE LAMP LIT", "NIGHT SHIFT E17", "WE SEE IN THE DARK"],
  belvedere: ["PLUS HAUT, PLUS LOIN", "LA VUE EST À NOUS", "LES GUETTEURS"],
  verbena: ["QUE NO ACABE LA FIESTA", "PEÑA LA FLOR", "SIEMPRE DE VERBENA"],
  tramuntana: ["BUFA FORT!", "COLLA DEL VENT", "NI UN DIA SENSE VENT"],
  isar: ["VOM BERG ZUM FLUSS", "KURVE FLOSSLÄNDE", "IMMER FLUSSAUFWÄRTS"],
  spree: ["VOLLE SPANNUNG", "BLOCK KESSELHAUS", "NACHTSTROM"],
  navigli: ["SOTTO IL PONTE, SOPRA TUTTI", "I BARCAIOLI", "L'ACQUA NON SI FERMA"],
  pigna: ["DURA COME UNA PIGNA", "RADICI PROFONDE", "I PINAROLI"],
  grachten: ["ALTIJD BOVEN WATER", "VAK DE SLUIS", "DE GEVELS STAAN"],
  farol: ["LUZ NO NEVOEIRO", "GENTE DO CAIS", "NUNCA À DERIVA"],
  bogaz: ["İKİ YAKA TEK YÜREK", "İSKELE TRİBÜNÜ", "AKINTIYA KARŞI"],
  prater: ["DAS RAD DREHT SICH", "SEKTOR GONDEL", "OBEN BLEIM!"],
  orloj: ["NÁŠ ČAS PŘICHÁZÍ", "HODINÁŘI", "KAŽDOU HODINU S VÁMI"],
  havnen: ["ALDRIG I LÆ", "KAJENS FOLK", "FULD SEJL"],
  glafka: ["ΤΗ ΝΥΧΤΑ ΒΛΕΠΟΥΜΕ", "ΟΙ ΞΑΓΡΥΠΝΟΙ", "ΣΟΦΙΑ ΚΑΙ ΨΥΧΗ"],
  looms: ["WOVEN TOGETHER", "THE BOBBIN END", "NOT ONE LOOSE THREAD"],
};

export function bannersOf(club: Club): readonly Banner[] {
  const [end, fence, poles] = WORDS[club.id]!;
  const { shirt, second, print } = club.home;
  const make = (
    text: string,
    design: Banner["design"],
    ground: Hex,
    other: Hex,
    ink: Hex,
    crest: boolean,
  ): Banner => ({ text, design, ground, second: other, ink, crest });
  return [
    make(end, "border", shirt, second, print, true),
    make(fence, "plain", print, shirt, shirt, false),
    make(poles, club.home.pattern === "hoops" ? "hoops" : "quarters", shirt, second, print, false),
  ];
}

export interface Texts {
  club: string;
  city: string;
}
const t = (club: string, city: string): Texts => ({ club, city });
const TEXTS: Readonly<Record<string, Texts>> = {
  lanterns: t(
    "Founded by the men who lit the gas lamps, the Lanterns still kick off best after dusk. Their ground is so tight that wingers can hear their own names muttered.",
    "London never agrees on anything, least of all on football. Every borough is sure the others are doing it wrong.",
  ),
  belvedere: t(
    "Belvédère began as a painters' eleven on a hill with a view. They would still rather score one beautiful goal than three plain ones.",
    "Paris watches football from café terraces with one eyebrow raised. When it is won over, it sings until the last train.",
  ),
  verbena: t(
    "Named after the flower worn at summer street fairs, Verbena play as if the band were still on. Their forwards are adored, their defenders forgiven.",
    "Madrid eats late and celebrates later. A Sunday match is only the start of the evening.",
  ),
  tramuntana: t(
    "Tramuntana take their name from the north wind that slams shutters. They press in gusts and rarely give an opponent time to close the window.",
    "Barcelona lives between the hills and the sea. Its children learn to pass the ball in squares no bigger than a penalty area.",
  ),
  isar: t(
    "Isar were raftsmen's sons who played on the gravel banks of the river. Patient in the build-up and cold in front of goal, they are hard to sweep away.",
    "Munich likes its mountains close and its beer gardens full. It expects to win and brings a snack while it waits.",
  ),
  spree: t(
    "Spree play in an old power station by the river, and the noise has nowhere to go. They run more than anyone and are proud of it.",
    "Berlin rebuilds itself every few years and complains each time. Its football crowds are loud, mixed and up all night.",
  ),
  navigli: t(
    "Born on the towpaths, Navigli wear the pink of canal-side house fronts at sunset. Their defence opens for nobody and their midfield flows around everyone.",
    "Milan dresses well even for the rain. Here a sloppy first touch is noticed twice.",
  ),
  pigna: t(
    "Pigna chose the pine cone: rough outside, full of seeds. No club in the league brings through more players of its own.",
    "Rome has seen empires come and go and still cannot sit calmly through a corner. Umbrella pines shade the walk to the ground.",
  ),
  grachten: t(
    "Grachten were founded by lock keepers who knew when to hold and when to let go. Their passing triangles are as neat as the gables on their badge.",
    "Amsterdam cycles to the match in any weather. The ground by the sluice smells of rain and fried dough.",
  ),
  farol: t(
    "Farol played their first games beside the lighthouse, between two shifts of the pilot boats. When the night is foggy, their fans say, they cannot lose.",
    "Lisbon climbs its hills in yellow trams. From the upper stand one can watch the ships and miss a goal.",
  ),
  bogaz: t(
    "Boğaz unite supporters from both shores of the strait. They swim against the current and love a late winner.",
    "Istanbul spans two continents and one very long traffic jam. The ferries run full of scarves on match day.",
  ),
  prater: t(
    "Prater started as the eleven of the showmen at the fairground. The big wheel turns, and so does their luck.",
    "Vienna takes its coffee slowly and its football personally. An old man at the next table will explain what went wrong.",
  ),
  orloj: t(
    "Orloj are a club of clockmakers, small and precise. Their set pieces run to the second.",
    "Prague counts its towers and then counts them again. Under the old clock every result is discussed until the next hour strikes.",
  ),
  havnen: t(
    "Havnen are the dockers' club, built to play into a head wind. They do not go to ground unless they must.",
    "Copenhagen rides to the harbour with blankets on its knees. It cheers politely for ten minutes and then not politely at all.",
  ),
  glafka: t(
    "Glafka take the little owl for their own, patient and wide awake. They read a game better than they run it.",
    "Athens sits out on balconies until long after midnight. In summer the whole street can tell who has scored.",
  ),
  looms: t(
    "The Looms grew out of a weaving shed on the night shift. They work every thread of the pitch and unravel late in no match.",
    "Manchester makes things and argues about them in the drizzle. Saturday is still sacred.",
  ),
};

export function textsOf(club: Club): Texts {
  return TEXTS[club.id]!;
}
