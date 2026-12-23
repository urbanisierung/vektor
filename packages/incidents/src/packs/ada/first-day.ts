/** Incident 1. The first day: only looking, deleting pods, scaling, restarting. And one swapped contract. */
import type { Incident } from "../../format";
import { deployment, hub, own, type TaggedApp, time } from "./shared";

const backend = "console/deployment/console-backend";
const mailer = "console/deployment/mailer";
const billing = "console/deployment/billing-worker";
const members = "console/endpoints/console-backend";
const page = "https://console.hyperloaf.example/api/customers";
const grandma = "https://grandma.hyperloaf.example/";

const LOCK = "/lock/holder";
const badgePrinter: TaggedApp = {
  image: "hyperloaf/badge-printer",
  tags: ["2.0.1", "2.0.0"],
  start: (c) => c.log(`${time(c)} badge-printer ${c.tag} starting, warming up the laminator`),
  tick(c) {
    c.use(3, 40);
    const holder = c.file(LOCK);
    if (holder && c.age === 8) {
      c.log(`${time(c)} ERROR cannot take the lock: ConfigMap badge-printer-lock says "${holder}"`);
      c.log(`${time(c)} ERROR is ${holder} still printing? it was last seen 1,565 days ago`);
      c.log(
        `${time(c)} giving up. a stale lock may be deleted, a new one is made when needed. - w.`,
      );
      c.exit(1);
    } else if (!holder && c.age === 9) {
      c.log(`${time(c)} lock is free, printing 1 badge`);
      c.log(`${time(c)} printed: VISITOR / BAKER`);
    }
  },
};

const OPINIONS = [
  "Toast is bread with ambition.",
  "As a large toast model, I cannot eat.",
  "You are right, that was not toast. Here is the corrected toast: bread.",
  "Great question! Butter.",
  "The best temperature is 350. I did not say 350 of what.",
  "I have summarized your breakfast: breakfast.",
];
const toastGpt: TaggedApp = {
  image: "hyperloaf/toast-gpt",
  tags: ["0.0.1-ceo"],
  start: (c) =>
    c.log(`${time(c)} toast-gpt ${c.tag}: thinking about toast, step 1 of 4,000,000,000`),
  tick(c) {
    if (c.age % 30 === 7)
      c.log(
        `${time(c)} ${OPINIONS[(((c.now - 7) / 30 + c.pod.metadata.name.charCodeAt(c.pod.metadata.name.length - 1)) % OPINIONS.length) | 0]}`,
      );
  },
};

const gpt = (name: string, replicas: number, cpu: string) =>
  deployment(
    "console",
    name,
    { image: hub("toast-gpt", "0.0.1-ceo"), resources: { requests: { cpu, memory: "64Mi" } } },
    { replicas, annotations: { "hyperloaf.example/owner": "chad", note: "article: page 34" } },
  );

const consoleConfig = (data: Record<string, string>) => ({
  patch: "console/configmap/console-config",
  merge: { data },
});

