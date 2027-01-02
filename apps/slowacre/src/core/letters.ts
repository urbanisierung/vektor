/** A letter each morning. Most are from Hesper Quayle, who had the farm before; the gull brings the rest. */
import type { Place } from "./goods";
import type { PersonId } from "./people";

export interface Letter {
  id: string;
  from: string;
  text: readonly string[];
  /** All that are given have to be true. */
  when?: {
    /** On exactly this morning of the first round. */
    day?: number;
    place?: Place;
    /** The morning on which one comes into the place. */
    arrive?: boolean;
    /** Lives aboard; `after`: and so many of their scenes are over. */
    friend?: PersonId;
    after?: number;
    /** From this leg on, counted from 0. */
    leg?: number;
    round?: number;
    /** So many plates are open. */
    plates?: number;
    /** She is tired, thirsty, or lopsided. */
    state?: "tired" | "thirsty" | "leaning" | "happy";
  };
}
const HESPER = "Hesper Quayle";

export const LETTERS: readonly Letter[] = [
  // ---- the first days ----
  {
    id: "first",
    from: HESPER,
    when: { day: 1 },
    text: [
      "Dear whoever has woken up on my tortoise,",
      "You lay down on a small hill to wait for the ferry. I know. So did I. The hill got up. Don't be alarmed; she does nothing suddenly.",
      "Her name is Marrow. She is older than the road. On her back there is a farm, which was mine and is now, unless you object by noon, yours. The kettle is good. The hut leaks only in the corner where one doesn't sleep.",
      "There are twelve beds on the Shoulder, and seeds in the tin. Begin with that. She'll do the walking.",
      "P.S. I'll write each morning. I have left the letters with a gull, in order. I have not told the gull what is in them, and it's furious.",
    ],
  },
  {
    id: "water",
    from: HESPER,
    when: { day: 2 },
    text: [
      "You will have noticed that things grow at night. Everything decent does. Water a bed by day, and the night does the rest.",
      "Forget to water, and it grows slowly. That's all. Nothing on this farm dies of being forgotten. I had to leave it alone for a week once, with a cold, and it had only become a little reproachful.",
    ],
  },
  {
    id: "itch",
    from: HESPER,
    when: { day: 3 },
    text: [
      "If the ground shivers, that isn't an earthquake. She itches. She can't reach it. Imagine having a back like that and no way of getting at it.",
      "Take the broom, go to where the bark flakes off, and scratch until she sighs. You'll know the sigh. Cups move.",
      "She doesn't say thank you. She opens another plate of the shell when she feels like it, and that is better.",
    ],
  },
  {
    id: "lean",
    from: HESPER,
    when: { day: 4 },
    text: [
      "A word about weight. In my second year I put everything on the left, because of the sunsets. She walked in a circle for four days, too polite to mention it.",
      "So: if something heavy goes left, let something heavy go right. When the soup stands level in the bowl, you've got it.",
    ],
  },
  {
    id: "chest",
    from: HESPER,
    when: { day: 5 },
    text: [
      "At the Nape, beside the map, stands a chest. It's for the end of the road.",
      "Put in something from every country you walk through: one thing that you grew there and that was happy there; one thing the road has blown aboard; one thing off your line.",
      "Don't ask me what for. I'd have to cry on the paper, and the gull charges extra for damp ones.",
    ],
  },
  {
    id: "villages",
    from: HESPER,
    when: { day: 6 },
    text: [
      "When she comes to a village she stands still, and people come up in the basket. They'll bring buttons. Everybody on this road pays in buttons; they are pretty, they hold things together, and no king has ever put his head on one.",
      "Listen to them as well. They know what's behind the next bend. And if one of them has a bag along and doesn't look down at the village any more, then put the kettle on. You'll need another house.",
    ],
  },
  {
    id: "fork",
    from: HESPER,
    when: { day: 7 },
    text: [
      "Soon there will be a fork. She'll stop and look at you. That's all she wants to know from you: this way or that way? The rest she knows by herself.",
      "There is no wrong one. I say so because I once lay awake for two nights over it. One way had canyons. The other one had soup.",
    ],
  },
  {
    id: "jar",
    from: HESPER,
    when: { day: 9 },
    text: [
      "On the shelf over the stove there's a jam jar full of buttons. That's the Bet. Everybody who comes aboard puts in one button and says where they think that she's going.",
      "I've heard: the sea. The end of the world. A dentist. Nowhere. One very small man said 'to me', and got off, disappointed.",
      "I know the answer. I lost.",
    ],
  },
  // ---- places ----
  {
    id: "to-birch",
    from: HESPER,
    when: { place: "birch", arrive: true },
    text: [
      "So you've come to the birches. Eat the paperleaf, but read it first; I found a proposal of marriage on one. It wasn't to me, but it was very well put.",
      "In the hills she likes to rub against the trunks. Keep your washing in.",
    ],
  },
  {
    id: "to-canyon",
    from: HESPER,
    when: { place: "canyon", arrive: true },
    text: [
      "The Red Cut. Now you'll learn what water is. You have one barrel, a dozen thirsty beds, and somebody very large who'd never ask.",
      "Give it to her first. The beans will get over it. And look up at night. It's the best thing about dry air: nothing in between.",
    ],
  },
  {
    id: "to-snow",
    from: HESPER,
    when: { place: "snow", arrive: true },
    text: [
      "You're up on the Pass, then. The beds are warm from below, so go on sowing, even if you feel silly with the snow falling into the furrows.",
      "I used to sit with my back against the shell up there, in the evening. She's a stove, if you know where to lean. The place is worn smooth. I wasn't the first.",
    ],
  },
  {
    id: "to-lake",
    from: HESPER,
    when: { place: "lake", arrive: true },
    text: [
      "On the Lake you needn't carry water. Try it anyway, for a day. It's funny how the arms ask for it.",
      "The lanterns are for people who are missed. You'll want to know if she knows that. I watched her feet for nine days. She knows.",
      "I put one out as well, that year. Yellow. It's probably still going about there. If you see it, say hello from me. You needn't say more than that. He never liked fuss.",
    ],
  },
  {
    id: "to-coast",
    from: HESPER,
    when: { place: "coast", arrive: true },
    text: [
      "Now you smell it, don't you? Apples, and behind them the salt.",
      "She'll walk differently from now on. She'll look up at corners. Don't slow her down with too many turnips. And have a look into the chest, there's still time to put something in.",
      "I won't write what is coming. I'll only say: wash your face on the last morning. I didn't, and I have regretted it, in all the drawings.",
    ],
  },
  {
    id: "back-marsh",
    from: HESPER,
    when: { place: "marsh", arrive: true, round: 1 },
    text: [
      "The Levels again! You wouldn't believe how many people wait for that ferry.",
      "It's the same road and not the same. She never takes it twice in the same way. If you ask me, it's so that she has something new to tell.",
    ],
  },
  // ---- how she is ----
  {
    id: "tired",
    from: HESPER,
    when: { state: "tired" },
    text: [
      "Is she walking with her chin low? Then let her stand for a day. You can say so at the Nape. She won't do it by herself until it's nearly too late; in that she's like everybody I've ever liked.",
      "Don't worry about the time. There isn't anybody waiting who'd leave.",
    ],
  },
  {
    id: "thirsty",
    from: HESPER,
    when: { state: "thirsty" },
    text: [
      "When her tongue comes out on the left, she's thirsty. The trough is at the front, by the neck. Tip in what you have in the can. She drinks like a drain, and looks at you while doing it, over the edge.",
    ],
  },
  {
    id: "leaning",
    from: HESPER,
    when: { state: "leaning" },
    text: [
      "I hear that marbles roll in your hut. The gull told me; it had to land with one leg bent.",
      "Look at the little tortoise in the corner of your picture of things. If she leans, build the next heavy thing on the other side. You can also take a building down again, and nobody will laugh except the wood.",
    ],
  },
  {
    id: "happy",
    from: HESPER,
    when: { state: "happy", leg: 1 },
    text: [
      "Has she hummed yet? It comes up through your feet. The first time I thought it was the stove, and spoke to the stove about it.",
      "She only does it for people who scratch without being asked. In eleven years I got it eight times. I've got the dates.",
    ],
  },
  {
    id: "plates5",
    from: HESPER,
    when: { plates: 5 },
    text: [
      "The gull reports five plates open. It counts well for a bird that eats string.",
      "I never got past nine. After that I'd have needed another pair of hands, and I only had the one pair, and they were usually in dough.",
    ],
  },
  {
    id: "plates9",
    from: HESPER,
    when: { plates: 9 },
    text: [
      "Nine! You've caught up with me. I'd like you to know that I took the news with dignity, and that the bruise on the table is an old one.",
    ],
  },
  // ---- those who live aboard ----
  {
    id: "ot-sister",
    from: "Prudence Brack, Little Wading",
    when: { friend: "ottoline", after: 1 },
    text: [
      "To whoever is in charge of the animal,",
      "My sister writes that she is comfortable. In seventy-one years she's never used that word. Is she ill? Is she being made to say it?",
      "If she is truly comfortable, say nothing, and give her the thick socks that I enclose. If she asks: I found them. I did not knit them.",
    ],
  },
  {
    id: "ot-ferry",
    from: "The Parish of Little Wading",
    when: { friend: "ottoline", after: 4 },
    text: [
      "We have raised the ferry. It was full of eels, who'd like it back.",
      "We've put it on the green with geraniums in it. On Fridays an old gentleman's umbrella is standing in there; nobody knows who brings it. We thought that Miss Brack would want to be told, and that you would know how.",
    ],
  },
  {
    id: "ne-uncle",
    from: "Edwin Loam, Birch Hills",
    when: { friend: "nettie", after: 1 },
    text: [
      "Dear Sir or Madam,",
      "I'm the uncle of a child whose absence I have NOT noticed. Should such a child be with you, which I couldn't know, she doesn't like the skin on milk and is afraid of moths, though she says 'interested'.",
      "Please do not tell her that I wrote. Please write back at once.",
    ],
  },
  {
    id: "ne-uncle2",
    from: "Edwin Loam, Birch Hills",
    when: { friend: "nettie", after: 3 },
    text: [
      "Something arrived which I have not noticed either. It's in the good drawer. I look at it in the evenings with a lamp.",
      "I've painted her room. She wanted yellow. She doesn't have to come back because of it. It's simply yellow now, in case someone ever passes.",
    ],
  },
  {
    id: "ca-office",
    from: "Inspectorate of Mushrooms, Department Two",
    when: { friend: "casimir", after: 2 },
    text: [
      "Re: Inspector Vole, absence of.",
      "In his absence we've opened his cupboard. It contained four thousand mushrooms, all stamped NOT YET, some of them now quite tall. One is holding the door open for us.",
      "Kindly ask him where he keeps the key to the window.",
    ],
  },
  {
    id: "ca-choir",
    from: "The Choir of Upper Birk",
    when: { friend: "casimir", after: 5 },
    text: [
      "Dear Mr Vole! We heard you! On Thursday at seven, with the wind from the east! Second part, clean as a whistle!",
      "There's a place free beside the stove. It's always been free. We just never knew for whom.",
    ],
  },
  {
    id: "th-school",
    from: "Class Three, Nether Birk School",
    when: { friend: "thistle", after: 1 },
    text: [
      "dear mayor thistle, we hope you are well. we are well. the deputy says you can not read but we know better.",
      "if you want longer holidays for us please eat this letter.",
      "(It has been eaten, up to here. Underneath, a hoof print.)",
    ],
  },
  {
    id: "is-well",
    from: "The Children of Echo Wells",
    when: { friend: "ismene", after: 5 },
    text: [
      "Dear Miss Dray, THERE IS WATER IN NUMBER FOUR. It came by itself on Tuesday. Dad says it's because somebody dug further up. The cheese is wet.",
      "We've put a sign on it with your name. We spelt it right except for one letter, and Jory has made that one into a fish.",
    ],
  },
  {
    id: "do-aunt",
    from: "Aunt Philippa Pell, gardener",
    when: { friend: "dorrit", after: 3 },
    text: [
      "I hear that my niece has sat on a roof and looked at a cloud. So it's started.",
      "Do nothing. Leave seeds lying about where she'll find them. With me it was radishes. By the time I noticed, I had been happy for a week.",
    ],
  },
  {
    id: "ha-sisters",
    from: "The Silent House of the Bell",
    when: { friend: "halloran", after: 2 },
    text: [
      "(A blank sheet, folded in eight. Inside it lies a pressed snow rose. On the back, very small and crossed out twice, somebody has written: how is she.)",
    ],
  },
  {
    id: "ma-society",
    from: "The Cartographical Society",
    when: { friend: "marguerite", after: 3 },
    text: [
      "Madam. We have received your specimen. The committee has looked at it for two hours.",
      "The chairman wishes to state that hills do not commute. The rest of the committee wishes to know if there's still room up there.",
    ],
  },
  {
    id: "lu-apprentice",
    from: "Jannik, apprentice, Wickwater",
    when: { friend: "lucjan", after: 1 },
    text: [
      "Master Wick, I've made my first by myself. It was for a dog. The boy said: 'He was brown, and always glad.' I took orange.",
      "It's the only one on the whole lake that goes in circles. The boy laughed so much. Was that wrong? I thought that it was right.",
    ],
  },
  {
    id: "lu-wilma",
    from: "Wilma, Port Sallow",
    when: { friend: "lucjan", after: 5 },
    text: [
      "To the farmer. He'll never tell you, so I will: the shelf in his workshop fell on me three times, and each time he made a lantern of it, with the bump in the right place.",
      "I couldn't live in all that light. But I'm glad that there's one hanging here. See that he eats something green.",
    ],
  },
  {
    id: "ru-father",
    from: "The widow Amsel's daughter, Oarsend",
    when: { friend: "rusk", after: 5 },
    text: [
      "We heard that Rusk bakes his father's bread again. My mother used to say that you could knock on it, and somebody would open.",
      "Would he send a loaf, if a gull can carry that? We'd pay with a goose. We have a goose too many. It knows.",
    ],
  },
  // ---- any day ----
  {
    id: "socks",
    from: HESPER,
    text: [
      "I owe you an inventory. One hut. One kettle. Nineteen spoons; nobody knows why. A chair that's comfortable, and a chair for visitors. Behind the stove a pair of socks that was there when I came. I never dared.",
    ],
  },
  {
    id: "names",
    from: HESPER,
    text: [
      "I'm asked why she's called Marrow. I don't know. It's scratched into the shell by the hut, in a hand that was old when I got here. Under it, in another one: 'She answers to it, if she feels like it.' And under that, in a third: 'She doesn't answer. She agrees.'",
    ],
  },
  {
    id: "soil",
    from: HESPER,
    text: [
      "Do you know where your soil comes from? From everywhere. A bucket from each country, for as long as there have been buckets. When you plant a beet up here, it stands with one toe in the marsh and another in the snow.",
      "That's why it's never quite sure what season it is. I found that I had this in common with it.",
    ],
  },
  {
    id: "recipe",
    from: HESPER,
    text: [
      "Four paperleaves make rolls. Two hushwheats make bread. The mistake that everybody makes with moonleek is to look at it while it bakes.",
      "Cook in the evening, at the hearth, with the door open. It isn't for the smoke. It's so that whoever is walking up and down outside has an excuse.",
    ],
  },
  {
    id: "gull",
    from: "The gull (dictated)",
    text: [
      "THIS IS THE GULL. THE OLD WOMAN SAYS I MAY WRITE ONE MYSELF. YOU HAVE BEEN LEAVING THE CRUSTS ON THE WRONG SIDE OF THE STEP. THE RIGHT SIDE IS MY SIDE. THAT IS ALL.",
      "ALSO IT IS VERY BEAUTIFUL FROM ABOVE. YOU ARE A SMALL GREEN PLATE WITH LIGHTS ON IT. I DO NOT SAY THAT TO EVERYBODY.",
    ],
  },
  {
    id: "night",
    from: HESPER,
    text: [
      "If you can't sleep, count her breaths. In, and all the curtains go left. Out, and they come back. I've never got beyond thirty.",
      "If you get to forty, get up and bake something. Then somebody else is probably awake too.",
    ],
  },
  {
    id: "hill",
    from: HESPER,
    text: [
      "I was a land surveyor, before. Did I say that? I measured fields for people who were in a dispute. I lay down on that hill at lunch with my measuring chain in my hand, and it's the only time that something has measured me.",
    ],
  },
  {
    id: "rain",
    from: HESPER,
    text: [
      "On a rainy day the whole shell smells of slate and mint. Take off your shoes. I was fifty-eight when I first did, and I was annoyed about the fifty-seven.",
    ],
  },
  {
    id: "ad1",
    from: "The Slow Road Advertiser",
    text: [
      "FOUND: a hill, near Goosemere. Was gone when owner came. LOST: a hill, near Goosemere.",
      "WANTED: lady with ladder, for gentleman with roof. EXCHANGE: my tuba for your silence.",
      "THE WEATHER: yes.",
    ],
  },
  {
    id: "ad2",
    from: "The Slow Road Advertiser",
    text: [
      "FOR SALE: one wedding dress, worn once, by mistake. FOR SALE: one ladder; see last week's advertisement; we're very happy.",
      "CORRECTION: last week's recipe should have read 'thyme' and not 'time'. We apologise to all who waited.",
    ],
  },
  {
    id: "ad3",
    from: "The Slow Road Advertiser",
    text: [
      "SPORT: The tortoise has passed Upper Birk at an average of four miles a day and is still in the lead. There's nobody else in the race, but experts say that she'd win anyway.",
      "PERSONAL: To the person who took my umbrella in Pipbury: it has a hole. I'm thinking of you.",
    ],
  },
  {
    id: "ad4",
    from: "The Slow Road Advertiser",
    text: [
      "COURSES: Whistling for beginners. Whistling for neighbours of beginners.",
      "LETTERS TO THE EDITOR: 'Sir, in my young days the tortoise was bigger.' (She was not. You were smaller. The Editor.)",
    ],
  },
  {
    id: "vicar",
    from: "The vicar of Upper Puddle",
    text: [
      "Dear farmer, I've preached for thirty years on 'consider the lilies'. Yesterday you went past with washing on the line, and somebody up there was singing the wrong words to my favourite hymn. I'm changing the sermon.",
      "If you should have a lily, though, I'd like to consider one from close up some time.",
    ],
  },
  {
    id: "child",
    from: "Pella, aged six, by the road",
    text: [
      "DEAR TORTUS. I SAW YOU. MY BROTHER SAYS HE SAW YOU FIRST BUT HE ONLY SAW YOUR FOOT. YOU HAVE A HOUSE ON YOU, DID YOU KNOW. COME AGAIN. I WILL BE SEVEN.",
    ],
  },
  {
    id: "tax",
    from: "Office of Ground Rents, Travelling Division",
    text: [
      "We've been trying to deliver this bill for sixty-four years. Each time our officer arrived at the property, there was only a very flat place.",
      "In view of the postage we propose to regard the matter as closed. Should you ever stand still, kindly don't tell us.",
    ],
  },
  {
    id: "wave",
    from: HESPER,
    text: [
      "People will wave. Always wave back. For you it's the four-hundredth, for them it's the tortoise.",
      "One man waved with both arms for as long as I could see him. I thought he was so friendly. He'd been standing in a bog. All was well in the end. Look closely, is all I'm saying.",
    ],
  },
  {
    id: "hands",
    from: HESPER,
    text: ["Your hands will be in a state by now. That's not dirt. That's handwriting."],
  },
  {
    id: "seventeen",
    from: HESPER,
    text: [
      "I've been trying to remember my worst day up there, to warn you about it. It rained, the oven was out, the bees had left and I'd fallen into the pond.",
      "Then she stood still, in the middle of nowhere, for no reason, and waited until I'd finished. I've had worse days since, on firm ground, and nobody stood still.",
    ],
  },
  {
    id: "bread",
    from: HESPER,
    text: [
      "The hushwheat goes quiet an hour before the rain. If it falls quiet and there's no rain, then turn round, for somebody is standing behind you with a cake and doesn't know how to begin.",
    ],
  },
  {
    id: "stars",
    from: HESPER,
    text: [
      "There's a constellation called the Tortoise. You won't find it on any chart; I made it up in my third autumn. Seven stars, and one off to the side, where she's looking.",
      "I always thought the one at the side was simply too far away to belong. It took me years to see that all the rest are walking towards it.",
    ],
  },
  {
    id: "duty",
    from: HESPER,
    text: [
      "You don't have to do everything every day. I say that because nobody said it to me. If you've sat on the edge until dark with your legs over it, you have looked after the edge.",
    ],
  },
  {
    id: "beans",
    from: HESPER,
    text: ["Never argue with a grandmother bean. It bears again after two days, and it remembers."],
  },
  {
    id: "brother",
    from: HESPER,
    when: { leg: 3 },
    text: [
      "I've got a brother. Did I mention him? An hour older, and he has never let me forget it. We haven't seen each other much. He stayed where he was, and I went.",
      "Someone has to do the one, and someone the other, otherwise there'd be no letters. I only thought of it because the coal has gone out, and he could always light it.",
    ],
  },
  {
    id: "smell",
    from: HESPER,
    when: { leg: 2 },
    text: [
      "When the wind is right she stops chewing and holds her nose up into it. I used to think that it was the weather.",
      "It's always the same direction. Lay a ruler on the map some time. You'll need a good long one.",
    ],
  },
  {
    id: "old",
    from: HESPER,
    when: { leg: 4 },
    text: [
      "I'm asked if I miss it. On Tuesdays. My bed stands so terribly still.",
      "I've put a marble on the bedside table. In the morning it lies exactly where I put it. I look at it, and it looks at me.",
    ],
  },
  {
    id: "why-left",
    from: HESPER,
    when: { leg: 4 },
    text: [
      "You'd like to know why I got off. It wasn't sad. I'd got to where she was going, and I saw it, and I thought: oh, that's allowed?",
      "And then I thought of somebody whom I hadn't visited for eleven years. That's all. I took the short way. He'd kept the soup warm. That is, he said that he had.",
    ],
  },
  {
    id: "post",
    from: "Postmaster, Stovepipe",
    text: [
      "Your gull has arrived here with no letter, sat down at the stove, eaten a sandwich and gone again. Is that a message? We replied with a second sandwich.",
    ],
  },
  {
    id: "scale",
    from: "A mountaineer, name illegible",
    text: [
      "I hereby confirm that on the 4th inst. I reached the summit of your tortoise by the difficult south side, planted a small flag, and then discovered the basket.",
      "I'd be obliged if you would keep the last part to yourself. The flag is by the beans.",
    ],
  },
  {
    id: "theory",
    from: "Prof. Emeritus Alba Stint",
    text: [
      "I've studied your animal for forty years. She eats while walking, sleeps while standing, and thinks, as far as I can prove, about one thing.",
      "I don't know which. But one doesn't lift one's feet so carefully if it's only about grass.",
    ],
  },
  // ---- later rounds ----
  {
    id: "round2",
    from: HESPER,
    when: { round: 1 },
    text: [
      "I ran out of letters, back then. I'd written them for one round and thought: by then they'll have got off, like me.",
      "And you've stayed on. So I had to buy a new bottle of ink, and a sandwich for the gull. I'm very pleased. I'm so pleased that I've got nothing to say, and I'm writing you that.",
    ],
  },
  {
    id: "round2b",
    from: HESPER,
    when: { round: 1, leg: 1 },
    text: [
      "Did you see that he looked at you as well, back there in the grass? With the one eye? He doesn't do that for everybody. With me he only looked at the kettle.",
    ],
  },
  {
    id: "round2c",
    from: HESPER,
    when: { round: 1, leg: 3 },
    text: [
      "I've been to see him. Hob. It isn't far from my brother's, two days by cart. I sat on his side and told him what you've been up to, as far as the gull knows it.",
      "He's warm on the south side. And something's growing on him that wasn't there before; I think that it's one of yours.",
    ],
  },
  {
    id: "round2d",
    from: "Pella, aged seven",
    when: { round: 1, leg: 2 },
    text: [
      "DEAR TORTUS. I AM SEVEN. YOU ARE LATE BUT IT IS ALL RIGHT. MY BROTHER HAS SEEN YOUR OTHER FOOT NOW.",
    ],
  },
  {
    id: "round2e",
    from: HESPER,
    when: { round: 1, leg: 5 },
    text: [
      "I've been thinking of getting back on. My brother says: then go, I've had the soup on for eleven years, it'll last.",
      "But then who'd write to you? So I'll stay put and do that. Someone has to do the one, and someone the other.",
    ],
  },
];

