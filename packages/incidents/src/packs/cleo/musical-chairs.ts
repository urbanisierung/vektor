/** Case 6. Six nodes, too many pods, and somebody takes a chair away whenever the music stops. */
import type { App, Manifest } from "@vektor/cluster";
import type { Check, Incident } from "../../format";
import {
  bob,
  chad,
  dana,
  gertrud,
  healthy,
  kevin,
  marvin,
  music,
  olaf,
  priya,
  replaceAll,
  rye,
  ute,
} from "./kit";

const WORKERS = ["node-1", "node-2", "node-3", "node-4", "node-5"];
const RBAC = "rbac.authorization.k8s.io/v1";
const SAVED = "chair-saver.kevin/closed";
const ON_NODE_5 =
  "kubectl get pods -A --field-selector spec.nodeName=node-5 --no-headers | grep -v cni | grep -v kube-proxy | grep -v node-exporter | wc -l";

/** Kevin's job: closes the first node that is still open, and says good night. */
const chairSaver: App & { tags: readonly string[] } = {
  image: "kevinweck/chair-saver",
  tags: ["0.1.0"],
  start(c) {
    const open = WORKERS.find((name) => !c.api.get(`node/${name}`)?.["spec"].unschedulable);
    c.log("chair-saver 0.1.0, saves power by closing one node per run");
    if (open) {
      c.api.patch(`node/${open}`, {
        metadata: { annotations: { [SAVED]: "good night" } },
        spec: { unschedulable: true },
      });
      c.log(`cordoned ${open}. good night, ${open}`);
    } else c.log("no open node left. well done, everybody");
    c.log("TODO: open it again in the morning");
    c.exit(0);
  },
};

const role = (name: string, rules: object[]): Manifest => ({
  apiVersion: RBAC,
  kind: "ClusterRole",
  metadata: { name },
  rules,
});
const READ = ["get", "list", "watch"];

const priorityClass = (name: string, value: number, description: string): Manifest => ({
  apiVersion: "scheduling.k8s.io/v1",
  kind: "PriorityClass",
  metadata: { name },
  value,
  description,
  globalDefault: false,
});

/** Conditions of a node; a detector on it has smelled something. */
const conditions = (coffee: boolean): object[] => {
  const time = "2026-03-13T07:31:12Z";
  const condition = (type: string, status: string, reason: string, message: string) => ({
    type,
    status,
    reason,
    message,
    lastHeartbeatTime: time,
    lastTransitionTime: time,
  });
  return [
    coffee
      ? condition(
          "CoffeeInChassis",
          "True",
          "SpillDetected",
          "liquid at 71 °C, arabica, in power supply 2",
        )
      : condition("CoffeeInChassis", "False", "Dry", "smells nice"),
    condition(
      "MemoryPressure",
      "False",
      "KubeletHasSufficientMemory",
      "kubelet has sufficient memory available",
    ),
    condition("DiskPressure", "False", "KubeletHasNoDiskPressure", "kubelet has no disk pressure"),
    condition(
      "PIDPressure",
      "False",
      "KubeletHasSufficientPID",
      "kubelet has sufficient PID available",
    ),
    condition("Ready", "True", "KubeletReady", "kubelet is posting ready status"),
  ];
};

const billing = healthy("console", "billing-worker")["spec"].template.spec.containers[0];
const isReady = (that: string, atLeast: number): Check => ({
  that,
  path: "status.readyReplicas",
  atLeast,
});
const isDown = (that: string, atMost = 0): Check => ({
  that,
  path: "status.readyReplicas",
  atMost,
});

const grafana = "monitoring/deployment/grafana";
const gateway = "loaf-megacorp/deployment/toaster-gateway";
const backend = "console/deployment/console-backend";
const redis = "platform/statefulset/redis";
const dreams = "dreams/deployment/toast-dreams";

