import type { Tale } from "./tale";

export const yellowAir: Tale = {
  title: "Yellow Air",
  place: "Brasswick",
  about:
    "A valley under a lid of smog, proud of the smelters that make it. Clear the air and keep the work.",
  voices: {
    otto: { name: "Otto Grell", role: "foreman at the smelter" },
    lin: { name: "Dr. Lin Faber", role: "counts coughs" },
    tilda: { name: "Tilda Moss", role: "leads the school choir" },
  },
  opening: [
    ["otto", "Smell that? That is the smell of wages."],
    ["lin", "I have counted 212 coughs on the way here. Eleven were mine."],
    ["tilda", "The choir sings short songs. We are very good at the first line."],
  ],
  places: ["The smelters"],
  steps: [],
  goals: [
    {
      title: "Air at {want} percent",
      why: "On the last day. Smoke goes where the wind blows it: the view of the air shows who gets it.",
    },
    {
      title: "At most {want} percent without work",
      why: "Clean air alone does not pay the rent. Otto will say so, and he is right.",
    },
    { title: "{want} people", why: "People stay for work and come for air. You need both." },
  ],
  events: [
    [
      [
        "otto",
        "Five smelters, my father built two of them. You want to change something? Fine. Look me in the eye while you do.",
      ],
      ["lin", "I'd love to. I can't see your eyes from here."],
    ],
    [["tilda", "The children painted 'Our Town'. We are out of yellow."]],
    [
      [
        "lin",
        "The air stands still. It does that every January. Whatever goes up now comes down again, on us. Keep the windows shut.",
      ],
    ],
    [],
    [
      [
        "lin",
        "There are three ways. Filters are dear. Moving is slow. Closing is quick. I have an opinion, but it's you who has to explain it.",
      ],
    ],
    [
      [
        "otto",
        "The men listen to me. My vote isn't for sale. But I have a question, and I want an answer I can repeat to them.",
      ],
    ],
    [
      [
        "",
        "One morning the wind turns, and there are mountains. The whole town stands in the street in pyjamas. A child says: mine are wrong.",
      ],
      [
        "tilda",
        "They have drawn them pointed for years. They are round. One of them looks like Otto.",
      ],
    ],
    [
      [
        "tilda",
        "We sang all four verses yesterday. Nobody knew the fourth. It's a bit sad, it turns out, but we have the breath for it.",
      ],
      ["otto", "I hung my washing out. It came in white. I didn't recognise it."],
    ],
    [
      [
        "lin",
        "Two years, and I still count. Don't look for one big mistake. Look at the wind, and at what stands in front of it.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["lin", "What do we do about the smelters?"],
      answers: [
        {
          choice: "Filters on all chimneys",
          meaning:
            "Costs 38,000, and a little more upkeep every month. Smoke falls by more than half, no job is lost.",
          after: ["otto", "You should see what the filters catch. I'd have sworn it was nothing."],
        },
        {
          choice: "Move them, bit by bit",
          meaning: "Costs 14,000. Half close here; industry wants to build where you give it room.",
          after: [
            "otto",
            "Give us a place where the wind leaves town, not where it comes in. Even I know that much.",
          ],
        },
        {
          choice: "Close them",
          meaning: "Costs nothing. The air clears at once, and so do the pay packets.",
          after: ["otto", "I heard it on the radio. You might have come by."],
        },
      ],
    },
    {
      asks: ["otto", "My people can do more than pour metal. Who shows them?"],
      answers: [
        {
          choice: "The town pays for a training hall",
          meaning: "Costs 9,000. Offices and shops find people here.",
          after: [
            "otto",
            "I've signed up for bookkeeping. If anybody laughs, I know where they live.",
          ],
        },
        {
          choice: "They will manage",
          meaning: "Costs nothing. Some will manage somewhere else.",
          after: ["otto", "That's an answer. I'll repeat it to them, word for word."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "A rumour of mountains",
      lines: [
        ["tilda", "The children ask whether the mountains were real. I say yes. I am nearly sure."],
        ["lin", "I have stopped counting. I ran out of paper, not of coughs."],
      ],
    },
    {
      title: "Some days",
      lines: [
        [
          "lin",
          "On some days you see the church, on others the hill behind it. We have started to give the good days names.",
        ],
        ["otto", "Yesterday was a Margaret. Lovely."],
      ],
    },
    {
      title: "Four verses",
      lines: [
        [
          "",
          "The choir gives a concert in the open air. It lasts until ten. Nobody has ever heard the end of these songs before.",
        ],
        ["lin", "One cough in two hours. It was the tenor, and he did it for effect."],
      ],
    },
    {
      title: "The smell of cows",
      lines: [
        [
          "",
          "On Sundays Otto Grell leads walks into the mountains. At the top he takes a deep breath and shakes his head.",
        ],
        ["otto", "Cows. Can nobody do something about it? People have to breathe this."],
      ],
    },
    {
      title: "Up the chimney",
      lines: [
        [
          "lin",
          "There's no money left, not for filters, not for me. I'm still counting. It's a hobby now.",
        ],
        ["otto", "Money, smoke. Same way out."],
      ],
    },
    {
      title: "Clean and empty",
      lines: [
        [
          "",
          "The air is wonderful. You can see from one end of the valley to the other, and there is nobody in the way.",
        ],
        ["otto", "You've cleaned the plate by throwing out the dinner."],
      ],
    },
  ],
};
