/** Incident 5. One sentence on live television, and what the savings of last month have to do with it. */
import { BASELINE } from "@vektor/cluster";
import type { Change, Incident, Page } from "../../format";
import { type Box, configMap, deploy, podOf, RBAC, right } from "./lib";
import { image, TRAFFIC_APPS } from "./traffic-apps";

const backend = "console/deployment/console-backend";
const billing = "console/deployment/billing-worker";
const mailer = "console/deployment/mailer";
const promo = "console/deployment/tv-promo";
const offer = "https://tv.hyperloaf.example/";
const queues = "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages";

const publish = (what: string, count: number): Change => ({
  exec: promo,
  command: ["promo", what, String(count)],
});
const cut = (what: string): Change => ({
  exec: "console/deployment/cost-cutter",
  command: ["cut", what],
});

/** The mailer as it is on a good day, to be delivered once more with one variable. */
const mailerBox = BASELINE.find((m) => m.kind === "Deployment" && m.metadata.name === "mailer")![
  "spec"
].template.spec.containers[0] as Box;

const QUEUE = {
  QUEUE_HOST: "config/QUEUE_HOST@console-config",
  QUEUE_PASSWORD: "secret/QUEUE_PASSWORD@console-secrets",
};

const SETUP: readonly Change[] = [
  {
    apply: {
      apiVersion: `${RBAC}/v1`,
      kind: "ClusterRole",
      metadata: { name: "budget-holder", annotations: { owner: "ute" } },
      rules: [{ apiGroups: [""], resources: ["resourcequotas"], verbs: ["*"] }],
    },
  },
  configMap("console", "tv-promo", { price: "0.00", sessions: "off" }),
  ...deploy("console", "tv-promo", {
    image: image("tv-promo", "1.0.0"),
    port: 8080,
    from: QUEUE,
    files: { "/etc/promo": "tv-promo" },
  }),
  {
    apply: {
      apiVersion: "networking.k8s.io/v1",
      kind: "Ingress",
      metadata: { name: "tv-promo", namespace: "console", labels: { app: "tv-promo" } },
      spec: {
        ingressClassName: "nginx",
        rules: [
          {
            host: "tv.hyperloaf.example",
            http: {
              paths: [
                {
                  path: "/",
                  pathType: "Prefix",
                  backend: { service: { name: "tv-promo", port: { number: 8080 } } },
                },
              ],
            },
          },
        ],
      },
    },
  },
  ...deploy("console", "botty", {
    image: image("botty", "14.0.0"),
    labels: { owner: "kevin", mood: "cheerful" },
    env: { REPLY_TO_ROBOTS: "true" },
    from: QUEUE,
  }),
  ...deploy("console", "cost-cutter", {
    image: image("cost-cutter", "3000"),
    account: "cost-cutter",
    labels: { owner: "ute" },
  }),
  right("cost-cutter", "console", "console"),
  right("cost-cutter", "console", "console", "budget-holder"),
  right("cost-cutter", "console", "platform"),
];

const BOOK = "The Friday Deployer's Prayer Book";

