import type { Tale } from "./tale";

export const rushHour: Tale = {
  title: "Rush Hour",
  place: "Ferrydown",
  about: "Homes in the west, work in the east, one bridge between them. Get everybody home.",
  voices: {
    ilse: { name: "Ilse Mond", role: "drives bus 1" },
    tobias: { name: "Tobias Reck", role: "traffic engineer" },
    amir: { name: "Amir Sole", role: "baker" },
  },
  opening: [
    [
      "",
      "Ferrydown sleeps west of the river and works east of it. There used to be a ferry. It was faster.",
    ],
    [
      "ilse",
      "I read while we stand. I began with short stories. I am now on chapter 41 of a family saga.",
    ],
    ["tobias", "I designed that crossroads. It is correct. The people arrive at it incorrectly."],
  ],
  places: ["The bridge", "Old Ferry Row"],
  steps: [],
  goals: [
    {
      title: "The bridge at most {want} percent full",
      why: "Full is full at 100. A second way over takes half of it, buses take some, and work in the west takes the reason.",
    },
    {
      title: "{want} minutes to work",
      why: "The average of everybody who works. The bridge is a part of it, the rest is all the corners before it.",
    },
    { title: "{want} people", why: "A city without traffic is easy if nobody lives in it." },
  ],
  events: [
    [
      [
        "amir",
        "I deliver bread at four in the morning. That is the only hour when this is a city and not a car park.",
      ],
      [
        "tobias",
        "Look at the traffic view before you build. A jam begins somewhere, and seldom where people swear.",
      ],
    ],
    [
      [
        "",
        "At half past five a couple marries in the middle of the bridge. All the guests were there already, and so was the baker.",
      ],
      [
        "ilse",
        "I was a witness, from the driver's seat. The bride's car moved four metres during the vows.",
      ],
    ],
    [
      [
        "tobias",
        "Half the bridge must be closed for repair. Three months. I have printed a leaflet.",
      ],
      ["amir", "I read the leaflet twice. I had the time."],
    ],
    [["tobias", "The bridge is open again. It is as good as new, which means as narrow as new."]],
    [
      [
        "tobias",
        "If there were a second bridge, it would land on Old Ferry Row. Eleven houses, all older than my plans.",
      ],
    ],
    [["ilse", "We have a depot. Now give me a lane of my own, and I will show you something."]],
    [
      [
        "",
        "For forty-five days nobody liked the bus lane. Today somebody complained that it ends too early.",
      ],
      ["ilse", "They wave now. Some of them with the whole hand."],
    ],
    [
      [
        "ilse",
        "I was on time today. Both ways. I am still at the same page, and it is a good page.",
      ],
    ],
    [
      [
        "",
        "Word gets around that one can get around. More families are looking for a home in Ferrydown.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["tobias", "What shall become of Old Ferry Row?"],
      answers: [
        {
          choice: "Take it down",
          meaning: "Costs 6,000. The bank is free for a bridge at once.",
          after: [
            "amir",
            "My grandmother's oven was in number four. I have carried it out myself.",
          ],
        },
        {
          choice: "Move it, brick by brick",
          meaning: "Costs 32,000. The bank is free, and people like a town that keeps its word.",
          after: [
            "tobias",
            "Eleven houses, numbered bricks. One brick is left over. Nobody sleeps well until we know whose.",
          ],
        },
        {
          choice: "It stays",
          meaning: "Costs nothing. A bridge has to land somewhere else.",
          after: [
            "amir",
            "Then I will bring them a loaf. One each. They have waited with their curtains closed.",
          ],
        },
      ],
    },
    {
      asks: ["ilse", "Do the buses get a lane of their own?"],
      answers: [
        {
          choice: "Paint it",
          meaning: "Costs 4,000. More people ride. Shops will complain for a while.",
          after: ["tobias", "Red paint. I wanted a calmer red. There was no calmer red."],
        },
        {
          choice: "Not now",
          meaning: "Costs nothing. Buses stand where everybody stands.",
          after: ["ilse", "Then I'll buy the sequel. It has nine hundred pages."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "Chapter one",
      lines: [
        [
          "ilse",
          "I have finished the saga. All of it. I have started to write one myself, there is a lot of material.",
        ],
        ["", "It begins: They stood on the bridge."],
      ],
    },
    {
      title: "It moves",
      lines: [
        [
          "tobias",
          "The flow is acceptable. I would like it noted that the crossroads was never the problem.",
        ],
        ["amir", "I now deliver at five. My wife has met me."],
      ],
    },
    {
      title: "Home for dinner",
      lines: [
        [
          "",
          "Restaurants open in the west. For years nobody there had been home early enough to be hungry.",
        ],
        ["ilse", "People talk in the bus now. I had to ask one row to be quiet."],
      ],
    },
    {
      title: "Reading at home",
      lines: [
        [
          "ilse",
          "On time, every day. If I want to read, I have to do it at home, in a chair, like a rich woman.",
        ],
        [
          "tobias",
          "They have taken my crossroads into a textbook. As the photograph called Before.",
        ],
      ],
    },
    {
      title: "The till is empty",
      lines: [
        ["tobias", "We can no longer pay for the traffic lights. I have turned them off."],
        ["amir", "It runs exactly as before. Somebody should think about that."],
      ],
    },
    {
      title: "Ferrydown stands",
      lines: [
        [
          "",
          "On a Tuesday nothing moves any more, in any direction. People lock their cars and walk.",
        ],
        [
          "ilse",
          "It is a nice walk. We should have thought of it. Somebody has already opened a ferry.",
        ],
      ],
    },
  ],
};