/** When all have been read: the almanac, which never ends. */
export const ALMANAC: readonly string[] = [
  "Today in the almanac: nothing. The editors recommend that you enjoy it.",
  "Saying for the day: whoever sows in a hurry has to weed slowly.",
  "On this day, some years ago, it was also this day.",
  "The almanac advises against starting anything big and in favour of a second cup.",
  "Lucky number: the number of cups in the cupboard. Unlucky number: that number less one.",
  "Rule for farmers: if the goose flies low, duck.",
  "Moon: up. Barometer: down. Mood: as you like.",
  "From the archives: 'A tortoise went by. We thought at first that it was us.'",
];

/** What it is all about. Read on the last evening, one after the other. */
export const FINALE = {
  arrive: [
    "Towards evening she leaves the road by herself.",
    "She goes down through the last orchard to the bay, faster than you have ever seen her go, which means that a dog has to trot.",
    "There is a hill by the water. Grass on it, sheep around it, an old apple tree on top. She walks up to it, and stands. And then, slowly, one knee after the other, she lies down beside it, so close that the two shells touch.",
  ],
  eye: [
    "The hill has an eye.",
    "It's very old, and green, and has moss for a lid. It opens as far as it can.",
  ],
  hob: [
    "His name is Hob. It's scratched into the shell under the grass, in the same hand as hers. They hatched on this beach, an hour apart. He was first, and he has been tired first.",
    "He can't walk any more. So she does it. She goes once around the whole country, as slowly as one has to if one wants to bring all of it along, and then she lies down beside him and he can smell where she has been.",
    "That is where she's going. It's not far. She's been going there the whole time.",
  ],
  chest: {
    none: "You open the chest. It's empty. You stand there a little, with the lid in your hand. Then you take off your boots and put them down before him, with all the mud of all the roads on them. He breathes in for a very long time. It turns out to have been the right thing.",
    some: "You open the chest and lay it all out in the grass, what there is: {list}. He breathes in, at each thing separately. The hill rises and falls.",
    most: "You open the chest and lay out the whole road before him: {list}. He breathes in marsh, and stone, and snow. Then he begins to hum. The apples fall off the tree, all at the same time, very politely.",
    all: "You open the chest, and nothing is missing. {list}. From every country, one thing out of the ground, one off the road and one out of the depths. He goes through it breath by breath, from the first day to the last. And then Hob lifts his head. The sheep move over. Nobody in Pipbury has ever seen that he's got a chin.",
  },
  night: [
    "It grows dark. Up on her shell the windows are lit, and somebody has carried a lamp over to his.",
    "Every forty seconds her heart beats. Every four minutes, his. You lie in between and count. You don't get to thirty.",
  ],
  morning: [
    "In the morning you plant what was in the chest on his southern side, where it's warm.",
    "She eats an apple. She looks at him for a while, and he at her; nobody says anything, they've had all night.",
    "Then she gets up, one knee after the other. There's so much that he hasn't smelt yet.",
  ],
  alone: "You've come without company, this time. He looks at you for all the longer.",
} as const;