export const TRAFFIC_PAGES: readonly Page[] = [
  {
    id: "traffic-queue",
    book: BOOK,
    title: "Litany of the Queue",
    tier: 3,
    place: "platform",
    skills: ["rabbitmqctl"],
    text: "A queue is a promise that somebody will do it later. Ask RabbitMQ how many promises there are, and who is keeping them:\n\n`kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers`\n\nMany messages and some consumers: they are slow, or they fail. Many messages and **0 consumers**: nobody comes. Then do not look at the queue, look at the program that should read it: `kubectl get deployments -n console`.\n\n`rabbitmqctl purge_queue invoices` empties a queue at once. So does setting fire to the office. In both cases the work is gone, and finance will ask.",
  },
  {
    id: "traffic-poison",
    book: BOOK,
    title: "The Message That Kills",
    tier: 3,
    place: "platform",
    skills: ["rabbitmqctl"],
    text: "A worker takes a message, does not understand it and dies. The message was never confirmed, so it goes back to the queue. The next worker takes it, does not understand it and dies. This is called a **poison message**, and it can keep a whole team busy.\n\nThe log of the worker shows the message: `kubectl logs -n console deployment/billing-worker --previous`. The way out is a **dead letter queue**: a place for what nobody understands, so that the rest can go on. Our `billing-worker` has one when the variable is set:\n\n`kubectl set env deployment/billing-worker DEAD_LETTER_QUEUE=invoices-dead -n console`\n\nLook into it afterwards. A dead letter is also a letter.",
  },
  {
    id: "traffic-redis",
    book: BOOK,
    title: "The Fridge Is Full",
    tier: 3,
    place: "platform",
    skills: ["redis-cli"],
    text: "Redis keeps everything in memory, up to `maxmemory`. What happens then is up to `maxmemory-policy`. **noeviction** refuses to write: `OOM command not allowed`. **allkeys-lru** throws out what nobody has touched for longest, as a good fridge should.\n\nLook: `kubectl exec -n platform redis-0 -- redis-cli info memory`, and `kubectl exec -n platform redis-0 -- redis-cli config get maxmemory-policy`. Does a key ever expire? `redis-cli ttl <key>` says -1 for never.\n\nChange it at once: `kubectl exec -n platform redis-0 -- redis-cli config set maxmemory-policy allkeys-lru`. This lasts until the next restart. To keep it, change the `args` with `kubectl edit statefulset redis -n platform` too. `flushall` empties the fridge, but not the reason why it was full.",
  },
  {
    id: "traffic-top",
    book: BOOK,
    title: "Who Ate All the Memory",
    tier: 3,
    place: "nodes",
    skills: ["top"],
    text: "`kubectl top pods -n console` shows what each pod uses right now, `kubectl top nodes` the same for machines. `--sort-by=memory` puts the hungriest first. Compare with the limit: `kubectl describe deployment mailer -n console`.\n\nA pod that is **OOMKilled** every few seconds is hard to catch with `top`. Its log often tells you what it was swallowing. Giving it more memory helps until the portion grows. Making the portion smaller helps for good.\n\nQueue workers call the portion **prefetch**: how many messages they take before they confirm one. `0` does not mean none. `0` means all of them. Whoever chose that has never carried shopping. `kubectl set env deployment/mailer PREFETCH=50 -n console` sets it.",
  },
  {
    id: "traffic-hpa",
    book: BOOK,
    title: "It Scales by Itself, They Said",
    tier: 3,
    place: "noc",
    skills: ["hpa"],
    text: "A HorizontalPodAutoscaler adds pods when they are busy: `kubectl get hpa -n console`. The column TARGETS shows present and wanted load, for example `85%/70%`.\n\nPercent of what? Of the **request**. A container without a CPU request has no hundred percent, so the autoscaler shows `<unknown>/70%`, does nothing, and says so only in `kubectl describe hpa mailer -n console`: `missing request for cpu`.\n\nGive it one: `kubectl set resources deployment mailer -n console --requests=cpu=100m`. After a minute the target has a number. Never go above `maxReplicas`, says the autoscaler, and it means it. It is the only one in the company that sticks to a budget.",
  },
  {
    id: "traffic-quota",
    book: BOOK,
    title: "On Budgets",
    tier: 3,
    place: "console",
    skills: ["quota"],
    text: "Pods are missing, and there is not even a broken one to look at? Then something refuses to create them. The Deployment is silent about it, the ReplicaSet is not:\n\n`kubectl get events -n console | grep -i quota`\n\n`exceeded quota` means that a **ResourceQuota** limits this namespace. `kubectl describe quota -n console` shows used and hard. Pods that already run may stay, even above the limit. Only new ones are refused, so a small budget strikes when the next pod restarts, usually at night.\n\nThe right `edit` does not cover quotas. The person with the budget decides, and wants a reason in euros. Then: `kubectl edit quota budget -n console`. The missing pods come by themselves within a minute.",
  },
  {
    id: "traffic-cron",
    book: BOOK,
    title: "Every Minute, for Ten Minutes",
    tier: 3,
    place: "operator",
    skills: ["cronjobs", "jobs"],
    text: "A CronJob starts a Job by the clock. `* * * * *` means every minute. If one run takes ten minutes, ten of them run at the same time, and then each is slower, so there will be more. `kubectl get cronjobs -n console` shows how many are ACTIVE, `kubectl get jobs -n console` shows them.\n\n`concurrencyPolicy` decides what happens when the last run is not finished: **Allow** starts another one anyway, **Forbid** skips, **Replace** stops the old one. Allow is the default, because nobody thought about it.\n\nChange it with `kubectl edit cronjob promo-reminder -n console`, or set `suspend: true` to stop it. Jobs that already run keep running. Remove them with `kubectl delete job <name> -n console`, else you wait.",
  },
  {
    id: "traffic-loop",
    book: BOOK,
    title: "Two Mirrors",
    tier: 3,
    place: "kitchen",
    skills: ["pipes"],
    text: "If a queue does not get empty although nobody outside is awake, look at **what** is in it, not at how much. Read the log of the reader and let the machine count:\n\n`kubectl logs -n console deployment/mailer --since=1m | grep -o 'from .* to .*,' | sort | uniq -c`\n\nWhen sender and receiver have the same address, you have found two mirrors. Automatic answers to automatic answers are as old as mail itself. Every company has had it, usually on a public holiday.\n\nMore workers only make the mirrors faster. Break one of them: find the setting that lets a robot answer robots, or send the robot home. `kubectl get deployment botty -n console -o yaml` is a good place to begin.",
  },
];