export const FIRST_DAY: Incident = {
  number: 1,
  id: "first-day",
  title: "First Day, Nobody Panic",
  tagline: "Point 3 of your onboarding checklist: fix production (if needed).",
  tier: 1,
  briefing:
    "Friday the 13th, eight in the morning. It is your first day at Hyperloaf GmbH, Toast as a Service. The whole team is at an offsite in an escape room, and their phones are in a locked box, which is part of the puzzle. Helga from People & Crumbs has given you a laptop, a visitor badge and an onboarding checklist. Your buddy for the first week is Kevin. Kevin left in 2021. On your chair lies an apron in your size. Nobody can explain the apron.",
  after: [],
  apps: [badgePrinter, toastGpt],
  opening: [
    {
      who: "helga",
      text: "Good morning and welcome! 🌷 Point 1 of your checklist is **meet the team**. They are locked in. Point 2 is **get coffee**. After that it only gets easier.",
    },
    {
      who: "helga",
      text: "You will be on call from now on, it says here. Is that usual in your profession? How exciting. The laptop on the desk is yours. The kettle is everybody's.",
      after: 6,
    },
    {
      who: "botty",
      text: "Welcome, {{first_name}}! I am here to help. Did you know that 14 % of all problems solve themselves? I call those *resolved by Botty*. 👍 / 👍",
      after: 5,
    },
  ],
  problems: [
    {
      id: "no-mail",
      title: "You Have No Mail",
      place: "console",
      clock: "08:05",
      alert: "WARNING mailer: 0 replicas. Queue `mails` has no consumer",
      fault: [{ patch: mailer, merge: { spec: { replicas: 0 } } }],
      settle: 60,
      symptoms: [
        { that: mailer, path: "spec.replicas", is: 0 },
        { that: mailer, path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [{ that: mailer, path: "status.readyReplicas", atLeast: 1 }],
      solution: [
        "kubectl get pods -n console",
        "kubectl get deployments -n console",
        "kubectl scale deployment mailer -n console --replicas=1",
      ],
      alternatives: [["kubectl scale deploy/mailer --replicas 2 -n console"]],
      teaches: ["get", "scale"],
      pages: ["ada-look", "ada-scale"],
      hints: [
        "Your welcome mail is stuck somewhere. Which program sends mails here? Look at what runs in the namespace `console`.",
        "`kubectl get deployments -n console` shows how many pods each Deployment has. One of them has 0/0. It is not broken, it was told to be zero.",
        "`kubectl scale deployment mailer -n console --replicas=1`",
      ],
      chatter: [
        {
          who: "helga",
          text: "Has my welcome mail reached you? It has a map in it. Without the map nobody finds the toilet.",
        },
        {
          who: "dana",
          text: "A CUSTOMER ASKS WHERE THE MAIL “YOUR TOAST IS READY” IS. THE TOAST HAS BEEN READY FOR AN HOUR. THEY DID NOT DARE TO LOOK.",
        },
        {
          who: "ute",
          text: "Good morning. I have switched off a few things that were idle at 3 a.m. The mailer costs €3.10 a month and was not mailing. Is it needed during the day as well?",
        },
      ],
      solved: [
        {
          who: "helga",
          text: "There it is: “Dear NEW_HIRE, we are delighted! Your sourdough at the interview was unforgettable.” Kevin made the template. I am sure the sourdough is a metaphor. ✅ Point 4, **receive a mail**.",
        },
        { who: "ute", text: "I have moved the mailer from “idle” to “shy”. That is a new column." },
      ],
      props: [
        {
          id: "ada-checklist",
          kind: "letter",
          place: "desk",
          where: "on the keyboard, held down by a rolling pin",
          text: "ONBOARDING (K. Weck, v1, temporary)\n1. meet the team\n2. get coffee\n3. fix production (if needed)\n4. receive a mail\n5. take ownership of something\n6. let something go\n7. get your badge\n8. meet a customer\n9. it was dns\n\nif this list still says v1, sorry. - w.",
          inspect:
            "The rolling pin is new. A tag on it says: “for your first day, from the test kitchen”.",
        },
        {
          id: "ada-apron",
          kind: "thing",
          place: "desk",
          where: "over the back of your chair",
          picture:
            "A clean white baker's apron, folded over an office chair, an embroidered slice of bread on the pocket",
          inspect: "An apron. Exactly your size. DevOps really has become a broad field.",
        },
        {
          id: "ada-idle-sheet",
          kind: "letter",
          place: "console",
          where: "taped to the empty mailer pod",
          text: "SWITCHED OFF (idle at 3 a.m.)\nmailer ................. €3.10\nthe robot .............. €11.00\nStatus: in progress. - U. Pfennig",
          inspect:
            "Two rows. The first one has a tick next to it. The other one has a date: today.",
        },
      ],
    },
    {
      id: "typo-memory",
      title: "One of Us Is Not Like the Others",
      place: "console",
      clock: "08:25",
      alert: "WARNING console-backend: 3 of 4 pods ready, rollout does not finish",
      fault: [
        consoleConfig({ REDIS_HOST: "redis.platfrom" }),
        {
          patch: backend,
          merge: {
            spec: {
              template: {
                metadata: {
                  annotations: { "hyperloaf.example/deployed-by": "marvin, from the escape room" },
                },
              },
            },
          },
        },
        { wait: 20 },
        consoleConfig({ REDIS_HOST: "redis.platform" }),
      ],
      settle: 40,
      symptoms: [
        { that: backend, path: "status.updatedReplicas", atMost: 1 },
        {
          run: "kubectl logs -n console -l app=console-backend --tail=-1",
          prints: "UnknownHostException: redis.platfrom",
        },
      ],
      goal: [
        { that: backend, path: "status.updatedReplicas", atLeast: 3 },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl describe pods -n console -l app=console-backend",
        "kubectl logs -n console -l app=console-backend --tail=20",
        "kubectl get configmap console-config -n console -o yaml",
        "kubectl delete pod -n console $(kubectl get pods -n console | grep 0/1 | cut -d' ' -f1)",
      ],
      alternatives: [["kubectl rollout restart deployment console-backend -n console"]],
      teaches: ["describe", "logs", "delete-pod"],
      pages: ["ada-describe", "ada-logs", "ada-delete-pod"],
      hints: [
        "Three backend pods are fine and one says `0/1`. Same program, same version. Ask the odd one what it is looking for.",
        "`kubectl logs -n console` and its name. Compare the host name in the log with the one in `kubectl get configmap console-config -n console -o yaml`. Read slowly. Slower.",
        "The typo is already corrected, but a pod reads its settings only when it is born. `kubectl delete pod` the one with `0/1`; its Deployment makes a new one at once.",
      ],
      chatter: [
        {
          who: "marvin",
          text: "Hi!! I am Marvin! I still have a tablet, it is part of the puzzle in here! I deployed something from it! 🚀 Then I saw a typo and corrected it! So everything is good now, right?",
        },
        {
          who: "marvin",
          text: "It says `platfrom`. I read it four times and it looked correct every time! The mind is amazing!",
          after: 12,
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "You just DELETED it? And a better one came? That is the most hopeful thing I have ever seen in production! 🚀",
        },
        {
          who: "helga",
          text: "✅ Point 6, **let something go**. You are doing the list out of order. Kevin would have liked you.",
        },
      ],
      props: [
        {
          id: "ada-platfrom-sign",
          kind: "sign",
          place: "console",
          where: "over the passage to the platform hall",
          text: "← PLATFROM",
          inspect: "Engraved in brass. Somebody has paid for this. Somebody has approved it.",
        },
        {
          id: "ada-born-poster",
          kind: "poster",
          place: "console",
          where: "beside the backend pods",
          text: "PODS ARE LIKE GRANDPARENTS\nThey know what they knew\nwhen they were started.",
          picture: "A pod in a knitted cardigan in an armchair, telling a story to smaller pods",
        },
      ],
    },
    {
      id: "green-and-wrong",
      title: "Everything Is Green and Nothing Works",
      place: "platform",
      clock: "09:00",
      alert: "WARNING billing: no invoice written since 07:40. All pods: Running",
      fault: [
        consoleConfig({ QUEUE_HOST: "rabbitmq-old.platform" }),
        {
          patch: billing,
          merge: {
            spec: {
              template: {
                metadata: { annotations: { "hyperloaf.example/built": "before the move" } },
              },
            },
          },
        },
        { wait: 30 },
        consoleConfig({ QUEUE_HOST: "rabbitmq.platform" }),
      ],
      settle: 30,
      symptoms: [{ log: billing, matches: "ENOTFOUND rabbitmq-old\\.platform" }],
      goal: [
        { log: billing, never: "ENOTFOUND" },
        { that: billing, path: "status.readyReplicas", atLeast: 2 },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl logs -n console deployment/billing-worker --tail=5",
        "kubectl rollout restart deployment billing-worker -n console",
        "kubectl rollout status deployment billing-worker -n console",
      ],
      alternatives: [["kubectl delete pods -n console -l app=billing-worker"]],
      teaches: ["rollout-restart"],
      pages: ["ada-running", "ada-restart"],
      hints: [
        "Green means that the program runs. It does not mean that the program does anything. Who writes the invoices, and what does it say about its morning?",
        "`kubectl logs -n console deployment/billing-worker`. It looks for a machine that moved last night. The ConfigMap `console-config` already has the new address.",
        "Both workers are too old to know the news. `kubectl rollout restart deployment billing-worker -n console`",
      ],
      chatter: [
        {
          who: "ute",
          text: "I have not received an invoice since 07:40. It is very quiet here. I have started to invoice the plants.",
        },
        {
          who: "priya",
          text: "queue got a new address last night. changed it in the config. told everyone in the meeting. did anyone tell the pods? brb, there is a clue behind the radiator",
        },
      ],
      solved: [
        {
          who: "ute",
          text: "Invoices are arriving. €4.99, €4.99, €4.99. This is the most beautiful sound in the building.",
        },
        {
          who: "priya",
          text: "running != working. most people need a year and a birthday party for that one. who are you again?",
        },
      ],
      props: [
        {
          id: "ada-moved-sign",
          kind: "sign",
          place: "platform",
          where: "on a dusty outline on the floor where a machine has stood",
          text: "WE HAVE MOVED!\nThe queue is now 3 m to the left.\nPlease tell your programs.",
        },
        {
          id: "ada-green-light",
          kind: "sticker",
          place: "platform",
          where: "under a big green lamp",
          text: "GREEN = the lamp works",
          inspect: "In very small letters below: “this says nothing about the machine. - w.”",
        },
        {
          id: "ada-plant-invoice",
          kind: "letter",
          place: "kitchen",
          where: "in the pot of the rubber plant",
          text: "INVOICE\nWater, 52 weeks: €0.31\nEmotional support received: -€0.31\nTotal: €0.00. Thank you. - U. Pfennig",
        },
      ],
    },
    {
      id: "second-mailer",
      title: "Every Second Mail",
      place: "platform",
      clock: "09:40",
      alert: "WARNING mails: 100 % taken from the queue, 50 % arrive",
      fault: [
        {
          apply: deployment(
            "default",
            "mailer-test",
            {
              image: own("mailer", "1.19.6"),
              env: [
                { name: "QUEUE_HOST", value: "rabbitmq.platform" },
                { name: "QUEUE_PASSWORD", value: "crumbs" },
                { name: "QUEUE", value: "mails" },
                { name: "SEND_TO", value: "marvin@hyperloaf.example" },
              ],
              resources: { requests: { cpu: "50m", memory: "64Mi" } },
            },
            { annotations: { "hyperloaf.example/note": "just a quick test, marvin" } },
          ),
        },
      ],
      settle: 150,
      symptoms: [
        { that: "default/deployment/mailer-test", path: "status.readyReplicas", atLeast: 1 },
        { run: "kubectl logs -n default deployment/mailer-test", prints: "sent" },
      ],
      goal: [
        { run: "kubectl get pods -n default -l app=mailer-test -o name | wc -l", prints: "0" },
        { that: mailer, path: "status.readyReplicas", atLeast: 1 },
      ],
      solution: [
        "kubectl get namespaces",
        "kubectl get pods -A | grep mailer",
        "kubectl logs -n default deployment/mailer-test --tail=5",
        { say: "mail-precise" },
        "kubectl delete deployment mailer-test -n default",
      ],
      alternatives: [
        [
          { say: "mail-please" },
          { say: "mail-then-precise" },
          "kubectl scale deployment mailer-test -n default --replicas=0",
        ],
      ],
      teaches: ["namespaces"],
      pages: ["ada-namespaces", "ada-asking"],
      hints: [
        "The mailer in `console` is healthy and honest. Somebody else must be opening the letters. You have looked in one namespace so far. There are more.",
        "`kubectl get pods -A | grep mailer` looks in all namespaces at once. Things that nobody gave a home end up in `default`.",
        "Ask Bob for `edit` in `default`, then `kubectl delete deployment mailer-test -n default`.",
      ],
      access: [{ role: "edit", namespace: "default" }],
      talks: [
        {
          id: "bob-default",
          with: "bob",
          options: [
            {
              id: "mail-please",
              say: "Hi Bob! I am new. Could I have admin rights, please?",
              reply: [
                "*sigh*",
                "Admin. On what. For how long. Why. Start again, please. I have time. I did not go to the escape room. I do not enter rooms that I cannot leave.",
              ],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "mail-then-precise",
                  say: "Edit, in `default`, to remove a test that eats customer mails.",
                  reply: [
                    "A role. A place. A reason. *sigh*, but a small one.",
                    "Edit in `default`. Do not get used to it.",
                  ],
                  grants: [{ role: "edit", namespace: "default" }],
                },
              ],
            },
            {
              id: "mail-precise",
              say: "Hello Bob. I need `edit` in the namespace `default` for an hour, to remove a test that eats customer mails.",
              reply: [
                "A role. A place. A duration. A reason.",
                "I had to sit down for a moment. Granted. Who taught you this. It was not Kevin.",
              ],
              grants: [{ role: "edit", namespace: "default" }],
            },
            {
              id: "mail-donut",
              say: "I could bring you a donut.",
              reply: ["Attempted bribery. I am noting it.", "With sprinkles?"],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "mail-donut-form",
                  say: "With sprinkles. And I need `edit` in `default` to remove a test that eats mails.",
                  reply: [
                    "Granted for the reason. Not for the sprinkles. I want that in writing. The sprinkles too.",
                  ],
                  grants: [{ role: "edit", namespace: "default" }],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "marvin",
          text: "Fun fact! I have 214 new mails that say “Your toast is ready”! I do not even own a toaster! Somebody must really like me!",
        },
        {
          who: "dana",
          text: "TWO SISTERS SHARE ONE TOASTER. ONE GETS ALL THE MAILS. THEY ARE NOT SPEAKING ANY MORE.",
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "Ohhh, `default` is a REAL place? I thought it meant “nowhere”! I have learned something and I am very sorry! 🚀",
        },
        { who: "bob", text: "You asked, you did one thing, you stopped. *sigh of a new kind*" },
      ],
      props: [
        {
          id: "ada-default-box",
          kind: "thing",
          place: "platform",
          where: "a cardboard box beside the conveyor, full of undelivered letters",
          text: "default\n(things without a home)",
          picture:
            "A cardboard box labelled “default”, a sad sock, a cable, a mug without handle and a lot of letters in it",
          inspect: "All letters say “Your toast is ready”. All are addressed to Marvin.",
        },
        {
          id: "ada-bob-rules",
          kind: "sign",
          place: "security",
          where: "on Bob's door, eye level",
          text: "Before you knock:\nWHICH ROLE\nWHICH NAMESPACE\nHOW LONG\nWHY\n“Because it is on fire” is a why.",
        },
      ],
    },
    {
      id: "kevins-pod",
      title: "The Fourth Musketeer",
      place: "console",
      clock: "10:20",
      alert: "WARNING console-frontend: 25 % of requests to the backend are refused",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "Pod",
            metadata: {
              name: "kevin-debug",
              namespace: "console",
              creationTimestamp: "2021-11-26T14:07:00Z",
              labels: { app: "console-backend", owner: "kevin", "delete-after": "2021-11-26" },
              annotations: { note: "only for this afternoon. - w." },
            },
            spec: {
              serviceAccountName: "default",
              restartPolicy: "Always",
              containers: [
                {
                  name: "debug",
                  image: "docker.io/library/busybox:1.34",
                  command: ["sleep", "infinity"],
                  resources: { requests: { cpu: "10m", memory: "16Mi" } },
                },
              ],
            },
          },
        },
      ],
      settle: 30,
      symptoms: [{ that: members, path: "subsets[0].addresses[3].ip" }],
      goal: [
        {
          that: members,
          path: "subsets[0].addresses[2].targetRef.name",
          matches: "console-backend",
        },
        { that: members, path: "subsets[0].addresses[3]", is: undefined },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
      ],
      solution: [
        "kubectl get pods -n console --show-labels",
        "kubectl get pods -n console -l app=console-backend",
        "kubectl describe pod kevin-debug -n console",
        "kubectl delete pod kevin-debug -n console",
      ],
      alternatives: [["kubectl label pod kevin-debug -n console app-"]],
      teaches: ["labels"],
      pages: ["ada-labels"],
      hints: [
        "Three of four requests are answered. Which pods get them? Not the ones with the right name. The ones with the right **label**.",
        "`kubectl get pods -n console -l app=console-backend` lists everybody who claims to be the backend. Count them.",
        "`kevin-debug` wears the badge but does not do the job. `kubectl delete pod kevin-debug -n console`, or take the label away.",
      ],
      chatter: [
        {
          who: "dana",
          text: "THE CONSOLE WORKS. NOW IT DOES NOT. NOW IT DOES. A CUSTOMER SAYS IT IS LIKE THEIR MARRIAGE. I DID NOT KNOW WHAT TO TICK.",
        },
        {
          who: "botty",
          text: "I found 1 article about **labels**! It is about jam. Did this solve your problem? 👍 / 👍",
        },
      ],
      solved: [
        { who: "dana", text: "Every page loads. I pressed reload forty times. It was lovely." },
        {
          who: "helga",
          text: "Kevin's pod? Oh. We still had a birthday card for it. ✅ Point 5, **take ownership of something**.",
        },
      ],
      props: [
        {
          id: "ada-kevin-debug-note",
          kind: "postit",
          place: "console",
          where: "on the glass of a dark, quiet pod between the backends",
          text: "only for this afternoon.\n- w. (26 Nov 2021)",
          inspect:
            "The glue has become one with the glass. The afternoon has lasted for 1,568 days.",
        },
        {
          id: "ada-hello-badges",
          kind: "sticker",
          place: "console",
          where: "on each of the four backend pods, like name tags at a conference",
          text: "HELLO\nmy label is\napp=console-backend",
          inspect: "Four name tags. Three in print. One in Kevin's handwriting.",
        },
      ],
    },
    {
      id: "toast-gpt",
      title: "The CEO Has Read an Article",
      place: "nodes",
      clock: "10:55",
      alert: "WARNING console-backend: 3 of 6 replicas ready. Lunch rush in 40 minutes",
      fault: [
        { apply: gpt("toast-gpt", 5, "5800m") },
        { wait: 15 },
        { apply: gpt("toast-gpt-opinions", 40, "100m") },
        { wait: 15 },
        { patch: backend, merge: { spec: { replicas: 6 } } },
      ],
      settle: 45,
      symptoms: [
        { that: backend, path: "status.unavailableReplicas", atLeast: 1 },
        { run: "kubectl get pods -n console -l app=console-backend", prints: "Pending" },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 6 },
        { that: backend, path: "spec.replicas", atLeast: 6 },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl describe pods -n console -l app=console-backend | grep -A 5 Events",
        "kubectl get events -n console | grep FailedScheduling",
        "kubectl get deployments -n console",
        "kubectl logs -n console deployment/toast-gpt",
        "kubectl scale deployment toast-gpt toast-gpt-opinions -n console --replicas=0",
      ],
      teaches: ["events"],
      pages: ["ada-events"],
      hints: [
        "`Pending` means that no machine will take the pod. The scheduler writes down why, every time, for everybody, and nobody ever reads it.",
        "`kubectl get events -n console` says `Insufficient cpu`. So who has all the CPU? Look at the Deployments again. Something is new here.",
        "`kubectl scale deployment toast-gpt toast-gpt-opinions -n console --replicas=0`. Tell Chad afterwards. Or do not.",
      ],
      talks: [
        {
          id: "chad-gpt",
          with: "chad",
          options: [
            {
              id: "gpt-ask",
              say: "Hello Chad, what is toast-gpt, and may I switch it off?",
              reply: [
                "Love the energy!! It is AI. For toast. I read about it over Greenland. It needs a bit of CPU to find itself.",
                "Off? You mean *serverless*? Brilliant. Do it. I will announce it when we land.",
              ],
            },
            {
              id: "gpt-forty",
              say: "Chad, why does it have forty opinions?",
              reply: ["The article said to get a second one."],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "Quick thought (cruising altitude): I gave our toast a brain. Small thing, took me ten minutes. Who can put it in the press release?",
        },
        {
          who: "ute",
          text: "What is a CPU, and why does Mr. Hyper have twenty-nine of them since this morning?",
        },
        {
          who: "dana",
          text: "IT IS NEARLY LUNCH. PEOPLE WILL TOAST. MANY OF THEM. AT THE SAME TIME.",
        },
      ],
      solved: [
        {
          who: "chad",
          text: "Just told the pilot about our serverless AI. The pilot asked me to go back to my seat. Great feedback culture up here!",
        },
        { who: "dana", text: "Lunch is served. All of it. Thank you." },
      ],
      props: [
        {
          id: "ada-gpt-pod",
          kind: "screen",
          place: "nodes",
          where: "on the front of rack node-3, between two dimmed units",
          text: "THINKING ABOUT TOAST\n■□□□□□□□□□ 0.00000003 %",
        },
        {
          id: "ada-gpt-article",
          kind: "letter",
          place: "nodes",
          where: "an inflight magazine, open at page 34, on top of node-1",
          text: "IS YOUR BREAKFAST AI-READY?\nFive questions to ask your team\nbefore the landing",
          inspect: "Question four, “but why?”, has been crossed out with a boarding pass.",
        },
        {
          id: "ada-seat-taken",
          kind: "postit",
          place: "nodes",
          where: "a row of them, one on every node, like towels on deck chairs",
          text: "RESERVED\n(5.8 CPU, may need it later) - Chad",
        },
      ],
    },
    {
      id: "badge-printer",
      title: "It Was Alive a Moment Ago",
      place: "security",
      clock: "11:25",
      alert: "WARNING badge-printer: CrashLoopBackOff. 1 visitor cannot become a colleague",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "ConfigMap",
            metadata: {
              name: "badge-printer-lock",
              namespace: "console",
              labels: { app: "badge-printer" },
              annotations: {
                note: "only one printer at a time, or everybody gets two badges. - w.",
              },
            },
            data: { holder: "kevins-macbook-pro.local", since: "2021-11-29T16:58:00Z" },
          },
        },
        {
          apply: deployment(
            "console",
            "badge-printer",
            {
              image: hub("badge-printer", "2.0.1"),
              volumeMounts: [{ name: "lock", mountPath: "/lock" }],
              resources: { requests: { cpu: "50m", memory: "64Mi" }, limits: { memory: "128Mi" } },
            },
            {
              pod: {
                volumes: [
                  { name: "lock", configMap: { name: "badge-printer-lock", optional: true } },
                ],
              },
            },
          ),
        },
      ],
      settle: 60,
      symptoms: [
        {
          run: "kubectl logs -n console deployment/badge-printer --previous",
          prints: "cannot take the lock",
        },
      ],
      goal: [
        { log: "console/deployment/badge-printer", matches: "printed: VISITOR / BAKER" },
        { that: "console/deployment/badge-printer", path: "status.readyReplicas", atLeast: 1 },
      ],
      solution: [
        "kubectl get pods -n console -l app=badge-printer",
        "kubectl logs -n console deployment/badge-printer",
        "kubectl logs -n console deployment/badge-printer --previous",
        "kubectl get configmap badge-printer-lock -n console -o yaml",
        "kubectl delete configmap badge-printer-lock -n console",
        "kubectl delete pod -n console -l app=badge-printer",
      ],
      teaches: ["logs-previous"],
      pages: ["ada-previous"],
      hints: [
        "While it lives it says “starting”. It is what it said **last**, before it died, that you want to hear.",
        "`kubectl logs -n console deployment/badge-printer --previous` shows the log of the container before this one.",
        "Kevin's laptop still holds the lock. `kubectl delete configmap badge-printer-lock -n console`, then delete the pod or wait for its next try.",
      ],
      chatter: [
        {
          who: "helga",
          text: "The badge printer had to move house because of Mr. Hyper's robot. Now it gets up, clears its throat and falls over. Could you have a look? You are still a visitor, legally.",
        },
        {
          who: "bob",
          text: "Without a badge you do not exist. I have been talking to somebody who does not exist all morning. *sigh* It was one of my better mornings.",
        },
      ],
      solved: [
        {
          who: "helga",
          text: "Here it comes, still warm! ✅ Point 7, **get your badge**. It says… VISITOR / BAKER. How funny. It must be a very old printer.",
        },
        {
          who: "bob",
          text: "Baker. Like the family name? I will not ask. I have a form for asking.",
        },
      ],
      props: [
        {
          id: "ada-badge",
          kind: "thing",
          place: "security",
          where: "in the tray of the badge printer, once it works",
          text: "HYPERLOAF GMBH\nVISITOR / BAKER\nvalid from: today",
          picture: "A laminated badge with a grey silhouette in a baker's hat",
          inspect:
            "The silhouette wears a baker's hat. Every badge here probably has one. Bob's does not.",
        },
        {
          id: "ada-badge-wall",
          kind: "whiteboard",
          place: "security",
          where: "behind the badge reader",
          text: "BADGES NOT RETURNED\nKevin\nKevin (spare)\nKevin's laptop\nsomebody called “root”",
        },
      ],
    },
    {
      id: "grandma-calls",
      title: "Grandma Is on Line One",
      place: "customers",
      clock: "11:50",
      alert:
        "CRITICAL loaf-grandma: gateway answers 503. The customer has been informed. By the customer",
      fault: [
        { patch: "loaf-system/deployment/loaf-operator", merge: { spec: { replicas: 0 } } },
        { wait: 10 },
        { patch: "loaf-grandma/statefulset/toast-engine", merge: { spec: { replicas: 0 } } },
      ],
      settle: 60,
      symptoms: [
        { that: "loaf-grandma/statefulset/toast-engine", path: "status.readyReplicas", atMost: 0 },
        { that: "loaf-system/deployment/loaf-operator", path: "status.readyReplicas", atMost: 0 },
        { reach: grandma, status: 503 },
      ],
      goal: [
        { that: "loaf-system/deployment/loaf-operator", path: "status.readyReplicas", atLeast: 1 },
        { that: "loaf-grandma/statefulset/toast-engine", path: "status.readyReplicas", atLeast: 1 },
        { reach: grandma, status: 200, body: "golden" },
      ],
      solution: [
        "kubectl get pods -n loaf-grandma",
        "kubectl get statefulsets -n loaf-grandma",
        "kubectl get deployments -A | grep 0/0",
        { say: "robot-robot" },
        "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
        "kubectl get pods -n loaf-grandma",
      ],
      alternatives: [
        [
          { say: "robot-direct" },
          "kubectl scale statefulset toast-engine -n loaf-grandma --replicas=1",
          "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
        ],
      ],
      teaches: ["get", "scale", "namespaces"],
      pages: ["ada-operator"],
      hints: [
        "Grandma's engine is set to zero. Things like that happen all the time here, and somebody quietly puts them right. Where is that somebody today?",
        "`kubectl get deployments -A` and look for `0/0`. The robot that looks after all customers lives in `loaf-system`. It is on Ute's sheet, row two.",
        "Get `edit` in `loaf-system` from Bob, then `kubectl scale deployment loaf-operator -n loaf-system --replicas=1`. Then take your hands off and watch.",
      ],
      access: [
        { role: "edit", namespace: "loaf-system" },
        { role: "edit", namespace: "loaf-grandma" },
      ],
      talks: [
        {
          id: "bob-robot",
          with: "bob",
          options: [
            {
              id: "robot-robot",
              say: "Bob, `edit` in `loaf-system`, half an hour: the robot is off, and Grandma is on the phone.",
              reply: ["Grandma. On the *phone*.", "Granted. Granted. Go."],
              delay: 1,
              grants: [{ role: "edit", namespace: "loaf-system" }],
            },
            {
              id: "robot-direct",
              say: "Bob, `edit` in `loaf-grandma` and `loaf-system`. I want to start her engine by hand, too.",
              reply: [
                "By hand. Next to the robot that does it by itself. *sigh* It is your first day. Everybody carries the vacuum robot around once.",
              ],
              grants: [
                { role: "edit", namespace: "loaf-system" },
                { role: "edit", namespace: "loaf-grandma" },
              ],
            },
          ],
        },
        {
          id: "gertrud-hello",
          with: "gertrud",
          options: [
            {
              id: "gertrud-sorry",
              say: "Good morning, Gertrud. We are working on it.",
              reply: [
                "Dear young person, I did not doubt it. I only wonder what you were working on before. Regards, Gertrud",
              ],
            },
            {
              id: "gertrud-new",
              say: "Good morning! It is my first day.",
              reply: [
                "Dear young person, then it is a big day for both of us. Kevin also rang me on his first day. He was crying a little. You are doing better. Regards, Gertrud",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "gertrud",
          text: "Good morning. The bread went in at 11:02. It is still bread. I shall wait by the telephone. Regards, Gertrud",
          via: "call",
        },
        {
          who: "dana",
          text: "IT IS HER. SHE IS BEING VERY POLITE. EVERYBODY STAY CALM. I AM UNDER MY DESK.",
        },
        {
          who: "ute",
          text: "The robot stood still at 3 a.m. and did nothing. €11.00. What does it do when nothing is broken?",
        },
      ],
      solved: [
        {
          who: "gertrud",
          text: "Dear young person, the toast is golden. I have written down your name with a small tick next to it. Regards, Gertrud",
        },
        {
          who: "helga",
          text: "✅ Point 8, **meet a customer**. She asked for you by name. Nobody here has told her your name.",
        },
        {
          who: "ute",
          text: "So it is paid for *waiting*. Like the fire brigade. I understand. I have one more row, but that one really is nothing.",
        },
      ],
      props: [
        {
          id: "ada-robot-off",
          kind: "postit",
          place: "operator",
          where: "on the forehead of the motionless robot",
          text: "Idle at 3 a.m. Switched off.\nPlease do not wake. - Ute",
          inspect:
            "Its hand is stretched out towards the parlour with the crocheted curtains. It was just about to help.",
        },
        {
          id: "ada-grandma-photo",
          kind: "poster",
          place: "customers",
          where: "in a gold frame over the sofa in the parlour",
          text: "Customer of the Month\nJan Feb Mar Apr May Jun\nJul Aug Sep Oct Nov Dec",
          picture: "A framed portrait of a toaster with a lace doily, lit like an old master",
        },
        {
          id: "ada-phone-rule",
          kind: "sign",
          place: "customers",
          where: "over the red telephone",
          text: "IF IT RINGS, IT IS HER.\nSit up straight. She can tell.",
        },
      ],
    },
    {
      id: "eighty-cents",
      title: "Everything, Everywhere, 80 Cents",
      place: "controlplane",
      clock: "13:10",
      alert:
        "CRITICAL console, billing, mailer, loaf-grandma, loaf-megacorp, loaf-orbit, and 14 more. (Page 1 of 6)",
      fault: [{ patch: "kube-system/deployment/coredns", merge: { spec: { replicas: 0 } } }],
      settle: 60,
      symptoms: [
        { that: "kube-system/deployment/coredns", path: "status.readyReplicas", atMost: 0 },
        { that: backend, path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [
        { that: "kube-system/deployment/coredns", path: "status.readyReplicas", atLeast: 1 },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: page, status: 200 },
        { reach: grandma, status: 200 },
      ],
      solution: [
        "kubectl get pods -A | grep -v Completed",
        "kubectl logs -n console deployment/billing-worker --tail=4",
        "kubectl logs -n console deployment/console-backend --tail=10",
        "kubectl get deployments -n kube-system",
        { say: "dns-row" },
        "kubectl scale deployment coredns -n kube-system --replicas=2",
        "kubectl get pods -A | grep 0/1",
      ],
      alternatives: [
        [
          { say: "dns-rules" },
          { say: "dns-why" },
          "kubectl scale deployment/coredns --replicas=1 -n kube-system",
        ],
      ],
      teaches: ["get", "logs", "scale", "events"],
      pages: ["ada-one-cause", "ada-haiku"],
      hints: [
        "Twenty alarms at once are hardly ever twenty problems. Do not repair a room. Read the logs of two different rooms and look for the sentence they share.",
        "Nobody can find anybody by name: `EAI_AGAIN`, `server misbehaving`. The telephone book of the cluster lives in `kube-system`. Ute's sheet had three rows.",
        "Get `edit` in `kube-system` from Bob, then `kubectl scale deployment coredns -n kube-system --replicas=2`.",
      ],
      access: [{ role: "edit", namespace: "kube-system" }],
      talks: [
        {
          id: "bob-dns",
          with: "bob",
          options: [
            {
              id: "dns-row",
              say: "Bob. `edit` in `kube-system`, ten minutes. Finance has switched off DNS.",
              reply: ["*no sigh*", "*That is how you know that it is serious.*", "Granted. Run."],
              delay: 1,
              grants: [{ role: "edit", namespace: "kube-system" }],
            },
            {
              id: "dns-rules",
              say: "Bob, everything is on fire. I need something. Anything.",
              reply: ["“Anything” is not a role. Breathe in. Which namespace."],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "dns-why",
                  say: "`kube-system`. Role `edit`. Ten minutes. Nobody can resolve a name, because coredns has zero pods.",
                  reply: ["Under pressure. In a full sentence.", "*wipes eye* Dust. Granted."],
                  grants: [{ role: "edit", namespace: "kube-system" }],
                },
              ],
            },
          ],
        },
        {
          id: "ute-dns",
          with: "ute",
          options: [
            {
              id: "ute-ask",
              say: "Ute, did you switch off “something called coredns”?",
              reply: [
                "Yes. €0.80. I asked everybody what it does, and everybody said: it is always the problem.",
                "So I removed the problem.",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "dana",
          text: "ALL OF IT. IT IS ALL OF IT. LINE ONE TO LINE NINE. THE LAWYERS HAVE LINE TEN TO TWENTY.",
          via: "speaker",
        },
        { who: "botty", text: "I think it is DNS! 👍 / 👍" },
        {
          who: "priya",
          text: "alarm on the tablet. let me guess, all at once? then what do they have in common? brb, marvin has found a trapdoor",
        },
        {
          who: "helga",
          text: "Do not worry, everybody has a little wobble on the first day. Usually it is the coffee machine.",
        },
      ],
      solved: [
        {
          who: "botty",
          text: "🎉 My first correct answer since 2022! Resolution rate: **14.1 %**! I would like to thank my parents, a flowchart and another flowchart.",
        },
        {
          who: "ute",
          text: "I have made a new column. It is called “cheap and holy”. Is there anything else in it?",
        },
        {
          who: "helga",
          text: "✅ Point 9, **it was dns**. That is the whole list! Kevin's list has never been finished before. There is no point 10. Would you come to my office for a moment? It is about the sourdough.",
        },
      ],
      props: [
        {
          id: "ada-phonebook",
          kind: "thing",
          place: "controlplane",
          where: "on a velvet cushion under the big machine",
          text: "TELEPHONE BOOK\nof the whole cluster\n(please do not switch off)",
          picture:
            "An old thick telephone book on a velvet cushion, a price tag of €0.80 hanging from it",
        },
        {
          id: "ada-days-since",
          kind: "sign",
          place: "controlplane",
          where: "beside the door",
          text: "DAYS SINCE IT WAS DNS:\n0",
          inspect: "The zero is painted on. The other digits are still in their foil.",
        },
      ],
    },
  ],
  ending: [
    {
      who: "helga",
      text: "Sit down, dear. Take a biscuit. We have had **two** new people today, and I am afraid I have mixed up two envelopes.",
    },
    {
      who: "helga",
      text: "You are our new **baker**. For the test kitchen. The engineer has been down there since eight and has made four kinds of rolls. We sent somebody to swap you back.",
      after: 7,
    },
    {
      who: "helga",
      text: "The engineer has locked the door from the inside and says it is the best job they have ever had.",
      after: 7,
    },
    {
      who: "bob",
      text: "I have checked the log. The baker asked for the right role, in the right namespace, with a reason. Three times. *sigh* Keep the baker.",
      after: 5,
    },
    {
      who: "gertrud",
      text: "Dear young person, a baker who understands toasters. I had been wondering when they would think of that. Regards, Gertrud",
      after: 5,
    },
    {
      who: "helga",
      text: "So, if you would like to stay: it is the same salary. I have looked it up. It is *exactly* the same salary. Neither of you should think about that for too long. 🌷",
      after: 6,
    },
  ],
  postmortem: {
    cause:
      "Three savings of €14.90 a month in total, one typo, one test without a home, one article, and an afternoon in November 2021.",
    impact:
      "No mails, no invoices, no Grandma, then no anything, for a morning. One escape room not escaped.",
    luck: "Everything that was switched off could be switched on again. The person who did it was hired for something else.",
    actions: [
      "Ask what a thing does before asking what it costs (Ute, volunteered)",
      "Read `default` once a week (Marvin)",
      "Sort envelopes by name, not by thickness (Helga)",
      "Write point 10 of the onboarding checklist (nobody dares)",
    ],
  },
  props: [
    {
      id: "ada-sourdough-letter",
      kind: "letter",
      place: "lobby",
      where: "in the visitor tray at the reception, one of two envelopes",
      text: "To our new ENGINEER:\nPlease report to the test kitchen,\nbasement, 8:00. Bring clean hands.",
      inspect: "The other envelope is empty. It was yours. You feel that this may matter later.",
    },
    {
      id: "ada-fresh-rolls",
      kind: "food",
      place: "kitchen",
      where: "a warm basket on the counter",
      text: "help yourselves!\nbatch 3 rolled out without downtime\n(new colleague, basement)",
      inspect: "They are excellent. Whoever bakes these versions their rolls. This one is v0.3.0.",
    },
    {
      id: "ada-escape-poster",
      kind: "poster",
      place: "warroom",
      where: "next to the door",
      text: "TEAM OFFSITE: ESCAPE ROOM\nGoal: communicate!\nPhones will be collected.",
      inspect:
        "Somebody has added: “who is on call?” Somebody else has added: “the new one!” with a heart.",
    },
    {
      id: "ada-kettle",
      kind: "postit",
      place: "kitchen",
      where: "on the kettle",
      text: "Descale me!\n(asked nicely, 2023)\n(asked again, 2024)\nI am 40 % stone now",
    },
    {
      id: "ada-buddy",
      kind: "letter",
      place: "desk",
      where: "in the drawer, in an envelope “for my buddy”",
      text: "hello. if you are new: welcome.\nread before you type. most things here want to work.\nthe good chair is in the server room.\nsorry about the rest. - w.",
    },
    {
      id: "ada-hr-mug",
      kind: "mug",
      place: "desk",
      where: "beside the laptop, a gift",
      text: "WORLD'S OKAYEST\nNEW_HIRE",
    },
  ],
};
