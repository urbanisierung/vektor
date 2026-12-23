/** Small stories between the incidents. The donut affair runs over all tiers and ends in `toast-day`. */
import type { Errand } from "../../format";

export const ERRANDS: readonly Errand[] = [
  {
    id: "donut-1",
    title: "The Donut Affair, 1: The Scene of the Crime",
    from: 1,
    steps: [
      {
        text: "There is a note on the donut box in the kitchen. Read it. Then look at the date.",
        find: "kitchen-donut-note",
      },
      { text: "Secure the evidence.", find: "kitchen-donut-box" },
      {
        text: "Dana was the first one at the scene. Hear the witness.",
        say: "donut-witness",
        talk: {
          id: "errand-donut-dana",
          with: "dana",
          options: [
            {
              id: "donut-witness",
              say: "Dana, what happened to the last donut?",
              reply: [
                "THIRTEEN MONTHS. I have been on a call ever since and I can smell it.",
                "It was there in the evening. In the morning there was a crumb and a promise.",
                "Signed “M.” Find M. I have a jar of sprinkles and nobody to give it to.",
              ],
            },
          ],
        },
      },
    ],
    reward: "A magnifying glass for the binder. It enlarges mostly butter.",
  },
  {
    id: "donut-2",
    title: "The Donut Affair, 2: M. for Marvin",
    from: 2,
    steps: [
      {
        text: "Marvin begins with an M. Ask where Marvin was that night.",
        say: "donut-alibi",
        talk: {
          id: "errand-donut-marvin",
          with: "marvin",
          options: [
            {
              id: "donut-alibi",
              say: "Marvin, did you eat the last donut 13 months ago?",
              reply: [
                "I started three months ago!",
                "I DID eat the last yoghurt. I have been carrying that around. Thank you for asking.",
              ],
            },
          ],
        },
      },
      {
        text: "The mailer also begins with an M, and it works at night. Check its alibi.",
        type: "kubectl get pods -n console -l app=mailer",
      },
      {
        text: "It has no hands. Look for older traces on the trophy in the NOC.",
        find: "noc-moon",
      },
    ],
    reward: "A sticker: “NOT GUILTY (this time)”.",
  },
  {
    id: "donut-3",
    title: "The Donut Affair, 3: Follow the Money",
    from: 3,
    steps: [
      {
        text: "M. could stand for Management. Finance knows what Management eats.",
        say: "donut-money",
        talk: {
          id: "errand-donut-ute",
          with: "ute",
          options: [
            {
              id: "donut-money",
              say: "Ute, has anybody ever paid for new donuts?",
              reply: [
                "There is an open item. “12 donuts, assorted. Date of delivery: tomorrow.” It has been tomorrow for 13 months.",
                "It was not ordered by a person. It was ordered by a system. The cost centre is `legacy`.",
                "I have never dared to close it.",
              ],
            },
          ],
        },
      },
      { text: "Legacy. Of all rooms. The sign on the door is short.", visit: "legacy" },
      { text: "Somebody has been here. Look behind the machine.", find: "legacy-cup" },
    ],
    reward: "A teaspoon in an evidence bag.",
  },
  {
    id: "donut-4",
    title: "The Donut Affair, 4: Somebody Comes at Night",
    from: 4,
    steps: [
      {
        text: "Bob has a tray for things to look at later. Look at them now.",
        find: "security-badge-log",
      },
      {
        text: "Badge 0007, every night at 02:55. Somebody must have seen something.",
        say: "donut-porter",
        talk: {
          id: "errand-donut-olaf",
          with: "olaf",
          options: [
            {
              id: "donut-porter",
              say: "Olaf, who comes at 02:55?",
              reply: [
                "02:55. A person with a thermos. Badge good. Shoes clean.",
                "03:10. The same person. Thermos lighter.",
                "One night, 13 months ago: a donut in the hand. Looked guilty. Wrote something. Turned the paper round. Wrote one letter more.",
                "I do not say what I think.",
              ],
              delay: 7,
            },
          ],
        },
      },
      {
        text: "Badge 0007. Ask Bob whose it is.",
        say: "donut-badge",
        talk: {
          id: "errand-donut-bob",
          with: "bob",
          options: [
            {
              id: "donut-badge",
              say: "Bob, who has badge 0007?",
              reply: [
                "Nobody. It was returned in 2021.",
                "...",
                "It should have been returned in 2021.",
                "*sigh* Do not tell anybody. If I revoke it now, I have to explain why I did not revoke it then.",
              ],
              delay: 7,
            },
          ],
        },
      },
      {
        text: "Read what is written in the cluster's own cellar.",
        type: "kubectl get configmap readme -n legacy -o yaml",
      },
      { text: "There is a hook in the dark, behind the machine.", find: "legacy-cardigan" },
    ],
    reward: "A new page in the binder: “M?” It is the only word on it. You may turn it round.",
  },
  {
    id: "enter-key",
    title: "The Key to Everything",
    from: 1,
    steps: [
      {
        text: "The Enter key of the war room's keyboard is gone. For two years nothing has been approved there. Look on the table first.",
        find: "warroom-phone",
      },
      {
        text: "Priya remembers every meeting. Ask.",
        say: "key-ask",
        talk: {
          id: "errand-key-priya",
          with: "priya",
          options: [
            {
              id: "key-ask",
              say: "Priya, where is the Enter key of the war room?",
              reply: [
                "I took it off in 2022",
                "best two years of my career",
                "it is in the desk drawer of whoever is on call. so, yours",
              ],
            },
          ],
        },
      },
      { text: "Your own drawer, then.", find: "desk-drawer" },
    ],
    reward: "One Enter key. You could put it back. You could also not.",
  },
  {
    id: "gertrud-letter",
    title: "A Letter for Gertrud",
    from: 1,
    steps: [
      {
        text: "Gertrud has written, on paper. It is in the wire basket under the conveyor.",
        find: "platform-mail-returned",
      },
      {
        text: "Answer. Take your time. She did.",
        say: "letter-honest",
        talk: {
          id: "errand-letter",
          with: "gertrud",
          options: [
            {
              id: "letter-form",
              say: "Dear customer, your request is important to us.",
              reply: ["Dear young person, then please read it. Regards, Gertrud"],
            },
            {
              id: "letter-honest",
              say: "Dear Gertrud, the mail was three days late. The queue was stuck, and nobody looked. I am sorry.",
              reply: [
                "Dear young person, thank you. In eleven years nobody has told me what a queue is. I looked it up. I approve of queues. Regards, Gertrud",
              ],
            },
          ],
        },
      },
      { text: "See how she lives.", find: "customers-doily" },
    ],
    reward: "A crocheted cover for your pager. It rings more softly now.",
  },
  {
    id: "plants",
    title: "Water the Namespaces",
    from: 2,
    steps: [
      {
        text: "Somebody has to water the plants. Each one is named after a namespace that was deleted. Begin in the lobby.",
        find: "lobby-plant-staging",
      },
      {
        text: "Make sure that it is really gone, before you get attached.",
        type: "kubectl get namespaces",
      },
      {
        text: "Tell Marvin, who deleted the last one.",
        say: "plants-marvin",
        talk: {
          id: "errand-plants",
          with: "marvin",
          options: [
            {
              id: "plants-marvin",
              say: "Marvin, `staging` has a new leaf.",
              reply: ["It WHAT", "That's the first thing I deleted here that got better 🥹"],
            },
          ],
        },
      },
    ],
    reward: "A cutting in a glass. Name it. You will not delete it, will you.",
  },
  {
    id: "node-5",
    title: "Who Ordered node-5?",
    from: 3,
    steps: [
      {
        text: "Ute has asked the same question for two years: who ordered node-5? Look at the machine first.",
        type: "kubectl describe node node-5",
      },
      {
        text: "No label, no owner. Look at the real one, from the back.",
        find: "nodes-node-5-receipt",
      },
      {
        text: "Bring Ute the answer. Gently.",
        say: "node5-gift",
        talk: {
          id: "errand-node5",
          with: "ute",
          options: [
            {
              id: "node5-gift",
              say: "Ute, nobody ordered node-5. We ordered a coffee machine. The server was a free gift.",
              reply: [
                "…",
                "So the asset is the coffee machine, and a fifth of our capacity is an accessory of it.",
                "I need to sit down. Then I need to correct two annual reports.",
              ],
              delay: 8,
            },
          ],
        },
      },
    ],
    reward: "A coffee, paid for by Finance. There is a receipt under the cup.",
  },
  {
    id: "meeting-rescue",
    title: "Rescue from a Meeting",
    from: 2,
    steps: [
      {
        text: "Priya has been in the same meeting since Tuesday. Offer help.",
        say: "rescue-offer",
        talk: {
          id: "errand-rescue",
          with: "priya",
          options: [
            {
              id: "rescue-offer",
              say: "Priya, blink twice if you need an incident.",
              reply: ["👁️👁️", "make it believable. they know my fake cough"],
            },
          ],
        },
      },
      {
        text: "You need something that sounds terrible and is not. Read a warning aloud.",
        type: "kubectl get events -A",
      },
      {
        text: "Now go to the war room and light the candle. The meeting next door will smell it and ask no questions.",
        find: "warroom-candle",
      },
    ],
    reward: "Priya's calendar shows one free hour, on the 19th. It has your name on it.",
  },
  {
    id: "elevator",
    title: "Being Fixed Since Q3",
    from: 2,
    steps: [
      {
        text: "The lift is being fixed since Q3. Nobody says of which year. Start with the plan.",
        find: "warroom-strategy",
      },
      {
        text: "Bob has the ticket.",
        say: "lift-bob",
        talk: {
          id: "errand-lift",
          with: "bob",
          options: [
            {
              id: "lift-bob",
              say: "Bob, why is the lift not fixed?",
              reply: [
                "The mechanic needs a badge.",
                "Badges are printed on the second floor.",
                "The mechanic has a bad knee and needs the lift.",
                "*sigh* We have a word for this. You use it for programs.",
              ],
            },
          ],
        },
      },
      {
        text: "Carry the badge down yourself. The mechanic is waiting in the lobby, since Q3.",
        visit: "lobby",
      },
    ],
    reward:
      "The lift now stops on every floor except the one you want. That is a great improvement.",
  },
];
