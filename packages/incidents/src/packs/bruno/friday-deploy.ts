/** Incident 2. A release pipeline that takes every repair as permission to go on. */
import type { Change, Incident, Page } from "../../format";
import { FRIDAY_APPS } from "./friday-apps";

const backend = "console/deployment/console-backend";
const frontend = "console/deployment/console-frontend";
const billing = "console/deployment/billing-worker";
const mailer = "console/deployment/mailer";
const train = "argocd/deployment/release-train";
const image = "spec.template.spec.containers[0].image";
const theme = "https://console.hyperloaf.example/api/theme";

const departs = (step: number): Change[] => [
  { exec: train, command: ["train", "step", String(step)] },
];

const RBAC = "rbac.authorization.k8s.io";
const rights = (namespace: string): Change => ({
  apply: {
    apiVersion: `${RBAC}/v1`,
    kind: "RoleBinding",
    metadata: { name: "release-train", namespace },
    roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: "edit" },
    subjects: [{ kind: "ServiceAccount", name: "release-train", namespace: "argocd" }],
  },
});

const SETUP: readonly Change[] = [
  {
    apply: {
      apiVersion: "v1",
      kind: "ServiceAccount",
      metadata: { name: "release-train", namespace: "argocd" },
    },
  },
  {
    apply: {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: {
        name: "release-train",
        namespace: "argocd",
        annotations: { note: "goes on by itself when everything is green. sorry. - w." },
      },
      data: { repeat: "false" },
    },
  },
  rights("argocd"),
  rights("console"),
  {
    apply: {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: {
        name: "release-train",
        namespace: "argocd",
        labels: { app: "release-train", owner: "kevin", brakes: "none" },
      },
      spec: {
        replicas: 1,
        selector: { matchLabels: { app: "release-train" } },
        template: {
          metadata: { labels: { app: "release-train" } },
          spec: {
            serviceAccountName: "release-train",
            containers: [
              {
                name: "train",
                image: "docker.io/hyperloaf/release-train:2.1.0",
                resources: { requests: { cpu: "10m", memory: "32Mi" }, limits: { memory: "64Mi" } },
                volumeMounts: [{ name: "train", mountPath: "/etc/train" }],
              },
            ],
            volumes: [{ name: "train", configMap: { name: "release-train" } }],
          },
        },
      },
    },
  },
];

const BOOK = "The Friday Deployer's Prayer Book";

