/** What people say when nothing is on fire. A pack's `smalltalk` with the same person replaces it. */
import type { Talk, TalkOption } from "@vektor/incidents";

const talk = (who: string, ...options: TalkOption[]): Talk => ({
  id: `small-${who}`,
  with: who,
  options,
});
const option = (id: string, say: string, reply: string[], then?: TalkOption[]): TalkOption => ({
  id,
  say,
  reply,
  // Not a promise: the format's name for "goes on".
  // oxlint-disable-next-line unicorn/no-thenable
  ...(then && { then }),
});

export const SMALLTALK: readonly Talk[] = [
  talk(
    "dana",
    option("dana-how", "How are the customers today?", [
      "CALM.",
      "That is what worries me.",
      "Gertrud sent a thank-you card. I have asked legal what it means.",
    ]),
    option("dana-caps", "Your caps lock seems to be on.", [
      "It is not on.",
      "IT IS NOT ON.",
      "This is just how the phone lines feel from the inside.",
    ]),
  ),
  talk(
    "bob",
    option("bob-hi", "Hi Bob!", [
      "Who told you my name.",
      "*sigh*",
      "Badge visible, please. Also in chat.",
    ]),
    option("bob-password", "Is `butter123` a good password?", [
      "It was.",
      "Until you typed it into a chat that is archived for eleven years.",
      "Changing it now. You will get the new one by fax.",
    ]),
  ),
  talk(
    "kevin",
    option("kevin-hello", "Kevin? Are you there?", [
      "This account was deactivated in 2021.",
      "Automatic reply: I am out of office from 2021-06-04 to forever. In urgent cases read the comments in `values-final-v2-REAL.yaml`.",
    ]),
  ),
  talk(
    "priya",
    option("priya-minute", "Do you have a minute?", [
      "I have four. They are on Thursday.",
      "Write the question as if I had ten seconds. I have ten seconds.",
    ]),
    option("priya-learn", "How did you learn all this?", [
      "I broke it. Then I read the docs. Then I broke it with confidence.",
      "`kubectl explain` is the docs. People forget that. I like those people, they are why I have a job.",
    ]),
  ),
  talk(
    "marvin",
    option(
      "marvin-doing",
      "What are you working on?",
      ["A tiny change! One line!", "Well, one line and a migration.", "Is today Friday?"],
      [
        option("marvin-friday", "It is always Friday when you ask that.", [
          "So it is a yes?",
          "I am going to take that as a yes!",
        ]),
        option("marvin-stop", "Put the keyboard down, Marvin.", [
          "Down it is.",
          "I still have the mouse though.",
        ]),
      ],
    ),
  ),
  talk(
    "ute",
    option("ute-cost", "What do we spend on the cluster?", [
      "Per month? Or per incident?",
      "I ask because the second number has its own spreadsheet. It has tabs.",
    ]),
    option("ute-node", "Can we have another node?", [
      "What happened to the last one?",
      "The one next to the coffee machine. That one. I remember that one. I sign for the coffee, too.",
    ]),
  ),
  talk(
    "gertrud",
    option("gertrud-toast", "Good morning, is the toast in order?", [
      "Good morning, dear. Slice one was at 4:12. You were 0.3 seconds late.",
      "I am not angry.",
      "I have written it down.",
    ]),
  ),
  talk(
    "chad",
    option("chad-vision", "What is our vision?", [
      "Toast is not a product. Toast is a CONVERSATION.",
      "Also I need a dashboard by noon. With a line on it. Going up.",
    ]),
    option("chad-ai", "Did you read another article?", [
      "On the plane! What if the bread... LEARNED?",
      "No need to answer now. I told the investors it is live.",
    ]),
  ),
  talk(
    "botty",
    option(
      "botty-help",
      "Help, the cluster is down",
      [
        "I am sorry to hear that you are looking for **clustered gowns**! 👗",
        "Did this answer your question?",
      ],
      [
        option("botty-no", "No.", [
          "Great! I have closed your ticket and rated it five stars on your behalf.",
        ]),
        option("botty-human", "I want to talk to a human", [
          "You are talking to one! My name is Botty and I have two hands and enjoy air.",
          "Transferring you to the next free colleague…",
          "Hello, this is Botty. How can I help?",
        ]),
      ],
    ),
    option("botty-restart", "How do I restart a deployment?", [
      "I found 1 article: **How to restart a department** (HR only).",
      "I can also turn things off and on again, but nobody has given me a hand. Or rights. Bob was very clear.",
    ]),
    option("botty-joke", "Tell me a joke", [
      "There are two hard things in Kubernetes: YAML, YAML and indentation.",
      "   Sorry, that line was meant to be two spaces further left.",
    ]),
  ),
];
