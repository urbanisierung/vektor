/** What there is to do, in the order of `TASKS` in crates/hudson/src/tasks.rs: the index is what the sim speaks of. */

/** `route`: a stage of a long way, which goes on in the next place. */
export type TaskKind = "run" | "landing" | "errand" | "tour" | "route";
export interface Task {
  id: string;
  kind: TaskKind;
  /** Bits `1 << Aircraft.light` and so on: who can do it. */
  machines: number;
  /** Where, as `openCity` counts them. */
  place: number;
}
const K = 1;
const H = 2;
const W = 4;
const task = (id: string, kind: TaskKind, machines: number, place = 0): Task => ({
  id,
  kind,
  machines,
  place,
});
/** As `Place` in crates/hudson/src/place.rs numbers them. */
const KARLSRUHE = 1;
const ALLGAEU = 2;
const DOLOMITES = 3;
const VENICE = 4;
const MONT_BLANC = 5;
const COSTA_BRAVA = 6;
const BARCELONA = 7;
const COMO = 8;
const CINQUE_TERRE = 9;
const LATIUM = 10;
const JUNGFRAU = 11;
const MATTERHORN = 12;
const RIVIERA = 13;
const LORELEY = 14;
const COLOGNE = 15;
const AMSTERDAM = 16;
const ILE_DE_FRANCE = 17;
const ETRETAT = 18;
const MONT_SAINT_MICHEL = 19;