export const FRIDAY_PAGES: readonly Page[] = [
  {
    id: "friday-rollout",
    book: BOOK,
    title: "Psalm of the Rollout",
    tier: 2,
    place: "console",
    skills: ["rollout"],
    text: "A Deployment changes its pods a few at a time. `kubectl rollout status deployment/console-frontend -n console` tells you how far it is, and waits. If it waits longer than your coffee stays warm, press Ctrl-C and look at the pods: `kubectl get pods -n console`.\n\nWhen the new pods do not come up, the old ones stay. That is not luck, that is the design, and it is the kindest thing a computer has ever done for you.\n\nGo back with `kubectl rollout undo deployment/console-frontend -n console`. See where you could go back to with `kubectl rollout history deployment/console-frontend -n console`. Every revision is a small monument to somebody's confidence.",
  },
  {
    id: "friday-image",
    book: BOOK,
    title: "On Names and Tags",
    tier: 2,
    place: "console",
    skills: ["set-image"],
    text: "**ImagePullBackOff** means that the registry does not have what you asked for. It is nearly never the registry. `kubectl describe pod` shows the full name of the image in the events at the end. Read the tag aloud, slowly, letter by letter, preferably to somebody who was not there when it was typed.\n\nSet another one with\n\n`kubectl set image deployment/console-frontend console-frontend=registry.hyperloaf.example/hyperloaf/console-frontend:5.13.0 -n console`\n\nThe word before the `=` is the name of the **container**, not of the image. An asterisk there means all containers. Asterisks are how small mistakes become departments.",
  },
  {
    id: "friday-configmap",
    book: BOOK,
    title: "The Setting That Was Not Set",
    tier: 2,
    place: "console",
    skills: ["configmap", "edit"],
    text: '**CreateContainerConfigError**: the pod wants a value from a ConfigMap or a Secret that has no such key. `kubectl describe pod` names the key and the object. The container has never started, so there are no logs. Do not stare at the empty log. Everybody does.\n\n`kubectl get configmap console-config -n console -o yaml` shows what is there. `kubectl edit configmap console-config -n console` opens it in an editor: add a line `KEY: value` under `data`, with the same indentation as its neighbours. The waiting pod tries again after a few seconds.\n\nA value that looks like a number or like true needs quotes: `"16"`. YAML has opinions about everything, and most of them are wrong.',
  },
  {
    id: "friday-base64",
    book: BOOK,
    title: "The Line Break of Doom",
    tier: 2,
    place: "vault",
    skills: ["secret", "output-jsonpath"],
    text: "Read one value of a Secret in plain text:\n\n`kubectl get secret console-secrets -n console -o jsonpath='{.data.DB_PASSWORD}' | base64 -d`\n\n`echo` ends its line with an invisible line break. `echo secret | base64` therefore encodes a password of seven characters, the last of which nobody can see, type or forgive. Count them by adding `| wc -c` to the command above, then count on your fingers.\n\nEncode without the line break: `echo -n secret | base64`. Put the result into the Secret with `kubectl edit secret console-secrets -n console`. Pods read their environment only when they start, so follow up with `kubectl rollout restart deployment/console-backend -n console`.",
  },
  {
    id: "friday-probes",
    book: BOOK,
    title: "Are You Alive? Are You Alive? Are You Alive?",
    tier: 2,
    place: "nodes",
    skills: ["probes"],
    text: "The **readiness probe** asks: may I send you visitors? A no takes the pod out of the Service. The **liveness probe** asks: are you alive? After `failureThreshold` times no, the container is killed. The time it grants is about `periodSeconds` times `failureThreshold`.\n\nA program that starts slowly is therefore killed while it puts its shoes on. Again, and again. The events say `failed liveness probe, will be restarted`, the log just stops in the middle.\n\nDo not remove the probe. Give it patience with `kubectl edit deployment console-backend -n console`: `initialDelaySeconds: 60` inside `livenessProbe`, or a `startupProbe` with a high `failureThreshold`, which holds the other two back until the program is up.",
  },
  {
    id: "friday-resources",
    book: BOOK,
    title: "Thou Shalt Not Be Greedy, Nor Shalt Thou Starve",
    tier: 2,
    place: "nodes",
    skills: ["resources"],
    text: "A **request** is what the scheduler reserves. A **limit** is where the kernel stops being nice. Above the memory limit the container is **OOMKilled**, exit code 137, without a last word. The log ends in mid-sentence, so ask Kubernetes instead: `kubectl describe pod` shows it under `Last State`.\n\nSee what is allowed: `kubectl get deployment console-backend -n console -o jsonpath='{.spec.template.spec.containers[0].resources}'`. Change it: `kubectl set resources deployment console-backend -n console --requests=memory=256Mi --limits=memory=384Mi`.\n\nMind the unit. `Mi` is mebibytes. A small `m` is a thousandth, and 256 thousandths of one byte is not enough for anybody.",
  },
  {
    id: "friday-pause",
    book: BOOK,
    title: "Of Pausing, and Forgetting It",
    tier: 2,
    place: "lobby",
    skills: ["rollout"],
    text: "`kubectl rollout pause deployment/console-frontend -n console` stops a Deployment from acting on changes. You can then change five things and get one rollout instead of five. It is polite, and it says so to nobody.\n\nThat is the trouble: somebody pauses, somebody goes home, and the next person sets a new image, gets a friendly `image updated`, and sees nothing happen. No error, no event, no pod. Only `kubectl describe deployment console-frontend -n console` mentions it, under **Conditions**: `DeploymentPaused`.\n\n`kubectl rollout resume deployment/console-frontend -n console` lets it go. Everything that was changed meanwhile now happens at once, so take a breath first.",
  },
  {
    id: "friday-columns",
    book: BOOK,
    title: "Who Runs What",
    tier: 2,
    place: "platform",
    skills: ["output-jsonpath", "rollout"],
    text: "Names lie. A pod called `mailer` runs whatever image somebody gave it. Ask for the images of a whole namespace at once: `kubectl get deployments -n console -o wide`. Or only what you want to see:\n\n`kubectl get deployments -n console -o custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[0].image`\n\nIf the wrong program runs under the right name, the revision before was probably fine. `kubectl rollout undo deployment/mailer -n console` brings it back, one Deployment at a time. Look at one revision first with `kubectl rollout history deployment/mailer -n console --revision=1`.\n\nA pod that is *Running* is not a pod that is *right*. This is also true of meetings.",
  },
  {
    id: "friday-automation",
    book: BOOK,
    title: "When It Comes Back, Something Brings It",
    tier: 2,
    place: "operator",
    skills: ["scale"],
    text: "You fixed it. You saw it fixed. Now it is broken again, in exactly the same way. You are not tired, or not only: somewhere a program holds another opinion and has more patience than you.\n\nLook for it, not for the damage. `kubectl get deployments -A` lists everything that runs. `kubectl describe` on the victim shows annotations, which such programs like to leave behind like cat hair. Then read the log of the suspect: `kubectl logs -n argocd deployment/release-train`.\n\nStop it first, repair second: `kubectl scale deployment release-train -n argocd --replicas=0`. The other way round you are only taking part in its schedule.",
  },
];

