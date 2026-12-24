import type { Tale } from "./tale";

export const millCloses: Tale = {
  title: "The Mill Closes",
  place: "Reedmoor",
  about: "The paper mill gives work to half the town. In a year it shuts. What then?",
  voices: {
    greta: { name: "Greta Holm", role: "shift leader, 31 years" },
    paul: { name: "Paul Ostrow", role: "director of the mill" },
    nele: { name: "Nele Abt", role: "17, wants to stay" },
  },
  opening: [
    [
      "",
      "For ninety years Reedmoor has made paper, and set its clocks by the whistle of the mill.",
    ],
    [
      "paul",
      "I have something to tell you, and I have written it down, because I could not say it.",
    ],
    ["greta", "Then read it slowly. We made that paper."],
  ],
  places: ["The mill", "Market Street"],
  steps: [],
  goals: [
    {
      title: "At most {want} percent without work",
      why: "On the last day. New work comes to places with free plots, people who learned something, and short ways.",
    },
    { title: "{want} people", why: "Whoever finds nothing moves away, the young ones first." },
    {
      title: "{want} percent with a high school behind them",
      why: "The mill asked for hands, whoever comes next will ask for heads. Schools take years, so begin before the whistle.",
    },
  ],
  events: [
    [
      [
        "paul",
        "The mill closes in one year. The machines are older than I am, and I am tired, too.",
      ],
      [
        "greta",
        "A year is long. We have built a wall in a weekend. It fell down, but we built it.",
      ],
    ],
    [
      ["nele", "Half of my class is looking at flats in other towns. I'm looking at them looking."],
      [
        "greta",
        "Give the town something else to do before the whistle stops. Afterwards everybody is busy being sad.",
      ],
    ],
    [
      [
        "",
        "The last shift ends at two. Greta pulls the whistle and holds it for a full minute. Nobody in the street walks on.",
      ],
      [
        "paul",
        "I have shaken 1,100 hands. The last one was my own, in the mirror. I am not proud of that one.",
      ],
    ],
    [
      [
        "",
        "Next morning the whole town is late. School begins at nine, or ten; the baker has sold yesterday's bread as today's.",
      ],
      ["nele", "Nobody owned an alarm clock. We had the mill."],
    ],
    [["paul", "The big hall is empty now. It has good light. I never saw that while it was full."]],
    [
      [
        "greta",
        "A firm wants to put up warehouses. Four hundred jobs. They asked whether we could do without breaks.",
      ],
    ],
    [["nele", "A high school! My aunt says offices follow schools like ducks follow bread."]],
    [["greta", "I still have the key to the boiler house. And the whistle still has its rope."]],
    [
      [
        "nele",
        "In my class, eleven wanted to leave. Nine are still here. Two went, and one of them wrote that the bread is bad.",
      ],
      [
        "paul",
        "I have applied for a job here in town. They asked about my experience with closing things.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["paul", "What shall become of the hall?"],
      answers: [
        {
          choice: "Workshops for whoever starts something",
          meaning: "Costs 15,000. Small industry and shops like to come.",
          after: [
            "greta",
            "Somebody makes lamps there now, somebody else makes boats. They argue about the crane. It's like before.",
          ],
        },
        {
          choice: "A museum of paper",
          meaning: "Costs 22,000. Good for shops, and a little for offices.",
          after: [
            "paul",
            "There is a wax figure of me at a desk. Visitors ask it questions. It answers as many as I did.",
          ],
        },
        {
          choice: "Sell it",
          meaning: "Brings 30,000 now. It will be pulled down, and some people will follow it.",
          after: [
            "greta",
            "Took them four days. It took us ninety years, but they had bigger machines.",
          ],
        },
      ],
    },
    {
      asks: ["greta", "Do we take the warehouses?"],
      answers: [
        {
          choice: "Yes. Work is work.",
          meaning: "Industry grows quickly. All taxes bring 15 percent less, for good.",
          after: ["greta", "They have a whistle, too. It means: faster."],
        },
        {
          choice: "No. We can do better.",
          meaning: "Nothing now. Offices trust the town a little more.",
          after: ["nele", "Then we should do better. I'm only saying it because somebody has to."],
        },
      ],
    },
    {
      asks: ["greta", "Shall somebody blow the whistle again, by hand, at seven?"],
      answers: [
        {
          choice: "Every morning",
          meaning: "Costs 200 for a new rope. Strangely, families like to move here.",
          after: [
            "greta",
            "Seven o'clock. I'm up anyway. I have been up at that hour for 31 years and two days.",
          ],
        },
        {
          choice: "Let it rest",
          meaning: "Nothing changes.",
          after: ["paul", "The watchmaker sends his thanks, and a clock."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "Twice a day right",
      lines: [
        [
          "",
          "The clock on the mill has stopped at two. It is the last thing in Reedmoor that is still on shift.",
        ],
        ["greta", "We were good at one thing. I'd have liked to find the second."],
      ],
    },
    {
      title: "Something to do",
      lines: [
        ["greta", "It isn't the mill. But I complain about work again, and that is a good sign."],
        ["nele", "Half of us stayed. We say 'half stayed' and not 'half left'. That was my idea."],
      ],
    },
    {
      title: "A town of many trades",
      lines: [
        ["paul", "Forty small firms. If one closes now, thirty-nine bring cake."],
        ["nele", "I got the place at the college. I come home on Fridays, on purpose."],
      ],
    },
    {
      title: "First lesson",
      lines: [
        [
          "",
          "In the old hall, under the good light, Nele Abt writes her name on a blackboard and turns round to her first class.",
        ],
        ["greta", "I blew the whistle for her. Everybody was on time."],
      ],
    },
    {
      title: "No paper left",
      lines: [
        [
          "paul",
          "The town cannot pay any more. The letter that says so is printed on paper from somewhere else.",
        ],
        ["greta", "Thin stuff. You can see the end through it."],
      ],
    },
    {
      title: "The quiet town",
      lines: [
        [
          "",
          "The last bus on Friday is full, the first one on Monday is not. After a while there is only the one on Friday.",
        ],
        [
          "greta",
          "I turn on the lights in some of the windows in the evening. It looks better from the train.",
        ],
      ],
    },
  ],
};
