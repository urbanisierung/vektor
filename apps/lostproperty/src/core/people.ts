/** Who comes to the counter with a case of the day, what they have lost, and how they say it. */
import { type Case, type Clue, COLOURS, type Jar, LIDS, SIZES, SOUNDS, WARMTHS } from "./daily";

export interface Customer {
  /** The figure that comes. */
  who: string;
  name: string;
  /** `*` stands for what is lost. */
  hello: string;
  wrong: readonly string[];
  thanks: string;
}
export const CUSTOMERS: readonly Customer[] = [
  { who: "crumb", name: "Mrs Crumb", hello: "Morning, my love. I've lost *. I had it when I put the kettle on.", wrong: ["No, my love. Somebody'll be glad of that one, but not me.", "That's never mine. Mine had more butter about it."], thanks: "That's the one! There'll be a bun in this for you. There'll be two." },
  { who: "halt", name: "Mr Halt", hello: "Clerk. A private matter. I have lost *. And I can now say so in a complete sentence.", wrong: ["No. That would be somebody else's, on somebody else's platform.", "I'm afraid not. I should know. I'd have labelled it."], thanks: "In perfect order. I shall mention it at breakfast." },
  { who: "tarry", name: "Mrs Tarry", hello: "Hello, dear. No hurry. I've lost *. I've only just come in to say so. An hour ago.", wrong: ["Not that one, dear. But isn't it nice to look.", "No. Take your time, dear. I've brought mine."], thanks: "There it is. I'll sit down with it for a while." },
  { who: "linger", name: "Mr Linger", hello: "According to yesterday's paper I've lost *. I thought I'd better come and see.", wrong: ["That isn't it. It says so here, under Weather.", "No. That one's in the paper every week."], thanks: "That's it. I shall read about it with great interest." },
  { who: "dot", name: "Dot", hello: "I'm ten. I've lost *. It wasn't my fault. It was a bit my fault.", wrong: ["No! That's a grown-up's.", "That's not it. Can I shake it, though?"], thanks: "YES! I'm going to lose it again right now!" },
  { who: "strake", name: "Augusta Strake", hello: "Clerk! Lost * between here and the pole. Came straight back for it. Straight!", wrong: ["Wrong latitude altogether.", "No. I'd have followed that one off a cliff, and did."], thanks: "Ha! Knew I'd left it in a jar. Onwards!" },
  { who: "dunn", name: "Mr Dunn", hello: "Good day. In the third column I am short of *. I have checked it both ways.", wrong: ["That doesn't add up, I'm afraid.", "It's a fine one. It would leave me with one too many."], thanks: "And nothing carried over. How very satisfying." },
  { who: "ida", name: "Ida Gnomon", hello: "Three minutes past nine. I've lost *. It was there at one minute past.", wrong: ["No. That one ticks wrong.", "Not mine. It's running slow, and it's a jar."], thanks: "Four minutes past nine. That's what I call a repair." },
  { who: "serafina", name: "Serafina Bell", hello: "Darling! I've lost *, in the middle of the second act, in front of everybody!", wrong: ["No, darling. That's for the chorus.", "Mine makes an entrance. That one came by tram."], thanks: "Bravo, darling! Take a bow! No, a deeper one!" },
  { who: "pim", name: "Pim Motley", hello: "I had to play a man who's lost *. And now look. I've overdone it again.", wrong: ["No. I could play it as if it were mine, but no.", "That's a prop. I know one when I'm one."], thanks: "It's mine! I'm so happy that I can hardly act it." },
  { who: "nil", name: "Mr Nil", hello: "I regret to say that I've lost *. It isn't like me. Nothing is.", wrong: ["No. I've been practising that word.", "I'm sorry, no. We're fully booked for that sort of thing."], thanks: "Yes. You see, I do know that one, too." },
  { who: "grote", name: "Grote", hello: "I've had my coat over *, and now there's only the coat.", wrong: ["No. I'd remember. I hung it up next to a bowler.", "That belongs to number forty-four."], thanks: "That's it. I'll give you a number for it." },
  { who: "winifred", name: "Winifred Quarrell", hello: "I've lost *. Edgar says I haven't. That's how I know.", wrong: ["No. That's exactly what Edgar would've picked.", "Wrong. But politely wrong, I'll give you that."], thanks: "There. Now I can go home and be right." },
  { who: "edgar", name: "Edgar Quarrell", hello: "Winifred says I've lost *. I say I've only put it somewhere. Is this somewhere?", wrong: ["No. Don't tell Winifred that I had to look.", "Not that. Although I'd argue it's close."], thanks: "It was here all the time. That's what I'll tell her." },
  { who: "jonty", name: "Jonty Marl", hello: "We're back from the lake, and I've lost *. I think it was during the rowing.", wrong: ["No, that's not it. My feet would know.", "I don't. Oh, how nice, I can say that now. I don't."], thanks: "I do! I mean, it is!" },
  { who: "bassavel", name: "Count Bassavel", hello: "I had wagered * against a lady's glove. I have the glove. It is a left one.", wrong: ["One of us is bluffing, and it is the jar.", "I pass."], thanks: "One. That is how many I wanted. You see, I can count." },
  { who: "stubb", name: "Fennimore Stubb", hello: "We demand the return of *! We're one person, but we demand it firmly!", wrong: ["We reject this jar!", "Not that one! No jar shall be judged by its lid, but no!"], thanks: "Victory! We'll need a smaller placard!" },
  { who: "youth", name: "the Youth", hello: "I've lost *. Again. It keeps rolling off when I run.", wrong: ["Nah. That's for old people. Like thirty.", "No. But it'd make a good goalpost."], thanks: "That's it! See you tomorrow, then." },
  { who: "after", name: "the Afterthought", hello: "And another thing! I've lost *! I thought of it just as I'd gone out!", wrong: ["No. Oh, and also: no.", "Not that. I'd have thought of something to say about it by tonight."], thanks: "That's it! Goodbye! Oh, and: thank you!" },
  { who: "pell", name: "Miss Pell", hello: "One: good morning. Two: I've lost *. Three: I know the regulations, I'll describe it.", wrong: ["One: no.", "Rule Two. I described it, and that isn't it."], thanks: "One: yes. Two: thank you. Three: you're better at this than I was." },
]; // prettier-ignore

