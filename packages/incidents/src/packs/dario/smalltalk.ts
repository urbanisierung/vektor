/** What people talk about when nothing is on fire, and Botty when it is. */
import type { Talk, TalkOption } from "../../format";

const option = (
  id: string,
  say: string,
  reply: readonly string[],
  more?: readonly TalkOption[],
): TalkOption => ({
  id,
  say,
  reply,
  // The format's own field name.
  // oxlint-disable-next-line unicorn/no-thenable
  ...(more && { then: more }),
});

export const SMALLTALK: readonly Talk[] = [
  {
    id: "small-dana",
    with: "dana",
    options: [
      option("dana-day", "How is your day, Dana?", [
        "Nobody has shouted for eleven minutes.",
        "I DO NOT TRUST IT.",
      ]),
      option("dana-worst", "What was your worst call?", [
        "A man had put a letter into the toaster because the app said “send feedback”.",
        "He was very nice about it. The letter was also nice, in parts.",
      ]),
      option("dana-caps", "Do you know that your caps lock is on?", [
        "It is not on.",
        "THAT IS JUST MY VOICE.",
      ]),
    ],
  },
  {
    id: "small-bob",
    with: "bob",
    options: [
      option("bob-one", "Is it lonely, being the whole security department?", [
        "*sigh*",
        "We have a meeting every Monday. I am always on time. I disagree with myself, and it goes into the minutes.",
      ]),
      option("bob-password", "My password is long and very good.", [
        "Do not tell me anything about it.",
        "Now I know that it is long. Change it.",
      ]),
      option("bob-vacation", "Do you ever take a holiday?", [
        "In 2019. For one afternoon.",
        "That is how we got the toastmaster's sign.",
      ]),
    ],
  },
  {
    id: "small-priya",
    with: "priya",
    options: [
      option("priya-meeting", "What is the meeting about?", [
        "whether we have too many",
        "it is part one of four",
      ]),
      option("priya-advice", "What is the best advice you ever got?", [
        "read the error message",
        "then read it again as if somebody you respect had written it",
      ]),
      option("priya-time", "Do you have five minutes?", [
        "I have four, on the 19th",
        "ask now, I will answer in the silence after “any questions?”",
      ]),
    ],
  },
  {
    id: "small-marvin",
    with: "marvin",
    options: [
      option("marvin-learn", "What did you learn today, Marvin?", [
        "That `-A` means all namespaces, and that `delete` has no “are you sure”!",
        "In that order! 🚀",
      ]),
      option("marvin-coffee", "Shall we get a coffee?", [
        "Yes!! I'll bring node-5 one too, it's always warm there, I think it likes that",
      ]),
      option("marvin-scared", "I am scared of breaking something.", [
        "Me too! Every day!",
        "Priya says that everybody good is. The ones who aren't have a different job title.",
      ]),
    ],
  },
  {
    id: "small-ute",
    with: "ute",
    options: [
      option("ute-cost", "Ute, what does this conversation cost?", [
        "At your rate and mine, €2.14 so far.",
        "I do not mind. I have a small budget for it.",
      ]),
      option("ute-cloud", "Do you understand the cloud bill?", [
        "I understand it completely.",
        "There are 4,211 lines. Line 3,980 is a falcon.",
        "I have questions about line 3,980.",
      ]),
      option("ute-savings", "How could we save money?", [
        "Switch off what nobody uses. Then watch who comes running.",
        "That is also how I met my wife.",
      ]),
    ],
  },
  {
    id: "small-gertrud",
    with: "gertrud",
    options: [
      option("gertrud-toast", "Dear Gertrud, how was your toast this morning?", [
        "Dear young person, golden, level four, three minutes and ten seconds. The left corner had an opinion. Regards, Gertrud",
      ]),
      option("gertrud-recipe", "Dear Gertrud, do you have a tip for me?", [
        "Dear young person, butter first, then jam, and never fix anything while you are hungry. Regards, Gertrud",
      ]),
      option("gertrud-how", "Dear Gertrud, how do you know so much about our system?", [
        "Dear young person, your error messages arrive on my toaster. I have a folder. Regards, Gertrud",
      ]),
    ],
  },
  {
    id: "small-chad",
    with: "chad",
    options: [
      option("chad-where", "Where are you, Chad?", [
        "Between two time zones and three pivots!",
        "The Wi-Fi up here is €30. Expensed it as research.",
      ]),
      option("chad-vision", "What is our vision?", [
        "Bread is the interface.",
        "Wait. Toast is the interface. Bread is the API.",
        "Write that down, somebody.",
      ]),
      option("chad-raise", "Can we talk about my salary?", [
        "LOVE the hunger. Let's take it offline.",
        "✈️ Chad has gone offline",
      ]),
    ],
  },
  {
    id: "small-helga",
    with: "helga",
    options: [
      option("helga-ten", "Helga, what is point ten of the checklist?", [
        "I have asked everybody, dear. Priya thinks it is a printing error. Bob has classified it.",
        "Kevin always said: “you will see.” Then Kevin left. The window on the stairs opens to the left. 🌷",
      ]),
      option("helga-bread", "Is there bread?", [
        "For the baker? Always. Top shelf, behind the forms.",
      ]),
    ],
  },
  {
    id: "small-olaf",
    with: "olaf",
    options: [
      option("olaf-night", "Was it a quiet night, Olaf?", [
        "23:10. Rain. 23:40. Less rain.",
        "02:55. Good evening, I said. Good evening, somebody said.",
        "03:10. Good night.",
        "05:00. A letter from Gertrud. By hand. She does not live near here.",
      ]),
      option("olaf-round", "Do you ever get lost in here?", [
        "Once. 2020. The corridor behind the legacy room.",
        "I was shown the way out. Very polite. Grey cardigan.",
      ]),
    ],
  },
  {
    id: "small-rye",
    with: "rye",
    options: [
      option("rye-case", "Any news about the case?", [
        "Which one. In this building everything is a case. Most of them have a fan.",
        "I have a suspect. Tall. Cold. Hums. Never blinks, except green.",
      ]),
      option("rye-server", "That is a server.", ["That is what it told you, too."]),
    ],
  },
  {
    id: "small-kevin",
    with: "kevin",
    options: [
      option("kevin-hello", "Hello Kevin?", [
        "⚙️ This account was deactivated on 30 June 2021.",
        "⚙️ Automatic reply: thank you for your message. if it is about the toastmaster, please do not touch it. everything else is in git. – w.",
      ]),
      option("kevin-thanks", "Kevin, if you read this: thank you for the comments.", [
        "⚙️ This account was deactivated on 30 June 2021.",
        "⚙️ Seen, 02:57",
      ]),
    ],
  },
  {
    id: "small-botty",
    with: "botty",
    options: [
      option(
        "botty-help",
        "Botty, I need help.",
        ["I can help with: 1. DNS 2. DNS (advanced) 3. Opening hours of the canteen"],
        [
          option("botty-dns", "1", ["Have you tried turning DNS off and on again? 👍 / 👍"]),
          option("botty-dns-advanced", "2", [
            "It is DNS, but in Latin: Domini Nomen Systema. That will be all. 👍",
          ]),
          option("botty-canteen", "3", [
            "The canteen closed in 2020. I am still sad. I do not know what sad is. 👍",
          ]),
        ],
      ),
      option("botty-human", "I want to talk to a human.", [
        "Of course! Connecting you to a human…",
        "Hello, this is a human. I am called Bott Y. How is your DNS?",
      ]),
      option("botty-kubectl", "How do I see all pods?", [
        "I found 1 article: “Whales and How They Live”.",
        "Customers who read this also ran `kubectl get pods -A`. 👍",
      ]),
      option("botty-joke", "Tell me a joke.", [
        "I have a joke about UDP. I do not know whether you got it.",
        "I have one about TCP, too. Did you get it? Did you get it? Did you get it?",
      ]),
      option("botty-donut", "Who ate the last donut?", [
        "I have interviewed 214 pods. All of them deny it. One of them restarted during questioning. 👍",
      ]),
      option("botty-stats", "Are you any good?", [
        "My resolution rate is 14 %! That includes the people who gave up. We call it “self-healing”. 🤖",
      ]),
    ],
  },
];
