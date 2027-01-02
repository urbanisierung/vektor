/** Who comes aboard: ten people, one of them a goat. What they want, what they say, and how each of their stories ends. */
import type { Item, Place } from "./goods";

/** `you` never speaks: the player's part is in what is said back. */
export interface Scene {
  say: readonly string[];
  /** Brought, it ends the scene with `thanks`. `any`: how it is called when more than one thing will do. */
  want?: { items: readonly Item[]; count: number; any?: string };
  thanks?: readonly string[];
  /** A question; both answers are right. */
  ask?: readonly (readonly [answer: string, reply: string])[];
}
export interface Person {
  name: string;
  craft: string;
  from: Place;
  /** At the landing, the first time. */
  meet: readonly string[];
  /** Moves into the house. */
  home: readonly string[];
  /** What it is good for that they live here. */
  gift: string;
  scenes: readonly Scene[];
  /** Said on any day, one after the other. */
  chat: readonly string[];
  /** Said in that kind of place. */
  there: Readonly<Partial<Record<Place, string>>>;
  /** At the end of the road. */
  coast: string;
}

export const PEOPLE = {
  ottoline: {
    name: "Ottoline Brack",
    craft: "ferrywoman, retired by water",
    from: "marsh",
    meet: [
      "You are the one who missed my ferry on Tuesday. Good. It sank on Tuesday.",
      "Politely, I'll give it that. It went down at the jetty, with nobody on it and the rope still tied.",
      "Forty-one years I have crossed that river. Four hundred yards. I worked it out: one and a half times around the world, and I have seen one reed bed, from both sides.",
      "I'll sit here with my bag until somebody tells me to get off. I am told that takes years.",
    ],
    home: [
      "A door of my own that does not float. I shall miss bailing it.",
      "I'll see to the basket and the lines. Somebody has to shout at the fish.",
    ],
    gift: "A catch in the pantry every second morning, and fish bite sooner.",
    scenes: [
      {
        say: [
          "I keep waking at five to take the first crossing. There is no crossing. I stand at the edge in my boots like a post.",
          "Bring me three marshbeets and I'll make the soup I had every morning. Then at least my stomach will know where it is.",
        ],
        want: { items: ["marshbeet"], count: 3 },
        thanks: [
          "Red as a stop sign. My mother's recipe. She hated it too.",
          "There. Five o'clock is beaten. I may sleep until half past.",
        ],
      },
      {
        say: [
          "Do you know what passengers say? 'Is it far?' Four hundred yards, they can see the other side, and they ask if it is far.",
          "For forty-one years I said 'No, dear.' What would you have said?",
        ],
        ask: [
          [
            '"It depends who\'s waiting."',
            "Hm. That would have got a tip. I never got tips. Now I know why.",
          ],
          [
            '"Further than it looks."',
            "Ha! And then row in circles for a bit. I wish I'd had you for a deckhand.",
          ],
        ],
      },
      {
        say: [
          "The bell from my ferry is in this bag. I took the bell and left the lifebelt; that tells you what sort of captain I was.",
          "I want to hang it, but it has gone green. Bring me honey. You polish brass with honey and swearing. I have the swearing.",
        ],
        want: { items: ["honey", "seaglass", "sunstone"], count: 1, any: "honey, or a sunstone, or sea glass to rub with" }, // prettier-ignore
        thanks: [
          "Listen to that. It says 'last crossing', if you know the language.",
          "It hangs at the basket now. When somebody comes aboard I ring once, and when somebody leaves I look at something else.",
        ],
      },
      {
        say: [
          "I had one passenger who came every Friday. Never got off. Over and back, over and back, with a book.",
          "Twenty years. I thought he liked the river. My sister told me at his funeral what he had liked.",
          "I'd like a pie. I am not sad. I would simply like a pie.",
        ],
        want: { items: ["fishpie", "hushbread", "plumcake", "leektart"], count: 1, any: "a pie, a tart, or hush bread" }, // prettier-ignore
        thanks: [
          "Good crust.",
          "He always paid for both ways, you know. Even though it was the same way.",
        ],
      },
      {
        say: [
          "I have been thinking about 'Is it far?'",
          "This animal walks four miles a day. A child could overtake her. And I have now been further than anybody I ever rowed.",
          "So if somebody asks you, here is the answer; it took me forty-two years. You say: 'Yes. Sit down. Have you eaten?'",
          "I've written it on the basket. From now on we do not take fares.",
        ],
      },
    ],
    chat: [
      "I counted the strokes until noon. Then I remembered that I am not rowing.",
      "That goat got into my bag and ate a tide table. He has been very punctual since.",
      "You walk like a landsman. That is no insult up here. It's a turtle.",
      "Somebody told me she is a tortoise. I told them I have had wetter boats.",
      "A good rope is one that has been trusted.",
      "If you fall off, shout which side. It saves time.",
    ],
    there: {
      marsh:
        "There is my reed bed. Looks smaller from above. Most things do, that's why kings live on hills.",
      canyon: "No water at all. I feel like a fork in a soup kitchen.",
      lake: "Now that is water. She does not even need a ferry. She is one.",
      snow: "It's only the river, standing up.",
      coast: "So that is the sea. Hm. No other side. Nobody can ask if it's far.",
    },
    coast:
      "Is it far?, they asked, for forty-one years. No, dear, I said. I was wrong and I'm glad.",
  },
  nettie: {
    name: "Nettie Loam",
    craft: "nine years old, running away until supper",
    from: "birch",
    meet: [
      "Don't tell anybody. I'm a stowaway. I came up in the basket with the turnips.",
      "I've left a note. It says I have run away, and with whom, and in which direction, and that I'll need the blue jumper sent on.",
      "My uncle says nobody knows where she is walking to. I'm going to ask her. I have a list.",
    ],
    home: [
      "The bed is under the window! I can see her ear from here. Is that her ear? What is that?",
      "I'll scratch her every day. It's my job now, I've written it down.",
    ],
    gift: "She sees to one itch every day.",
    scenes: [
      {
        say: [
          "Question one: what does she eat? I need facts. I have offered her a stone, a sock and a letter, and she took the letter.",
          "Can I have four paperleaves? It's for science. Also I'm hungry.",
        ],
        want: { items: ["paperleaf"], count: 4 },
        thanks: [
          "She ate three and gave one back! It has a hole in it. It's a very exact hole.",
          "I've written: 'She shares.' Question one is finished.",
        ],
      },
      {
        say: [
          "Everybody has a bet about where she's going. There's a jar. One button each.",
          "The fishermen say the sea. The map society says she's lost. My school says it's not on the timetable.",
          "I've bet that she is visiting somebody. When you walk that slowly and never turn round it's always a visit. What do you bet?",
        ],
        ask: [
          [
            '"I say she is going home."',
            "That's good too. I'll write it under mine. Homes are where they have to open the door.",
          ],
          [
            '"I say she just likes walking."',
            "Then why does she look up at every corner? You have to look at her EYES.",
          ],
        ],
      },
      {
        say: [
          "My uncle has written. He says he has NOT noticed that I am gone, and that it would be convenient if I ate vegetables.",
          "He wrote it nine times. All nine say he hasn't noticed.",
          "I want to send him something that shows I'm fine and very far away. Something you can't get at home.",
        ],
        want: {
          items: ["sunstone", "redclay", "bonewhistle", "snowrose", "pinecone", "icelens", "reedflute", "mothwing", "stillwater", "windfall", "seaglass", "blossom", "goosequill", "samphire", "boglight"], // prettier-ignore
          count: 1,
          any: "any find that is not from the Birch Hills",
        },
        thanks: [
          "Perfect. I'll put: 'You have not noticed this either.'",
          "He's going to keep it in the good drawer. He thinks I don't know about the good drawer.",
        ],
      },
      {
        say: [
          "Question nine. Is she old? I counted the rings on the Hearth plate. I stopped at three hundred because it got dark.",
          "If she's that old then everybody she knew when she was nine is... Can you make something sweet? For her. All right, for me as well.",
        ],
        want: { items: ["quincejam", "meloncup", "bellglaze", "plumcake"], count: 1, any: "something sweet: jam, bellroot in honey, an apology cup or plum cake" }, // prettier-ignore
        thanks: [
          "I put half of it on her nose. She shut her eyes for the whole of a cloud.",
          "I don't think everybody is gone. You don't walk like that to nobody.",
        ],
      },
      {
        say: [
          "I asked her. I climbed down on her neck, don't be cross, I had the rope on. I asked right into the ear.",
          "She didn't say anything. But she stopped. And she put her head a bit to one side, like when you think you hear somebody calling you in.",
          "And then she went on, a tiny bit faster. You didn't notice? The soup did.",
          "I've closed the list. I know the answer. I'm not going to tell, because then it isn't a visit, it's a surprise party.",
        ],
      },
    ],
    chat: [
      "I'm not homesick. I just like looking in that direction.",
      "If a snail had a farm on it, who would live there? Think about it. I have.",
      "I've named all the ducks. All of them are called Admiral.",
      "Her left eye blinks first. I've got it in the notebook with times.",
      "Mr Vole says mushrooms are neither plants nor animals. I said, same.",
      "I'm nearly ten. It's further than I thought.",
    ],
    there: {
      birch: "Duck! That's my school! No, stay up, they can only see your hat.",
      canyon: "Say something! It says it back! It says it back WRONG!",
      snow: "I made a snow tortoise. It's walking slower than she does.",
      lake: "Lucjan says each light is somebody. I waved at all of them, to be fair.",
      coast: "Shh. Look at her head. Look how high it is.",
    },
    coast:
      "I said so. I SAID it was a visit. The jar is mine, but I'm giving it to him, he's lying on the ground.",
  },
  casimir: {
    name: "Casimir Vole",
    craft: "inspector of mushrooms, second class",
    from: "birch",
    meet: [
      "Good day. Vole, Inspectorate of Mushrooms. Is this a hill? If this is a hill, I have to inspect it.",
      "It moved. Then it's a vehicle. Vehicles are Department Four, on Thursdays.",
      "I may as well admit it: I am afraid of mushrooms. In my profession that is called experience.",
    ],
    home: [
      "Dry, bright, and nothing growing in the corners. I have checked the corners.",
      "I shall look over whatever the road throws at us in the morning. Somebody has to sign for it.",
    ],
    gift: "Two more finds each morning. He has signed for them.",
    scenes: [
      {
        say: [
          "I shall be candid. Four years ago I passed a basket as 'edible, pleasant'. It was the choir's basket.",
          "Nobody died. But the choir of Upper Birk sang for three days and nights. Without stopping. All of it in thirds.",
          "I still hear it when it rains. Would you bring me something with a strong crunch, to eat against it?",
        ],
        want: {
          items: ["frostick", "bellroot"],
          count: 3,
          any: "three frosticks or three bellroots",
        },
        thanks: [
          "Loud. Excellent. I can hear nothing at all.",
          "They sent me a card at New Year, you know. The choir. They want the recipe.",
        ],
      },
      {
        say: [
          "A question of conscience. I carry the big stamp, APPROVED, and the little stamp, NOT YET.",
          "In four years I have only used the little one. Things keep coming back to me, a bit older each time, and I stamp them again.",
          "If you had only one stamp, which one would you carry?",
        ],
        ask: [
          [
            '"Approved."',
            "And if it sings? ... Then it sings. Hm. One would have to be very brave, or have no neighbours.",
          ],
          [
            '"Not yet."',
            "It is a kind little word, isn't it? It doesn't close the door. I had only ever seen the side with the 'not'.",
          ],
        ],
      },
      {
        say: [
          "There is a mushroom behind my house. On the shell. I noticed it on Monday and have walked around it since. It is rather a long way round.",
          "It is brown. It has a hat. It looks at me the way my father did.",
          "Could you cook me anything, anything at all, so that I am not alone with it on an empty stomach?",
        ],
        want: { items: ["beetsoup", "beanstew", "peapot", "leafrolls", "squashpan", "frostsalad", "gourdsoup"], count: 1, any: "any soup, stew, pan, salad or rolls" }, // prettier-ignore
        thanks: [
          "We ate together, the mushroom and I. That is, I ate, and it was there.",
          "It is not so bad, when one has been introduced.",
        ],
      },
      {
        say: [
          "The Inspectorate has written. They ask when I shall return. I began a reply. 'Not yet', I wrote.",
          "It was the first time I have used it for myself.",
          "I need a quill for the rest of the letter. Or a birch letter. Something of my own trade, in short.",
        ],
        want: { items: ["goosequill", "birchbark", "hatcap", "redclay"], count: 1, any: "a goose quill, a birch letter, a hat mushroom or red clay" }, // prettier-ignore
        thanks: [
          "'Dear Department. The hill has turned out to be a neighbour. I am not competent to inspect neighbours. Yours, Vole.'",
          "Would you post it before I read it again?",
        ],
      },
      {
        say: [
          "I have eaten it.",
          "The one behind the house. I fried it in butter this morning at six. I wore the coat with the medal.",
          "It was pleasant. Nutty. I waited an hour with my hat on, in case I had to be taken somewhere.",
          "And then I sang. Not because of the mushroom. I have checked: it wasn't that kind. I simply found that I knew the second part.",
          "I've stamped the skillet. With the big one.",
        ],
      },
    ],
    chat: [
      "I have approved the weather. Provisionally.",
      "The goat has a rank above mine. I looked it up. It is awkward at breakfast.",
      "Moss is not a mushroom. Moss is a carpet with patience.",
      "I do not run. I have a note from my doctor and another from my character.",
      "Someone has drawn a smile on my form. It has improved the form.",
      "There are two kinds of people. I have both on file.",
    ],
    there: {
      birch: "Mind where you step. They come up in rings here and it's rude to interrupt.",
      canyon: "Nothing grows here. It is the most relaxing place I have ever been.",
      snow: "White. Sterile. I slept nine hours.",
      lake: "Damp. I'll be indoors, with the shutters and a list.",
      coast:
        "All these trees, in rows a hundred paces apart. That is no orchard. That is somebody's gait.",
    },
    coast: "In the matter of the hill: inspected. Found to be somebody's brother. Approved.",
  },
  thistle: {
    name: "Mayor Thistle",
    craft: "goat, elected",
    from: "birch",
    meet: [
      "(A goat comes up in the basket. He wears a chain of office. There is a letter tied to it.)",
      "'To whom it may concern. This is our mayor. He was elected by mistake and re-elected on purpose. He is to see the world, for a term. Please return him wiser. The Council of Nether Birk.'",
      "(The mayor looks at your field. He looks at you. He eats the letter.)",
    ],
    home: [
      "(The mayor walks through his new house, once, and comes out through the window.)",
      "(He stands on the roof. It is, clearly, what a house is for.)",
    ],
    gift: "Buildings need only half the boards: nobody dares to waste any in front of him.",
    scenes: [
      {
        say: [
          "(The mayor blocks the way. He has laid out, in front of him: one bean leaf. Another bean leaf. A look.)",
          "(It is hard not to understand him. He wants four grandmother beans.)",
        ],
        want: { items: ["grannybean"], count: 4 },
        thanks: [
          "(He eats three and hands down the fourth to a duck. There is some applause.)",
          "(This, you gather, is what they voted for.)",
        ],
      },
      {
        say: [
          "(The mayor holds surgery beside his house. Three ducks are waiting. You take a place in the queue.)",
          "(When it is your turn he looks at you for a long time and says nothing. It is astonishing how much one tells him.)",
        ],
        ask: [
          [
            "(Tell him about the ferry.)",
            "(He chews. He considers. He leans his forehead against your knee, once, hard. You feel that something has been decided.)",
          ],
          [
            "(Tell him about the field.)",
            "(He goes and looks at the field. He comes back. He nods. In the third row, two beds are gone. Taxes.)",
          ],
        ],
      },
      {
        say: [
          "(A letter has come from Nether Birk. The mayor will not eat it. He stands beside it and guards it, all day.)",
          "'Dear Mayor. The well is dry and the bridge needs a decision. The deputy has made one, and now there are two bridges. Please advise.'",
          "(He looks hungry. Something green might help him think.)",
        ],
        want: { items: ["leafrolls", "frostsalad", "beanstew", "peapot"], count: 1, any: "leaf rolls, cold comfort, bean stew or a pea pot" }, // prettier-ignore
        thanks: [
          "(He eats, slowly. Then he puts one hoof on the letter, on the word 'two'.)",
          "(You write back: 'Keep both. One for each direction.' A week later comes a drawing from the school. It shows two bridges, and a queue on neither.)",
        ],
      },
      {
        say: [
          "(The mayor's chain has lost a link. He carries the pieces around in his mouth and shows them to everybody.)",
          "(Clay would hold it. Or amber, if it has to look like something.)",
        ],
        want: { items: ["redclay", "amberdrop", "seaglass", "sunstone"], count: 1, any: "red clay, amber, a sunstone or sea glass" }, // prettier-ignore
        thanks: [
          "(It holds. He walks once around the whole shell so that everybody can see it. At the head he stops, and Marrow turns one eye, and they look at each other: two in office.)",
        ],
      },
      {
        say: [
          "(There is a last letter from Nether Birk.)",
          "'Dear Mayor. It is election day. You are standing again. The other candidate is the deputy. Do you accept?'",
          "(He reads it. That is: he looks at it for the length of time that reading takes. Then he goes to the edge and looks down at all the land that goes by, as if counting it.)",
          "(And eats the letter. All of it, stamp included.)",
          "(They have understood, in Nether Birk. The new sign at the bridge says: 'Mayor: Thistle. Currently: abroad.')",
        ],
      },
    ],
    chat: [
      "(The mayor receives you standing. On your foot.)",
      "(He is chewing something with a seal on it.)",
      "(The mayor inspects a duck. The duck is satisfactory.)",
      "(He has opened something. A gate, by the look of it. All of them.)",
      "(You bow. He bows. It goes on like this for a while.)",
      "(The mayor is asleep in the wheelbarrow. Government goes on.)",
    ],
    there: {
      birch: "(He stands at the edge with the chain on. Down in the villages, hats come off.)",
      canyon: "(He is on a rock. You don't know how. He doesn't know why you ask.)",
      snow: "(Only the chain and the horns are visible. The snow gives way to him.)",
      lake: "(He has been staring at the goat in the water for an hour. Neither gives in.)",
      coast:
        "(He eats an apple. He puts the core down carefully, and pushes earth over it with one hoof.)",
    },
    coast:
      "(The mayor takes off his chain. You did not know that he could. He lays it on the grass, by the great shut eye.)",
  },
  ismene: {
    name: "Ismene Dray",
    craft: "digger of wells, all of them dry",
    from: "canyon",
    meet: [
      "Shh. Put your ear down. There. No, on the ground. On her.",
      "Forty seconds. I've counted all morning. Once every forty seconds something goes 'doom' down there, and it is not a mill.",
      "I dig wells. I've dug eleven in three years, and every one is a very good hole. I would like to listen to something that is there, for a change.",
    ],
    home: [
      "I've put the bed so that my ear is on the shell. You will think I'm asleep. Don't mind it.",
      "And I'll find you water. It turns out to be easy when one isn't being paid for it.",
    ],
    gift: "Twenty-five more cans of water each morning, even in the Red Cut.",
    scenes: [
      {
        say: [
          "Do you know why I never hit water? I stop a yard too early. I know it. I can hear that it's there and I put down the spade.",
          "Something heavy in the stomach would help me stay in one place. Bring me three tumblepeas; chasing them is half the cure.",
        ],
        want: { items: ["tumblepea"], count: 3 },
        thanks: [
          "One got as far as her tail. We looked at each other, and I went on and caught it. That's new.",
        ],
      },
      {
        say: [
          "When she drinks, the beat goes quicker. When somebody sings, slower. When a heavy cart goes by it skips one.",
          "And when the road forks it stops, for one whole beat. Then comes the decision. Do you hold your breath too, when you choose?",
        ],
        ask: [
          [
            '"Always."',
            "I thought so. I can hear you do it. You have a very loud way of being quiet.",
          ],
          [
            '"I choose first and breathe later."',
            "Then you'd make a digger. Not a good one. A wet one.",
          ],
        ],
      },
      {
        say: [
          "There is a second sound.",
          "Not now. Only when the wind is from the coast, and only through the shell. Very slow. I counted four minutes between one and the next, and thought it was thunder.",
          "I need something that listens better than I do. A whistle stone, a flute, a jar of quiet. Something with a hollow in it.",
        ],
        want: { items: ["bonewhistle", "reedflute", "stillwater", "pinecone", "icelens", "hatcap", "embersquash", "lampgourd"], count: 1, any: "something hollow or clear: a whistle stone, a flute, stillness, an ice lens, a cone, or a big gourd or squash" }, // prettier-ignore
        thanks: [
          "Wait. Wait. ... There. It isn't thunder.",
          "I won't say what I think it is. I've been wrong eleven times, a yard before the end.",
        ],
      },
      {
        say: [
          "Every time I hear it, she has heard it first. She lifts her head about a second before.",
          "I have a feeling in my hands as if I ought to dig. In a house on a tortoise. Give me something to knead, or to stir, quickly.",
        ],
        want: { items: ["hushbread", "hushwheat", "beanstew", "squashpan"], count: 1, any: "hushwheat, hush bread, bean stew or an ember pan" }, // prettier-ignore
        thanks: [
          "Thank you. It has gone from my hands into the dough. If the bread comes out as a hole, I'm sorry.",
        ],
      },
      {
        say: [
          "I got off yesterday when we stood still. Just for an hour. I took the spade.",
          "I dug where it sounded like nothing in particular. And when my arms said 'enough', I dug that one yard more.",
          "It came up over my boots. Cold, clear, and rather rude. I sat down in it.",
          "I left the spade there with a note: 'Help yourself.' That was well number twelve. I don't think I need a thirteenth.",
        ],
      },
    ],
    chat: [
      "Forty seconds. Regular as rent.",
      "You've planted something heavy by the left. I can hear it leaning.",
      "People talk as if silence were empty. It's full. It's just polite.",
      "I found my first grey hair in well number seven.",
      "Dorrit wants to put a pipe through the shell. I took away her drill. Don't tell her, she's still looking.",
      "It is a good hole, a well. Most people's holes have nothing at the bottom.",
    ],
    there: {
      canyon: "Number four is behind that rock. Children play in it. So it's good for something.",
      marsh: "Water everywhere, and nobody dug for it. I find that a bit cheap.",
      snow: "Hear that? No? That's the snow. It listens back.",
      lake: "I'm not getting off here. There's nothing left to find.",
      coast: "Four minutes. It is under our feet now. Can you feel it in the cups?",
    },
    coast:
      "One beat every four minutes. And hers every forty seconds. Wait ... there. They have just done one together.",
  },
  dorrit: {
    name: "Dorrit Pell",
    craft: "inventor of faster things",
    from: "canyon",
    meet: [
      "Four miles a day! With legs like that! It's a scandal of engineering.",
      "Dorrit Pell. I made the self-buttering roof and the quick candle. You light it and it's gone. Nobody has ever been so fast with a candle.",
      "Give me a corner of this animal and I'll have her doing five. Five and a half, downhill.",
    ],
    home: [
      "A bench, a vice, a window that opens outward. In case.",
      "I've already connected your watering can to something. We'll see to what.",
    ],
    gift: "Tools cost half in the workshop, and her machine waters six beds each morning. Not always the ones you meant.",
    scenes: [
      {
        say: [
          "Propulsion! It's all a question of what comes out at the back. I need fuel. Something that burns by itself.",
          "Bring me an ember squash. Two would be reckless. Bring me two.",
        ],
        want: {
          items: ["embersquash", "tumblepea"],
          count: 2,
          any: "two ember squashes, or two tumblepeas",
        },
        thanks: [
          "Magnificent. I'll mount it tonight. Stand on the left.",
          "... You will have heard the bang. She did not go faster. She did look round. I have never been looked at like that by a means of transport.",
        ],
      },
      {
        say: [
          "All right. I have measured. When something bangs behind her, she goes slower. When somebody sings, she goes slower. When there's a sunset, slower.",
          "She has eleven ways of going slower and none of going faster. Who builds a thing like that?",
        ],
        ask: [
          [
            '"Somebody who liked sunsets."',
            "That's no specification. ... Although. One would have to begin with the sunset and work backwards.",
          ],
          [
            '"Somebody with time."',
            "Time! I invented a candle against time. It took me two years. Oh. Oh dear.",
          ],
        ],
      },
      {
        say: [
          "New approach. Not faster. More EFFICIENT. I'll butter the joints.",
          "I need honey, or jam, or anything that is slippery at first and regrettable afterwards.",
        ],
        want: { items: ["honey", "quincejam", "bellglaze", "gentleel"], count: 1, any: "honey, jam, bellroot in honey, or a gentle eel" }, // prettier-ignore
        thanks: [
          "She licked it off. All four knees. It took her the whole afternoon, and she was so pleased that she lay down.",
          "Average speed today: nought point nought. It is my best measurement yet. Look how smooth the curve is.",
        ],
      },
      {
        say: [
          "I haven't invented anything since Thursday. I sat on the roof and watched a cloud, and at the end I hadn't improved it.",
          "Is that how it begins? My aunt had it. She became a gardener.",
          "I think I need cake. As an experiment.",
        ],
        want: { items: ["plumcake", "leektart", "quincejam", "hushbread", "meloncup"], count: 1, any: "cake, tart, jam, hush bread or an apology cup" }, // prettier-ignore
        thanks: [
          "Results: I ate it slowly, and it was longer. The SAME cake. There's an entire field of research here that nobody is working in.",
        ],
      },
      {
        say: [
          "It's finished. My masterpiece. Close your eyes. Open them.",
          "Yes, it is a chair. But it leans back at exactly the speed at which the sun goes down. You sit down with your knees in the light and you get up under the stars, and you haven't done a thing.",
          "I call it the Slow Candle. It does nothing, and it takes all evening, and since six o'clock there's been a queue for it, and I'm not even at the front.",
          "I've thrown away the five-and-a-half. Four is right. It was right the whole time. Somebody had simply measured it before me.",
        ],
      },
    ],
    chat: [
      "Don't touch that. Or do. I've been wondering.",
      "I've improved your gate. It opens both ways now. At once.",
      "Do you smell burning? No? Then it's gone out.",
      "The goat and I have an understanding. He eats the failures.",
      "I could make that hill flatter. Don't look at me like that.",
      "I've three ideas for before breakfast and none for after.",
    ],
    there: {
      canyon: "Ideal ground. Nothing to set fire to.",
      snow: "Boots with little stoves in them! No. Wait. Snow with little stoves in it!",
      birch: "All these trees just standing there. Potential energy, the lot of them.",
      lake: "I built a boat once that rowed itself. It left.",
      coast: "How can she speed up NOW? She's got nothing in the knees but goodwill!",
    },
    coast:
      "Six miles, that last day. Six! I didn't touch a thing. Write that down: I didn't touch a thing.",
  },
  halloran: {
    name: "Sister Halloran",
    craft: "formerly silent",
    from: "snow",
    meet: [
      "Oh, thank goodness, somebody. Eleven years in the Silent House of the Bell, and one evening I said 'pass the salt', and nobody noticed. NOBODY. They thought it was the wind.",
      "So I said all the rest. All of it, from the first day on. It took until morning. And in the morning they were so rested, they thanked me, by nodding.",
      "They're dear women. But I believe that I'm not the type.",
      "Is that a kettle? May I tell you about kettles?",
    ],
    home: [
      "Four walls! And they're thin! You will hear everything. I'm so pleased for you.",
      "I'll sing her to sleep in the evenings. We had one song a year in the House. I'm eleven songs behind.",
    ],
    gift: "She sings every evening. Marrow walks better on it.",
    scenes: [
      {
        say: [
          "We always had moonleek on feast days, because it makes no noise. Everything we ate was chosen like that. Do you know how one eats a rusk in silence? One doesn't. One holds it.",
          "I would like two moonleeks, and I'd like to eat them LOUDLY.",
        ],
        want: { items: ["moonleek", "frostick"], count: 2, any: "two moonleeks or two frosticks" },
        thanks: [
          "Did you hear that? The whole pass heard that! Oh, that did me good. I'm going to do the other one on Sunday.",
        ],
      },
      {
        say: [
          "The song of the year is made by all of us together. Everyone puts in one note, on a slip of paper. In my last year it came to eleven notes and stopped in the middle.",
          "Somebody had left her slip empty. We sang it like that, with the gap. Everyone looked at her plate.",
          "It was mine, of course. I couldn't think of a note. I could only think of words. What do you do with a gap?",
        ],
        ask: [
          [
            '"Leave it. It\'s part of the song."',
            "That's exactly what Mother Superior meant when she raised one eyebrow. I thought it was a reproach!",
          ],
          [
            '"Hum until it fills."',
            "Hum! At random! Until something sticks! It's scandalous. I'll begin at once.",
          ],
        ],
      },
      {
        say: [
          "I've been trying notes for that gap. I have tried all of them. There are only twelve, you wouldn't think it.",
          "Perhaps I need an instrument. Something with one note only, so that I can't talk my way out of it.",
        ],
        want: { items: ["reedflute", "bonewhistle", "bellroot", "goosequill"], count: 1, any: "a reed flute, a whistle stone, a bellroot or a goose quill" }, // prettier-ignore
        thanks: [
          "F. It's an F. Of all things.",
          "It doesn't fit. But it's asked to sit down, and the others have moved up a bit.",
        ],
      },
      {
        say: [
          "They've written! The sisters! It's a blank sheet. Folded very lovingly.",
          "I've read it four times. I cried at the fold.",
          "I should like to send them something that is as quiet as they are. Bread, perhaps. The kind where people stop talking.",
        ],
        want: { items: ["hushbread", "leektart", "gourdsoup", "stillwater"], count: 1, any: "hush bread, a midnight tart, soup to read by, or a bottle of stillness" }, // prettier-ignore
        thanks: [
          "I'll put a slip of paper in with it. Not empty. I've written: 'F'. They'll know.",
        ],
      },
      {
        say: [
          "Listen. No, I mean it, I'm not going to say anything.",
          "...",
          "(She does not say anything. She holds out for the length of a whole cup of tea. Far below, a foot is set down. Then another.)",
          "THERE. Did you hear it? The step, and the pause, and the step. That's the twelfth note. It isn't one! It's the place where she puts her foot down!",
          "It was finished the whole time. We only had to sing it on somebody who was walking.",
        ],
      },
    ],
    chat: [
      "And ANOTHER thing. No, I've forgotten it. How marvellous. That never used to happen.",
      "I told Ismene everything about my knee. She said that she'd already heard it.",
      "In the House we had a sign for 'potato'. I'll show you. It's rather long.",
      "Do I talk too much? Don't answer. I'd only answer back.",
      "I dreamt that I was quiet. I woke up and told everybody.",
      "Mr Vole and I sing in thirds now. He looks over his shoulder while we do it.",
    ],
    there: {
      snow: "That's the House, up there, with the one light. Wave. They won't wave back, but they'll put it in the yearly report.",
      marsh: "Geese! At last somebody who lets one finish! No, they don't.",
      canyon: "The echo and I have had words. It had the last one.",
      lake: "One lowers one's voice here by oneself. I got down to a murmur. I was quite frightened.",
      coast: "I'll keep it short, today. ... That was it.",
    },
    coast:
      "(She doesn't speak. She sings it, all twelve notes, and leaves out the last. And in the gap, under the grass, something hums it.)",
  },
  marguerite: {
    name: "Marguerite Osk",
    craft: "maker of maps, all of them wrong",
    from: "snow",
    meet: [
      "So it is you. Thirty years I've been drawing this country, and in every edition there's a hill too many, and each time it's a different one.",
      "The Society sent my last map back with a note: 'Madam, hills do not commute.'",
      "I have come aboard to lodge a complaint. To whom do I address it? ... I see. In that case I shall wait until she turns round.",
    ],
    home: [
      "North wall for the maps. Which one is north? ... It changes. Naturally. Then the maps go on the ceiling.",
      "Show me your forks. I know what is behind most of them. The roads, at least, stayed where I put them.",
    ],
    gift: "You know all about every road before you choose, and Marrow finds the shorter line.",
    scenes: [
      {
        say: [
          "I need red for the canyons and blue for the water, and they've sent me two bottles of brown. For the hills, no doubt. As a joke.",
          "Marshbeet makes a good red. Three will do. I shall try not to enjoy it.",
        ],
        want: { items: ["marshbeet", "redclay", "embersquash"], count: 3, any: "three marshbeets, or red clay, or ember squash" }, // prettier-ignore
        thanks: [
          "It's a little purple for a canyon. But then I've seen the canyon, and so is the canyon. Nobody else has ever put that in.",
        ],
      },
      {
        say: [
          "I have laid all my wrong maps on top of each other. Thirty years, thirty hills that aren't there.",
          "And I drew a line through them. In pencil, one wants to be careful. It goes round. It goes round and comes back to the same bay each time.",
          "Would you publish that? It would ruin me. It would be the best thing that I've ever drawn.",
        ],
        ask: [
          [
            '"Publish it."',
            "Under my own name? ... Under my own name. 'Osk'. It looks rather well, at the bottom.",
          ],
          [
            '"Keep it a while."',
            "Yes. One doesn't print somebody's private errand. Thank you. I'd have regretted that in a leather binding.",
          ],
        ],
      },
      {
        say: [
          "The Society asks for a specimen. 'Some evidence, madam, of the alleged hill.' They'd like a stone.",
          "I'll send them something that she has carried on her back. Something that couldn't possibly have got there by itself.",
        ],
        want: { items: ["kettle", "hat", "tumbleweed", "kite", "sledge", "ferrybell", "mitten", "bottle", "moonlet", "amberdrop", "icelens", "seaglass", "bonewhistle", "boglight"], count: 1, any: "something odd off the fishing line, or a rare find" }, // prettier-ignore
        thanks: ["Ha! Let them put THAT in a drawer marked 'geology'."],
      },
      {
        say: [
          "I couldn't sleep. I kept thinking: everything that I drew was right on the day that I drew it.",
          "A map is a letter, really. 'Dear whoever, when I was here, this was here.' One can't be cross with a letter for being old.",
          "I'm hungry in an unscientific way. Something hot, if you'd be so good.",
        ],
        want: { items: ["beetsoup", "gourdsoup", "beanstew", "squashpan", "fishpie", "peapot"], count: 1, any: "anything hot: a soup, stew, pan, pot or pie" }, // prettier-ignore
        thanks: [
          "I withdraw the complaint. Put that in writing. No, don't, I'll do it, your sevens look like ones.",
        ],
      },
      {
        say: [
          "It's done. The thirty-first edition. Look, but with dry hands.",
          "She is in the middle. The tortoise. She doesn't move; I've inked her. And the country goes by on a ribbon that you pull through under her: marsh, birches, canyon, pass, lake, coast. You turn this little handle.",
          "It's correct on every single day. It's the only map in the world that is.",
          "In the corner, where one writes 'Here be dragons', I have put: 'Here be neighbours.' The Society will hate it.",
        ],
      },
    ],
    chat: [
      "According to this, we're in the sea. It'll come right.",
      "Left is not a direction. Left is an opinion.",
      "I've measured the mayor. He is one goat high.",
      "Don't fold it. NEVER fold it like that. Oh, give it here.",
      "I had a compass. It sighed, and I put it in a drawer.",
      "One draws a coast from the inside, like a hand around a cup.",
    ],
    there: {
      snow: "That summit is six feet higher than I have it. It's been eating.",
      marsh: "Every puddle here has a name and thinks that it's a lake.",
      birch:
        "I drew each of these trees once. By lunch I'd lost count and by supper I had lost interest.",
      canyon: "A good honest hole. It stays where you've drawn it.",
      coast:
        "This is it. This is the bay where the pencil line comes back. And there's a hill in it that I've never had to move.",
    },
    coast: "Thirty years I had one hill too many. I had one too few. There were two of them.",
  },
  lucjan: {
    name: "Lucjan Wick",
    craft: "maker of lanterns",
    from: "lake",
    meet: [
      "Mind your oars. Ah. Feet. I beg her pardon; in the dark one goes by the splashing.",
      "I make the lanterns. Someone tells me who's missing and I ask what they were like, and then I know the colour. It's quiet work.",
      "People ask why there's none for my wife. She's not dead. She's in Port Sallow, with a dentist.",
      "I thought that I'd go and look at something that is large and doesn't leave. And then you came by, and she does nothing else.",
    ],
    home: [
      "I've hung the first one over the door. Yellow, with a bit of green. That's you, I think. It's early days.",
      "You'll have light until eleven, now. What one does with it is one's own affair.",
    ],
    gift: "Lanterns along all the ways: your day lasts an hour longer.",
    scenes: [
      {
        say: [
          "For the paper I need something thin and strong, that lets light through and keeps wind out. Paperleaf does it, if one dries it kindly. Four, if you can spare them.",
          "They'll taste of soap afterwards. Lanterns aren't to eat. One has to say it; I've had apprentices.",
        ],
        want: {
          items: ["paperleaf", "mothwing"],
          count: 4,
          any: "four paperleaves, or lantern moth wings",
        },
        thanks: [
          "Look, held against the sun. You can see the old homework in it. 'The birch is a'. Is a what? Now somebody will carry that question about the lake.",
        ],
      },
      {
        say: [
          "A man once ordered a lantern for himself. 'I am not missing', he said, 'but I'd like to see it.' I asked what he was like. He thought for a week.",
          "He came back and said: 'Do it in brown, but with something behind it.' It was the best one that I ever made. What would yours be like?",
        ],
        ask: [
          [
            '"Bright, but it flickers."',
            "Those are the ones that people look for. The steady ones are taken for stars.",
          ],
          [
            '"Small. By the door."',
            "Then somebody will always find the keyhole. I've got just the paper for that.",
          ],
        ],
      },
      {
        say: [
          "Wilma sent a card. That's my wife. It says that the dentist whistles.",
          "Nothing else. Just that: 'He whistles.' I've had it on the table for three days and I don't know which side is up.",
          "I'd like to glue something. When one glues, one doesn't think. Honey, amber, clay, wax, whatever sticks.",
        ],
        want: { items: ["honey", "amberdrop", "redclay", "quincejam", "boglight"], count: 1, any: "something that sticks or shines: honey, amber, clay, jam or bog light" }, // prettier-ignore
        thanks: [
          "Thank you. I've glued the card to the cup and the cup to the table. It was good to do something definite.",
          "I used to whistle, you know. She asked me not to.",
        ],
      },
      {
        say: [
          "I have started a lantern for her after all. Not for the lake. I mean one that is for somebody who is all right.",
          "There's no form for that. All of mine are for gone. How does one do 'gone, and well, and it's fine, on most days'?",
          "I'd like to work by something bright. A lamp gourd, or a lampfish, or that soup of yours.",
        ],
        want: { items: ["lampgourd", "lampfish", "gourdsoup", "moonlet", "icelens"], count: 1, any: "a lamp gourd, a lampfish, soup to read by, an ice lens or a bit of moon" }, // prettier-ignore
        thanks: [
          "It's going to have a hole in it. On the lee side. So that one can see in, but the wind can't. I think that's how it's done.",
        ],
      },
      {
        say: [
          "I've sent it. By the gull, wrapped in three newspapers. I wrote: 'It's a lantern. It means nothing. It gives light.'",
          "She has answered. She has hung it in the surgery. She says that the patients look at it and hold still.",
          "And that he's stopped whistling since, and she rather misses it, and whether that isn't funny.",
          "It is funny. I laughed, here on the step, all alone; a gull was quite alarmed.",
          "I've started to whistle again. If it bothers you, say so. I'll go to the other side of the tortoise.",
        ],
      },
    ],
    chat: [
      "Good evening. I say that at noon as well, it saves changing over.",
      "A shadow is only a lantern's opinion.",
      "Nettie wants one that is every colour. I've told her that this is called white. She's gone away to think.",
      "I've lit the steps. Someone had arranged the steps differently. Dorrit, I suppose.",
      "The dark isn't bad. It only needs a corner to begin from.",
      "One wick at a time. It's the family motto. Also the family name.",
    ],
    there: {
      lake: "That blue one is Mrs Amsel. She laughed at funerals. We all asked for her.",
      marsh: "Bog lights. Amateurs.",
      canyon:
        "The stars come right down to the rocks here. I feel I'm no longer needed. It's rather nice.",
      snow: "Snow does half of the work. One candle, and you can see your whole past.",
      coast:
        "There's a light in the grass, over there, low down. That's no lantern. That is an eye.",
    },
    coast:
      "I've made him one. Green, very old, with a hole on the lee side. It's for somebody who isn't gone. I've got the form for that now.",
  },
  rusk: {
    name: "Bartholomew Rusk",
    craft: "baker, cannot taste a thing",
    from: "lake",
    meet: [
      "Bread! Fresh bread! Is it good? You tell me. No, really. You will have to tell me.",
      "I had a cold two winters ago, and it took my taste with it when it left. Forty years a baker, and now it's all warm cotton.",
      "I bake from memory. People are too polite. I put a whole cup of salt into the buns in March, and they said 'interesting'. INTERESTING, to a man's face!",
    ],
    home: [
      "The oven draws! Listen to it! It's the first thing in two years that has said something I can understand.",
      "There'll be a loaf now and then. Say what it's like. If you say 'interesting', I'll jump.",
    ],
    gift: "Hush bread every second morning, and dishes sell for a quarter more.",
    scenes: [
      {
        say: [
          "You're going to help me look for it. The taste. It can't be far; a cold hasn't got any use for it.",
          "Start with the loud ones. Bring me something that shouts.",
        ],
        want: { items: ["frostick", "thornplum", "samphire", "quince"], count: 1, any: "something that shouts: a frostick, a thornplum, samphire or a quince" }, // prettier-ignore
        thanks: [
          "... No. Nothing. I felt it, though. It bit me. That's something. It's nice to be bitten by something one can't see.",
        ],
      },
      {
        say: [
          "My father baked one kind of bread. Every day, sixty years, the same. I've got forty-two kinds. I had one with violets.",
          "Now that I can't taste any of them, I only ever want to bake his. Do you think he couldn't, either?",
        ],
        ask: [
          [
            '"Perhaps he liked the baking."',
            "He sang to the dough. Horribly. I always thought it was for the dough.",
          ],
          [
            '"Perhaps it was good bread."',
            "It was. Damn him. It was just bread, and it was very, very good.",
          ],
        ],
      },
      {
        say: [
          "Now the quiet ones. If it's hiding, one mustn't shout. Something sweet, with salt behind it. The sort that comes in by the back door.",
        ],
        want: { items: ["meloncup", "saltmelon", "bellglaze", "quincejam", "honey"], count: 1, any: "something quiet and sweet: a salt melon, an apology cup, bellroot in honey, jam or honey" }, // prettier-ignore
        thanks: [
          "Wait. ... No. It was only a memory. But it was a good one. My wife's cousin's wedding. There were wasps.",
        ],
      },
      {
        say: [
          "I've got an idea and I am ashamed of it. I've tried everything that's good. In two years nobody has given me anything BAD. They daren't.",
          "Cook me something and ruin it. Burn it, I mean properly. Can you do that? For a colleague?",
        ],
        want: { items: ["beetsoup", "peapot", "beanstew", "fishpie", "squashpan", "leafrolls", "frostsalad"], count: 1, any: "any dish that you are ready to ruin for him" }, // prettier-ignore
        thanks: [
          "Black. Beautiful. It's fallen in on one side. Give it here.",
          "...",
          "It's awful. IT IS AWFUL! It tastes of soot and shoe and somebody's bad afternoon! Oh, it's DISGUSTING! May I have some more?",
        ],
      },
      {
        say: [
          "It's come back. Not all of it. Burnt was first, then salt, then on Sunday butter. I stood in the pantry and held on to the shelf.",
          "And then I tasted my own bread, the one with violets. Do you know what? It's dreadful. It's soap! For twenty years they've been telling me that it's INTERESTING!",
          "I've thrown away forty-one recipes. I'm baking his now. Here. Go on.",
          "Well? What's it like?",
          "'It's bread.' That's what you said just now. Not 'interesting'. 'It's bread.' That's the nicest thing anyone has ever said to me.",
        ],
      },
    ],
    chat: [
      "Smell that! What does it smell of? Don't spare me.",
      "A crust is a promise, and the crumb is whether you keep it.",
      "I gave the goat a bun and he gave me an official look.",
      "Up at three. It's the best part of the day; nobody has used it yet.",
      "Sister Halloran talked all through the kneading. Best rise I've ever had. Hot air.",
      "If the shell tilts, all my loaves come out as arguments.",
    ],
    there: {
      lake: "I used to sell buns to the mourners. They want something warm in the hand. It doesn't matter what.",
      marsh: "Salt in the wind. I'm told.",
      canyon: "Dough rises twice as high here. It wants to see over the edge.",
      snow: "I left the butter outside, and now I can build with it.",
      coast:
        "Hushwheat, all the way down to the sea. My father's wheat. He always said it came from a hill that walked. I thought that was the wine.",
    },
    coast:
      "One loaf. His recipe. I put it down where the breath comes out of the grass. In the morning there were crumbs.",
  },
} as const satisfies Readonly<Record<string, Person>>;

export type PersonId = keyof typeof PEOPLE;
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
export const personOf = (id: PersonId): Person => PEOPLE[id];
