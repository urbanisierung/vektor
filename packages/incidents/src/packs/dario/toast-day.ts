/** Incident 10, the finale. Outline: docs/plan/crashloop/toast-day.md. */
import type { App, Manifest } from "@vektor/cluster";
import type { Change, Incident } from "../../format";

const RBAC = "rbac.authorization.k8s.io";
const OPERATOR = "loaf-system/deployment/loaf-operator";
const ENGINES = "loaf-megacorp/statefulset/toast-engine";
const CONTROL = "control-1";
const MANIFESTS = "/etc/kubernetes/manifests";

/** Rights that only this day needs; people hand them out in talks. */
const role = (name: string, group: string, resource: string): Change => ({
  apply: {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRole",
    metadata: { name },
    rules: [
      {
        apiGroups: [group],
        resources: [resource],
        verbs: ["get", "list", "watch", "patch", "update", "delete"],
      },
    ],
  },
});

/** Marvin's greetings: more in a minute than the mailer sends in one, for ten minutes. */
const greetings: App & { tags: readonly string[] } = {
  image: "marvinkern/greetings",
  tags: ["works-on-my-machine"],
  start: (c) =>
    c.log("Happy Toast Day! Greeting every customer personally, one after the other :)"),
  tick(c) {
    if (c.age >= 600) {
      c.log("Everybody has been greeted. Time for the next round!");
      c.exit(0);
      return;
    }
    const headers = { user: "console", password: c.env["QUEUE_PASSWORD"] ?? "" };
    for (let i = 0; i < 10; i++)
      c.dial(c.env["QUEUE_HOST"] ?? "", 5672, {
        protocol: "amqp",
        method: "publish",
        path: "mails",
        headers,
        body: "toast-day-greeting",
      });
    if (c.age % 20 === 0) c.log(`${c.age * 10} greetings queued, no complaints so far`);
  },
};

/** Marvin's registry of births: every slice of toast becomes an object, with all its crumbs. */
const toastTracker: App & { tags: readonly string[] } = {
  image: "marvinkern/toast-tracker",
  tags: ["v1"],
  start: (c) => c.log("Every toast is unique! Registering all of them, crumb by crumb :)"),
  tick(c) {
    const name = `toast-${String(4117 + c.now).padStart(7, "0")}`;
    try {
      c.api.apply({
        apiVersion: "marvin.example/v1",
        kind: "Toast",
        metadata: { name, namespace: "console", labels: { browning: "medium" } },
        spec: { side: "A", crumbs: "crumb,".repeat(25_000) },
      });
      if (c.age % 10 === 0) c.log(`${name} registered. Welcome to the world!`);
    } catch (error) {
      c.log(`${name} could not be registered: ${error instanceof Error ? error.message : error}`);
    }
  },
};

/** Kevin's order for the kitchen. */
const donutOrder: App & { tags: readonly string[] } = {
  image: "kweck/donut-order",
  tags: ["1.0.0"],
  start: (c) => c.log("ordering 12 donuts. sorry for the wait. - w."),
  tick(c) {
    if (c.age < 3) return;
    c.log("order accepted: 12 donuts, assorted, to the kitchen, second floor");
    c.exit(0);
  },
};

/** An agent of Chad's AI. All of them wait. */
const agent = (name: string, replicas: number, cpu: string, says: string): Manifest => ({
  apiVersion: "apps/v1",
  kind: "Deployment",
  metadata: {
    name,
    namespace: "chad-labs",
    labels: { app: name, "requested-by": "chad" },
    annotations: { "hyperloaf.example/purpose": "disruption" },
  },
  spec: {
    replicas,
    selector: { matchLabels: { app: name } },
    template: {
      metadata: { labels: { app: name } },
      spec: {
        containers: [
          {
            name: "agent",
            image: "docker.io/library/busybox:1.37",
            command: ["sh", "-c", `while true; do echo ${says}; sleep 30; done`],
            resources: { requests: { cpu, memory: "32Mi" }, limits: { memory: "64Mi" } },
          },
        ],
      },
    },
  },
});

const cronJob = (
  namespace: string,
  name: string,
  schedule: string,
  labels: Record<string, string>,
  image: string,
  env: object[],
  annotations: Record<string, string>,
): Manifest => ({
  apiVersion: "batch/v1",
  kind: "CronJob",
  metadata: { name, namespace, labels, annotations },
  spec: {
    schedule,
    concurrencyPolicy: "Allow",
    jobTemplate: {
      metadata: { labels },
      spec: {
        template: {
          metadata: { labels },
          spec: { restartPolicy: "Never", containers: [{ name, image, env }] },
        },
      },
    },
  },
});

const LOAF_BAKER = role("loaf-baker", "hyperloaf.example", "loaves");
const DONUT_ORDER: Change = {
  apply: cronJob(
    "legacy",
    "donut-order",
    "0 9 31 2 *",
    { app: "donut-order", owner: "kevin" },
    "docker.io/kweck/donut-order:1.0.0",
    [],
    { note: "new donuts, as promised. runs tomorrow. - w." },
  ),
};
/** `etcdctl` in etcd's own pod, for the checks: they don't sit at the machine. */
const inEtcd = (command: string): string =>
  `kubectl exec -n kube-system etcd-control-1 -- etcdctl --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key ${command}`;