export const TASKS: readonly Task[] = [
  /** Under the bridges of the East River, against the clock. */
  task("bridge-run", "run", K | H | W),
  task("land-jfk", "landing", K),
  task("land-laguardia", "landing", K),
  task("land-newark", "landing", K),
  task("land-teterboro", "landing", K),
  task("land-east-river", "landing", H),
  /** Beside the Statue of Liberty. */
  task("land-upper-bay", "landing", H),
  /** On the East River at 34th Street. */
  task("land-heliport", "landing", W),
  /** A flat roof in Midtown. */
  task("land-roof", "landing", W),
  /** Lower Manhattan from the harbour while the sun goes down. */
  task("photo-sunset", "errand", K | H | W),
  /** To a pier in Brooklyn. */
  task("parcel-pier", "errand", H | W),
  /** To Governors Island. */
  task("parcel-island", "errand", W),
  /** Around Manhattan at dusk, by itself. */
  task("evening-tour", "tour", K | H | W),
  /** Up the Murg into the Black Forest and down to Baden-Baden, against the clock. */
  task("murg-run", "run", K | H | W, KARLSRUHE),
  task("land-fkb", "landing", K, KARLSRUHE),
  /** Grass. */
  task("land-baldenau", "landing", K, KARLSRUHE),
  task("land-rhine", "landing", H, KARLSRUHE),
  task("land-goldkanal", "landing", H, KARLSRUHE),
  /** Beside the old tower. */
  task("land-turmberg", "landing", W, KARLSRUHE),
  task("parcel-clinic", "errand", W, KARLSRUHE),
  /** To the top of the hill. */
  task("parcel-merkur", "errand", W, KARLSRUHE),
  task("parcel-rheinstetten", "errand", K | W, KARLSRUHE),
  /** The palace and its avenues from the north. */
  task("photo-palace", "errand", K | H | W, KARLSRUHE),
  /** Round the city and the first hills, by itself. */
  task("karlsruhe-tour", "tour", K | H | W, KARLSRUHE),
  /** From Karlsruhe over the Alps to Venice, a place a stage. */
  task("venice-1", "route", K | H | W, KARLSRUHE),
  task("venice-2", "route", K | H | W, ALLGAEU),
  task("venice-3", "route", K | H | W, DOLOMITES),
  /** Down on the Lido, or on the lagoon. */
  task("venice-4", "route", K | W, VENICE),
  task("venice-4-water", "route", H, VENICE),
  /** Grass, between the mountains. */
  task("land-reutte", "landing", K, ALLGAEU),
  task("land-plansee", "landing", H, ALLGAEU),
  /** The plateau below the summit. */
  task("land-zugspitze", "landing", W, ALLGAEU),
  task("land-drei-zinnen", "landing", W, DOLOMITES),
  task("land-marco-polo", "landing", K, VENICE),
  task("land-lagoon", "landing", H, VENICE),
  /** A playing field. */
  task("land-sant-elena", "landing", W, VENICE),
  /** From Karlsruhe over Mont Blanc and along the Costa Brava to Barcelona. */
  task("barcelona-1", "route", K | H | W, KARLSRUHE),
  task("barcelona-2", "route", K | H | W, MONT_BLANC),
  task("barcelona-3", "route", K | H | W, COSTA_BRAVA),
  task("barcelona-4", "route", K | W, BARCELONA),
  task("barcelona-4-water", "route", H, BARCELONA),
  /** From Karlsruhe over Lake Como and along the Cinque Terre to Rome. */
  task("rome-1", "route", K | H | W, KARLSRUHE),
  task("rome-2", "route", K | H | W, COMO),
  task("rome-3", "route", K | H | W, CINQUE_TERRE),
  task("rome-4", "route", K | W, LATIUM),
  task("rome-4-water", "route", H, LATIUM),
  /** One landing each on these ways. */
  task("land-emosson", "landing", H, MONT_BLANC),
  task("land-mer-de-glace", "landing", W, MONT_BLANC),
  task("land-empuriabrava", "landing", K, COSTA_BRAVA),
  task("land-roses", "landing", H, COSTA_BRAVA),
  task("land-montgri", "landing", W, COSTA_BRAVA),
  task("land-el-prat", "landing", K, BARCELONA),
  task("land-beach", "landing", H, BARCELONA),
  task("land-montjuic", "landing", W, BARCELONA),
  task("land-bellagio", "landing", H, COMO),
  task("land-como", "landing", H, COMO),
  task("land-magreglio", "landing", W, COMO),
  task("land-sarzana", "landing", K, CINQUE_TERRE),
  task("land-gulf", "landing", H, CINQUE_TERRE),
  task("land-palmaria", "landing", W, CINQUE_TERRE),
  task("land-fiumicino", "landing", K, LATIUM),
  task("land-ostia", "landing", H, LATIUM),
  task("land-vatican", "landing", W, LATIUM),
  /** From Karlsruhe past the Jungfrau and the Matterhorn to the Riviera. */
  task("riviera-1", "route", K | H | W, KARLSRUHE),
  task("riviera-2", "route", K | H | W, JUNGFRAU),
  task("riviera-3", "route", K | H | W, MATTERHORN),
  task("riviera-4", "route", K | W, RIVIERA),
  task("riviera-4-water", "route", H, RIVIERA),
  /** One landing each on this way. */
  task("land-reichenbach", "landing", K, JUNGFRAU),
  task("land-brienz", "landing", H, JUNGFRAU),
  /** Between the cliffs. */
  task("land-lauterbrunnen", "landing", W, JUNGFRAU),
  task("land-mattmark", "landing", H, MATTERHORN),
  /** Snow. */
  task("land-theodul", "landing", W, MATTERHORN),
  task("land-nice", "landing", K, RIVIERA),
  task("land-villefranche", "landing", H, RIVIERA),
  task("land-monaco", "landing", W, RIVIERA),
  /** From Karlsruhe down the Rhine to Amsterdam. */
  task("amsterdam-1", "route", K | H | W, KARLSRUHE),
  task("amsterdam-2", "route", K | H | W, LORELEY),
  task("amsterdam-3", "route", K | H | W, COLOGNE),
  task("amsterdam-4", "route", K | W, AMSTERDAM),
  task("amsterdam-4-water", "route", H, AMSTERDAM),
  /** One landing each on this way. */
  task("land-nannhausen", "landing", K, LORELEY),
  task("land-braubach", "landing", H, LORELEY),
  task("land-loreley", "landing", W, LORELEY),
  task("land-cologne-bonn", "landing", K, COLOGNE),
  task("land-wesseling", "landing", H, COLOGNE),
  task("land-poll", "landing", W, COLOGNE),
  task("land-schiphol", "landing", K, AMSTERDAM),
  task("land-ijmeer", "landing", H, AMSTERDAM),
  task("land-museumplein", "landing", W, AMSTERDAM),
  /** From Karlsruhe west to Mont-Saint-Michel. */
  task("montsaintmichel-1", "route", K | H | W, KARLSRUHE),
  task("montsaintmichel-2", "route", K | H | W, ILE_DE_FRANCE),
  task("montsaintmichel-3", "route", K | H | W, ETRETAT),
  task("montsaintmichel-4", "route", K | W, MONT_SAINT_MICHEL),
  task("montsaintmichel-4-water", "route", H, MONT_SAINT_MICHEL),
  /** One landing each on this way. */
  task("land-le-bourget", "landing", K, ILE_DE_FRANCE),
  task("land-seine", "landing", H, ILE_DE_FRANCE),
  task("land-issy", "landing", W, ILE_DE_FRANCE),
  task("land-octeville", "landing", K, ETRETAT),
  task("land-etretat", "landing", H, ETRETAT),
  task("land-aval", "landing", W, ETRETAT),
  task("land-granville", "landing", K, MONT_SAINT_MICHEL),
  task("land-tombelaine", "landing", H, MONT_SAINT_MICHEL),
  task("land-salt-meadow", "landing", W, MONT_SAINT_MICHEL),
];