const bottyGoes = (from: number) => ({
  who: "botty",
  text: `🎉 Step ${from} of 8 has recovered! I take that as a yes. Now departing: step ${from + 1}. Did this message help you? 👍 / 👍`,
  after: 5,
});

export const FRIDAY_DEPLOY: Incident = {
  number: 2,
  id: "friday-deploy",
  title: "It Is Only a Tiny Change",
  tagline: "Friday, 16:47. The pipeline is green. The person who started it is in a tent.",
  tier: 2,
  after: ["first-day"],
  briefing:
    'Friday, 16:47. Marvin has released Console 5.13, "Dark Toast", and left for a campsite with one bar of signal, on top of a picnic table. The release runs on the **release train**, a pipeline that Kevin built in 2020. It has eight steps and no brakes: whenever everything is healthy, it takes the next step. At six, Chad shows Dark Toast with 4,096 shades to MegaCorp and its eleven lawyers, so going back to the old backend is not an option. The train has just left the station. You are standing on the track with a laptop.',
  apps: FRIDAY_APPS,
  setup: SETUP,
  opening: [
    {
      who: "marvin",
      text: "Deployed! It is only ONE tiny change! Off to the campsite, see you Monday! 🚀⛺",
    },
    { who: "priya", text: "did he say deployed. what day is it. brb, slide 12", after: 4 },
    {
      who: "botty",
      text: "🚂 The release train has left the station! Step 1 of 8. To stop the train, please open a ticket. Tickets are read on Mondays.",
      after: 3,
    },
  ],
  problems: [
    {
      id: "friday-tiny-change",
      title: '"One tiny change"',
      place: "console",
      alert: "WARNING console-frontend: rollout does not finish, 1 pod cannot pull its image",
      fault: departs(1),
      symptoms: [{ that: frontend, path: "status.updatedReplicas", atMost: 1 }],
      goal: [
        { that: frontend, path: "status.unavailableReplicas", atMost: 0 },
        { that: frontend, path: "status.readyReplicas", atLeast: 2 },
        { that: frontend, path: "status.updatedReplicas", atLeast: 2 },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl describe pods -n console -l app=console-frontend | grep -i image",
        "kubectl set image deployment/console-frontend console-frontend=registry.hyperloaf.example/hyperloaf/console-frontend:5.13.0 -n console",
        "kubectl rollout status deployment/console-frontend -n console",
      ],
      alternatives: [["kubectl rollout undo deployment/console-frontend -n console"]],
      teaches: ["rollout", "set-image"],
      pages: ["friday-rollout", "friday-image"],
      hints: [
        "Customers notice nothing yet: the old pods still work. One new pod is stuck. Ask it what it is waiting for.",
        "The events of the pod show the tag of the image. Read the last character very slowly.",
        "`5.13.O` ends with a letter. `kubectl set image deployment/console-frontend console-frontend=…:5.13.0 -n console`, or `kubectl rollout undo`.",
      ],
      chatter: [
        {
          who: "marvin",
          text: "The registry must be down! I typed the version myself, very carefully, with gloves on!",
        },
        { who: "priya", text: "is that a zero or a feeling" },
      ],
      solved: [
        { who: "marvin", text: "Ohhh. O. Learned something! New rule: no typing with gloves! 🧤" },
        bottyGoes(1),
      ],
      props: [
        {
          id: "friday-track-poster",
          kind: "poster",
          place: "console",
          where: "beside the board",
          picture:
            "A cheerful steam train made of toast slices at full speed; the driver's seat is empty, a small tent stands on the horizon. Old travel poster style.",
          text: "THE RELEASE TRAIN\nAlways on time. Never on purpose.",
        },
        {
          id: "friday-gloves",
          kind: "thing",
          place: "desk",
          where: "on Marvin's keyboard",
          inspect:
            "A pair of camping gloves, size XL. On a keyboard, the left index finger covers O and 0 at the same time. Nobody has tested this. Everybody believes it.",
        },
        {
          id: "friday-days-sign",
          kind: "sign",
          place: "noc",
          where: "under the incident board",
          text: "FRIDAYS WITHOUT A DEPLOYMENT\n0\n(record: 1, public holiday)",
        },
      ],
    },
    {
      id: "friday-two-changes",
      title: '"Two, if you count the backend"',
      place: "console",
      alert: "WARNING console-backend 5.13.0: CreateContainerConfigError",
      fault: departs(2),
      symptoms: [{ that: backend, path: "status.updatedReplicas", atMost: 1 }],
      goal: [
        { that: backend, path: "status.updatedReplicas", atLeast: 3 },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: theme, status: 200, body: '"theme":"dark"' },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl describe pods -n console -l app=console-backend | grep Error",
        "kubectl get configmap console-config -n console -o yaml",
        { say: "friday-ask-theme" },
        {
          type: "kubectl edit configmap console-config -n console",
          replace: [["TOAST_SHADES:", "TOAST_THEME: dark\n  TOAST_SHADES:"]],
        },
        "kubectl rollout status deployment/console-backend -n console",
      ],
      alternatives: [
        [
          "kubectl set env deployment/console-backend TOAST_THEME=dark -n console",
          "kubectl rollout status deployment/console-backend -n console",
        ],
      ],
      teaches: ["configmap", "edit"],
      pages: ["friday-configmap"],
      hints: [
        "The new pod has never started, so its log is empty. Kubernetes knows why.",
        "`describe` names a key that is missing in the ConfigMap `console-config`. Marvin knows the value, and so does a post-it.",
        "`kubectl edit configmap console-config -n console`, add `TOAST_THEME: dark` under `data`.",
      ],
      talks: [
        {
          id: "friday-call-marvin",
          with: "marvin",
          options: [
            {
              id: "friday-ask-theme",
              say: "Marvin, what is TOAST_THEME supposed to be?",
              delay: 7,
              reply: [
                "Hi! Standing on the picnic table!",
                "`dark`! Lower case! I documented it! On a post-it!",
                "A squirrel is looking at me.",
              ],
            },
            {
              id: "friday-ask-count",
              say: "Marvin, how many tiny changes are there really?",
              delay: 5,
              reply: ["Two!", "Two is still tiny!", "I am losing the sig"],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "Quick thought (boarding): what if ALL toast was dark? See you at six. So proud of this team.",
        },
        { who: "dana", text: "I have told MegaCorp that everything is fine. Is everything fine?" },
      ],
      solved: [
        {
          who: "priya",
          text: "he added the setting that has a default and forgot the one that has none? bold",
        },
        bottyGoes(2),
      ],
      props: [
        {
          id: "friday-theme-postit",
          kind: "postit",
          place: "desk",
          where: "on Marvin's screen",
          text: "TODO before release:\nTOAST_THEME: dark\n(super important!!)",
        },
        {
          id: "friday-dark-mug",
          kind: "mug",
          place: "console",
          where: "beside the terminal",
          text: "I SURVIVED LIGHT MODE",
          inspect: "The coffee in it is also in dark mode. It has been since Tuesday.",
        },
        {
          id: "friday-shades",
          kind: "poster",
          place: "console",
          where: "on the wall opposite the show room",
          picture:
            "A large paint sample card with 24 nearly identical brown slices of toast, each with a name below: Almost, Nearly, Yes, Oh, Oh No, Charcoal, Lawsuit.",
          text: "4,096 SHADES. CHOOSE WISELY.",
        },
      ],
    },
    {
      id: "friday-security-change",
      title: '"And a small security improvement"',
      place: "vault",
      alert: "CRITICAL console-backend: 0 of 3 replicas ready, console is down",
      fault: departs(3),
      symptoms: [
        { that: backend, path: "status.readyReplicas", atMost: 0 },
        { log: backend, matches: "password authentication failed" },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: theme, status: 200, body: '"theme":"dark"' },
      ],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=20",
        "kubectl get secret console-secrets -n console -o jsonpath='{.data.DB_PASSWORD}' | base64 -d | wc -c",
        "echo -n butter-side-up | base64",
        {
          type: "kubectl edit secret console-secrets -n console",
          replace: [["YnV0dGVyLXNpZGUtdXAK", "YnV0dGVyLXNpZGUtdXA="]],
        },
        "kubectl rollout restart deployment/console-backend -n console",
      ],
      alternatives: [
        [
          "kubectl set env deployment/console-backend DB_PASSWORD=butter-side-up -n console",
          "kubectl rollout status deployment/console-backend -n console",
        ],
      ],
      teaches: ["secret", "output-jsonpath"],
      pages: ["friday-base64"],
      hints: [
        "The database refuses the password. The post-it on the fridge says that it never changed. Both are right.",
        "Decode the password from the Secret and count its characters with `wc -c`. `butter-side-up` has 14.",
        "`echo -n butter-side-up | base64`, put that into `console-secrets` with `kubectl edit secret`, then `kubectl rollout restart deployment/console-backend -n console`.",
      ],
      chatter: [
        {
          who: "dana",
          text: "NOTHING IS FINE. THE CONSOLE SHOWS A 502. A LAWYER HAS READ IT TO ME.",
        },
        {
          who: "bob",
          text: "*sigh* I asked for a new password. He encoded the old one again. That is not a rotation. That is a full circle.",
        },
        {
          who: "marvin",
          text: "It is the same password! I looked at it! It looks exactly the same!",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "An outage. Because of an Enter key. I am going to sit in the vault for a while.",
        },
        { who: "dana", text: "Console is back. The lawyer says “noted”. I do not like “noted”." },
        bottyGoes(3),
      ],
      props: [
        {
          id: "friday-password-postit",
          kind: "postit",
          place: "vault",
          where: "on the vault door, below a cleaner rectangle where another post-it was",
          text: "DB password: butter-side-up\n(14 letters. NOT 15. ask me how I know)",
        },
        {
          id: "friday-rotation",
          kind: "poster",
          place: "security",
          where: "behind Bob's chair",
          picture:
            "Arrow in a full circle from a key to the very same key, drawn like a serious process diagram, with a tired guard in the middle.",
          text: "PASSWORD ROTATION\nIt has to arrive somewhere else.",
        },
      ],
    },
    {
      id: "friday-quality-change",
      title: '"Oh, and I made it prettier"',
      place: "nodes",
      alert: "CRITICAL console-backend: containers restart again and again, 0 of 3 ready",
      fault: departs(4),
      settle: 75,
      symptoms: [{ that: backend, path: "status.readyReplicas", atMost: 0 }],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: theme, status: 200, body: '"shades":4096' },
        { that: backend, path: "spec.template.spec.containers[0].livenessProbe" },
      ],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=5",
        "kubectl describe pods -n console -l app=console-backend | grep -i liveness",
        {
          type: "kubectl edit deployment console-backend -n console",
          replace: [["livenessProbe:\n", "livenessProbe:\n          initialDelaySeconds: 60\n"]],
        },
      ],
      alternatives: [
        [
          {
            type: "kubectl edit deployment console-backend -n console",
            replace: [
              [
                "        livenessProbe:\n",
                "        startupProbe:\n          httpGet:\n            path: /healthz\n            port: 8080\n          periodSeconds: 5\n          failureThreshold: 30\n        livenessProbe:\n",
              ],
            ],
          },
        ],
      ],
      teaches: ["probes"],
      pages: ["friday-probes"],
      hints: [
        "The log is optimistic to the last line, then it starts again. Somebody loses patience, and it is not you.",
        "Compare how long the shades take to render with how long the liveness probe waits: `periodSeconds` times `failureThreshold`.",
        "`kubectl edit deployment console-backend -n console` and add `initialDelaySeconds: 60` to the `livenessProbe`. The shades must stay, Chad has promised them.",
      ],
      chatter: [
        { who: "marvin", text: "Three! Three tiny changes! Four! What do you mean, restarting?" },
        {
          who: "chad",
          text: "Told the lawyers 4,096 shades. One of them can tell them apart. Incredible energy.",
        },
        { who: "dana", text: "IT WAS UP. IT WAS UP FOR ONE MINUTE. I HAD UNCLENCHED." },
      ],
      solved: [
        {
          who: "priya",
          text: "we were killing it every 30 seconds for not being finished after 30 seconds? that is also how my calendar works",
        },
        bottyGoes(4),
      ],
      props: [
        {
          id: "friday-alive-sticker",
          kind: "sticker",
          place: "nodes",
          where: "on the door of the rack of node-2",
          text: "ARE YOU ALIVE?\nARE YOU ALIVE?\nOK, THEN I HAVE TO.",
        },
        {
          id: "friday-cradle",
          kind: "whiteboard",
          place: "warroom",
          where: "on the big whiteboard",
          text: "Time to start: 46 s\nTime until we kill it: 30 s\nIdeas:\n1. start faster\n2. kill slower\n3. pub",
        },
      ],
    },
    {
      id: "friday-finance-change",
      title: '"Ute asked nicely, so"',
      place: "nodes",
      alert: "CRITICAL console-backend: OOMKilled, 0 of 3 replicas ready",
      fault: departs(5),
      symptoms: [
        { that: backend, path: "status.readyReplicas", atMost: 0 },
        {
          run: "kubectl describe pods -n console -l app=console-backend",
          prints: "OOMKilled",
        },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: theme, status: 200, body: '"shades":4096' },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl describe pods -n console -l app=console-backend | grep -A 3 'Last State'",
        "kubectl logs -n console deployment/console-backend --previous --tail=3",
        "kubectl set resources deployment console-backend -n console --requests=memory=256Mi --limits=memory=384Mi",
      ],
      alternatives: [
        [
          {
            type: "kubectl edit deployment console-backend -n console",
            replace: [["limits:\n            memory: 128Mi", "limits:\n            memory: 512Mi"]],
          },
        ],
      ],
      teaches: ["resources"],
      pages: ["friday-resources"],
      hints: [
        "This time nobody asks whether it is alive. It dies in the middle of a sentence, with exit code 137.",
        "The log counts the heap up while the shades render. Compare the last number with the memory limit of the Deployment.",
        "`kubectl set resources deployment console-backend -n console --requests=memory=256Mi --limits=memory=384Mi`",
      ],
      chatter: [
        {
          who: "ute",
          text: "Good evening. I see that the memory now costs €3.80 less per month. I also see that the console is gone. Are these two related?",
        },
        { who: "marvin", text: "Five. But that one was not my idea, I only typed it!" },
      ],
      solved: [
        {
          who: "ute",
          text: "I have calculated what the last few minutes cost. We may keep the memory.",
        },
        bottyGoes(5),
      ],
      props: [
        {
          id: "friday-ute-letter",
          kind: "letter",
          place: "console",
          where: "on the desk beside the terminal",
          text: "Dear Marvin,\nthe backend has 256 of memory and uses 150. Could it have 128?\nThat would save €3.80 per month.\nKind regards, Ute\n\n(in pencil:) sure! tiny change! 🚀",
        },
        {
          id: "friday-reaper",
          kind: "poster",
          place: "nodes",
          where: "at the end of the aisle",
          picture:
            "A very polite figure in a black hood and a hi-vis vest stands beside a server rack with a clipboard and a scythe for bread, a queue of round worried containers in front.",
          text: "137\nIt is nothing personal.",
        },
      ],
    },
    {
      id: "friday-careful-change",
      title: '"I was careful with the last one"',
      place: "lobby",
      alert: "INFO console-frontend: 5.13.1 released. WARNING: nobody can see it",
      fault: departs(6),
      settle: 40,
      symptoms: [
        { reach: "https://console.hyperloaf.example/", status: 200, body: '<html lang="en">' },
        { that: frontend, path: "status.updatedReplicas", atMost: 0 },
      ],
      goal: [
        { reach: "https://console.hyperloaf.example/", status: 200, body: 'class="dark"' },
        { that: frontend, path: "status.updatedReplicas", atLeast: 2 },
        { that: frontend, path: "status.unavailableReplicas", atMost: 0 },
      ],
      solution: [
        "curl -s https://console.hyperloaf.example/",
        "kubectl get deployment console-frontend -n console -o wide",
        "kubectl get pods -n console -l app=console-frontend",
        "kubectl describe deployment console-frontend -n console | grep -A 5 Conditions",
        "kubectl rollout resume deployment/console-frontend -n console",
        "kubectl rollout status deployment/console-frontend -n console",
      ],
      alternatives: [
        [
          {
            type: "kubectl edit deployment console-frontend -n console",
            replace: [["  paused: true\n", ""]],
          },
        ],
      ],
      teaches: ["rollout"],
      pages: ["friday-pause"],
      hints: [
        "The Deployment says 5.13.1. The pods are older than the Deployment's opinion. Nothing failed, because nothing was tried.",
        "`kubectl describe deployment console-frontend -n console` has a line under Conditions that explains the silence.",
        "It is paused: `kubectl rollout resume deployment/console-frontend -n console`.",
      ],
      chatter: [
        {
          who: "marvin",
          text: "I paused it first so that nothing can break! And nothing broke! And nothing else either!",
        },
        {
          who: "chad",
          text: "Looking at Dark Toast from the taxi. It is very light. Is that the dark one?",
        },
        { who: "dana", text: "Forty minutes. I am bringing the lawyers biscuits. Slowly." },
      ],
      solved: [
        { who: "dana", text: "IT IS DARK. IT IS SO DARK. (These are happy capitals.)" },
        bottyGoes(6),
      ],
      props: [
        {
          id: "friday-paused-sign",
          kind: "sign",
          place: "lobby",
          where: "hanging on the revolving door",
          text: "BACK IN 5 MINUTES\n(since 09:30)",
        },
        {
          id: "friday-remote",
          kind: "thing",
          place: "warroom",
          where: "between the cushions of the sofa",
          inspect:
            "The remote control of the big screen. The pause button is worn smooth. The play button looks new.",
        },
      ],
    },
    {
      id: "friday-everywhere-change",
      title: '"Six. Seven, with the loop"',
      place: "platform",
      alert: "WARNING billing-worker, mailer: no invoices, no mails, restarts",
      fault: departs(7),
      symptoms: [
        { that: billing, path: image, matches: "console-backend" },
        { that: mailer, path: image, matches: "console-backend" },
      ],
      goal: [
        { that: billing, path: image, matches: "/billing-worker:" },
        { that: mailer, path: image, matches: "/mailer:" },
        { that: billing, path: "status.readyReplicas", atLeast: 2 },
        { that: mailer, path: "status.readyReplicas", atLeast: 1 },
        { that: billing, path: "status.updatedReplicas", atLeast: 2 },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl logs -n console deployment/billing-worker --tail=15",
        "kubectl get deployments -n console -o wide",
        "kubectl rollout history deployment/billing-worker -n console",
        "kubectl rollout undo deployment/billing-worker -n console",
        "kubectl rollout undo deployment/mailer -n console",
      ],
      alternatives: [
        [
          "kubectl set image deployment/billing-worker billing-worker=registry.hyperloaf.example/hyperloaf/billing-worker:2.8.3 -n console",
          "kubectl set image deployment/mailer mailer=registry.hyperloaf.example/hyperloaf/mailer:1.19.7 -n console",
        ],
      ],
      teaches: ["rollout", "output-jsonpath"],
      pages: ["friday-columns"],
      hints: [
        "Read the log of the billing worker. Who does it think it is?",
        "Compare name and image of every Deployment: `kubectl get deployments -n console -o wide`. Two of them are in costume.",
        "`kubectl rollout undo deployment/billing-worker -n console`, and the same for `mailer`.",
      ],
      chatter: [
        {
          who: "ute",
          text: "No invoice has been written for some minutes. I noticed because it became quiet. What does the billing worker do instead?",
        },
        {
          who: "gertrud",
          text: "Dear young person, I have not received my mail “Your toast is ready”. The toast was ready. I was not. Regards, Gertrud",
        },
      ],
      solved: [
        {
          who: "ute",
          text: "Invoices are being written again. For a moment, everybody here worked in the console and nobody in billing. I have seen companies like that.",
        },
        {
          who: "marvin",
          text: "The loop was meant to save time! It did 7 changes in 1 second! That IS fast!",
        },
        bottyGoes(7),
      ],
      props: [
        {
          id: "friday-loop-note",
          kind: "postit",
          place: "platform",
          where: "on the conveyor belt, going round",
          text: "for d in ...; do set image $d *=console-backend; done\n# what could go wrong",
        },
        {
          id: "friday-costume",
          kind: "poster",
          place: "platform",
          where: "above the queue machine",
          picture:
            "Three identical slices of toast in a police line-up, each holding a name plate: BILLING, MAILER, CONSOLE. All three wear the same false moustache.",
          text: "CHECK THE IMAGE, NOT THE NAME",
        },
      ],
    },
    {
      id: "friday-the-train",
      title: '"I never said that it stops"',
      place: "operator",
      alert: "CRITICAL console-frontend: image is 5.13.O again. And again. And again",
      fault: departs(8),
      symptoms: [
        { that: frontend, path: image, matches: "5\\.13\\.O$" },
        { log: train, matches: "departing" },
      ],
      goal: [
        { log: train, never: "departing" },
        { reach: "https://console.hyperloaf.example/", status: 200, body: 'class="dark"' },
        { that: frontend, path: image, not: null, matches: "[0-9]$" },
        { that: frontend, path: "status.unavailableReplicas", atMost: 0 },
      ],
      solution: [
        "kubectl get pods -n console -l app=console-frontend",
        "kubectl describe deployment console-frontend -n console | grep release-train",
        "kubectl get deployments -A | grep train",
        "kubectl logs -n argocd deployment/release-train --tail=5",
        { say: "friday-ask-brakes" },
        { say: "friday-quote-7b" },
        "kubectl scale deployment release-train -n argocd --replicas=0",
        "kubectl rollout undo deployment/console-frontend -n console",
        "kubectl rollout status deployment/console-frontend -n console",
      ],
      alternatives: [
        [
          { say: "friday-quote-7b" },
          {
            type: "kubectl edit configmap release-train -n argocd",
            replace: [['repeat: "true"', 'repeat: "false"']],
          },
          "sleep 90",
          "kubectl set image deployment/console-frontend *=registry.hyperloaf.example/hyperloaf/console-frontend:5.13.1 -n console",
        ],
      ],
      teaches: ["scale", "rollout"],
      pages: ["friday-automation"],
      hints: [
        "You can repair the frontend as often as you like. Something puts the letter back within twenty seconds. Look for a name in the annotations of the pods.",
        "The release train runs in `argocd`. You need rights there, and Bob needs a reason that is in his policy. It hangs in his office.",
        "Quote section 7b to Bob, then `kubectl scale deployment release-train -n argocd --replicas=0`, then `kubectl rollout undo deployment/console-frontend -n console`.",
      ],
      access: [{ role: "edit", namespace: "argocd" }],
      talks: [
        {
          id: "friday-bob",
          with: "bob",
          options: [
            {
              id: "friday-ask-brakes",
              say: "Bob, I need edit rights in argocd. The release train will not stop.",
              reply: ["*sigh*", "It is Friday. Section 7. No changes on Fridays."],
              then: [
                {
                  id: "friday-quote-7b",
                  say: "Section 7b: stopping a change is not a change.",
                  reply: [
                    "…",
                    "You read it. To the end.",
                    "Nobody has ever read it to the end.",
                    "Edit. In `argocd`. Pull the brake.",
                  ],
                  grants: [{ role: "edit", namespace: "argocd" }],
                },
                {
                  id: "friday-please",
                  say: "Please?",
                  reply: ["“Please” is not a section."],
                },
                {
                  id: "friday-donut",
                  say: "There is a donut in it for you.",
                  reply: ["There are no donuts. There have been no donuts for 13 months. Do not."],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "marvin",
          text: "It starts AGAIN? I thought “repeat” was how often it says goodbye!",
        },
        {
          who: "chad",
          text: "In the lift with the lawyers. The lift music is great. What floor are you on?",
        },
        {
          who: "botty",
          text: "🚂 Step 1 of 8! Again! I love this part!",
        },
      ],
      solved: [
        {
          who: "botty",
          text: "The train has stopped. I have nobody to announce. Is this what weekends are like?",
        },
        { who: "bob", text: "Changes stopped: 1. I will frame that." },
      ],
      props: [
        {
          id: "friday-policy",
          kind: "sign",
          place: "security",
          where: "framed, on the wall beside the badge reader",
          text: "CHANGE POLICY, SECTION 7\n7a. No changes on Fridays.\n7b. Stopping a change is not a change.\n7c. Nobody reads this far. If you do: hello.",
        },
        {
          id: "friday-brake",
          kind: "thing",
          place: "operator",
          where: "on the wall beside the robot",
          inspect:
            "A red emergency brake with a glass cover. Behind the glass, a note: “not connected. was on my list. sorry. – w.”",
        },
        {
          id: "friday-approval",
          kind: "screen",
          place: "operator",
          where: "on the small screen at the robot's workbench",
          text: "RELEASE 5.13 (Dark Toast)\nauthor:    marvin\nreviewers: kevin ✅ (0.3 s)\n“LGTM. automatic approval, i no longer work here. LGTM. – w.”",
        },
      ],
    },
  ],
  ending: [
    {
      who: "chad",
      text: "They LOVED it. One of the lawyers cried at shade 3,012. Best release ever, no drama at all. How do you do it?",
      via: "speaker",
    },
    {
      who: "dana",
      text: "MegaCorp has signed. I am going to lie down on the floor of the show room for a bit.",
      after: 4,
    },
    { who: "priya", text: "who approved this release", after: 5 },
    { who: "bob", text: "Kevin.", after: 3 },
    { who: "priya", text: "kevin left in 2021", after: 3 },
    {
      who: "bob",
      text: "His approval did not. It takes 0.3 seconds. It has never said no.",
      after: 3,
    },
    {
      who: "marvin",
      text: "I am back on the picnic table! Did my tiny change go out all right? 🚀",
      after: 6,
    },
  ],
  postmortem: {
    cause:
      "A release with eight tiny changes on a Friday, reviewed in 0.3 seconds by an employee who left in 2021. The pipeline read every repair as permission to continue.",
    impact: "Console down four times. One lawyer moved to tears, by shade 3,012.",
    luck: "The old pods stayed up whenever nobody had made it “cleaner”. Bob's policy has a section 7b.",
    actions: [
      "Connect the emergency brake",
      "Set the strategy of console-backend back to RollingUpdate before somebody needs it",
      "Let approvals expire together with the people",
      "Buy Marvin a lamp, so that he can tell O from 0 in a tent",
    ],
  },
  props: [
    {
      id: "friday-clock",
      kind: "thing",
      place: "warroom",
      where: "above the door",
      inspect:
        "The clock shows 16:55. It always shows 16:55. Under it somebody has written: “still enough time for a small one”.",
    },
    {
      id: "friday-tent",
      kind: "postit",
      place: "desk",
      where: "on Marvin's empty chair",
      text: "Gone camping! In an emergency call me!\n(no signal there, very relaxing)",
    },
    {
      id: "friday-calendar",
      kind: "poster",
      place: "kitchen",
      where: "beside the fridge",
      picture:
        "A wall calendar on which every Friday is crossed out in red, with small drawings of fire; one Friday has a sun and the note “holiday”.",
      text: "PLAN YOUR INCIDENTS EARLY",
    },
  ],
};