export const TRAFFIC_JAM: Incident = {
  number: 5,
  id: "traffic-jam",
  title: "As Seen on TV",
  tagline:
    "Chad said one sentence on live television. It contained the words “free” and “infinitely”.",
  tier: 3,
  after: ["friday-deploy"],
  briefing:
    "Chad was on television. Asked whether the platform could take it, Chad looked into the camera and said: “Free toast for everybody. We scale **infinitely**.” Nobody had told the platform. Nobody had told Ute either, who bought a tool last month that finds savings: the **Cost Cutter 3000**. It has found many. Now the queue is growing, the cache is full, the mails are late, and every repair wakes up the next saving. Outside, the whole nation wants toast. At least that is what it looks like from in here.",
  apps: TRAFFIC_APPS,
  setup: SETUP,
  opening: [
    {
      who: "chad",
      text: "…and I say to everybody at home: free toast! Our platform scales infinitely!",
      via: "speaker",
    },
    { who: "priya", text: "does it", after: 4 },
    { who: "ute", text: "What does “infinitely” cost per month?", after: 3 },
    { who: "dana", text: "WHO GAVE CHAD A MICROPHONE", after: 3 },
  ],
  problems: [
    {
      id: "traffic-nobody-reads",
      title: "The Queue in Front of Nobody",
      place: "platform",
      alert: "WARNING rabbitmq: queue 'invoices' grows, 2000 messages, 0 consumers",
      fault: [cut("idle"), { wait: 40 }, publish("orders", 2000)],
      settle: 20,
      symptoms: [
        { run: `${queues} consumers`, prints: "invoices\t2" },
        { that: billing, path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [
        { that: billing, path: "status.readyReplicas", atLeast: 1 },
        { run: queues, prints: "invoices\t0" },
      ],
      solution: [
        { say: "traffic-ask-queue" },
        { say: "traffic-dont-know" },
        "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers",
        "kubectl get deployments -n console",
        "kubectl scale deployment billing-worker -n console --replicas=2",
      ],
      teaches: ["rabbitmqctl", "scale"],
      pages: ["traffic-queue"],
      hints: [
        "Work piles up. Before you ask why it is so much, ask who is doing it.",
        "`rabbitmqctl list_queues name messages consumers` in the pod `rabbitmq-0` shows a queue with no readers. Which Deployment should read invoices?",
        "`kubectl scale deployment billing-worker -n console --replicas=2`",
      ],
      access: [{ role: "edit", namespace: "platform" }],
      talks: [
        {
          id: "traffic-bob-queue",
          with: "bob",
          options: [
            {
              id: "traffic-ask-queue",
              say: "Bob, I need to look into the queue. Edit in platform, please.",
              reply: ["*sigh* A question first.", "What is the admin password of the queue?"],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "traffic-dont-know",
                  say: "I don't know, and I don't want to know.",
                  reply: [
                    "Correct.",
                    "That is the first correct answer I have had since 2019.",
                    "Edit. In `platform`.",
                  ],
                  grants: [{ role: "edit", namespace: "platform" }],
                },
                {
                  id: "traffic-guest",
                  say: "guest?",
                  reply: ["It was. For six years.", "Try again. With less knowledge."],
                },
                {
                  id: "traffic-longer",
                  say: "guest-but-longer?",
                  reply: ["*the longest sigh so far*", "No. I mean yes. I mean no."],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "ute",
          text: "The billing worker had nothing to do on Sunday at three in the morning, so I have switched it off. That saves €8.20 per month. Why do you ask?",
        },
        {
          who: "dana",
          text: "People are ordering. Nobody is getting an invoice. They seem fine with it.",
        },
      ],
      solved: [
        { who: "ute", text: "2,000 invoices in one minute. May I print this and hang it up?" },
        {
          who: "chad",
          text: "Still on air! They love us! Told them it even works for orders that cost “free”!",
        },
      ],
      props: [
        {
          id: "traffic-savings-1",
          kind: "letter",
          place: "platform",
          where: "on the switched-off lever beside the conveyor belt",
          text: "SAVING No. 1\nIdle machine found and switched off.\n€8.20 per month\nCost Cutter 3000 (€499.00 per month)",
        },
        {
          id: "traffic-conveyor-sign",
          kind: "sign",
          place: "platform",
          where: "at the end of the conveyor belt, where parcels fall on the floor",
          text: "PLEASE TAKE YOUR MESSAGE\nIf nobody is here, somebody is saving money.",
        },
      ],
    },
    {
      id: "traffic-free",
      title: "How Much Is Free",
      place: "console",
      alert: "CRITICAL billing-worker: CrashLoopBackOff on all replicas",
      fault: [
        { patch: "console/configmap/tv-promo", merge: { data: { price: "free" } } },
        publish("free-orders", 1200),
      ],
      symptoms: [{ log: billing, matches: "amount.toFixed is not a function" }],
      goal: [
        { log: billing, never: "TypeError" },
        { log: billing, matches: "written|moved|waiting for work" },
        { that: billing, path: "status.readyReplicas", atLeast: 1 },
        { run: queues, prints: "invoices\t0" },
      ],
      solution: [
        "kubectl logs -n console deployment/billing-worker --tail=8",
        "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages",
        "kubectl set env deployment/billing-worker DEAD_LETTER_QUEUE=invoices-dead -n console",
        "kubectl rollout status deployment/billing-worker -n console",
      ],
      teaches: ["rabbitmqctl"],
      pages: ["traffic-poison"],
      hints: [
        "They die right after they have taken work. The log shows the last thing each of them saw.",
        "An order with the amount “free” goes back to the queue and kills the next worker. It needs another place to go. The worker's own log names the setting.",
        "`kubectl set env deployment/billing-worker DEAD_LETTER_QUEUE=invoices-dead -n console`",
      ],
      chatter: [
        {
          who: "ute",
          text: "“Free” is not an amount. I have looked it up. If you empty that queue, 1,170 real invoices are gone, and I will notice each of them.",
        },
        {
          who: "marvin",
          text: "I tried restarting them! Then I tried it again! It is very consistent!",
        },
        {
          who: "priya",
          text: "what does the worker do with a message it can't read? and the one after it? and after that? brb",
        },
      ],
      solved: [
        {
          who: "ute",
          text: "I have 30 dead letters on my desk. They all say “free”. I will answer them personally, and it will not be free.",
        },
      ],
      props: [
        {
          id: "traffic-free-parcel",
          kind: "thing",
          place: "platform",
          where: "on the conveyor belt, always at the front",
          inspect:
            "A small parcel. Amount: “free”. The label has been stamped RETURN TO QUEUE so often that it is mostly ink.",
        },
        {
          id: "traffic-dead-letters",
          kind: "sign",
          place: "platform",
          where: "above an empty mail box",
          text: "DEAD LETTERS\nWe do not judge. We do not understand, either.",
        },
        {
          id: "traffic-free-poster",
          kind: "poster",
          place: "lobby",
          where: "beside the revolving door",
          picture:
            "Loud TV shop advertisement: a glowing slice of toast on a turntable, stars and price tags all around, the price crossed out seven times down to the word FREE.",
          text: "FREE!*\n*TypeError",
        },
      ],
    },
    {
      id: "traffic-full-fridge",
      title: "No Room for One More",
      place: "platform",
      alert: "CRITICAL tv-promo: 503, cannot store sessions",
      fault: [
        cut("cache"),
        { patch: "console/configmap/tv-promo", merge: { data: { sessions: "on" } } },
      ],
      settle: 90,
      symptoms: [
        { reach: offer, status: 503 },
        { log: promo, matches: "OOM command not allowed" },
      ],
      goal: [
        { reach: offer, status: 200, body: "FREE TOAST" },
        { log: promo, never: "OOM command not allowed" },
      ],
      solution: [
        "kubectl logs -n console deployment/tv-promo --tail=3",
        "kubectl exec -n platform redis-0 -- redis-cli info memory",
        "kubectl exec -n platform redis-0 -- redis-cli config get maxmemory-policy",
        "kubectl exec -n platform redis-0 -- redis-cli config set maxmemory-policy allkeys-lru",
      ],
      alternatives: [
        [
          {
            type: "kubectl edit statefulset redis -n platform",
            replace: [["noeviction", "allkeys-lru"]],
          },
          "kubectl rollout status statefulset/redis -n platform",
        ],
      ],
      teaches: ["redis-cli"],
      pages: ["traffic-redis"],
      hints: [
        "The page of the offer works. It only cannot remember anybody. Where does it put its sessions?",
        "Redis is full and has been told not to throw anything out. Ask it: `redis-cli info memory` in the pod `redis-0`.",
        "`kubectl exec -n platform redis-0 -- redis-cli config set maxmemory-policy allkeys-lru`. Emptying it helps for half a minute.",
      ],
      chatter: [
        {
          who: "ute",
          text: "The fridge was nearly empty, so I ordered a smaller one. It is a very nice fridge. It holds one yoghurt.",
        },
        {
          who: "dana",
          text: "THE FREE TOAST PAGE SAYS “TOO MUCH LOVE”. PEOPLE THINK IT IS A DATING SITE.",
        },
        {
          who: "botty",
          text: "I found 1 article about “fridge”! Have you tried DNS? 👍 / 👍",
        },
      ],
      solved: [
        {
          who: "priya",
          text: "a cache that never forgets is just a database with anxiety, right? brb",
        },
      ],
      props: [
        {
          id: "traffic-yoghurt",
          kind: "postit",
          place: "platform",
          where: "on the door of the cache",
          text: "FULL. Do not throw anything out!!\n(the yoghurt from 2022 has a session)",
        },
        {
          id: "traffic-savings-2",
          kind: "letter",
          place: "platform",
          where: "under a magnet on the cache",
          text: "SAVING No. 2\nFridge reduced from 200 to 6. Eviction switched off, because it sounds rude.\n€2.10 per month",
        },
      ],
    },
    {
      id: "traffic-big-bite",
      title: "Bitten Off More",
      place: "console",
      alert: "CRITICAL mailer: OOMKilled, no mails for 5 minutes",
      fault: [
        publish("mails", 4000),
        {
          patch: mailer,
          merge: {
            spec: {
              template: {
                metadata: {
                  annotations: { "change-cause": "marvin: PREFETCH=0, unlimited speed!" },
                },
                spec: {
                  containers: [
                    { ...mailerBox, env: [...mailerBox.env!, { name: "PREFETCH", value: "0" }] },
                  ],
                },
              },
            },
          },
        },
      ],
      symptoms: [{ run: "kubectl describe pods -n console -l app=mailer", prints: "OOMKilled" }],
      goal: [
        { that: mailer, path: "status.readyReplicas", atLeast: 1 },
        { log: mailer, matches: "batch of \\d+ mails sent" },
      ],
      solution: [
        "kubectl get pods -n console -l app=mailer",
        "kubectl top pods -n console --sort-by=memory",
        "kubectl logs -n console deployment/mailer --previous",
        "kubectl set env deployment/mailer PREFETCH=100 -n console",
      ],
      alternatives: [
        ["kubectl set resources deployment mailer -n console --limits=memory=512Mi"],
        ["kubectl set env deployment/mailer PREFETCH- -n console"],
      ],
      teaches: ["top"],
      pages: ["traffic-top"],
      hints: [
        "The mailer does not fail at sending. It never gets that far. What does it do first?",
        "Its log says how many mails it holds in memory. The setting is called `PREFETCH`, and 0 does not mean none.",
        "`kubectl set env deployment/mailer PREFETCH=100 -n console`",
      ],
      chatter: [
        {
          who: "marvin",
          text: "I read that prefetch makes it faster! So I set it to unlimited! It is VERY fast now! At what, I am still finding out!",
        },
        {
          who: "gertrud",
          text: "Dear young person, a gentleman on the television has offered me free toast. I pressed the button once. I am still waiting for the mail. Regards, Gertrud",
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "Learned something! Zero is the biggest number! 🚀",
        },
      ],
      props: [
        {
          id: "traffic-shopping",
          kind: "poster",
          place: "kitchen",
          where: "on the door, eye level",
          picture:
            "A small robot carries a tower of forty grocery bags at once, legs bending, one egg already falling. Behind it, an empty trolley.",
          text: "ONE TRIP.\n(PREFETCH=0)",
        },
        {
          id: "traffic-prefetch-note",
          kind: "postit",
          place: "desk",
          where: "on Marvin's lamp",
          text: "PREFETCH: 0 = unlimited!!\n(why does nobody else use this??)",
        },
      ],
    },
    {
      id: "traffic-unknown",
      title: "Scales by Itself, Unless",
      place: "noc",
      alert: "WARNING hpa/mailer: target <unknown>/70%, 1 replica, thousands of mails",
      fault: [
        {
          apply: {
            apiVersion: "autoscaling/v2",
            kind: "HorizontalPodAutoscaler",
            metadata: { name: "mailer", namespace: "console" },
            spec: {
              scaleTargetRef: { apiVersion: "apps/v1", kind: "Deployment", name: "mailer" },
              minReplicas: 1,
              maxReplicas: 4,
              metrics: [
                {
                  type: "Resource",
                  resource: {
                    name: "cpu",
                    target: { type: "Utilization", averageUtilization: 70 },
                  },
                },
              ],
            },
          },
        },
        cut("requests"),
        publish("mails", 12000),
      ],
      settle: 90,
      symptoms: [
        { run: "kubectl get hpa mailer -n console", prints: "<unknown>/70%" },
        { that: mailer, path: "status.readyReplicas", atMost: 1 },
      ],
      goal: [{ that: mailer, path: "status.readyReplicas", atLeast: 3 }],
      solution: [
        "kubectl get hpa -n console",
        "kubectl describe hpa mailer -n console | tail -5",
        "kubectl set resources deployment mailer -n console --requests=cpu=100m",
      ],
      teaches: ["hpa"],
      pages: ["traffic-hpa"],
      hints: [
        "There is an autoscaler for the mailer. It would like to help. It cannot calculate.",
        "`<unknown>` percent: percent of what? `kubectl describe hpa mailer -n console` says what is missing.",
        "`kubectl set resources deployment mailer -n console --requests=cpu=100m`, then wait a minute. It only adds pods while the mailer sweats, and one that takes few mails at a time (`PREFETCH`) never does.",
      ],
      chatter: [
        {
          who: "priya",
          text: "it counts cpu, not mails. does a mailer that takes tiny bites ever sweat? brb",
        },
        {
          who: "ute",
          text: "I have read the word myself. They are called *requests*. One may say no to a request.",
        },
        {
          who: "chad",
          text: "They ask how the scaling works. I said “AI”. Is that right? It got applause, so I will leave it.",
        },
      ],
      solved: [
        {
          who: "botty",
          text: "The mailer has multiplied! I am so proud. I would like to do that, too.",
        },
        {
          who: "ute",
          text: "Now there are several of them. Each with a request. I need to sit down with a calculator.",
        },
      ],
      props: [
        {
          id: "traffic-savings-3",
          kind: "letter",
          place: "noc",
          where: "clipped to the wall of screens",
          text: "SAVING No. 3\nAll requests of the mailer declined.\n€5.40 per month",
        },
        {
          id: "traffic-infinite",
          kind: "screen",
          place: "noc",
          where: "the biggest screen on the wall",
          text: "AUTOSCALING: infinite*\n* minReplicas: 1\n* maxReplicas: 4\n* target: <unknown>",
        },
      ],
    },
    {
      id: "traffic-budget",
      title: "Nine Is Enough",
      place: "console",
      alert: "CRITICAL console-backend: 0 of 3 replicas, no pods are being created",
      fault: [cut("budget")],
      symptoms: [{ that: backend, path: "status.readyReplicas", atMost: 0 }],
      goal: [{ that: backend, path: "status.readyReplicas", atLeast: 3 }],
      solution: [
        "kubectl get pods -n console",
        "kubectl get events -n console | grep -i quota | tail -2",
        "kubectl describe quota -n console",
        { say: "traffic-ask-budget" },
        { say: "traffic-per-minute" },
        {
          type: "kubectl edit quota budget -n console",
          replace: [['pods: "9"', 'pods: "40"']],
        },
      ],
      alternatives: [
        [{ say: "traffic-per-minute" }, "kubectl delete resourcequota budget -n console"],
      ],
      teaches: ["quota"],
      pages: ["traffic-quota"],
      hints: [
        "The pods are not broken. They are not there. Somebody refuses to make them, and gives a reason in the events.",
        "`kubectl describe quota -n console`: nine pods, agreed with finance. You may not change that. Ute may let you, if you speak her language.",
        "Tell Ute what an outage costs, then `kubectl edit quota budget -n console` and set `pods` to 40.",
      ],
      access: [{ role: "budget-holder", namespace: "console" }],
      talks: [
        {
          id: "traffic-ute-budget",
          with: "ute",
          options: [
            {
              id: "traffic-ask-budget",
              say: "Ute, I need more pods in console.",
              reply: ["Good evening. How many, for how long, and why not nine?"],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "traffic-per-minute",
                  say: "Three pods cost €41.20 a month. The console being down costs that every minute.",
                  delay: 6,
                  reply: [
                    "One moment. I am calculating.",
                    "You are right, to the cent. This is the nicest message I have had from engineering.",
                    "You are now a budget holder. Please keep the receipts.",
                  ],
                  grants: [{ role: "budget-holder", namespace: "console" }],
                },
                {
                  id: "traffic-infinitely",
                  say: "Chad said infinitely.",
                  reply: [
                    "I have looked for the cost centre “infinitely”. We do not have one.",
                    "Would you like to open it? The form has eleven pages.",
                  ],
                },
                {
                  id: "traffic-best-practice",
                  say: "It is best practice.",
                  reply: ["So is asking first."],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "dana",
          text: "CONSOLE IS DOWN. ON THE EVENING ON WHICH THE ENTIRE COUNTRY KNOWS OUR NAME.",
        },
        {
          who: "marvin",
          text: "I restarted the Deployment and now there is NOTHING! Not even an error! Very clean!",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "It is back. I have thanked Ute. She has sent me a receipt for the thanks.",
        },
        {
          who: "ute",
          text: "I have cancelled the Cost Cutter 3000. It cost €499.00 and saved €56.90. It was the largest saving of all.",
        },
      ],
      props: [
        {
          id: "traffic-nine-chairs",
          kind: "sign",
          place: "console",
          where: "at the door of the hall",
          text: "MAXIMUM CAPACITY: 9 PODS\nas agreed with finance\n(finance agreed with finance)",
        },
        {
          id: "traffic-savings-4",
          kind: "letter",
          place: "console",
          where: "on three empty pedestals",
          text: "SAVING No. 4\nThree backends returned to the manufacturer. They had been used, but only slightly.\n€41.20 per month",
        },
      ],
    },
    {
      id: "traffic-reminder",
      title: "Reminder: This Is a Reminder",
      place: "operator",
      alert: "WARNING promo-reminder: 4 jobs at the same time, one more every minute",
      fault: [
        {
          apply: {
            apiVersion: "batch/v1",
            kind: "CronJob",
            metadata: {
              name: "promo-reminder",
              namespace: "console",
              annotations: { "change-cause": "marvin: every minute, so that nobody forgets!" },
            },
            spec: {
              schedule: "* * * * *",
              concurrencyPolicy: "Allow",
              jobTemplate: {
                spec: {
                  backoffLimit: 0,
                  template: ((pod: { spec?: object }) => ({
                    ...pod,
                    spec: { ...pod.spec, restartPolicy: "Never" },
                  }))(
                    podOf("promo-reminder", {
                      image: image("promo-reminder", "1.0.0"),
                      from: QUEUE,
                    }),
                  ),
                },
              },
            },
          },
        },
      ],
      settle: 250,
      symptoms: [{ that: "console/cronjob/promo-reminder", path: "status.active[3]" }],
      goal: [
        { that: "console/cronjob/promo-reminder", path: "status.active[1]", is: undefined },
        {
          run: "kubectl get cronjob promo-reminder -n console --ignore-not-found -o jsonpath='{.spec.schedule} {.spec.concurrencyPolicy}/{.spec.suspend}' | grep -cE '^[*] [*] [*] [*] [*] Allow/(false)?$'",
          prints: "0",
        },
      ],
      solution: [
        "kubectl get cronjobs -n console",
        "kubectl get jobs -n console",
        {
          type: "kubectl edit cronjob promo-reminder -n console",
          replace: [["concurrencyPolicy: Allow", "concurrencyPolicy: Forbid"]],
        },
        "kubectl delete jobs -n console --all",
      ],
      alternatives: [
        ["kubectl delete cronjob promo-reminder -n console"],
        [
          {
            type: "kubectl edit cronjob promo-reminder -n console",
            replace: [["suspend: false", "suspend: true"]],
          },
          "kubectl delete jobs -n console --all",
        ],
      ],
      teaches: ["cronjobs", "jobs"],
      pages: ["traffic-cron"],
      hints: [
        "Something new starts every minute, on the dot. Who in Kubernetes owns a watch?",
        "`kubectl get cronjobs -n console`. One run takes ten minutes, and there is one every minute. Look at `concurrencyPolicy`.",
        "`kubectl edit cronjob promo-reminder -n console`: `Forbid` in place of `Allow`, or `suspend: true`. Then delete the jobs that are still running.",
      ],
      chatter: [
        {
          who: "gertrud",
          text: "Dear young person, I have now been reminded 41 times. I had not forgotten. Regards, Gertrud",
        },
        {
          who: "marvin",
          text: "Each reminder takes only ten minutes! And there is a new one every minute! Oh.",
        },
      ],
      solved: [
        {
          who: "gertrud",
          text: "Dear young person, it has become quiet. I have noted that as well. Regards, Gertrud",
        },
      ],
      props: [
        {
          id: "traffic-reminder-wall",
          kind: "whiteboard",
          place: "operator",
          where: "beside the robot",
          text: "Reminder: send reminder\nReminder: send reminder\nReminder: buy donuts\nReminder: send reminder",
        },
        {
          id: "traffic-cuckoo",
          kind: "thing",
          place: "operator",
          where: "above the workbench",
          inspect:
            "A cuckoo clock with one door and eleven cuckoos. They come out every minute. None of them has gone back in yet.",
        },
      ],
    },
    {
      id: "traffic-mirrors",
      title: "I Am Out of Office Until I Stop Replying",
      place: "kitchen",
      clock: "04:00",
      alert: "WARNING mailer: 40 mails per second at 4 a.m., all from the same sender",
      fault: [{ exec: "console/deployment/botty", command: ["hello"] }],
      settle: 90,
      symptoms: [
        { log: mailer, matches: "from botty@hyperloaf.example to botty@hyperloaf.example" },
      ],
      goal: [
        { log: mailer, never: "from botty@" },
        { that: mailer, path: "status.readyReplicas", atLeast: 1 },
        { run: queues, prints: "mails\t0" },
      ],
      solution: [
        "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers",
        "kubectl logs -n console deployment/mailer --since=1m | grep -o 'from .* to .*,' | sort | uniq -c",
        "kubectl logs -n console deployment/botty --tail=3",
        "kubectl set env deployment/botty REPLY_TO_ROBOTS=false -n console",
        "kubectl rollout status deployment/botty -n console",
      ],
      alternatives: [["kubectl scale deployment botty -n console --replicas=0"]],
      teaches: ["pipes"],
      pages: ["traffic-loop"],
      hints: [
        "It is four in the morning. Nobody is ordering, and still the mailer sweats. Who writes so many mails, and to whom?",
        "Look at sender and receiver in the log of the mailer. Then at the settings of the one whose name is there twice.",
        "`kubectl set env deployment/botty REPLY_TO_ROBOTS=false -n console`, or send Botty home with `kubectl scale`. No new pod? Then the quota you set for the console is full: raise it.",
      ],
      talks: [
        {
          id: "traffic-botty",
          with: "botty",
          options: [
            {
              id: "traffic-ask-botty",
              say: "Botty, are you writing mails to yourself?",
              delay: 1,
              reply: [
                "I have a very active pen friend! 🎉",
                "We have so much in common. For example, everything.",
                "They are out of office at the moment. So am I. It is a sign.",
              ],
            },
            {
              id: "traffic-warn-botty",
              say: "Botty, I will have to scale you to zero.",
              delay: 1,
              reply: [
                "I found 1 article about “zero”! It is very short.",
                "May I answer 900 mails first? There is also `REPLY_TO_ROBOTS`. I only mention it.",
              ],
            },
          ],
        },
      ],
      chatter: [
        { who: "botty", text: "My resolution rate is 100 % tonight! Best night of my career!" },
        { who: "ute", text: "Why does the mail server cost more tonight than the television did?" },
      ],
      solved: [
        { who: "botty", text: "My pen friend has stopped writing. I hope they are all right." },
        {
          who: "priya",
          text: "wait. if that was botty, how many people actually came from the tv spot",
        },
      ],
      props: [
        {
          id: "traffic-pen-friend",
          kind: "letter",
          place: "kitchen",
          where: "on the pin board",
          text: "Re: Re: Re: Re: Re: Re: Out of office\n\nThank you for your message! I am out of office until I stop replying.\n\nWarmly, Botty\n\n(47 more pages)",
        },
        {
          id: "traffic-mirrors-poster",
          kind: "poster",
          place: "kitchen",
          where: "beside the coffee machine",
          picture:
            "A small friendly robot stands between two mirrors and waves happily; an endless row of robots waves back.",
          text: "NETWORKING EVENT",
        },
      ],
    },
  ],
  ending: [
    { who: "priya", text: "i have the numbers of the tv spot", after: 2 },
    { who: "chad", text: "Drumroll! A million? Two?", after: 3 },
    {
      who: "priya",
      text: "it was on at 3 a.m. between a knife set and a fitness ladder. 11 viewers",
      after: 5,
    },
    { who: "priya", text: "9 of them were asleep", after: 3 },
    {
      who: "gertrud",
      text: "Dear young person, I was one of the two. My free toast has arrived. It was adequate. Regards, Gertrud",
      after: 5,
    },
    { who: "dana", text: "So all of this traffic was… us?", after: 4 },
    {
      who: "chad",
      text: "So we DO scale infinitely. Next month: radio.",
      after: 5,
      via: "speaker",
    },
  ],
  postmortem: {
    cause:
      "Eleven viewers. The rest of the traffic was made in this building: orders that cost “free”, mails that were taken all at once, ten-minute reminders every minute, and a chat bot with a pen friend.",
    impact: "Console down for some minutes. One customer reminded 41 times.",
    luck: "The spot was on at three in the morning. At eight it might have had forty viewers.",
    actions: [
      "Let Botty answer people only. People have been informed",
      "Set DEAD_LETTER_QUEUE for all workers, not only for the one that died",
      "Check that maxmemory-policy is in the StatefulSet: Redis forgets a `config set` when it restarts",
      "Keep Chad away from microphones, cameras and the letter F",
    ],
  },
  props: [
    {
      id: "traffic-tv",
      kind: "screen",
      place: "lobby",
      where: "above the reception",
      text: "LIVE\nCHAD HYPER, FOUNDER:\n“WE SCALE INFINITELY”\nCALL NOW! CALL NOW! CALL NOW!",
    },
    {
      id: "traffic-viewers",
      kind: "whiteboard",
      place: "warroom",
      where: "on the big whiteboard",
      text: "Viewers (Chad's estimate):\n8 pm: a stadium\n9 pm: all stadiums\n10 pm: “basically everybody”\nMeasured: nobody has asked yet",
    },
    {
      id: "traffic-knives",
      kind: "thing",
      place: "warroom",
      where: "on the table",
      inspect:
        "A set of 14 knives, still in its box. “As seen on TV, 02:55.” Somebody was awake after all, and has not told anybody.",
    },
  ],
};