export const MUSICAL_CHAIRS: Incident = {
  number: 6,
  id: "musical-chairs",
  title: "Musical Chairs",
  tagline: "Ninety pods, five nodes, and somebody is stealing the seats.",
  tier: 3,
  after: ["nobody-answers"],
  briefing:
    "Every pod needs a node to sit on. Hyperloaf has five of them, which is plenty. This morning it is not. Pods stand around in the corridors with a drink in their hand and the word Pending on their forehead. Botty has discovered the loudspeakers and plays music, and whenever it stops, somebody has no seat. Mr Rye is back: three months' notice, it is in his contract. He has sworn never to say DNS again. He has a new suspect, and she has wanted to abolish node-5 for three years.",
  apps: [chairSaver],
  setup: [
    {
      apply: role("janitor", [
        { apiGroups: [""], resources: ["nodes"], verbs: [...READ, "patch", "update"] },
        { apiGroups: [""], resources: ["pods"], verbs: [...READ, "delete"] },
        { apiGroups: [""], resources: ["pods/eviction"], verbs: ["create"] },
        { apiGroups: ["apps"], resources: ["daemonsets"], verbs: READ },
      ]),
    },
    {
      apply: role("bookkeeper", [
        { apiGroups: [""], resources: ["resourcequotas"], verbs: [...READ, "patch", "update"] },
      ]),
    },
    {
      apply: role("doorman", [
        {
          apiGroups: ["scheduling.k8s.io"],
          resources: ["priorityclasses"],
          verbs: [...READ, "create", "delete", "patch", "update"],
        },
      ]),
    },
    {
      apply: role("chair-saver", [
        { apiGroups: [""], resources: ["nodes"], verbs: [...READ, "patch"] },
      ]),
    },
    {
      apply: {
        apiVersion: "v1",
        kind: "ServiceAccount",
        metadata: { name: "chair-saver", namespace: "platform" },
      },
    },
    {
      apply: {
        apiVersion: RBAC,
        kind: "ClusterRoleBinding",
        metadata: { name: "chair-saver" },
        roleRef: {
          apiGroup: "rbac.authorization.k8s.io",
          kind: "ClusterRole",
          name: "chair-saver",
        },
        subjects: [{ kind: "ServiceAccount", name: "chair-saver", namespace: "platform" }],
      },
    },
    {
      apply: {
        apiVersion: "batch/v1",
        kind: "CronJob",
        metadata: {
          name: "chair-saver",
          namespace: "platform",
          creationTimestamp: "2021-08-27T17:44:31Z",
          labels: { owner: "kevin" },
          annotations: {
            note: "saves power. closes one node per run. suspended until i have written the half that opens it again. do not resume. sorry. - w.",
          },
        },
        spec: {
          schedule: "0 22 * * *",
          suspend: false,
          concurrencyPolicy: "Forbid",
          jobTemplate: {
            spec: {
              template: {
                metadata: { labels: { app: "chair-saver" } },
                spec: {
                  serviceAccountName: "chair-saver",
                  restartPolicy: "Never",
                  // It sits anywhere, like all those who take the chairs of others.
                  tolerations: [{ operator: "Exists" }],
                  containers: [
                    { name: "chair-saver", image: "docker.io/kevinweck/chair-saver:0.1.0" },
                  ],
                },
              },
            },
          },
        },
      },
    },
    { apply: priorityClass("vip", 100000, "for those who must never wait. - w.") },
    { patch: redis, merge: { spec: { template: { spec: { priorityClassName: "vip" } } } } },
    { patch: grafana, merge: { spec: { template: { spec: { nodeSelector: { disk: "ssd" } } } } } },
  ],
  opening: [
    music(
      "Good morning, everybody! I have found the loudspeakers! Please walk around the chairs! 🎵",
      0,
    ),
    dana("WHY IS THERE MUSIC. WHY IS THE WALL OF SCREENS BLACK.", 4),
    rye(
      "A dark room. A missing chair. Somebody profits. I won't say the D word. I'm a changed man.",
      4,
    ),
    ute(
      "Good morning. What does a node cost per month, and do we need one next to the coffee machine?",
      5,
    ),
    rye("There she is. Suspect number one. They always come back to ask about the price.", 4),
    olaf("The keys to the machines hang with me. I give them to people who ask. Not to music.", 5),
  ],
  problems: [
    {
      id: "front-row",
      title: "Front Row Only",
      place: "noc",
      alert:
        "CRITICAL grafana: 0 of 1 ready. (This alert was written by hand. The screens are dark.)",
      clock: "08:47",
      fault: [
        {
          patch: "node/node-4",
          merge: {
            metadata: { annotations: { [SAVED]: "good night" } },
            spec: { unschedulable: true },
          },
        },
        // The job ran last night; node-4 was its choice.
        {
          patch: "platform/cronjob/chair-saver",
          merge: { status: { lastScheduleTime: "2026-03-12T22:00:00Z" } },
        },
        { patch: grafana, merge: { spec: { replicas: 0 } } },
        { wait: 5 },
        { patch: grafana, merge: { spec: { replicas: 1 } } },
      ],
      settle: 30,
      symptoms: [isDown(grafana), { reach: "https://grafana.hyperloaf.example/", status: 503 }],
      goal: [isReady(grafana, 1), { reach: "https://grafana.hyperloaf.example/", status: 200 }],
      solution: [
        "kubectl get pods -n monitoring",
        "kubectl describe pods -n monitoring -l app=grafana",
        "kubectl get nodes -L disk",
        { say: "keys-honest" },
        "kubectl uncordon node-4",
      ],
      alternatives: [
        // Not the truth about node-2, but it works.
        [{ say: "keys-honest" }, "kubectl label node node-2 disk=ssd"],
      ],
      teaches: ["nodes", "events", "labels"],
      pages: ["chairs-pending", "chairs-cordon"],
      hints: [
        "Pending means: no seat found. The reasons are counted, one for each node. Read the whole sentence.",
        "Grafana sits only on `disk=ssd`. `kubectl get nodes -L disk`: which node is that, and what is written beside Ready?",
        "node-4 is cordoned. Get the keys from Olaf, then `kubectl uncordon node-4`.",
      ],
      access: [{ role: "janitor" }],
      talks: [
        {
          id: "olaf-keys",
          with: "olaf",
          options: [
            {
              id: "keys-honest",
              say: "Olaf, may I have the keys to the nodes? One is closed and I don't know who did it. I'd like to open it again.",
              reply: [
                "You say that you don't know. Most people who take the keys say that they do.",
                "Here. All six machines. Sign in the book, please. Last entry before you: nobody.",
              ],
              delay: 5,
              grants: [{ role: "janitor" }],
            },
            {
              id: "keys-donut",
              say: "Olaf, the keys, please. I'll bring you a donut.",
              reply: [
                "I was promised a donut once before. It is in the book. Thirteen months ago.",
                'Here are the keys. I write "donut" in the column for deposits.',
              ],
              delay: 5,
              grants: [{ role: "janitor" }],
            },
            {
              id: "keys-boss",
              say: "I'm on call. Hand over the keys, that's an order.",
              reply: ["Entry: person with a laptop gave an order. Next entry: nothing happened."],
            },
          ],
        },
      ],
      chatter: [
        dana("I CAN'T SEE WHETHER ANYTHING IS BROKEN. IT IS THE BEST MORNING I HAVE EVER HAD."),
        rye(
          "Node four. Alive, well, and closed. It knew something. Ask the woman with the calculator.",
          8,
        ),
        priya("cordon doesn't throw anybody out. so who stood up? brb", 9),
        music("The music has stopped! Who has no seat? Grafana! 🎵", 9),
      ],
      solved: [
        dana("The screens are back. Everything on them is red. I liked the other thing."),
        ute("I did not close a node. I would have used form 27b. I have 27b here. It is empty.", 5),
        rye("An empty form. That's exactly what a guilty person would not fill in.", 5),
      ],
      props: [
        {
          id: "good-night-tag",
          kind: "sticker",
          place: "nodes",
          where: "a small paper tag on the door of node-4",
          text: "good night",
          inspect: "Lower case, very neat. The paper is old. The tape is from yesterday.",
        },
        {
          id: "key-book",
          kind: "letter",
          place: "nodes",
          where: "a chain holds it to the first rack",
          text: 'KEYS OUT\n12.06.21 K. Weck, "only quickly"\n(not returned)',
          inspect: "One line in five years. The pen on the chain has never been used.",
        },
        {
          id: "front-row-sign",
          kind: "sign",
          place: "noc",
          where: "on the frame of the black wall of screens",
          text: "Grafana sits in the front row or not at all.",
        },
      ],
    },
    {
      id: "the-towel",
      title: "The Towel",
      place: "nodes",
      alert: "CRITICAL megacorp.hyperloaf.example: HTTP 503. 40,000 toasters, 11 lawyers",
      fault: [
        ...WORKERS.map((name) => ({
          patch: `node/${name}`,
          merge: { spec: { taints: [{ key: "towel", value: "kevin", effect: "NoSchedule" }] } },
        })),
        { patch: gateway, merge: { spec: { replicas: 0 } } },
        { wait: 3 },
        { patch: gateway, merge: { spec: { replicas: 2 } } },
      ],
      settle: 30,
      symptoms: [isDown(gateway), { reach: "https://megacorp.hyperloaf.example/", status: 503 }],
      goal: [isReady(gateway, 2), { reach: "https://megacorp.hyperloaf.example/", status: 200 }],
      solution: [
        "kubectl get pods -A | grep Pending",
        "kubectl describe pods -n loaf-megacorp -l app=toaster-gateway",
        "kubectl describe nodes | grep Taints",
        "kubectl taint nodes -l '!node-role.kubernetes.io/control-plane' towel-",
      ],
      alternatives: [
        ["kubectl taint nodes node-1 node-2 node-3 node-4 node-5 towel=kevin:NoSchedule-"],
      ],
      teaches: ["taints", "nodes", "describe"],
      pages: ["chairs-taints", "chairs-pending"],
      hints: [
        "The nodes are open and half empty. Still nobody new sits down. Something lies on the chairs.",
        "Read the event of a pending pod: `untolerated taint`. Then `kubectl describe nodes | grep Taints`.",
        "Take the towels away: `kubectl taint nodes node-1 node-2 node-3 node-4 node-5 towel-`. The minus is the point.",
      ],
      chatter: [
        dana("MEGACORP'S LAWYERS ARE IN THE CALL. ALL ELEVEN. THEY BREATHE AT THE SAME TIME."),
        rye("Five nodes, five towels, one name. A dead man's towel. Well. An ex-employee's.", 8),
        marvin("I didn't want to move them! They looked like they belonged to somebody! 🏖️", 8),
        kevin("# reserved. back in five minutes. - w.", 9),
      ],
      solved: [
        olaf("Five towels in the lost property. Dry. They have been waiting since 2021."),
        dana("The lawyers say thank you. In writing. With a reference number.", 5),
        music("And the music plays on! Please keep walking! 🎵", 5),
      ],
      props: [
        {
          id: "towel",
          kind: "thing",
          place: "nodes",
          where: "spread over the front of node-3, corners neatly folded",
          text: "KEVIN",
          inspect:
            "A beach towel with a name tag. Every rack has one. It was laid out with great care, before breakfast.",
        },
        {
          id: "towel-rules",
          kind: "sign",
          place: "nodes",
          where: "at the entrance of the node hall",
          text: "RESERVING NODES WITH TOWELS\nIS NOT PERMITTED\n(kubectl taint is)",
        },
      ],
    },
    {
      id: "seating-plan",
      title: "The Seating Plan",
      place: "console",
      alert: "WARNING console-backend: 1 of 3 ready, no pod is pending, no pod is failing",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "ResourceQuota",
            metadata: {
              name: "seating-plan",
              namespace: "console",
              annotations: { form: "27a, approved, stamped. U. Pfennig" },
            },
            spec: { hard: { pods: "7" } },
          },
        },
        { patch: backend, merge: { spec: { replicas: 0 } } },
        { wait: 10 },
        { patch: backend, merge: { spec: { replicas: 3 } } },
      ],
      settle: 40,
      symptoms: [isDown(backend, 1)],
      goal: [
        isReady(backend, 3),
        isReady("console/deployment/console-frontend", 2),
        isReady("console/deployment/billing-worker", 2),
        isReady("console/deployment/mailer", 1),
      ],
      solution: [
        "kubectl get deployments -n console",
        "kubectl get pods -n console",
        "kubectl describe replicasets -n console -l app=console-backend",
        "kubectl describe quota -n console",
        { say: "nine-seats" },
        {
          type: "kubectl edit resourcequota seating-plan -n console",
          replace: [['pods: "7"', 'pods: "12"']],
        },
      ],
      alternatives: [
        [
          { say: "nine-seats" },
          `kubectl patch resourcequota seating-plan -n console -p '{"spec":{"hard":{"pods":"12"}}}'`,
        ],
      ],
      teaches: ["quota", "describe", "events"],
      pages: ["chairs-quota"],
      hints: [
        "Three wanted, one there, none waiting. So the others were never born. Who makes the pods, and what does it say?",
        "A Deployment makes a ReplicaSet, and that one makes pods. `kubectl describe replicasets -n console -l app=console-backend`.",
        "`exceeded quota: seating-plan`. Give Ute a number, then raise `pods` with `kubectl edit resourcequota seating-plan -n console`.",
      ],
      access: [{ role: "bookkeeper", namespace: "console" }],
      talks: [
        {
          id: "ute-budget",
          with: "ute",
          options: [
            {
              id: "need-more",
              say: "Ute, the console needs more pods.",
              reply: ["More is not a number. How many, for what, and until when?"],
            },
            {
              id: "nine-seats",
              say: "Ute, the console needs nine pods to work and three more while it updates. That makes twelve. A pod costs us nothing extra, the nodes are paid for.",
              reply: [
                "Twelve. With a reason, a reserve and a cost.",
                "Nobody has ever written to me like this. You may change the seating plan. I will tell my mother about you.",
              ],
              delay: 6,
              grants: [{ role: "bookkeeper", namespace: "console" }],
            },
            {
              id: "unlimited",
              say: "Ute, please just delete the limit.",
              reply: ["A limit that is deleted is not a limit. It was then only a rumour."],
            },
          ],
        },
      ],
      chatter: [
        ute("I counted the pods on Sunday at 3 a.m. There were seven. I ordered seven chairs."),
        rye(
          "The calculator strikes again! Cuff her! Metaphorically. I'm not insured for the other way.",
          8,
        ),
        dana("ONE BACKEND FOR EVERYBODY. IT IS CRYING. I CAN HEAR IT THROUGH THE API.", 8),
      ],
      solved: [
        ute("I was responsible for this one. Form 27a. I have never denied it. Nobody asked."),
        rye("A confession with a stamp. So she did the nodes as well!", 5),
        ute("That would be 27b.", 4),
      ],
      props: [
        {
          id: "seating-chart",
          kind: "whiteboard",
          place: "console",
          where: "on an easel at the entrance of the hall",
          text: "SEATING PLAN\nfrontend, frontend\nbackend\ndb\nbilling, billing\nmailer\n(standing room: none)",
          inspect:
            'Drawn with a ruler. There is a small drawing of a flower beside "standing room: none".',
        },
        {
          id: "form-27a",
          kind: "letter",
          place: "console",
          where: "in a plastic sleeve on the easel",
          text: "FORM 27a: LIMIT PODS\nLimit: 7\nReason: thrift\nApproved, stamped.\n\nFor nodes use form 27b.",
        },
        {
          id: "chair-price",
          kind: "postit",
          place: "console",
          where: "under a folding chair",
          text: "€14.90\ncheaper with armrest?? ask",
        },
      ],
    },
    {
      id: "the-list",
      title: "Not on the List",
      place: "platform",
      alert: "CRITICAL redis: 0 of 1 ready. console-backend: 0 of 3 ready",
      fault: [
        { delete: "priorityclass/vip" },
        { patch: redis, merge: { spec: { replicas: 0 } } },
        { wait: 10 },
        { patch: redis, merge: { spec: { replicas: 1 } } },
      ],
      symptoms: [isDown(redis), isDown(backend)],
      goal: [isReady(redis, 1), isReady(backend, 3)],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=3",
        "kubectl get statefulset redis -n platform",
        "kubectl describe statefulset redis -n platform",
        "kubectl get priorityclass",
        { say: "new-list" },
        'kubectl create priorityclass vip --value=100000 --description="those who must never wait"',
      ],
      alternatives: [
        [
          { say: "no-list" },
          `kubectl patch statefulset redis -n platform --type=json -p '[{"op":"remove","path":"/spec/template/spec/priorityClassName"}]'`,
        ],
      ],
      teaches: ["priority", "statefulset", "events"],
      pages: ["chairs-priority", "chairs-statefulset"],
      hints: [
        "Again a pod that was never born. You know by now whom to ask: the one who should have made it.",
        "`kubectl describe statefulset redis -n platform` names a PriorityClass. Is it in `kubectl get priorityclass`?",
        "The class `vip` is gone. Talk to Bob, then `kubectl create priorityclass vip --value=100000`.",
      ],
      access: [{ role: "doorman" }],
      talks: [
        {
          id: "bob-list",
          with: "bob",
          options: [
            {
              id: "new-list",
              say: "Bob, redis says it is a VIP, and the VIP list is gone. I'd like to write a new one with exactly one name on it.",
              reply: [
                "*sigh* I deleted that list. Privileges are a risk.",
                "One name. You are the doorman now. If a second name appears, I will know who held the pen.",
              ],
              delay: 6,
              grants: [{ role: "doorman" }],
            },
            {
              id: "no-list",
              say: "Bob, redis asks for a VIP list that no longer exists. May I take the word VIP off its papers?",
              reply: [
                "*sigh* Equality. In a computer.",
                "Edit in `platform`. Today I am almost happy.",
              ],
              delay: 6,
              grants: [{ role: "edit", namespace: "platform" }],
            },
          ],
        },
      ],
      chatter: [
        bob("*sigh* I tidied up last night. 'vip'. No owner, no expiry date, no manners."),
        dana("THE CONSOLE HAS FORGOTTEN EVERYTHING. IT ASKED A CUSTOMER FOR THEIR FIRST NAME.", 8),
        rye(
          "A list with one name, and it burns. Who gains? The accountant! Fewer names, less ink.",
          8,
        ),
      ],
      solved: [
        bob("*sigh* I have written the list into my list of lists."),
        priya(
          "deleting a class doesn't hurt anybody until they stand up. like unplugging a chair",
          5,
        ),
        music("The refrigerator has found a seat! A round of applause! 🎵", 5),
      ],
      props: [
        {
          id: "velvet-rope",
          kind: "thing",
          place: "platform",
          where: "in front of the redis fridge",
          text: "VIP",
          inspect: "A velvet rope for one refrigerator.",
        },
        {
          id: "vip-list",
          kind: "letter",
          place: "security",
          where: "in the shredder, half way",
          text: "VERY IMPORTANT PODS\n1. redis\n2.",
          inspect: "The shredder stopped at number two. There never was a number two.",
        },
      ],
    },
    {
      id: "two-hundred-fifty",
      title: "Two Hundred and Fifty What?",
      place: "console",
      alert: "WARNING billing-worker: 0 of 2 ready. The queue `invoices` is growing",
      fault: replaceAll("console/deployment/billing-worker", {
        resources: {
          requests: { cpu: "250", memory: "128Mi" },
          limits: billing.resources.limits,
        },
      }),
      settle: 40,
      symptoms: [isDown("console/deployment/billing-worker")],
      goal: [isReady("console/deployment/billing-worker", 2)],
      solution: [
        "kubectl get pods -n console -l app=billing-worker",
        "kubectl describe pods -n console -l app=billing-worker",
        "kubectl describe node node-1 | grep -A8 Allocatable",
        {
          type: "kubectl edit deployment billing-worker -n console",
          replace: [['cpu: "250"', "cpu: 250m"]],
        },
      ],
      alternatives: [
        [
          "kubectl set resources deployment billing-worker -n console --requests=cpu=250m,memory=128Mi",
        ],
        ["kubectl rollout undo deployment billing-worker -n console"],
      ],
      teaches: ["resources", "nodes", "describe"],
      pages: ["chairs-units"],
      hints: [
        "Insufficient cpu, on every node, and the nodes are bored. Then it is not the nodes that are too small.",
        "Compare what the pod asks for, under Requests, with what a node has, under Allocatable.",
        "`cpu: 250` means 250 whole processors. Write `250m` with `kubectl edit deployment billing-worker -n console`.",
      ],
      chatter: [
        ute("No invoices are leaving the house. I feel it in my left hand."),
        rye("Somebody at the back wants a lot of chairs. Nobody sits down.", 8),
        marvin(
          "I gave billing a bit more CPU! I took the number from the other file! 250! 🚀",
          110,
        ),
      ],
      solved: [
        marvin(
          "The m! It means milli! I left out the m! Today I learned that one letter is 249.75 CPUs!",
        ),
        ute("Invoices are leaving. My hand is better. What does an m cost?", 5),
        rye(
          "The kid again. He leaves out a letter here, adds one there. I'm watching his alphabet.",
          5,
        ),
      ],
      props: [
        {
          id: "units-poster",
          kind: "poster",
          place: "console",
          where: "beside the billing machine",
          text: "SMALL LETTERS SAVE LIVES\n250m = a quarter of a CPU\n250 = the whole street\nMi = memory\nm = also valid. sadly.",
          picture:
            "Safety poster: a tiny pod on a normal chair on the left, the same tiny pod on a pile of 250 chairs on the right, looking down.",
        },
        {
          id: "marvin-learned",
          kind: "whiteboard",
          place: "console",
          where: "Marvin's own small board",
          text: "THINGS I LEARNED\n- hosts have an order\n- 'delete' deletes\n- m",
          inspect: "There is a lot of space left. It is meant optimistically.",
        },
      ],
    },
    {
      id: "the-dream",
      title: "The Dream",
      place: "customers",
      alert: "CRITICAL everywhere: pods evicted. Preempted by dreams/toast-dreams",
      fault: [
        {
          apply: priorityClass(
            "visionary",
            1000000,
            "Set by the CEO (seat 2A). Ideas have priority!",
          ),
        },
        {
          apply: {
            apiVersion: "v1",
            kind: "Namespace",
            metadata: { name: "dreams", labels: { team: "vision" } },
          },
        },
        {
          apply: {
            apiVersion: "apps/v1",
            kind: "Deployment",
            metadata: {
              name: "toast-dreams",
              namespace: "dreams",
              labels: { app: "toast-dreams" },
            },
            spec: {
              replicas: 30,
              selector: { matchLabels: { app: "toast-dreams" } },
              strategy: {
                type: "RollingUpdate",
                rollingUpdate: { maxSurge: "25%", maxUnavailable: "25%" },
              },
              template: {
                metadata: { labels: { app: "toast-dreams" } },
                spec: {
                  priorityClassName: "visionary",
                  terminationGracePeriodSeconds: 5,
                  containers: [
                    {
                      name: "dreamer",
                      image: "docker.io/library/busybox:1.37",
                      command: ["sh", "-c", "echo dreaming of toast; sleep 86400"],
                      resources: { requests: { cpu: "1200m", memory: "1Gi" } },
                    },
                  ],
                },
              },
            },
          },
        },
      ],
      symptoms: [
        { run: "kubectl get pods -A --field-selector status.phase=Pending", prints: "loaf-" },
      ],
      goal: [
        { that: dreams, path: "spec.replicas", atLeast: 30 },
        isReady(dreams, 1),
        isReady("loaf-megacorp/statefulset/toast-engine", 3),
        isReady("loaf-orbit/statefulset/toast-engine", 3),
        isReady("loaf-grandma/statefulset/toast-engine", 1),
        isReady(backend, 3),
      ],
      solution: [
        "kubectl get pods -A | grep Pending",
        "kubectl get events -A | grep Preempted",
        "kubectl get priorityclass",
        "kubectl get deployments -n dreams",
        { say: "backstage" },
        { say: "dream-doorman" },
        'kubectl create priorityclass daydream --value=-100 --description="when nobody else needs the chair"',
        "kubectl scale deployment toast-dreams -n dreams --replicas=0",
        {
          type: "kubectl edit deployment toast-dreams -n dreams",
          replace: [["priorityClassName: visionary", "priorityClassName: daydream"]],
        },
        "kubectl scale deployment toast-dreams -n dreams --replicas=30",
        { wait: 60 },
      ],
      teaches: ["priority", "scale", "events"],
      pages: ["chairs-preemption"],
      hints: [
        "Nobody is ill. They were asked to get up. Who is so important that others must stand?",
        "`kubectl get priorityclass`: the dreams come first, and nearly everybody else has none, which is 0. Chad must keep all thirty. But must they come first?",
        "Create a class with `--value=-100`, scale the dreams to 0, give them that class, scale back to 30. They take what is left.",
      ],
      access: [{ role: "edit", namespace: "dreams" }, { role: "doorman" }],
      talks: [
        {
          id: "chad-dream",
          with: "chad",
          opens:
            "Quick thought (boarding): I've switched on an AI that DREAMS of toast. Thirty of them. Investors at three. So proud of you all!",
          options: [
            {
              id: "switch-off",
              say: "Chad, your dreams have thrown all customers off the servers. I must switch them off.",
              reply: [
                "Love the energy! But I promised thirty. The slide says thirty. It's a very large thirty.",
              ],
            },
            {
              id: "backstage",
              say: "Chad, all thirty dreams stay. I'd just like them to dream when nobody else needs the chair. May I?",
              reply: [
                "Dreams on demand!! Elastic imagination!! That is SO much better than what I had.",
                "Do it! I'm putting it on the slide. (Landing in 5.)",
              ],
              delay: 5,
              grants: [{ role: "edit", namespace: "dreams" }],
            },
          ],
        },
        {
          id: "bob-dream",
          with: "bob",
          options: [
            {
              id: "dream-doorman",
              say: "Bob, I need a second list. For those who are less important than everybody.",
              reply: [
                "*sigh* A list of the unimportant. At last a list that I understand. Go ahead.",
              ],
              grants: [{ role: "doorman" }],
            },
          ],
        },
      ],
      chatter: [
        gertrud(
          "Dear young person, my toaster says that it was preempted by a dream. I am 84. I know the feeling. Regards, Gertrud",
        ),
        dana("THE AI HAS DREAMED OF A WAFFLE. IT IS TRENDING. NOBODY HAS TOAST.", 8),
        ute("What does one dream cost? I ask because thirty of them are asleep on €2,300.", 8),
      ],
      solved: [
        chad("The investors LOVED it. One of them asked what it does. We all laughed."),
        ute("The dreams now use only what is left over. I have the same rule for cake.", 5),
        rye(
          "The boss again. That's two for the boss. But he was in the air when the chairs went. Hm.",
          5,
        ),
      ],
      props: [
        {
          id: "dream-journal",
          kind: "screen",
          place: "customers",
          where: "a monitor on a trolley, blocking the way to all three suites",
          text: "TOAST DREAMS (beta)\n#1: toast\n#2: toast, but larger\n#3: I am the toaster\n#4: waffle",
          inspect: '"Confidence: 99 %". It does not say in what.',
        },
        {
          id: "investor-slide",
          kind: "poster",
          place: "customers",
          where: "on the trolley, printed in A1",
          text: "30\nDREAMS",
          picture:
            "A presentation slide, printed large: an enormous 30 above a sleeping toaster with a night cap.",
        },
      ],
    },
    {
      id: "coffee-inside",
      title: "Coffee Inside",
      place: "kitchen",
      alert: "CRITICAL node-5: CoffeeInChassis is True",
      fault: [
        { patch: "node/node-5", merge: { status: { conditions: conditions(true) } } },
        {
          apply: {
            apiVersion: "policy/v1",
            kind: "PodDisruptionBudget",
            metadata: {
              name: "nobody-moves",
              namespace: "platform",
              annotations: { note: "Nothing may ever happen. B. Latch" },
            },
            spec: { minAvailable: "100%", selector: {} },
          },
        },
      ],
      settle: 20,
      symptoms: [
        { that: "node/node-5", path: "spec.unschedulable", not: true },
        {
          that: "platform/poddisruptionbudget/nobody-moves",
          path: "status.disruptionsAllowed",
          atMost: 0,
        },
      ],
      goal: [
        { that: "node/node-5", path: "spec.unschedulable", is: true },
        { run: ON_NODE_5, prints: "0" },
        isReady("platform/deployment/sso", 2),
        isReady(redis, 1),
        isReady(backend, 3),
      ],
      solution: [
        "kubectl get nodes",
        "kubectl describe node node-5",
        "kubectl get pods -A -o wide --field-selector spec.nodeName=node-5",
        "kubectl get pdb -A",
        { say: "may-move" },
        {
          type: "kubectl edit pdb nobody-moves -n platform",
          replace: [["minAvailable: 100%", "minAvailable: 60%"]],
        },
        "kubectl drain node-5 --ignore-daemonsets --delete-emptydir-data",
        "kubectl get nodes",
      ],
      alternatives: [
        [
          { say: "may-move" },
          "kubectl delete pdb nobody-moves -n platform",
          "kubectl drain node-5 --ignore-daemonsets --delete-emptydir-data",
        ],
      ],
      teaches: ["drain", "pdb"],
      pages: ["chairs-drain", "chairs-pdb"],
      hints: [
        "Olaf has a cloth and a screwdriver, but nobody may sit in node-5 while it is open. Ask them to leave, politely.",
        "`kubectl drain node-5 --ignore-daemonsets` tries for ever: a disruption budget forbids it. `kubectl get pdb -A`, ALLOWED DISRUPTIONS.",
        "Bob gives you `platform`. Lower `minAvailable` in the PDB `nobody-moves`, then drain node-5 again.",
      ],
      access: [{ role: "edit", namespace: "platform" }],
      talks: [
        {
          id: "bob-move",
          with: "bob",
          options: [
            {
              id: "may-move",
              say: "Bob, there is coffee in node-5. Your rule says that nobody in platform may ever move. They would have to die in their seats.",
              reply: [
                "*sigh* It was meant as a compliment to stability.",
                "Edit in `platform`. Leave the rule in, if you can. Smaller.",
              ],
              delay: 6,
              grants: [{ role: "edit", namespace: "platform" }],
            },
            {
              id: "pull-plug",
              say: "Bob, I'll just pull the plug of node-5.",
              reply: [
                "*sigh* The plug of node-5 is the plug of the coffee machine. You would not reach the lift.",
              ],
            },
          ],
        },
      ],
      chatter: [
        olaf("Entry one: cup on node-5. Entry two: cup in node-5. I saw nobody. I saw an elbow."),
        marvin("It still runs! It's faster, even! It's very awake! ☕", 7),
        ute("I said three years ago that it should not stand there. I mention it for the file.", 8),
        rye("A motive, a hot liquid, and she warned us. That's what they do. They warn you.", 8),
      ],
      solved: [
        olaf(
          "Entry three: node-5 opened, dried, closed. One spoon found. Two biscuits. A 2021 bus ticket.",
        ),
        ute("It was not me. I drink tea. There is a form for that, too.", 5),
        bob("*sigh* So things may move now. I can live with that. I will not be trying it.", 5),
      ],
      props: [
        {
          id: "node-5-sign",
          kind: "sign",
          place: "kitchen",
          where: "on node-5, at the height of a cup",
          text: "THIS IS NOT A TABLE",
          inspect: "There are four round stains on the sign itself.",
        },
        {
          id: "coffee-instructions",
          kind: "postit",
          place: "kitchen",
          where: "on the coffee machine",
          text: "Machine shares its plug with node-5.\nDescale = maintenance window!",
        },
        {
          id: "elbow-report",
          kind: "letter",
          place: "kitchen",
          where: "on the counter, in a dry spot",
          text: "ACCIDENT REPORT\nWho: ___\nBody part: elbow\nWas it on purpose: no\nWas it good coffee: also no",
        },
      ],
    },
    {
      id: "the-last-chair",
      title: "The Last Chair",
      place: "nodes",
      alert: "CRITICAL nodes: 5 of 5 closed. You opened them. They are closed again",
      fault: [
        { patch: "node/node-5", merge: { status: { conditions: conditions(false) } } },
        { patch: "platform/cronjob/chair-saver", merge: { spec: { schedule: "* * * * *" } } },
      ],
      settle: 330,
      symptoms: [
        { that: "node/node-1", path: "spec.unschedulable", is: true },
        { that: "node/node-2", path: "spec.unschedulable", is: true },
        { that: "node/node-3", path: "spec.unschedulable", is: true },
      ],
      goal: [
        ...WORKERS.map((name): Check => ({
          that: `node/${name}`,
          path: "spec.unschedulable",
          not: true,
        })),
        // It lasts only when the job is stopped: suspended, or gone.
        {
          run: "kubectl get cronjob chair-saver -n platform -o jsonpath='{.spec.suspend}' || echo true",
          prints: "true",
        },
      ],
      solution: [
        "kubectl get nodes",
        "kubectl describe node node-1 | grep -A4 Annotations",
        "kubectl get jobs -A",
        "kubectl get cronjobs -A",
        "kubectl describe cronjob chair-saver -n platform",
        "kubectl logs -n platform -l app=chair-saver",
        { say: "stop-music" },
        {
          type: "kubectl edit cronjob chair-saver -n platform",
          replace: [["suspend: false", "suspend: true"]],
        },
        "kubectl uncordon node-1 node-2 node-3 node-4 node-5",
      ],
      alternatives: [
        [
          { say: "stop-music" },
          "kubectl delete cronjob chair-saver -n platform",
          "kubectl uncordon node-1 node-2 node-3 node-4 node-5",
        ],
      ],
      teaches: ["cronjobs", "jobs", "nodes"],
      pages: ["chairs-cordon", "case-who-did-it"],
      hints: [
        "You open them, somebody closes them. Every minute, on the dot. People are never that punctual.",
        "Look at the annotation on a closed node, then for something that runs on a schedule: `kubectl get cronjobs -A`.",
        "Suspend it first: `suspend: true` in `kubectl edit cronjob chair-saver -n platform`. Then `kubectl uncordon` all five.",
      ],
      access: [{ role: "edit", namespace: "platform" }],
      talks: [
        {
          id: "marvin-confession",
          with: "marvin",
          opens: "Um. Can I tell you something? It's about a button. 🚀",
          options: [
            {
              id: "stop-music",
              say: "Marvin, did you unpause a CronJob by Kevin?",
              reply: [
                "It was paused! For years! I felt sorry for it! And then nothing happened, so I set it to every minute! To test it!",
                "Bob says you can have `platform`. He said it with a very long sigh. I counted to nine.",
              ],
              delay: 5,
              grants: [{ role: "edit", namespace: "platform" }],
            },
            {
              id: "read-note",
              say: "Marvin, did you read the note on it before you pressed the button?",
              reply: ["There was a note?? ... Oh. It's a long note. It's quite a clear note. 😬"],
            },
          ],
        },
      ],
      chatter: [
        music("The music has stopped! Who has no seat? EVERYBODY! 🎵"),
        rye(
          "Every minute, a chair. And the accountant has been sitting beside me the whole time. Knitting.",
          7,
        ),
        ute("I now have an alibi and most of a scarf.", 5),
        olaf(
          "A tag on each door. ‘good night’. In lower case. I have seen that handwriting in my key book.",
          9,
        ),
      ],
      solved: [
        kevin("# closes one node per run. does not open any. this is the easy half. - w."),
        priya("half a program from 2021. that's most of our platform", 5),
        rye("Madam, I owe you an apology. It'll be on the invoice, under discounts.", 6),
        music("Everybody has a seat! I have won! 🎵", 5),
      ],
      props: [
        {
          id: "good-night-tags",
          kind: "sticker",
          place: "nodes",
          where: "on the door of every rack",
          text: "good night",
          inspect: 'Five tags, one hand. On the back, very small: "todo: good morning".',
        },
        {
          id: "pause-button",
          kind: "thing",
          place: "platform",
          where: "a big green button at the clockwork, under a broken glass cover",
          text: "RESUME",
          inspect:
            'Tape across it says "do not resume before i have written the other half. sorry. - w." The tape is cut. A rocket sticker covers the cut.',
        },
        {
          id: "scarf",
          kind: "thing",
          place: "nodes",
          where: "on the bench opposite the racks",
          inspect:
            "Two metres of scarf, in the colours of a balance sheet. One row per minute. Every row is an alibi.",
        },
      ],
    },
  ],
  ending: [
    dana("Everybody sits. Even I sit. I had forgotten what it is like."),
    ute(
      "I have calculated. Without chair-saver we use €11 more power per month. With it we lost €38,000.",
      6,
    ),
    marvin("I wrote the other half! It opens a node every morning! Shall I switch it on? 🚀", 6),
    bob("No.", 2),
    priya("no", 1),
    olaf(
      "Last entry but one: everybody said no. Last entry: the music stopped. This time nobody minded.",
      5,
    ),
    rye("Three months' notice. Two to go. I'll be in my chair.", 5),
  ],
  postmortem: {
    cause:
      "Half a power saving program from 2021, paused for good reasons, was unpaused out of pity. Everybody else then sat down in the wrong place on their own.",
    impact: "Grafana dark, Megacorp's lawyers awake, one AI well rested. One cup of coffee.",
    luck: "The night porter can recognise handwriting.",
    actions: [
      "Read the note before pressing the button",
      "Move the coffee machine, not node-5. It was there first",
      "Disruption budgets that allow at least one disruption",
      "Apologise to Ute, form 9",
    ],
  },
  props: [
    {
      id: "form-27b",
      kind: "letter",
      place: "warroom",
      where: "on the table in a sleeve marked EVIDENCE",
      text: "FORM 27b: CLOSE A NODE\nNode: ______\nReason: ______\nSigned: ______",
      inspect: "Completely empty. It is the strongest alibi that you have ever seen.",
    },
    {
      id: "rye-wanted",
      kind: "poster",
      place: "warroom",
      where: "over the old suspects' board",
      text: "WANTED\nfor stealing chairs\nReward: a chair",
      picture:
        "Wanted poster in the style of an old print: the silhouette of a pocket calculator with a hat.",
      inspect: 'In the corner: "Print shop: lokal".',
    },
    {
      id: "chairs-song",
      kind: "screen",
      place: "kitchen",
      where: "on the kiosk that Botty has borrowed",
      text: 'NOW PLAYING\n"Elevator (extended)"\nNEXT\n"Elevator (extended)"\nREQUESTS: disabled',
    },
  ],
};