/** What one can lose, and what the ledger says about it afterwards. */
export const THINGS: readonly (readonly [thing: string, ledger: string])[] = [
  ["my sense of occasion", "Was found at a wedding, where else."],
  ["my place in a book", "Page 212. It was just getting good."],
  ["my touch", "Handled with care."],
  ["my bearings", "All eight, in a bag, oiled."],
  ["the plot", "It thickened a little in the jar."],
  ["my voice of reason", "It had been talking to the coat stand. The coat stand was convinced."],
  ["my beauty sleep", "Four hours, hardly used."],
  ["the thread of the evening", "Wound up neatly."],
  ["my footing", "Found at the bottom of the stairs."],
  ["my grip", "It would not let go of the shelf."],
  ["a sure thing", "It was less sure after a night on the shelf."],
  ["my good name", "Spelt correctly, for once."],
  ["the benefit of a night's sleep", "One night. Slightly creased."],
  ["the right word", "It came to us in the bath."],
  ["my cool", "Kept on the window sill."],
  ["my composure", "In one piece."],
  ["the last of my summer", "About a teaspoon. It still buzzes."],
  ["my sweet tooth", "Found in a bun."],
  ["a good excuse", "Barely needed any repairs."],
  ["my Sunday best", "It had got mixed up with a Tuesday."],
  ["a second wind", "Blew in under the door."],
  ["my green fingers", "Two. The rest are at home."],
  ["the bigger picture", "Had to be handed in rolled up."],
  ["the moral of a story", "It was that one should label things."],
  ["my flair", "It arrived with a flourish, and signed for itself."],
  ["the high ground", "A square yard, with a view."],
  ["my edge", "Wrapped in newspaper, for safety."],
  ["my marching orders", "They had already left by the time we looked."],
  ["a head start", "It got here long before its owner."],
  ["my sense of proportion", "About so big."],
  ["the element of surprise", "Nobody saw it come in."],
  ["my inner child", "Was given an apple and a chair."],
  ["a stroke of luck", "It purred when stroked."],
  ["my common sense", "Turned out to be quite rare."],
  ["a promising silence", "Didn't say what it promised."],
  ["the finer points", "Kept in a pincushion."],
  ["my morning mood", "Has been spoken to."],
  ["the tune I had in my head", "It is now in ours."],
  ["my foregone conclusion", "We saw it coming."],
  ["a moment", "It only took one."],
]; // prettier-ignore