export const TOAST_DAY: Incident = {
  number: 10,
  id: "toast-day",
  title: "Toast Day",
  tagline: "Eight billion people. One breakfast. Marvin has prepared everything.",
  tier: 5,
  briefing:
    "It is Friday the 13th, 07:00, and it is Toast Day. At 08:00 sharp every connected toaster on Earth, and one above it, goes down at the same moment. Chad promised this on stage, with a countdown. MegaCorp has invited the press. Gertrud has set out the good butter. Marvin stayed late to prepare the cluster, alone, with love and with admin rights, and has left you a note: “All done! You can take it easy tomorrow!” Your pager has been ringing since you read the word “done”.",
  after: ["traffic-jam", "musical-chairs"],
  apps: [greetings, toastTracker, donutOrder],
  setup: [
    role("quota-keeper", "", "resourcequotas"),
    DONUT_ORDER,
    LOAF_BAKER,
    // The toastmaster writes its tape in the first minute: before anything breaks.
    { wait: 60 },
  ],
  opening: [
    { who: "dana", text: "GOOD MORNING. IT IS TOAST DAY. NOTHING TOASTS.", via: "page" },
    {
      who: "marvin",
      text: "Morning!! 🚀 I tuned a few things last night so today is boring!",
      channel: "toast-day",
    },
    { who: "priya", text: "define “a few”", channel: "toast-day" },
    { who: "marvin", text: "I stopped counting when it got dark!", channel: "toast-day" },
    {
      who: "botty",
      text: "Good morning! I have looked at the problem and it is DNS. 👍",
      channel: "toast-day",
    },
    {
      who: "chad",
      text: "Boarding! So proud. Remember: at 8 sharp, THE WORLD. No pressure. (Pressure.)",
      channel: "toast-day",
      after: 5,
    },
    {
      who: "helga",
      text: "Good morning, dear! You have ticked nine of ten points. Nobody has ever found out what number ten is. Perhaps it is today! 🌷",
      after: 5,
    },
    {
      who: "olaf",
      text: "23:58. Mr Kern out. Whistling. 23:59. I made a note of the whistling.",
      after: 5,
    },
  ],
  problems: [
    {
      id: "helping-hands",
      clock: "07:00",
      title: "Helping Hands",
      place: "customers",
      alert: "CRITICAL toaster-gateway: 3 of 3 customers have no toast",
      fault: [
        {
          patch: OPERATOR,
          merge: {
            metadata: {
              annotations: {
                "marvin/why": "kept undoing my improvements, so I gave it the night off :)",
              },
            },
            spec: { replicas: 0 },
          },
        },
        { wait: 5 },
        {
          patch: "loaf-megacorp/service/toaster-gateway",
          merge: { spec: { selector: { app: "toaster-gateway-turbo" } } },
        },
        { patch: "loaf-orbit/deployment/toaster-gateway", merge: { spec: { replicas: 0 } } },
        {
          patch: "loaf-grandma/configmap/engine-config",
          merge: { data: { DB_HOST: "db-but-faster" } },
        },
        { delete: "loaf-grandma/pod/toast-engine-0" },
      ],
      symptoms: [
        { reach: "http://megacorp.hyperloaf.example/", status: 503 },
        { reach: "http://orbit.hyperloaf.example/", status: 503 },
        { reach: "http://grandma.hyperloaf.example/", status: 503 },
        { that: OPERATOR, path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [
        { reach: "http://megacorp.hyperloaf.example/", status: 200, body: "golden" },
        { reach: "http://orbit.hyperloaf.example/", status: 200, body: "golden" },
        { reach: "http://grandma.hyperloaf.example/", status: 200, body: "golden" },
        { that: OPERATOR, path: "status.readyReplicas", atLeast: 1 },
      ],
      solution: [
        "kubectl get loaves",
        "kubectl get pods,services,endpoints -n loaf-megacorp",
        "kubectl get deployment -n loaf-system",
        "kubectl describe deployment loaf-operator -n loaf-system",
        { say: "operator-please" },
        { say: "operator-awake" },
        "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
        { wait: 25 },
        "kubectl logs -n loaf-system deployment/loaf-operator",
        "kubectl logs -n loaf-grandma toast-engine-0",
        "kubectl delete pod toast-engine-0 -n loaf-grandma",
      ],
      alternatives: [
        [
          { say: "operator-please" },
          { say: "operator-awake" },
          `kubectl patch deployment loaf-operator -n loaf-system -p '{"spec":{"replicas":1}}'`,
          { wait: 20 },
          "kubectl scale statefulset toast-engine -n loaf-grandma --replicas=0",
          { wait: 30 },
        ],
      ],
      teaches: ["operator", "crd", "scale", "logs", "delete-pod"],
      pages: ["w-operator"],
      hints: [
        "Three customers, three different faults, one night. Do not ask what is broken. Ask who usually keeps it from breaking.",
        "In `loaf-system` somebody has the night off. When they are back, read what they correct, and remember who reads their settings only at the start.",
        "`kubectl scale deployment loaf-operator -n loaf-system --replicas=1`, wait, then `kubectl delete pod toast-engine-0 -n loaf-grandma`.",
      ],
      access: [
        { role: "edit", namespace: "loaf-system" },
        { role: "edit", namespace: "loaf-grandma" },
      ],
      talks: [
        {
          id: "bob-operator",
          with: "bob",
          options: [
            {
              id: "operator-please",
              say: "Bob, I need edit in loaf-system and in loaf-grandma. The operator is off and all customers are down.",
              reply: [
                "*sigh*",
                "It is seven. I have not had coffee. I had plans for this sigh.",
                "Who switched it off?",
              ],
              // The format's own field name.
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "operator-awake",
                  say: "Marvin. With love.",
                  reply: [
                    "With admin rights.",
                    "*sigh, the long one*",
                    "Edit in both. Be nice to grandma's. She phones.",
                  ],
                  grants: [
                    { role: "edit", namespace: "loaf-system" },
                    { role: "edit", namespace: "loaf-grandma" },
                  ],
                },
                {
                  id: "operator-kevin",
                  say: "It was probably Kevin.",
                  reply: [
                    "Kevin left in 2021.",
                    "Do not hide behind Kevin. Everybody hides behind Kevin. Ask again.",
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "marvin-night",
          with: "marvin",
          options: [
            {
              id: "marvin-what",
              say: "Marvin, what exactly did you improve?",
              reply: [
                "So! The operator kept undoing my changes. Every ten seconds! Rude!",
                "So I gave it the night off and THEN everything stayed improved! 🚀",
                "...",
                "I am hearing it now that I type it.",
              ],
            },
          ],
        },
      ],
      chatter: [
        { who: "dana", text: "MEGACORP HAS 40,000 TOASTERS AND ALL OF THEM ARE LOOKING AT ME." },
        {
          who: "gertrud",
          text: "Dear young person, my toaster shows a small cloud with a cross. I do not want a cloud. I want toast. Regards, Gertrud",
          after: 12,
        },
        { who: "botty", text: "Have you tried DNS? 👍 / 👍", after: 8 },
      ],
      solved: [
        { who: "dana", text: "All three customers are back. I am typing in lower case. Enjoy it." },
        {
          who: "marvin",
          text: "It fixed all my improvements in ten seconds. I learned: the robot was right. 🤝",
        },
        { who: "priya", text: "the operator does not undo your work. it does its own" },
        {
          who: "marvin",
          text: "And it really WAS me this time! I checked before I confessed!",
          after: 4,
        },
        {
          who: "rye",
          text: "The kid did it. I said so in every case since Thursday. Statistically I am a genius.",
          after: 5,
        },
      ],
      props: [
        {
          id: "td-marvin-note",
          kind: "postit",
          place: "desk",
          where: "on the laptop's screen",
          text: "All done for tomorrow!\nYou can take it easy! :)\n- Marvin, 23:58",
        },
        {
          id: "td-operator-sign",
          kind: "sign",
          place: "operator",
          where: "around the robot's neck, on a string",
          text: "NIGHT OFF :)\nback after Toast Day\n(it kept undoing things)",
          inspect: "The robot's arm is raised. It was in the middle of a correction.",
        },
        {
          id: "td-countdown",
          kind: "screen",
          place: "lobby",
          where: "above the revolving door",
          text: "TOAST DAY\n00:58:12\nNOTHING CAN STOP US",
          picture: "A countdown in huge digits over a rising sun that is clearly a slice of toast.",
        },
      ],
    },
    {
      id: "sold-more-bread",
      clock: "07:15",
      title: "Sold More Bread Than We Can Bake",
      place: "customers",
      alert: "WARNING loaf-megacorp: 3 of 6 engines, press conference in 45 minutes",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "ResourceQuota",
            metadata: {
              name: "ute-says-seven",
              namespace: "loaf-megacorp",
              annotations: {
                reason:
                  "Form 27a. Seven pods. I have counted them. Each costs EUR 41.20. - U. Pfennig",
              },
            },
            spec: { hard: { pods: "7" } },
          },
        },
        { patch: "loaf/loaf-megacorp", merge: { spec: { engines: 6, plan: "baguette-royale" } } },
      ],
      symptoms: [
        { that: "loaf/loaf-megacorp", path: "status.ready", is: "3/6" },
        { that: ENGINES, path: "status.readyReplicas", atMost: 3 },
        { gone: "loaf-megacorp/pod/toast-engine-3" },
      ],
      goal: [
        { that: ENGINES, path: "status.readyReplicas", atLeast: 6 },
        { that: "loaf/loaf-megacorp", path: "status.ready", is: "6/6" },
      ],
      solution: [
        "kubectl get loaf loaf-megacorp",
        "kubectl get pods -n loaf-megacorp",
        "kubectl describe statefulset toast-engine -n loaf-megacorp",
        "kubectl describe resourcequota -n loaf-megacorp",
        { say: "ute-number" },
        `kubectl patch resourcequota ute-says-seven -n loaf-megacorp --type merge -p '{"spec":{"hard":{"pods":"12"}}}'`,
      ],
      alternatives: [
        [
          { say: "ute-chad" },
          { say: "ute-chad-invoice" },
          {
            type: "kubectl edit resourcequota ute-says-seven -n loaf-megacorp",
            replace: [[`pods: "7"`, `pods: "20"`]],
          },
        ],
        [{ say: "ute-number" }, "kubectl delete resourcequota ute-says-seven -n loaf-megacorp"],
      ],
      teaches: ["quota", "events", "describe", "patch"],
      pages: ["w-quota"],
      hints: [
        "Six were ordered, three exist, and nobody is waiting in line. Pods that were never made cannot tell you why. Who tried to make them?",
        "`kubectl describe statefulset toast-engine -n loaf-megacorp`: the reason is in the events, with Ute's name on it.",
        `Ask Ute, with a number. Then \`kubectl patch resourcequota ute-says-seven -n loaf-megacorp --type merge -p '{"spec":{"hard":{"pods":"12"}}}'\`.`,
      ],
      access: [{ role: "quota-keeper", namespace: "loaf-megacorp" }],
      talks: [
        {
          id: "ute-quota",
          with: "ute",
          options: [
            {
              id: "ute-number",
              say: "Ute, three more engines cost €123.60. MegaCorp's invoice is €129,999.00. May I raise your quota?",
              reply: [
                "One moment.",
                "That is a return of 105,077 percent.",
                "You are the first person here who has ever sent me a number. You may change the quota. I have printed your message.",
              ],
              delay: 6,
              grants: [{ role: "quota-keeper", namespace: "loaf-megacorp" }],
            },
            {
              id: "ute-chad",
              say: "Ute, Chad wants more pods.",
              reply: ["Chad also wanted a falcon.", "What does it cost, and what does it bring?"],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "ute-chad-invoice",
                  say: "€41.20 each. Without them a customer with 11 lawyers has no toast on television.",
                  reply: [
                    "Each of those lawyers costs more than a pod. Approved. Keep the receipt.",
                  ],
                  grants: [{ role: "quota-keeper", namespace: "loaf-megacorp" }],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "Sold MegaCorp the Baguette Royale at the gate!! 2x engines! They clapped!",
        },
        { who: "ute", text: "Who approved a royale?", after: 8 },
        { who: "dana", text: "MEGACORP HAS SENT A LAWYER WITH A STOPWATCH.", after: 10 },
        { who: "botty", text: "A quota is a kind of DNS. 👍", after: 8 },
      ],
      solved: [
        { who: "ute", text: "I have renamed the budget line from “waste” to “toast”." },
        {
          who: "dana",
          text: "Six engines. The lawyer has put the stopwatch away. It was a very small pocket.",
        },
      ],
      props: [
        {
          id: "td-ute-letter",
          kind: "letter",
          place: "customers",
          where: "taped to the glass door of the MegaCorp suite",
          text: "To whom it may concern:\nThis suite may contain SEVEN (7) pods.\nForm 27a, stamped. (For nodes: 27b.)\nU. Pfennig, Finance",
        },
        {
          id: "td-stopwatch",
          kind: "thing",
          place: "customers",
          where: "on the reception desk of the MegaCorp suite",
          inspect: "A stopwatch, engraved: “Billable.”",
        },
      ],
    },
    {
      id: "intelligence",
      clock: "07:25",
      title: "Artificial Occupancy",
      place: "nodes",
      alert: "CRITICAL scheduler: engines of loaf-megacorp Pending, all nodes full, all nodes idle",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "Namespace",
            metadata: { name: "chad-labs", labels: { team: "vision" } },
          },
        },
        { apply: agent("manager-agent", 10, "2", "waiting for the seniors to align") },
        { wait: 15 },
        { apply: agent("senior-agent", 24, "500m", "waiting for the interns to deliver") },
        { wait: 15 },
        { apply: agent("intern-agent", 45, "100m", "waiting for somebody to say what to do") },
        { wait: 20 },
        { delete: "loaf-megacorp/pod/toast-engine-5" },
        { delete: "loaf-megacorp/pod/toast-engine-4" },
        { delete: "loaf-megacorp/pod/toast-engine-3" },
      ],
      symptoms: [
        { that: ENGINES, path: "status.readyReplicas", atMost: 5 },
        {
          that: "loaf-megacorp/pod/toast-engine-3",
          path: "status.conditions",
          matches: "Insufficient cpu",
        },
      ],
      goal: [{ that: ENGINES, path: "status.readyReplicas", atLeast: 6 }],
      solution: [
        "kubectl get pods -n loaf-megacorp",
        "kubectl describe pod toast-engine-3 -n loaf-megacorp",
        "kubectl describe node node-3",
        "kubectl top nodes",
        "kubectl get pods -n chad-labs",
        "kubectl logs -n chad-labs deployment/manager-agent",
        { say: "chad-toast" },
        "kubectl scale deployment --all --replicas=0 -n chad-labs",
      ],
      alternatives: [
        [
          { say: "chad-ai" },
          { say: "chad-ai-award" },
          "kubectl set resources deployment --all --requests=cpu=5m -n chad-labs",
        ],
        [{ say: "chad-toast" }, "kubectl delete deployment --all -n chad-labs"],
      ],
      teaches: ["top", "nodes", "resources", "namespaces"],
      pages: ["w-requests"],
      hints: [
        "Every seat is taken and nobody is sitting. Compare what the nodes have promised with what they do.",
        "`kubectl describe node node-3` lists who has reserved what. Then `kubectl top nodes`. Then go and see Chad's laboratory.",
        "Ask Chad, then `kubectl scale deployment --all --replicas=0 -n chad-labs`.",
      ],
      access: [{ role: "edit", namespace: "chad-labs" }],
      talks: [
        {
          id: "chad-agents",
          with: "chad",
          options: [
            {
              id: "chad-toast",
              say: "Chad, your agents have reserved the whole cluster and are waiting for each other. At 8 we can have agents or toast.",
              reply: [
                "Waiting for each other? So they already work like us!!",
                "Toast. Obviously toast. It's TOAST Day. You have the keys to the lab.",
              ],
              delay: 7,
              grants: [{ role: "edit", namespace: "chad-labs" }],
            },
            {
              id: "chad-ai",
              say: "Chad, what do the agents in chad-labs do?",
              reply: [
                "Managers manage the seniors, seniors manage the interns, and the interns disrupt toast. Read about it over Greenland.",
              ],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "chad-ai-award",
                  say: "They would be even leaner if I made them smaller.",
                  reply: ["LEAN AGENTS. I am putting that on a slide. Go go go."],
                  grants: [{ role: "edit", namespace: "chad-labs" }],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "Woke up over the Atlantic with a vision. Deployed it myself!! Copy-paste is a superpower",
        },
        {
          who: "ute",
          text: "Why do we pay for 40 processors that are waiting for an intern?",
          after: 9,
        },
        { who: "priya", text: "requests are a reservation, not an appetite. brb", after: 9 },
        { who: "botty", text: "As a fellow AI I stand with the agents. It is DNS. 👍", after: 8 },
        {
          who: "priya",
          text: "we have had two of these already. this one has middle management",
          after: 7,
        },
      ],
      solved: [
        { who: "chad", text: "Team, AI phase one is COMPLETE. Learnings: many." },
        { who: "botty", text: "I am once more the most intelligent system in the building. 🤖" },
        {
          who: "marvin",
          text: "One intern agent logged “waiting for somebody to say what to do” and I felt that.",
        },
      ],
      props: [
        {
          id: "td-org-chart",
          kind: "whiteboard",
          place: "nodes",
          where: "on wheels, in front of rack node-3",
          text: "10 MANAGERS\n   |\n24 SENIORS\n   |\n45 INTERNS\n   |\n   ?",
          picture:
            "An organisation chart of small robots. All arrows point upwards. At the bottom, a single slice of bread, untouched.",
        },
        {
          id: "td-reserved",
          kind: "sign",
          place: "nodes",
          where: "on every free seat of the racks",
          text: "RESERVED\n(for an agent)",
          inspect: "There is a towel under it.",
        },
      ],
    },
    {
      id: "happy-toast-day",
      clock: "07:35",
      title: "Happy Happy Happy Toast Day",
      place: "platform",
      alert: "CRITICAL rabbitmq: queue `mails` is growing, customer mails are late",
      fault: [
        {
          apply: cronJob(
            "console",
            "toast-day-greetings",
            "* * * * *",
            { campaign: "toast-day" },
            "docker.io/marvinkern/greetings:works-on-my-machine",
            [
              { name: "QUEUE_HOST", value: "rabbitmq.platform" },
              {
                name: "QUEUE_PASSWORD",
                valueFrom: { secretKeyRef: { name: "console-secrets", key: "QUEUE_PASSWORD" } },
              },
            ],
            { note: "One warm greeting for every customer! Every minute, so nobody is left out!" },
          ),
        },
      ],
      settle: 150,
      symptoms: [
        { log: "console/deployment/mailer", matches: "toast-day-greeting" },
        { that: "console/cronjob/toast-day-greetings", path: "status.active[1].name" },
      ],
      goal: [
        { log: "console/deployment/mailer", never: "toast-day-greeting" },
        { log: "console/deployment/mailer", matches: "toast-ready" },
      ],
      solution: [
        { say: "queue-please" },
        "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers",
        "kubectl logs -n console deployment/mailer --tail=20",
        "kubectl get cronjobs,jobs -n console",
        `kubectl patch cronjob toast-day-greetings -n console -p '{"spec":{"suspend":true}}'`,
        "kubectl delete jobs -l campaign=toast-day -n console",
        "kubectl scale deployment mailer -n console --replicas=5",
        "sleep 60",
        "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers",
        "sleep 60",
        "kubectl scale deployment mailer -n console --replicas=1",
      ],
      alternatives: [
        [
          { say: "queue-please" },
          "kubectl delete cronjob toast-day-greetings -n console",
          "sleep 5",
          "kubectl exec -n platform rabbitmq-0 -- rabbitmqctl purge_queue mails",
        ],
      ],
      teaches: ["cronjobs", "jobs", "rabbitmqctl", "scale", "patch"],
      pages: ["w-overlap"],
      hints: [
        "The mailer is healthy and works as fast as it can. Read what it sends. Who writes all that?",
        "A job that starts every minute and runs for ten soon has company. Stop the next ones, then those that run, then take care of the queue.",
        `\`kubectl patch cronjob toast-day-greetings -n console -p '{"spec":{"suspend":true}}'\`, \`kubectl delete jobs -l campaign=toast-day -n console\`, then more mailers for a while.`,
      ],
      access: [{ role: "edit", namespace: "platform" }],
      talks: [
        {
          id: "priya-queue",
          with: "priya",
          options: [
            {
              id: "queue-please",
              say: "Priya, may I get into the queue? Mails are piling up.",
              reply: [
                "edit in platform, done",
                "you can purge it. then you also purge the mails that somebody wanted. your call",
                "slide 74. there is a slide about focus",
              ],
              grants: [{ role: "edit", namespace: "platform" }],
            },
          ],
        },
        {
          id: "gertrud-mail",
          with: "gertrud",
          opens:
            "Dear young person, I have received 214 greetings. I have printed them, as one does. I am now out of paper, and I have answered the first thirty. Regards, Gertrud",
          options: [
            {
              id: "gertrud-sorry",
              say: "Dear Gertrud, please do not answer the others. It was a machine. I am sorry.",
              reply: [
                "Dear young person, I suspected as much around number four. It was still nice to be remembered. Regards, Gertrud",
              ],
            },
          ],
        },
      ],
      chatter: [
        { who: "dana", text: "PEOPLE ARE UNSUBSCRIBING FROM BREAD." },
        { who: "marvin", text: "The open rate is AMAZING", after: 7 },
        {
          who: "botty",
          text: "You have 4,117 new messages! All of them are from us. 👍",
          after: 7,
        },
        {
          who: "priya",
          text: "did we not have exactly this with the reminders? same yaml, new balloons",
          after: 7,
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "I learned: a minute is much shorter than it feels when you are writing the greeting!",
        },
        {
          who: "gertrud",
          text: "Dear young person, it is quiet now. I will keep the nicest one. Regards, Gertrud",
        },
        { who: "dana", text: "Real mails are going out. Somebody's toast was ready yesterday." },
      ],
      props: [
        {
          id: "td-greetings",
          kind: "letter",
          place: "platform",
          where: "in a drift at the end of the conveyor",
          text: "HAPPY TOAST DAY!\n(greeting 214 of today)\nYou receive this mail because you once\nlooked at a toaster.",
          inspect: "It goes down for at least a metre. All of them are personal.",
        },
        {
          id: "td-five-stars",
          kind: "postit",
          place: "platform",
          where: "on the conveyor's control panel",
          text: "every minute, so that nobody\nfeels forgotten!! 💛\n- Marvin",
        },
      ],
    },
    {
      id: "no-seat",
      clock: "07:49",
      title: "Nobody Says No",
      place: "controlplane",
      alert: "CRITICAL: pods Pending for 5 minutes. No events. No reason. No manners.",
      fault: [
        {
          host: CONTROL,
          file: `${MANIFESTS}/kube-scheduler.yaml`,
          replace: ["- --leader-elect=true", "- --leader-elect=true\n    - --be-quick=please"],
        },
        { wait: 30 },
        { delete: "loaf-megacorp/pod/toast-engine-5" },
      ],
      symptoms: [
        { that: "loaf-megacorp/pod/toast-engine-5", path: "status.phase", is: "Pending" },
        {
          that: "kube-system/pod/kube-scheduler-control-1",
          path: "status.containerStatuses[0].ready",
          is: false,
        },
      ],
      goal: [
        { that: "loaf-megacorp/pod/toast-engine-5", path: "status.phase", is: "Running" },
        {
          that: "kube-system/pod/kube-scheduler-control-1",
          path: "status.containerStatuses[0].ready",
          is: true,
        },
      ],
      solution: [
        "kubectl describe pod toast-engine-5 -n loaf-megacorp",
        "kubectl get pods -n kube-system",
        "kubectl logs -n kube-system kube-scheduler-control-1",
        { say: "machine-room" },
        { at: "node", type: "crictl ps -a" },
        { at: "node", type: `grep -n be-quick ${MANIFESTS}/kube-scheduler.yaml` },
        { at: "node", type: `sed -i '/be-quick/d' ${MANIFESTS}/kube-scheduler.yaml` },
      ],
      teaches: ["static-pods", "crictl", "logs"],
      pages: ["w-static", "w-crictl"],
      hints: [
        "“Insufficient cpu” is an answer. Silence is not. Who gives the answers when a pod looks for a seat?",
        "`kubectl get pods -n kube-system`. The scheduler is a pod too, but no Deployment made it: its file lies on the machine.",
        `At the terminal in the control plane: remove the line with \`--be-quick\` from \`${MANIFESTS}/kube-scheduler.yaml\`. The kubelet does the rest.`,
      ],
      talks: [
        {
          id: "bob-machine",
          with: "bob",
          options: [
            {
              id: "machine-room",
              say: "Bob, I have to change a file on control-1.",
              reply: [
                "On the machine. With hands.",
                "*sigh*",
                "The badge is in the drawer under the badge policy. Take off your shoes. No, there is no reason. It just feels right.",
              ],
              grants: [{ role: "view", namespace: "kube-system" }],
            },
          ],
        },
      ],
      chatter: [
        { who: "marvin", text: "I asked the scheduler to be quick! I even said please!" },
        {
          who: "botty",
          text: "No events were found. That is good news! No events means no problems. 👍",
          after: 8,
        },
        {
          who: "olaf",
          text: "07:51. A pod asked me for a seat. I am the porter. I offered it mine.",
          after: 8,
        },
        {
          who: "rye",
          text: "No event. No witness. No reason given. I have been married like that.",
          after: 8,
        },
      ],
      solved: [
        { who: "priya", text: "no event is also an event" },
        { who: "marvin", text: "I learned: it accepts flags, not feelings." },
      ],
      props: [
        {
          id: "td-please",
          kind: "postit",
          place: "controlplane",
          where: "on the scheduler's cabinet",
          text: "dear scheduler,\nplease be quick tomorrow!\nit's important to me. - Marvin",
        },
      ],
    },
    {
      id: "one-toast-one-object",
      clock: "08:00",
      title: "One Toast, One Object",
      place: "controlplane",
      alert: "CRITICAL etcd: NOSPACE. The cluster can still read. It has stopped writing.",
      fault: [
        {
          apply: {
            apiVersion: "apiextensions.k8s.io/v1",
            kind: "CustomResourceDefinition",
            metadata: { name: "toasts.marvin.example" },
            spec: {
              group: "marvin.example",
              scope: "Namespaced",
              names: { plural: "toasts", singular: "toast", kind: "Toast" },
              versions: [
                {
                  name: "v1",
                  served: true,
                  storage: true,
                  schema: {
                    openAPIV3Schema: {
                      type: "object",
                      "x-kubernetes-preserve-unknown-fields": true,
                    },
                  },
                },
              ],
            },
          },
        },
        {
          apply: {
            apiVersion: `${RBAC}/v1`,
            kind: "Role",
            metadata: { name: "toast-lover", namespace: "console" },
            rules: [{ apiGroups: ["marvin.example"], resources: ["toasts"], verbs: ["*"] }],
          },
        },
        {
          apply: {
            apiVersion: `${RBAC}/v1`,
            kind: "RoleBinding",
            metadata: { name: "toast-is-for-everyone", namespace: "console" },
            roleRef: { apiGroup: RBAC, kind: "Role", name: "toast-lover" },
            subjects: ["system:authenticated", "system:serviceaccounts"].map((name) => ({
              apiGroup: RBAC,
              kind: "Group",
              name,
            })),
          },
        },
        {
          host: CONTROL,
          file: `${MANIFESTS}/etcd.yaml`,
          replace: [
            "- --name=control-1",
            "- --name=control-1\n    - --quota-backend-bytes=8000000",
          ],
        },
        { wait: 30 },
        {
          apply: {
            apiVersion: "apps/v1",
            kind: "Deployment",
            metadata: { name: "toast-tracker", namespace: "console" },
            spec: {
              replicas: 1,
              selector: { matchLabels: { app: "toast-tracker" } },
              template: {
                metadata: { labels: { app: "toast-tracker" } },
                spec: {
                  containers: [{ name: "tracker", image: "docker.io/marvinkern/toast-tracker:v1" }],
                },
              },
            },
          },
        },
        { wait: 120 },
      ],
      symptoms: [
        { run: inEtcd("alarm list"), prints: "NOSPACE" },
        { that: "console/deployment/toast-tracker", path: "status.readyReplicas", atLeast: 1 },
      ],
      goal: [
        {
          run: "kubectl get pods -n console -l app=toast-tracker 2>&1",
          prints: "No resources found",
        },
        { run: inEtcd("endpoint health"), prints: "is healthy" },
      ],
      solution: [
        "kubectl scale deployment mailer -n console --replicas=2 || true",
        { at: "node", type: "etcdctl endpoint status -w table" },
        { at: "node", type: "etcdctl alarm list" },
        "kubectl delete deployment toast-tracker -n console",
        "kubectl delete toasts --all -n console",
        {
          at: "node",
          type: `rev=$(etcdctl endpoint status -w json | jq -r '.[0].Status.header.revision')`,
        },
        { at: "node", type: "etcdctl compact $rev" },
        { at: "node", type: "etcdctl defrag" },
        { at: "node", type: "etcdctl alarm disarm" },
      ],
      alternatives: [
        // More room instead of less toast; the tracker has to go all the same.
        [
          "kubectl delete deployment toast-tracker -n console",
          { at: "node", type: `sed -i '/quota-backend-bytes/d' ${MANIFESTS}/etcd.yaml` },
          { wait: 60 },
          { at: "node", type: "etcdctl alarm disarm" },
        ],
      ],
      teaches: ["etcd", "crd"],
      pages: ["w-etcd-full"],
      hints: [
        "Reading works, writing does not, and the message names somebody who usually stays silent: etcd.",
        "Stop whoever writes, delete what was written, then compact, defrag and disarm, in this order. The page in the control plane has the commands.",
        "Delete Deployment `toast-tracker` and all `toasts` in `console`. On control-1: `etcdctl compact <revision>`, `etcdctl defrag`, `etcdctl alarm disarm`.",
      ],
      chatter: [
        {
          who: "chad",
          text: "IT'S EIGHT O'CLOCK!!! 🍞🍞🍞 THE WORLD IS TOASTING!!!",
          via: "speaker",
        },
        {
          who: "marvin",
          text: "Every slice on Earth gets its own Kubernetes object! With labels! `browning: medium`!",
          after: 6,
        },
        {
          who: "ute",
          text: "I gave the holy machine a budget last night. 8 megabytes. My first computer had four, and it did the whole payroll.",
          after: 8,
        },
        { who: "priya", text: "I am leaving the meeting", after: 10 },
        { who: "dana", text: "PRIYA HAS LEFT A MEETING. HOW BAD IS IT.", after: 4 },
      ],
      solved: [
        {
          who: "priya",
          text: "a database is for toast. etcd is for the two hundred things that must never be lost",
        },
        { who: "marvin", text: "I learned: just because it fits in YAML… 😔" },
      ],
      props: [
        {
          id: "td-toast-yaml",
          kind: "poster",
          place: "controlplane",
          where: "on the glass in front of the holy machine",
          text: "kind: Toast\nmetadata:\n  name: toast-0004117\nspec:\n  side: A",
          picture: "A birth certificate with a ribbon and a gold seal, issued to a slice of toast.",
        },
      ],
    },
    {
      id: "secret-port",
      clock: "08:10",
      title: "The Secret Port",
      place: "controlplane",
      alert: "kubectl: The connection to the server api.hyperloaf.example:6443 was refused",
      fault: [
        {
          host: CONTROL,
          file: `${MANIFESTS}/etcd.yaml`,
          replace: ["127.0.0.1:2379", "127.0.0.1:2397"],
        },
        { wait: 60 },
      ],
      symptoms: [{ run: "kubectl get --raw=/readyz 2>&1", prints: "refused" }],
      goal: [{ run: "kubectl get --raw=/readyz", prints: "ok" }],
      solution: [
        "kubectl get nodes || true",
        { at: "node", type: "crictl ps -a" },
        {
          at: "node",
          type: `crictl logs --tail=5 $(crictl ps -a | grep kube-apiserver | head -1 | cut -c1-13)`,
        },
        { at: "node", type: `grep -n 2397 ${MANIFESTS}/etcd.yaml` },
        {
          at: "node",
          type: `sed -i 's/127.0.0.1:2397/127.0.0.1:2379/' ${MANIFESTS}/etcd.yaml`,
        },
        { wait: 60 },
        "kubectl get nodes",
      ],
      alternatives: [
        [
          {
            at: "node",
            type: `sed -i 's/127.0.0.1:2379/127.0.0.1:2397/' ${MANIFESTS}/kube-apiserver.yaml`,
          },
        ],
      ],
      teaches: ["crictl", "static-pods"],
      pages: ["w-crictl", "w-refused"],
      hints: [
        "kubectl is only a messenger, and nobody opens the door. You need a tool that asks the machine, not the cluster.",
        "On control-1: `crictl ps -a`, then the logs of the API server. It says which port it knocks on. Then see where etcd listens.",
        `\`sed -i 's/127.0.0.1:2397/127.0.0.1:2379/' ${MANIFESTS}/etcd.yaml\`, then wait a minute. A real one.`,
      ],
      chatter: [
        {
          who: "marvin",
          text: "Bob did it with 8081, so I moved etcd to a SECRET port, too! Nobody will guess it!",
        },
        {
          who: "bob",
          text: "*sigh* I did do it with 8081. It took the console down. That was the part to learn from.",
          after: 6,
        },
        { who: "botty", text: "I cannot reach the cluster. I feel lighter. 👍", after: 8 },
        { who: "ute", text: "Is this the moment at which it costs nothing?", after: 8 },
      ],
      solved: [
        {
          who: "bob",
          text: "A secret that breaks everything when it is kept is not a secret. It is a trap. I had to learn it, too. On a Thursday.",
          after: 4,
        },
        {
          who: "bob",
          text: "*sigh* But you thought of security. That is one of us more than yesterday.",
        },
      ],
      props: [
        {
          id: "td-secret-port",
          kind: "postit",
          place: "controlplane",
          where: "on the back of the etcd cabinet",
          text: "NEW SECRET PORT: 2397\ndo not tell anyone\n(TODO: tell the API server?)",
        },
      ],
    },
    {
      id: "the-toastmaster",
      clock: "08:18",
      title: "The Toastmaster",
      place: "legacy",
      alert: "INFO: no problems found. INFO: nothing found. INFO: nothing.",
      fault: [{ host: CONTROL, file: "/var/lib/etcd/member/snap/db", remove: true }, { wait: 60 }],
      symptoms: [{ gone: "namespace/console" }, { gone: "namespace/loaf-grandma" }],
      goal: [
        { exists: "namespace/console" },
        { reach: "http://grandma.hyperloaf.example/", status: 200, body: "golden" },
      ],
      solution: [
        "kubectl get namespaces || true",
        {
          at: "node",
          type: "kubectl get namespaces --kubeconfig /etc/kubernetes/super-admin.conf",
        },
        { at: "legacy", type: "cat README.txt" },
        { at: "legacy", type: "ls -l /srv/tape" },
        { at: "legacy", type: "scp /srv/tape/etcd-0300.db control-1:/tmp/etcd-0300.db" },
        { at: "node", type: `mv ${MANIFESTS}/etcd.yaml ${MANIFESTS}/kube-apiserver.yaml /tmp/` },
        { at: "node", type: "rm -rf /var/lib/etcd" },
        {
          at: "node",
          type: "etcdutl snapshot restore /tmp/etcd-0300.db --data-dir /var/lib/etcd --bump-revision 1000000000 --mark-compacted",
        },
        { at: "node", type: `mv /tmp/etcd.yaml /tmp/kube-apiserver.yaml ${MANIFESTS}/` },
        { wait: 90 },
        "kubectl get namespaces",
      ],
      teaches: ["etcd", "backup-restore"],
      pages: ["w-restore", "w-super-admin"],
      hints: [
        "The cluster is not broken. It is new. What you need now is yesterday, and there is one room in which it is always yesterday.",
        "Go to `legacy`. Touch it. Read `README.txt`, then look at `/srv/tape`. It has done one thing every night for 1,987 nights.",
        "Copy `/srv/tape/etcd-0300.db` to control-1, move the two manifests away, `etcdutl snapshot restore … --data-dir /var/lib/etcd`, move them back. The page next to the tape has every line.",
      ],
      talks: [
        {
          id: "bob-legacy",
          with: "bob",
          options: [
            {
              id: "legacy-door",
              say: "Bob, does the toastmaster-2000 have a badge log?",
              reply: [
                "Nobody goes in there. There is a sign.",
                "...",
                "One badge. Every night, 02:55 to 03:10. Since 2021.",
                "We deactivated the account. Nobody deactivated the badge.",
                "*sigh* It is on my list now. It is at the very bottom. It may stay there for years.",
              ],
              delay: 8,
            },
          ],
        },
      ],
      chatter: [
        { who: "marvin", text: "etcd was full, so I made some room 🙂", after: 2 },
        { who: "marvin", text: "I made a lot of room", after: 6 },
        { who: "priya", text: "nobody type anything", after: 4 },
        {
          who: "dana",
          text: "all customers are gone. not angry. gone. there is no list of them. it is so quiet here",
          after: 9,
        },
        {
          who: "botty",
          text: "0 pods, 0 errors, 0 complaints. My best morning ever. 👍",
          after: 8,
        },
        { who: "chad", text: "Is the silence on purpose? Very bold. Very minimal.", after: 8 },
        {
          who: "rye",
          text: "The victim: everything. The suspects: gone as well. The perfect crime. I cannot even send an invoice.",
          after: 8,
        },
        {
          who: "olaf",
          text: "08:24. The visitors' book is on paper. Everybody is still in it.",
          after: 8,
        },
      ],
      solved: [
        {
          who: "dana",
          text: "THEY ARE BACK. ALL OF THEM. EVEN THE LAWYERS. I MISSED THE LAWYERS.",
        },
        {
          who: "priya",
          text: "1,987 nights. nobody asked it to stop and nobody said thank you",
          after: 5,
        },
        { who: "marvin", text: "I am going to stand in that room for a minute.", after: 5 },
        {
          who: "ute",
          text: "What does the toastmaster cost per month? No. Do not tell me. Leave it on.",
          after: 5,
        },
        {
          who: "olaf",
          text: "Every night, 02:55. A person with a thermos. I always wrote it down. Nobody ever asked me.",
          after: 5,
        },
      ],
      props: [
        {
          id: "td-tape",
          kind: "thing",
          place: "legacy",
          where: "in the open slot of the toastmaster-2000",
          inspect: "A tape. The label says “thu”. It is Friday. The tape is still warm.",
        },
        {
          id: "td-tape-note",
          kind: "postit",
          place: "legacy",
          where: "inside the tape drawer",
          text: "in case of everything: take the newest one.\nit works. i try it on sundays. - w.",
        },
        {
          id: "td-second-chair",
          kind: "thing",
          place: "legacy",
          where: "behind the toastmaster-2000",
          inspect: "A folding chair, a blanket and a thermos. The coffee is from tonight.",
        },
      ],
    },
    {
      id: "deja-toast",
      clock: "08:40",
      title: "Déjà Toast",
      place: "customers",
      alert: "WARNING loaf-megacorp: 3 engines. Again. Or still. What time is it?",
      fault: [
        // The tape may be older than what this day has added to the cluster.
        LOAF_BAKER,
        DONUT_ORDER,
        { patch: OPERATOR, merge: { spec: { replicas: 0 } } },
        { wait: 5 },
        {
          patch: "loaf/loaf-megacorp",
          merge: { spec: { engines: 3, plan: "baguette" }, status: { ready: "3/3" } },
        },
        { patch: ENGINES, merge: { spec: { replicas: 3 } } },
      ],
      symptoms: [
        { that: OPERATOR, path: "status.readyReplicas", atMost: 0 },
        { that: "loaf/loaf-megacorp", path: "spec.engines", is: 3 },
        { that: ENGINES, path: "status.readyReplicas", atMost: 3 },
      ],
      goal: [
        { that: OPERATOR, path: "status.readyReplicas", atLeast: 1 },
        { that: "loaf/loaf-megacorp", path: "spec.engines", atLeast: 6 },
        { that: ENGINES, path: "status.readyReplicas", atLeast: 6 },
      ],
      solution: [
        "kubectl get loaves",
        "kubectl get deployment loaf-operator -n loaf-system",
        { say: "deja-keys" },
        "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
        // Its webhook answers for the Loafs: nobody changes one while it is not there.
        { wait: 30 },
        `kubectl patch loaf loaf-megacorp --type merge -p '{"spec":{"engines":6,"plan":"baguette-royale"}}'`,
      ],
      alternatives: [
        [
          { say: "deja-keys" },
          "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
          { wait: 30 },
          {
            type: "kubectl edit loaf loaf-megacorp",
            replace: [["engines: 3", "engines: 6"]],
          },
        ],
      ],
      teaches: ["operator", "crd", "patch"],
      pages: ["w-time-travel"],
      hints: [
        "You have restored 03:00. At 03:00 one of Marvin's improvements was already there, and one of Chad's sales was not.",
        "You know the first command by heart. For the second: the order is in the Loaf, not in the StatefulSet.",
        `\`kubectl scale deployment loaf-operator -n loaf-system --replicas=1\` and \`kubectl patch loaf loaf-megacorp --type merge -p '{"spec":{"engines":6}}'\`.`,
      ],
      access: [{ role: "edit", namespace: "loaf-system" }, { role: "loaf-baker" }],
      talks: [
        {
          id: "bob-deja",
          with: "bob",
          options: [
            {
              id: "deja-keys",
              say: "Bob, I need loaf-system again. The restore has forgotten that you gave it to me. And the right to change a Loaf.",
              reply: [
                "I remember giving it. The cluster does not. So one of us is wrong, and it is not me.",
                "*sigh, restored from backup*",
                "Both. You know the way.",
              ],
              grants: [{ role: "edit", namespace: "loaf-system" }, { role: "loaf-baker" }],
            },
          ],
        },
      ],
      chatter: [
        { who: "dana", text: "MEGACORP ASKS WHY IT IS THREE O'CLOCK." },
        { who: "marvin", text: "I know this one! I KNOW THIS ONE! Is it me??", after: 6 },
        {
          who: "chad",
          text: "Sold MegaCorp the Baguette Royale at the gate!! (Resending, it said not delivered)",
          after: 8,
        },
        {
          who: "ute",
          text: "I approved this. I have a printout. It was in my hand when the cluster forgot it.",
          after: 8,
        },
      ],
      solved: [
        { who: "marvin", text: "That took you two lines. This morning it took you an hour." },
        { who: "priya", text: "that is what experience is: the same outage, faster" },
        {
          who: "gertrud",
          text: "Dear young person, my toast was golden at 8:41. I had the good butter ready. It was worth it. Regards, Gertrud",
          after: 6,
        },
        { who: "chad", text: "Landed! How was it? Did everything toast?", after: 8 },
        { who: "dana", text: "yes. everything toasted.", after: 5 },
        {
          who: "rye",
          text: "I solved this case at 07:15. I forgot to say so. It will be on the bill, twice.",
          after: 5,
        },
      ],
      props: [
        {
          id: "td-clock",
          kind: "thing",
          place: "customers",
          where: "above the suites' corridor",
          inspect: "Three clocks: New York, Orbit, Backup. The third says 03:00.",
        },
      ],
    },
    {
      id: "the-last-donut",
      clock: "09:02",
      title: "The Last Donut",
      place: "legacy",
      alert: "INFO kitchen: donuts 0 of 12 ready, for 13 months",
      fault: [
        {
          patch: "legacy/cronjob/donut-order",
          merge: { metadata: { annotations: { status: "waiting for tomorrow" } } },
        },
      ],
      settle: 5,
      symptoms: [{ that: "legacy/cronjob/donut-order", path: "spec.schedule", is: "0 9 31 2 *" }],
      goal: [
        { that: "legacy/cronjob/donut-order", path: "spec.schedule", not: "0 9 31 2 *" },
        {
          run: "kubectl logs -n legacy -l app=donut-order --tail=20",
          prints: "order accepted: 12 donuts",
        },
      ],
      solution: [
        "kubectl get cronjobs -n legacy",
        "kubectl describe cronjob donut-order -n legacy",
        { say: "donut-access" },
        `kubectl patch cronjob donut-order -n legacy -p '{"spec":{"schedule":"0 9 * * 5"}}'`,
        "kubectl create job donuts-now --from=cronjob/donut-order -n legacy",
        "sleep 15",
        "kubectl logs -n legacy -l app=donut-order",
      ],
      alternatives: [
        [
          { say: "donut-access" },
          {
            type: "kubectl edit cronjob donut-order -n legacy",
            replace: [["0 9 31 2 *", '"* * * * *"']],
          },
        ],
      ],
      teaches: ["cronjobs", "jobs"],
      pages: ["w-cron"],
      hints: [
        "Nobody lied. New donuts were ordered for tomorrow. In which month was tomorrow?",
        "`kubectl get cronjobs -n legacy`: minute, hour, day, month, weekday. Read the third and the fourth aloud.",
        `Give it a day that exists: \`kubectl patch cronjob donut-order -n legacy -p '{"spec":{"schedule":"0 9 * * 5"}}'\`. For today: \`kubectl create job donuts-now --from=cronjob/donut-order -n legacy\`.`,
      ],
      access: [{ role: "edit", namespace: "legacy" }],
      talks: [
        {
          id: "bob-donut",
          with: "bob",
          options: [
            {
              id: "donut-access",
              say: "Bob, I need edit in legacy. It is about the donut.",
              reply: [
                "Nobody has ever had edit in legacy.",
                "...",
                "About THE donut?",
                "Granted. No sigh. Go.",
              ],
              delay: 6,
              grants: [{ role: "edit", namespace: "legacy" }],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "marvin",
          text: "The note in the kitchen says M. but it wasn't me! I started ten months later!",
        },
        { who: "priya", text: "take it off the box. turn it round", after: 8 },
        { who: "marvin", text: "…W.", after: 6 },
      ],
      solved: [
        {
          who: "dana",
          text: "THERE IS A PERSON AT THE DOOR WITH TWELVE DONUTS. I AM NOT SCARED. I AM HAPPY. IT LOOKS THE SAME.",
          via: "speaker",
        },
        {
          who: "bob",
          text: "The 31st of February. For thirteen months I suspected all of you.",
          after: 5,
        },
        { who: "ute", text: "€18.40. I will not be asking any questions.", after: 5 },
        {
          who: "olaf",
          text: "09:04. Donuts, twelve. In. 09:05. Donuts, eleven. I do not say what I think.",
          after: 5,
        },
      ],
      props: [
        {
          id: "td-donut-note",
          kind: "postit",
          place: "kitchen",
          where: "on the empty donut box, upside down",
          text: "Ate the last donut, sorry.\nWill bring new ones tomorrow!\n- W.",
          inspect:
            "The same note, stuck back so that the signature stands on its feet. It was never an M.",
        },
      ],
    },
  ],
  ending: [
    {
      who: "chad",
      text: "8.1 billion slices!! Zero downtime!! I told the press it was effortless.",
      via: "speaker",
    },
    { who: "priya", text: "do not correct him. it is his turn to be happy", after: 5 },
    {
      who: "marvin",
      text: "I have written down everything I learned today. It is eleven pages. Page one says “leave the operator on”. 🚀",
      after: 5,
    },
    {
      who: "ute",
      text: "I have cancelled the disposal of the toastmaster-2000. It is now an asset.",
      after: 5,
    },
    { who: "bob", text: "Days since the last incident: 0. Hours: 1. *sigh* A good one.", after: 5 },
    {
      who: "gertrud",
      text: "Dear young person, please tell the one who comes at night that the light in that room is bad for the eyes. I have knitted something for the chair. Regards, Gertrud",
      after: 6,
    },
    {
      who: "botty",
      text: "I have finished my analysis of today. All ten incidents were DNS. Here is your certificate. 🏅",
      after: 6,
    },
    {
      who: "rye",
      text: "My final report. Page one: “It was the new one.” Page two: “Who fixed it.” I always read the pages separately.",
      after: 5,
    },
    {
      who: "helga",
      text: "The badge printer has just started by itself, dear. It no longer says VISITOR. It says ENGINEER / BAKER. I think it means both. 🌷",
      after: 6,
    },
    {
      who: "helga",
      text: "And somebody has slipped a sheet under my door. It is Kevin's onboarding checklist. Version 2.",
      after: 6,
    },
    {
      who: "kevin",
      text: "commit 1987: “you fixed the schedule. thanks. sorry about february. add point 10: stay. – w.”",
      after: 8,
    },
  ],
  postmortem: {
    cause: "Preparation.",
    impact:
      "One hour and forty minutes, 40,013 toasters, 214 greetings to one address, and for eleven minutes the whole company did not exist.",
    luck: "A machine that nobody understood did its one job every night, and somebody who no longer works here kept changing the tape.",
    actions: [
      "Leave the operator on",
      "Restore a backup once a month, on purpose, by daylight",
      "Quotas for every namespace, also for the CEO's",
      "Find out who owns the toastmaster-2000, then say thank you",
      "Do not deactivate the badge",
      "No donuts on dates that do not exist",
    ],
  },
  props: [
    {
      id: "td-sticker",
      kind: "sticker",
      place: "legacy",
      where: "on the side of the toastmaster-2000, freshly stuck on, a little crooked",
      text: "INSPECTED ✓",
      inspect:
        "Somebody has picked it up from the floor and put it on after all. The machine hums a little lower.",
    },
    {
      id: "td-chairs",
      kind: "thing",
      place: "warroom",
      where: "in a row along the wall",
      inspect:
        "Eleven folding chairs, reserved. On a twelfth, further back, lies a cushion: “Gertrud, in case I come.”",
    },
    {
      id: "td-checklist",
      kind: "letter",
      place: "desk",
      where: "pinned over the desk",
      text: "ONBOARDING\n1. ✓  2. ✓  3. ✓\n4. ✓  5. ✓  6. ✓\n7. ✓  8. ✓  9. ✓\n10.",
      inspect: "Nobody knows what comes after ten. There is only a full stop, and a lot of room.",
    },

    {
      id: "td-banner",
      kind: "sign",
      place: "lobby",
      where: "across the whole hall, from wall to wall",
      text: "HAPPY TOAST DAY!\n\n(sponsored by the toaster)",
      picture:
        "A paper banner with bunting made of small triangular toasts. One end has come loose.",
    },
    {
      id: "td-butter",
      kind: "food",
      place: "customers",
      where: "on the table in Gertrud's parlour",
      inspect:
        "The good butter. It has been outside since six so that it is soft at eight sharp. No pressure.",
    },
    {
      id: "td-shirt",
      kind: "thing",
      place: "warroom",
      where: "over the back of the first chair",
      inspect: "A T-shirt: “I SURVIVED TOAST DAY”. Printed last week. Brave.",
    },
    {
      id: "td-press",
      kind: "letter",
      place: "warroom",
      where: "in the middle of the table",
      text: "PRESS RELEASE (final)\nToast Day was an effortless success.\nEMBARGO: until we know.",
    },
  ],
};