/** The word after "your", for what somebody else says about it. */
export const yours = (thing: string): string => thing.replace(/^my /, "your ").replace(" I had in my head", " you had in your head"); // prettier-ignore

const LOOKS: Readonly<Record<keyof Jar, readonly string[]>> = { colour: COLOURS, sound: SOUNDS, warmth: WARMTHS, lid: LIDS, size: SIZES }; // prettier-ignore
export const wordOf = (trait: keyof Jar, value: number): string => LOOKS[trait][value]!;
const IS: Readonly<Record<keyof Jar, readonly string[]>> = {
  colour: ["It glows red, like a cheek that's been slapped.", "It's amber. Like weak tea in good light.", "It's green, I'm sure of that. Green as a signal.", "It's blue. Like four in the morning."],
  sound: ["It never made a sound.", "It hums. Not well, but gladly.", "It rattles when nobody's touching it.", "It whispers. I never caught what."],
  warmth: ["It's cold to the touch.", "It's lukewarm. It could never decide.", "It's warm, as if somebody had just sat on it."],
  lid: ["There's a cork in it.", "It's got a brass lid.", "It's sealed with wax."],
  size: ["It's a small one. I travel light.", "It's middling. Neither here nor there.", "It's a large one. One notices when it's gone."],
}; // prettier-ignore
const NOT: Readonly<Record<keyof Jar, readonly string[]>> = {
  colour: ["Not red, whatever else.", "It wasn't amber. I'd have drunk it.", "It isn't green.", "Anything but blue."],
  sound: ["It was never silent. I'd have liked that, some evenings.", "It doesn't hum. I'd have hummed along.", "It doesn't rattle. I'm not that sort of person.", "It doesn't whisper. It says it out loud or not at all."],
  warmth: ["It isn't cold.", "It's not lukewarm. I can't abide lukewarm.", "It isn't warm. It never really was."],
  lid: ["No cork. I'd have opened it by now.", "Not a brass lid. That was my aunt's.", "No wax on it."],
  size: ["It isn't small.", "It isn't middling. It has opinions.", "It isn't a large one."],
}; // prettier-ignore
/** With this one the row is described: "the red one". */
const ONE: Readonly<Record<keyof Jar, readonly string[]>> = {
  colour: ["a red one", "an amber one", "a green one", "a blue one"],
  sound: ["a silent one", "one that hums", "one that rattles", "one that whispers"],
  warmth: ["a cold one", "a lukewarm one", "a warm one"],
  lid: ["one with a cork", "one with a brass lid", "one with wax on it"],
  size: ["a small one", "a middling one", "a large one"],
}; // prettier-ignore
const ALONE: Readonly<Record<keyof Jar, string>> = {
  colour: "No other jar here has its colour.",
  sound: "It's the only one here that sounds like that.",
  warmth: "None of the others is as warm, or as cold, as it is.",
  lid: "It's the only one here with that sort of lid.",
  size: "It's the only one here of its size.",
};
export function say(c: Clue): string {
  if (c.kind === "end") return "It stands at one end of the row. It likes to be by itself.";
  if (c.kind === "alone") return ALONE[c.trait];
  if (c.kind === "is") return IS[c.trait][c.value]!;
  if (c.kind === "not") return NOT[c.trait][c.value]!;
  if (c.kind === "either") {
    const [a, b] = [wordOf(c.trait, c.value), wordOf(c.trait, c.other)];
    if (c.trait === "lid") return `It's shut with ${a} or with ${b}. I was never good with lids.`;
    if (c.trait === "sound") return `It's ${a} or it's ${b}. It depends who's listening.`;
    return `It's either ${a} or ${b}. Don't press me.`;
  }
  const one = ONE[c.trait][c.value]!;
  if (c.kind === "beside") return `It's standing right next to ${one}. They seem to get on.`;
  return c.kind === "left" ? `Directly to the right of it there's ${one}.` : `Directly to the left of it there's ${one}.`; // prettier-ignore
}
/** A jar in words, for those who do not see it. */
export const inWords = (j: Jar): string => `${wordOf("size", j.size)}, ${wordOf("colour", j.colour)}, ${wordOf("sound", j.sound)}, ${wordOf("warmth", j.warmth)}, ${j.lid === 0 ? "a cork" : j.lid === 1 ? "a brass lid" : "sealed with wax"}`; // prettier-ignore
export const customer = (c: Case): Customer => CUSTOMERS[c.person]!;
export const thingOf = (c: Case): string => THINGS[c.thing]![0];
