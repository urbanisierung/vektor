/** Incident 8. Somebody has cleaned up, and the smallest customer is gone. */
import { BASELINE, type Manifest } from "@vektor/cluster";
import type { Change, Incident, Page } from "../../format";
import { base64, configMap, deploy, RBAC, right } from "./lib";
import { FINALIZER, OPERATOR_APPS } from "./operator-apps";

const operator = "loaf-system/deployment/loaf-operator";
const classic = "legacy/deployment/loaf-operator-classic";
const loaf = "loaf/loaf-grandma";
const space = "namespace/loaf-grandma";
const engine = "loaf-grandma/statefulset/toast-engine";
const heirloom = "persistentvolume/grandma-heirloom";
const toast = "https://grandma.hyperloaf.example/";
const REGISTRY = "docker.io/hyperloaf";

const from = (kind: string, name: string): Manifest =>
  BASELINE.find((m) => m.kind === kind && m.metadata.name === name)!;

const CREATE = `echo '{"apiVersion":"hyperloaf.example/v1","kind":"Loaf","metadata":{"name":"loaf-grandma"},"spec":{"plan":"crumb","engines":1,"version":"3.4.1"}}'`;

const full = from("ClusterRole", "loaf-operator");
/** "Hardening": it may look at everything and touch nothing but Loafs. */
const hardened: Manifest = {
  ...full,
  rules: (full["rules"] as { apiGroups: string[]; verbs: string[] }[]).map((r) =>
    r.apiGroups.includes("hyperloaf.example") ? r : { ...r, verbs: ["get", "list", "watch"] },
  ),
};

/** A revision of the chart, as Helm keeps it in a Secret. */
function release(version: number, status: string, description: string, role: Manifest): Change {
  const name = "loaf-operator";
  const objects = [role, from("ConfigMap", "loaf-operator-config")];
  const text = JSON.stringify({
    name,
    namespace: "loaf-system",
    version,
    info: {
      status,
      description,
      last_deployed: version === 7 ? "2026-02-03T09:12:44Z" : "2026-03-12T22:58:03Z",
    },
    chart: {
      metadata: { name, version: version === 7 ? "0.31.0" : "0.31.1", appVersion: "0.31.0" },
      templates: [],
      values: { rbac: { hardened: false } },
    },
    config: version === 7 ? {} : { rbac: { hardened: true } },
    manifest: objects.map((o) => `${JSON.stringify(o)}\n`).join("---\n"),
  });
  return {
    apply: {
      apiVersion: "v1",
      kind: "Secret",
      type: "helm.sh/release.v1",
      metadata: {
        name: `sh.helm.release.v1.${name}.v${version}`,
        namespace: "loaf-system",
        labels: { owner: "helm", name, status, version: String(version) },
      },
      data: { release: base64(base64(text)) },
    },
  };
}

const definition = from("CustomResourceDefinition", "loaves.hyperloaf.example");
const plans = (all: readonly string[]): Change => ({
  patch: "customresourcedefinition/loaves.hyperloaf.example",
  merge: {
    spec: {
      versions: [
        {
          ...definition["spec"].versions[0],
          schema: {
            openAPIV3Schema: {
              type: "object",
              description: "A toast cluster of one customer. The operator makes everything else.",
              "x-kubernetes-preserve-unknown-fields": true,
              properties: {
                spec: {
                  type: "object",
                  "x-kubernetes-preserve-unknown-fields": true,
                  properties: {
                    plan: { type: "string", enum: all, description: "What the customer pays for." },
                    engines: { type: "integer", minimum: 1, description: "Toast engines." },
                    version: { type: "string", description: "Version of the toast engine." },
                    browning: {
                      type: "integer",
                      minimum: 1,
                      maximum: 9,
                      description:
                        "Default browning. The operator writes it into the ConfigMap engine-config.",
                    },
                  },
                },
              },
            },
          },
        },
      ],
    },
  },
});

const claim: Change = {
  apply: {
    apiVersion: "v1",
    kind: "PersistentVolumeClaim",
    metadata: { name: "recipes", namespace: "loaf-grandma", labels: { app: "recipe-box" } },
    spec: {
      accessModes: ["ReadWriteOnce"],
      storageClassName: "slow",
      volumeName: "grandma-heirloom",
      resources: { requests: { storage: "1Gi" } },
    },
  },
};
const box: readonly Change[] = [
  claim,
  {
    apply: {
      apiVersion: "v1",
      kind: "Service",
      metadata: { name: "recipe-box", namespace: "loaf-grandma", labels: { app: "recipe-box" } },
      spec: {
        selector: { app: "recipe-box" },
        ports: [{ name: "main", port: 8080, targetPort: 8080, protocol: "TCP" }],
      },
    },
  },
  {
    apply: {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: { name: "recipe-box", namespace: "loaf-grandma", labels: { app: "recipe-box" } },
      spec: {
        replicas: 1,
        strategy: { type: "Recreate" },
        selector: { matchLabels: { app: "recipe-box" } },
        template: {
          metadata: { labels: { app: "recipe-box" } },
          spec: {
            containers: [
              {
                name: "recipe-box",
                image: `${REGISTRY}/recipe-box:1.0.0`,
                ports: [{ containerPort: 8080 }],
                resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { memory: "64Mi" } },
                volumeMounts: [{ name: "recipes", mountPath: "/recipes" }],
              },
            ],
            volumes: [{ name: "recipes", persistentVolumeClaim: { claimName: "recipes" } }],
          },
        },
      },
    },
  },
];

const keeper = (name: string, apiGroups: string[], resources: string[]): Change => ({
  apply: {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRole",
    metadata: { name, annotations: { owner: "bob" } },
    rules: [{ apiGroups, resources, verbs: ["*"] }],
  },
});

const SETUP: readonly Change[] = [
  keeper("loaf-keeper", ["hyperloaf.example"], ["*"]),
  keeper("blueprint-keeper", ["apiextensions.k8s.io"], ["*"]),
  plans(["crumb", "baguette", "sourdough"]),
  release(7, "deployed", "Upgrade complete", full),
  {
    apply: {
      apiVersion: "v1",
      kind: "PersistentVolume",
      metadata: {
        name: "grandma-heirloom",
        labels: { "hyperloaf.example/customer": "grandma" },
        annotations: { note: "recipes since 1974. do not lose. she would know. - w." },
      },
      spec: {
        capacity: { storage: "1Gi" },
        accessModes: ["ReadWriteOnce"],
        persistentVolumeReclaimPolicy: "Retain",
        storageClassName: "slow",
        volumeMode: "Filesystem",
        csi: { driver: "csi.disk.example", volumeHandle: "vol-cookie-tin", fsType: "ext4" },
      },
    },
  },
  ...box,
  { wait: 20 },
  { exec: "loaf-grandma/deployment/recipe-box", command: ["remember"] },
  configMap("legacy", "loaf-operator-classic", {
    "last-run": "23:00: garbage collection. 1 loaf with unknown plan 'crumb' deleted: loaf-grandma",
  }),
  ...deploy("legacy", "loaf-operator-classic", {
    image: "registry.hyperloaf.example/hyperloaf/loaf-operator:0.9.0",
    account: "loaf-operator-classic",
    labels: { owner: "kevin", since: "2020" },
    files: { "/etc/classic": "loaf-operator-classic" },
  }),
  { patch: classic, merge: { spec: { replicas: 0 } } },
  {
    apply: {
      apiVersion: `${RBAC}/v1`,
      kind: "ClusterRole",
      metadata: { name: "loaf-operator-classic", annotations: { owner: "kevin" } },
      rules: full["rules"],
    },
  },
  {
    apply: {
      apiVersion: `${RBAC}/v1`,
      kind: "ClusterRoleBinding",
      metadata: { name: "loaf-operator-classic" },
      roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: "loaf-operator-classic" },
      subjects: [{ kind: "ServiceAccount", name: "loaf-operator-classic", namespace: "legacy" }],
    },
  },
  right("loaf-operator-classic", "legacy", "legacy", "view"),
];

const restart = (ref: string): Change => ({
  patch: ref,
  merge: {
    spec: { template: { metadata: { annotations: { "toast-police/inspected": "false" } } } },
  },
});

const BOOK = "The Friday Deployer's Prayer Book";

export const OPERATOR_PAGES: readonly Page[] = [
  {
    id: "operator-finalizers",
    book: BOOK,
    title: "The Object That Would Not Die",
    tier: 4,
    place: "customers",
    skills: ["finalizers"],
    text: 'Deleting is a request. If an object has **finalizers**, Kubernetes only writes a `deletionTimestamp` on it and waits until somebody has crossed out every name on that list. A namespace waits for everything inside it. So a namespace in **Terminating** usually waits for one stubborn object:\n\n`kubectl describe namespace loaf-grandma` tells you which finalizer is left, and in how many objects.\n\nThen ask who should have removed it. A finalizer called `hyperloaf.example/toast-archive` belongs to an operator, and perhaps that operator is not running. Start it, and it does its last duty.\n\nTearing the finalizer off by hand works, too: `kubectl patch loaf loaf-grandma --type=merge -p \'{"metadata":{"finalizers":null}}\'`. It also skips whatever the duty was. There is no way to take a deletion back. You can only go through.',
  },
  {
    id: "operator-operator",
    book: BOOK,
    title: "The Robot and Its Drawings",
    tier: 4,
    place: "operator",
    skills: ["operator"],
    text: "An **operator** is a program that reads wishes and makes them true. The wish is one object, here a `Loaf`. The truth is a namespace full of pods, volumes and Services. `kubectl get loaves` lists the wishes.\n\nIf wishes stay wishes, look at the robot: `kubectl get deployment loaf-operator -n loaf-system`, then `kubectl logs -n loaf-system deployment/loaf-operator --tail=10`. It complains in detail.\n\nNever argue with it about details. Whatever you change by hand in a customer's namespace, it corrects within ten seconds, politely, for ever. Change the wish:\n\n`kubectl edit loaf loaf-grandma`\n\nWhen something returns to a value that nobody wants, look for the drawing, not for the robot. When it changes *back and forth*, look for a second robot.",
  },
  {
    id: "operator-crd",
    book: BOOK,
    title: "Teaching the Cluster New Words",
    tier: 4,
    place: "operator",
    skills: ["crd"],
    text: "Kubernetes does not know what a Loaf is. A **CustomResourceDefinition** explains it: the name, the fields, and what is allowed in them. `kubectl get crd` lists the words that this cluster has learned.\n\n`kubectl get crd loaves.hyperloaf.example -o yaml` shows the schema. Under `enum` are the only values that a field accepts. Anything else is turned away at the door: `Unsupported value`.\n\nObjects that were there before the schema became stricter stay, until somebody wants to change them. Or to make them again. Then it is suddenly your problem.\n\n`kubectl edit crd loaves.hyperloaf.example` changes the definition for everybody. Deleting a definition deletes **all** objects of that kind, in all rooms, without asking twice. Do not lean on that key.",
  },
  {
    id: "operator-apply",
    book: BOOK,
    title: "A Birth Certificate",
    tier: 4,
    place: "customers",
    skills: ["apply"],
    text: 'To make an object, describe it and hand it in. Small ones fit on one line, as JSON, straight from the pipe:\n\n`echo \'{"apiVersion":"hyperloaf.example/v1","kind":"Loaf","metadata":{"name":"loaf-test"},"spec":{"plan":"baguette","engines":1,"version":"3.4.1"}}\' | kubectl apply -f - --dry-run=server`\n\n`--dry-run=server` asks everybody who may object, but changes nothing. Leave it out when you mean it.\n\nFor larger ones copy a neighbour: `kubectl get loaf loaf-orbit -o yaml > new.yaml`, then `vi new.yaml`. Change the name, throw out `uid`, `resourceVersion`, `creationTimestamp` and `status`, or you will be told that your newborn has an old passport. Then `kubectl apply -f new.yaml`.',
  },
  {
    id: "operator-helm",
    book: BOOK,
    title: "Helm, or: Who Changed All This",
    tier: 4,
    place: "operator",
    skills: ["helm"],
    text: "Helm installs a bundle of objects as one **release** and remembers every revision of it. `helm list -A` shows what there is. `helm history loaf-operator -n loaf-system` shows who has been here, and when. Usually it was yesterday evening.\n\n`helm get values loaf-operator -n loaf-system` prints the settings that somebody chose. `helm get manifest loaf-operator -n loaf-system` prints the objects.\n\nBack to an earlier revision, all objects at once: `helm rollback loaf-operator 7 -n loaf-system`. That is a new revision with old content, so nobody can pretend that it never happened.\n\nHelm does not touch CustomResourceDefinitions again after the first installation. If one of those is wrong, a rollback will smile at you and change nothing.",
  },
  {
    id: "operator-webhooks",
    book: BOOK,
    title: "The Doorman Is Not at the Door",
    tier: 4,
    place: "controlplane",
    skills: ["webhooks"],
    text: "Before the API server stores an object, it may ask others for permission. These are **admission webhooks**: `kubectl get validatingwebhookconfigurations`.\n\nWhat if nobody answers? `failurePolicy: Ignore` lets the object in. `failurePolicy: Fail` lets **nothing** in. If such a webhook watches all pods of the whole cluster, and its own pod is one of them, then it can never start, because nobody is there to let it in. This has happened to companies much larger than ours.\n\nThe events say `failed calling webhook`, and its name. Existing pods go on running, so it is quiet at first. Then something restarts.\n\nWays out: change the policy, exclude its own namespace with a `namespaceSelector`, or `kubectl delete validatingwebhookconfiguration toast-police`. Then talk to whoever wrote it. Kindly.",
  },
  {
    id: "operator-patch",
    book: BOOK,
    title: "Surgery with Small Scissors",
    tier: 4,
    place: "storage",
    skills: ["patch"],
    text: '`kubectl patch` changes one field without an editor. A **merge** patch looks like the object, and `null` removes a field:\n\n`kubectl patch pv grandma-heirloom --type=merge -p \'{"spec":{"claimRef":null}}\'`\n\nA **json** patch names the place, which helps inside lists:\n\n`kubectl patch validatingwebhookconfiguration toast-police --type=json -p \'[{"op":"replace","path":"/webhooks/0/failurePolicy","value":"Ignore"}]\'`\n\nThe first one is useful for a volume that is **Released**. Its claim was deleted, the data is still there, but the volume remembers its old claim by `uid`, like a dog at a railway station. A new claim with the same name is a stranger. Remove `claimRef`, the volume becomes **Available**, and the new claim can have it.',
  },
  {
    id: "operator-retain",
    book: BOOK,
    title: "What Is Left When Everything Is Gone",
    tier: 4,
    place: "storage",
    skills: ["pvc"],
    text: "Claims live in a namespace and die with it. Volumes do not live in any namespace. What happens to them is written in `persistentVolumeReclaimPolicy`:\n\n**Delete**: the disk goes too, at once, with everything on it. **Retain**: the disk stays and waits in the state **Released**.\n\nSo after a disaster your first look goes to `kubectl get pv`. Look for `Retain` and `Released`, and breathe.\n\n`kubectl describe pvc recipes -n loaf-grandma` shows why a claim is **Pending**. One that asks for a certain volume by `volumeName` gets that one or none.\n\nIf it matters to somebody, set `Retain` before you need it. If it matters to Gertrud, set it twice.",
  },
];

export const THE_OPERATOR: Incident = {
  number: 8,
  id: "the-operator",
  title: "Crumbs",
  tagline: "It said “plan: crumb”. Somebody had just been told to sweep up.",
  tier: 4,
  after: ["full-disk"],
  briefing:
    "It is 05:12. Gertrud has one toaster, one engine and one namespace, and has never complained. At 06:00 she makes toast. Since 23:00 last night, her cluster is gone. Not broken: **deleted**. Marvin had been told to clean up the test clusters, saw `plan: crumb`, and is now sitting under a desk. A deletion cannot be taken back. You can only let it finish, and then build everything again from one drawing, with a robot that has been switched off, before she comes into the kitchen. Nobody has told her. She has already asked why nobody has told her.",
  apps: OPERATOR_APPS,
  setup: SETUP,
  opening: [
    {
      who: "marvin",
      text: "It said crumb! I thought it was CRUMBS! I was CLEANING!",
      via: "chat",
    },
    { who: "dana", text: "WHICH CUSTOMER", after: 3 },
    { who: "marvin", text: "The small one. With the one toaster.", after: 5 },
    { who: "dana", text: "oh no", after: 4 },
    {
      who: "gertrud",
      text: "Good morning. My toaster shows a small lamp that I do not know. I shall come down at six, as always. Regards, Gertrud",
      via: "call",
      after: 4,
    },
  ],
  problems: [
    {
      id: "operator-terminating",
      title: "Neither Here nor Gone",
      place: "customers",
      alert: "CRITICAL loaf-grandma: namespace is Terminating since 23:00",
      fault: [
        { patch: operator, merge: { spec: { replicas: 0 } } },
        { wait: 40 },
        { patch: loaf, merge: { metadata: { finalizers: [FINALIZER] } } },
        { patch: engine, merge: { metadata: { finalizers: [FINALIZER] } } },
        { delete: loaf },
        { delete: space },
      ],
      symptoms: [
        { that: space, path: "status.phase", is: "Terminating" },
        { that: loaf, path: "metadata.deletionTimestamp" },
      ],
      goal: [{ gone: loaf }, { gone: space }],
      solution: [
        "kubectl get namespaces",
        "kubectl describe namespace loaf-grandma",
        "kubectl get loaf loaf-grandma -o yaml",
        "kubectl get deployments -n loaf-system",
        { say: "operator-ask-loaf" },
        "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
      ],
      alternatives: [
        [
          { say: "operator-ask-loaf" },
          `kubectl patch loaf loaf-grandma --type=merge -p '{"metadata":{"finalizers":null}}'`,
          `kubectl patch statefulset toast-engine -n loaf-grandma --type=merge -p '{"metadata":{"finalizers":null}}'`,
        ],
      ],
      teaches: ["finalizers", "operator"],
      pages: ["operator-finalizers", "operator-operator"],
      hints: [
        "It has been “Terminating” for six hours. It is waiting for somebody. `kubectl describe namespace loaf-grandma` says for what.",
        "The finalizer `hyperloaf.example/toast-archive` belongs to the `loaf-operator`. Is the robot switched on?",
        "`kubectl scale deployment loaf-operator -n loaf-system --replicas=1`. It finishes the deletion within seconds.",
      ],
      access: [
        { role: "edit", namespace: "loaf-system" },
        { role: "edit", namespace: "loaf-grandma" },
        { role: "loaf-keeper" },
      ],
      talks: [
        {
          id: "operator-bob-loaf",
          with: "bob",
          options: [
            {
              id: "operator-ask-loaf",
              say: "Bob, Gertrud's cluster is gone. I need the operator and the Loafs.",
              reply: [
                "Gertrud?",
                "*no sigh*",
                "Take it. Both. She once sent me a letter about my door.",
              ],
              grants: [
                { role: "edit", namespace: "loaf-system" },
                { role: "edit", namespace: "loaf-grandma" },
                { role: "loaf-keeper" },
              ],
            },
          ],
        },
        {
          id: "operator-marvin-desk",
          with: "marvin",
          options: [
            {
              id: "operator-why-off",
              say: "Marvin, why is the operator switched off?",
              reply: [
                "It kept rebuilding things while I was cleaning!",
                "So I turned it off so that I could clean PROPERLY!",
                "I am going to stay under the desk now.",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "priya",
          text: "you can't undelete. what is the next best thing? brb, it's my own standup",
        },
        {
          who: "marvin",
          text: "I deleted it AGAIN to make it stop deleting! It is still deleting!",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "So the good news is that it is now completely gone. I need a minute with that.",
        },
      ],
      props: [
        {
          id: "operator-cleanup-list",
          kind: "whiteboard",
          place: "customers",
          where: "on the glass of the empty parlour",
          text: "CLEAN-UP DAY 🧹\n☑ kevin-test\n☑ kevin-test-2-final\n☑ crumbs\n☐ ask what “crumb” means",
        },
        {
          id: "operator-robot-switch",
          kind: "postit",
          place: "operator",
          where: "over the robot's main switch, which is off",
          text: "Resting! Keeps rebuilding what I clean.\nBack on after clean-up day! 🚀",
        },
        {
          id: "operator-parlour",
          kind: "thing",
          place: "customers",
          where: "in the middle of loaf-grandma's suite",
          inspect:
            "The parlour is empty. On the carpet are four small dents where an armchair stood. A clock ticks. You did not know that the furniture was made of YAML.",
        },
      ],
    },
    {
      id: "operator-no-such-plan",
      title: "There Is No Such Thing as a Crumb",
      place: "operator",
      alert: "WARNING loaf-grandma: no Loaf of this name. Nobody has ordered it",
      fault: [
        plans(["baguette", "sourdough"]),
        release(7, "superseded", "Upgrade complete", full),
        release(8, "deployed", "Upgrade complete", hardened),
        { apply: hardened },
      ],
      // Once the cluster checks enums: `${CREATE} | kubectl apply -f - --dry-run=server` prints "Unsupported value".
      symptoms: [{ gone: loaf }],
      goal: [
        { that: loaf, path: "spec.plan", is: "crumb" },
        { that: loaf, path: "spec.engines", is: 1 },
      ],
      solution: [
        "kubectl get loaves",
        "kubectl get crd loaves.hyperloaf.example -o yaml | grep -A 4 enum",
        { say: "operator-ask-crd" },
        {
          type: "kubectl edit crd loaves.hyperloaf.example",
          replace: [["- baguette", "- crumb\n                - baguette"]],
        },
        `${CREATE} | kubectl apply -f -`,
      ],
      teaches: ["crd", "apply"],
      pages: ["operator-crd", "operator-apply"],
      hints: [
        "The robot builds from drawings, and Gertrud's drawing is gone. Her birth certificate hangs beside the robot. Hand it in again.",
        "The cluster refuses the plan `crumb`. Somebody has tidied the list of plans in the definition `loaves.hyperloaf.example`.",
        "`kubectl edit crd loaves.hyperloaf.example`, add `- crumb` under `enum`, then apply the Loaf: plan `crumb`, engines 1, version 3.4.1.",
      ],
      access: [{ role: "blueprint-keeper" }],
      talks: [
        {
          id: "operator-bob-crd",
          with: "bob",
          options: [
            {
              id: "operator-ask-crd",
              say: "Bob, I have to change what a Loaf is.",
              reply: [
                "*sigh*",
                "You want to change what bread is. At five in the morning.",
                "Granted. Do not press Delete in there. All loaves. All rooms. I have seen it.",
              ],
              grants: [{ role: "blueprint-keeper" }],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "ute",
          text: "I removed the plan “crumb” from the price list yesterday, since no customer had it any more. That was at five past eleven in the evening. I now see how that could happen.",
        },
        {
          who: "gertrud",
          text: "Dear young person, I am awake, but I shall not rush you. It is 05:24. Regards, Gertrud",
        },
      ],
      solved: [
        {
          who: "ute",
          text: "Plan “crumb”: €4.99 per month, paid in cash, by post. I have put it back. I have also laminated it.",
        },
      ],
      props: [
        {
          id: "operator-birth-certificate",
          kind: "letter",
          place: "operator",
          where: "framed, beside the robot's drawing board",
          text: "BIRTH CERTIFICATE\napiVersion: hyperloaf.example/v1\nkind: Loaf\nname: loaf-grandma\nspec:\n  plan: crumb\n  engines: 1\n  version: 3.4.1\nBorn healthy. 1 toaster. – w.",
        },
        {
          id: "operator-price-list",
          kind: "sign",
          place: "operator",
          where: "beside the drawing board",
          text: "PLANS\nc̶r̶u̶m̶b̶ (nobody has it)\nbaguette\nsourdough",
        },
      ],
    },
    {
      id: "operator-tied-hands",
      title: "Look, but Do Not Touch",
      place: "operator",
      alert: "WARNING loaf-operator: Reconciler error, forbidden",
      fault: [],
      symptoms: [{ gone: space }],
      goal: [
        { that: loaf, path: "status.ready", is: "1/1" },
        { that: engine, path: "status.readyReplicas", atLeast: 1 },
        { reach: toast, status: 200, body: "golden" },
      ],
      solution: [
        "kubectl get loaves",
        "kubectl logs -n loaf-system deployment/loaf-operator --tail=3",
        "helm history loaf-operator -n loaf-system",
        "helm get values loaf-operator -n loaf-system",
        { say: "operator-ask-crown" },
        { say: "operator-wear-crown" },
        "helm rollback loaf-operator 7 -n loaf-system",
      ],
      alternatives: [
        [
          { say: "operator-wear-crown" },
          `kubectl patch clusterrole loaf-operator --type=json -p '[{"op":"replace","path":"/rules/1/verbs","value":["get","list","watch","create","patch","update"]}]'`,
        ],
      ],
      teaches: ["helm"],
      pages: ["operator-helm"],
      hints: [
        "The drawing is there, the robot is on, and nothing is built. It tells you what it is not allowed to do, every ten seconds.",
        "It lost its rights last night. `helm history loaf-operator -n loaf-system` shows a revision that somebody calls hardening.",
        "`helm rollback loaf-operator 7 -n loaf-system`. For that you need the crown, and Bob has it.",
      ],
      access: [{ role: "cluster-admin" }],
      talks: [
        {
          id: "operator-bob-crown",
          with: "bob",
          options: [
            {
              id: "operator-ask-crown",
              say: "Bob, your hardening has tied the robot's hands. I need cluster-admin.",
              reply: [
                "The hardening was good. Nothing has been attacked since.",
                "Nothing has been built, either. I see it now.",
                "Cluster-admin is in the vault. With the crown. If you take one, you wear the other.",
              ],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "operator-wear-crown",
                  say: "I will wear the crown.",
                  delay: 6,
                  reply: [
                    "*a long silence, then the sound of a very heavy door*",
                    "It suits you. I hate that.",
                    "You may now do everything. Please do as little of it as possible.",
                  ],
                  grants: [{ role: "cluster-admin" }],
                },
                {
                  id: "operator-no-crown",
                  say: "Is the crown really necessary?",
                  reply: [
                    "Ask yourself what somebody without a crown would do with cluster-admin.",
                    "That.",
                  ],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "bob",
          text: "I gave the robot fewer rights yesterday evening. It looked at me strangely. I think it was the rights.",
        },
        {
          who: "chad",
          text: "Up early! Quick thought: what if customers rebuilt their OWN cluster? Self-service!",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "THE ARMCHAIR IS BACK. THE ARMCHAIR JUST APPEARED. I AM CRYING ON A ROBOT.",
        },
        {
          who: "gertrud",
          text: "Dear young person, the small lamp has gone out. It is 05:36. Regards, Gertrud",
        },
      ],
      props: [
        {
          id: "operator-crown",
          kind: "thing",
          place: "vault",
          where: "on a velvet cushion behind the thick door",
          inspect:
            "A paper crown, laminated. Inside: “cluster-admin. ONE HOUR. – Bob”. The hour has been crossed out by nine different people.",
        },
        {
          id: "operator-gloves",
          kind: "thing",
          place: "operator",
          where: "on the arms of the robot",
          inspect:
            "Somebody has put oven mitts on the robot. A label: “HARDENED”. It holds a hammer and cannot let go of it either.",
        },
      ],
    },
    {
      id: "operator-police",
      title: "Papers, Please",
      place: "controlplane",
      alert: "CRITICAL whole cluster: no new pods, failed calling webhook",
      waitsFor: "admission webhooks (failurePolicy, namespaceSelector)",
      fault: [
        {
          apply: { apiVersion: "v1", kind: "Namespace", metadata: { name: "toast-police" } },
        },
        {
          apply: {
            apiVersion: "admissionregistration.k8s.io/v1",
            kind: "ValidatingWebhookConfiguration",
            metadata: {
              name: "toast-police",
              annotations: { owner: "bob", purpose: "every pod shows its papers. every pod." },
            },
            webhooks: [
              {
                name: "pods.toast-police.hyperloaf.example",
                admissionReviewVersions: ["v1"],
                sideEffects: "None",
                failurePolicy: "Fail",
                timeoutSeconds: 10,
                clientConfig: {
                  service: {
                    namespace: "toast-police",
                    name: "toast-police",
                    path: "/validate",
                    port: 443,
                  },
                },
                rules: [
                  {
                    apiGroups: [""],
                    apiVersions: ["v1"],
                    operations: ["CREATE"],
                    resources: ["pods"],
                  },
                ],
              },
            ],
          },
        },
        {
          apply: {
            apiVersion: "v1",
            kind: "Service",
            metadata: { name: "toast-police", namespace: "toast-police" },
            spec: {
              selector: { app: "toast-police" },
              ports: [{ name: "https", port: 443, targetPort: 8443, protocol: "TCP" }],
            },
          },
        },
        {
          apply: {
            apiVersion: "apps/v1",
            kind: "Deployment",
            metadata: {
              name: "toast-police",
              namespace: "toast-police",
              labels: { app: "toast-police" },
            },
            spec: {
              replicas: 1,
              selector: { matchLabels: { app: "toast-police" } },
              template: {
                metadata: { labels: { app: "toast-police" } },
                spec: {
                  containers: [
                    {
                      name: "toast-police",
                      image: `${REGISTRY}/toast-police:1.0.0`,
                      ports: [{ containerPort: 8443 }],
                      resources: { requests: { cpu: "10m", memory: "32Mi" } },
                    },
                  ],
                },
              },
            },
          },
        },
        { wait: 5 },
        restart(engine),
      ],
      symptoms: [
        { that: engine, path: "status.readyReplicas", atMost: 0 },
        { run: "kubectl get events -n loaf-grandma", prints: "failed calling webhook" },
      ],
      goal: [
        { that: engine, path: "status.readyReplicas", atLeast: 1 },
        { reach: toast, status: 200, body: "golden" },
      ],
      solution: [
        "kubectl get pods -n loaf-grandma",
        "kubectl get events -n loaf-grandma | grep webhook | tail -1",
        "kubectl get validatingwebhookconfigurations",
        "kubectl get pods -n toast-police",
        `kubectl patch validatingwebhookconfiguration toast-police --type=json -p '[{"op":"replace","path":"/webhooks/0/failurePolicy","value":"Ignore"}]'`,
      ],
      alternatives: [
        ["kubectl delete validatingwebhookconfiguration toast-police"],
        [
          `kubectl patch validatingwebhookconfiguration toast-police --type=json -p '[{"op":"add","path":"/webhooks/0/namespaceSelector","value":{"matchExpressions":[{"key":"kubernetes.io/metadata.name","operator":"NotIn","values":["toast-police"]}]}}]'`,
        ],
      ],
      teaches: ["webhooks", "patch"],
      pages: ["operator-webhooks", "operator-patch"],
      hints: [
        "A pod should be there and is not. Nowhere in the cluster do new pods appear. The events name somebody who does not pick up.",
        "The webhook `toast-police` must allow every pod. Is its own pod running? Who would have to allow that one?",
        "Set `failurePolicy` to `Ignore` with `kubectl patch validatingwebhookconfiguration toast-police --type=json …`, or delete the configuration.",
      ],
      chatter: [
        {
          who: "bob",
          text: "After last night I have installed a check. No pod may start without permission from the toast police. It is very strict. It is not even letting itself in.",
        },
        {
          who: "gertrud",
          text: "Dear young person, the small lamp is back. It is 05:43. I have put on the kettle. Regards, Gertrud",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "So the only safe cluster is one in which nothing starts. I had it for eleven minutes. It was beautiful.",
        },
      ],
      props: [
        {
          id: "operator-police-booth",
          kind: "sign",
          place: "controlplane",
          where: "on an empty booth in front of the very important machine",
          text: "TOAST POLICE\nNo entry without permit.\nPermits are issued inside.",
        },
        {
          id: "operator-booth-key",
          kind: "postit",
          place: "controlplane",
          where: "inside the locked booth, readable through the window",
          text: "Spare key for this booth:\nin this booth.",
        },
      ],
    },
    {
      id: "operator-heirloom",
      title: "Recipes Since 1974",
      place: "storage",
      alert: "WARNING loaf-grandma/recipes: claim is Pending, recipe-box does not start",
      fault: [...box],
      symptoms: [
        { that: "loaf-grandma/persistentvolumeclaim/recipes", path: "status.phase", is: "Pending" },
        { that: heirloom, path: "status.phase", is: "Released" },
      ],
      goal: [
        { that: "loaf-grandma/persistentvolumeclaim/recipes", path: "status.phase", is: "Bound" },
        {
          reach: "http://recipe-box.loaf-grandma:8080/",
          from: operator,
          status: 200,
          body: "1974",
        },
      ],
      solution: [
        "kubectl get pvc -n loaf-grandma",
        "kubectl get pv | grep Released",
        "kubectl get pv grandma-heirloom -o yaml",
        `kubectl patch pv grandma-heirloom --type=merge -p '{"spec":{"claimRef":null}}'`,
      ],
      alternatives: [
        [
          `kubectl patch pv grandma-heirloom --type=json -p '[{"op":"remove","path":"/spec/claimRef/uid"}]'`,
        ],
      ],
      teaches: ["patch", "pvc"],
      pages: ["operator-patch", "operator-retain"],
      hints: [
        "The room is back, the memories are not. A claim is waiting for a volume. Does the volume still exist?",
        "`kubectl get pv`: `grandma-heirloom` is **Released**. It still belongs to a claim that was deleted last night.",
        '`kubectl patch pv grandma-heirloom --type=merge -p \'{"spec":{"claimRef":null}}\'`',
      ],
      chatter: [
        {
          who: "dana",
          text: "HER RECIPES. MARVIN. THE RECIPES WERE IN THERE. SINCE NINETEEN SEVENTY-FOUR.",
        },
        { who: "marvin", text: "I am learning so much today! I would like to stop!" },
        {
          who: "botty",
          text: "I found 3 recipes for toast! Step 1: DNS. Would you like to see step 2? 👍 / 👍",
        },
      ],
      solved: [
        {
          who: "priya",
          text: "who set that volume to retain, five years ago, with a note? of course. of course it was kevin",
        },
        {
          who: "dana",
          text: "They are all there. Even “for the grandchildren: 2, cut into soldiers”.",
        },
      ],
      props: [
        {
          id: "operator-cookie-tin",
          kind: "thing",
          place: "storage",
          where: "in the lowest drawer, behind everything",
          inspect:
            "A cookie tin, handle vol-cookie-tin. As with all such tins there are no cookies in it, but in this one there are recipes. A tag: “reserved for: recipes (uid of a claim that no longer exists)”.",
        },
        {
          id: "operator-released-dog",
          kind: "poster",
          place: "storage",
          where: "beside the drawers",
          picture:
            "A loyal hard disk with a collar sits on a railway platform in the evening light and looks along the empty tracks.",
          text: "RELEASED\nStill waiting. Remove claimRef.",
        },
      ],
    },
    {
      id: "operator-browning",
      title: "Five, Please",
      place: "customers",
      alert: "INFO letter from a customer: browning 5 in place of 4",
      fault: [
        {
          patch: "loaf-grandma/configmap/engine-config",
          merge: { data: { BROWNING_DEFAULT: "4" } },
        },
      ],
      settle: 20,
      symptoms: [
        { that: "loaf-grandma/configmap/engine-config", path: "data.BROWNING_DEFAULT", is: "4" },
      ],
      goal: [
        { that: loaf, path: "spec.browning", is: 5 },
        { that: "loaf-grandma/configmap/engine-config", path: "data.BROWNING_DEFAULT", is: "5" },
      ],
      solution: [
        "kubectl get configmap engine-config -n loaf-grandma -o yaml",
        {
          type: "kubectl edit configmap engine-config -n loaf-grandma",
          replace: [['BROWNING_DEFAULT: "4"', 'BROWNING_DEFAULT: "5"']],
        },
        "sleep 15",
        "kubectl get configmap engine-config -n loaf-grandma -o yaml",
        "kubectl logs -n loaf-system deployment/loaf-operator --tail=2",
        `kubectl patch loaf loaf-grandma --type=merge -p '{"spec":{"browning":5}}'`,
      ],
      alternatives: [
        [
          {
            type: "kubectl edit loaf loaf-grandma",
            replace: [["  engines: 1", "  browning: 5\n  engines: 1"]],
          },
        ],
      ],
      teaches: ["operator", "patch"],
      pages: ["operator-operator"],
      hints: [
        "You can write a 5 into the ConfigMap `engine-config`. Then count to ten and look again.",
        "The robot corrects you, and says in its log where the truth is. The definition of a Loaf knows a field for this.",
        '`kubectl patch loaf loaf-grandma --type=merge -p \'{"spec":{"browning":5}}\'`',
      ],
      chatter: [
        {
          who: "gertrud",
          text: "Dear young person, since you are at it: for 51 years I have taken browning 4. I should like to try 5. One must not become rigid. It is 05:51. Regards, Gertrud",
        },
        { who: "dana", text: "Whatever she wants. WHATEVER SHE WANTS." },
        {
          who: "marvin",
          text: "I changed it to 5! And it is 4! I changed it to 5! And it is 4! Is this a game?",
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "Learned something! Do not argue with the robot! Argue with the drawing!",
        },
      ],
      props: [
        {
          id: "operator-eraser",
          kind: "thing",
          place: "operator",
          where: "in the robot's left hand",
          inspect:
            "An eraser, worn down to a crumb. The robot has corrected 4,112 improvements by people. It has a small bow of respect for each.",
        },
        {
          id: "operator-letter-five",
          kind: "letter",
          place: "customers",
          where: "on the little table beside the armchair",
          text: "Dear Hyperloaf,\nplease set the toast to 5.\nI am aware that this is a large change.\nRegards, Gertrud\n\nP.S. The new armchair is two centimetres too far left.",
        },
      ],
    },
    {
      id: "operator-two-robots",
      title: "One Robot Too Many",
      place: "legacy",
      alert: "WARNING loaf-grandma: engines 1, 3, 1, 3, 1, 3",
      fault: [{ patch: classic, merge: { spec: { replicas: 1 } } }],
      symptoms: [
        { log: operator, matches: '"corrected".*statefulset/toast-engine' },
        { log: classic, matches: "adopted" },
      ],
      goal: [
        { log: classic, never: "adopted" },
        { log: operator, never: "corrected" },
        { that: engine, path: "spec.replicas", is: 1 },
        { that: engine, path: "status.readyReplicas", atLeast: 1 },
        { reach: toast, status: 200, body: "golden" },
      ],
      solution: [
        "kubectl get pods -n loaf-grandma",
        "kubectl logs -n loaf-system deployment/loaf-operator --tail=4",
        "kubectl get deployments -A | grep operator",
        "kubectl logs -n legacy deployment/loaf-operator-classic",
        "kubectl scale deployment loaf-operator-classic -n legacy --replicas=0",
      ],
      alternatives: [["kubectl delete deployment loaf-operator-classic -n legacy"]],
      teaches: ["operator"],
      pages: ["operator-operator"],
      hints: [
        "One engine, three engines, one engine. The robot says that it only corrects. Whom does it correct?",
        "Look in all namespaces for something else that calls itself an operator. Then read its log from the beginning. All of it.",
        "Kevin's operator 0.9 has woken up in `legacy`: `kubectl scale deployment loaf-operator-classic -n legacy --replicas=0`",
      ],
      chatter: [
        {
          who: "gertrud",
          text: "Dear young person, I have one toaster. At the moment three engines are discussing my toast. It is 05:57. Regards, Gertrud",
        },
        {
          who: "ute",
          text: "Loaf-grandma costs €4.99. For some minutes now it costs three times as much, then not, then again. Which one do I write down?",
        },
        { who: "bob", text: "There is a light on in legacy. There is never a light on in legacy." },
      ],
      solved: [
        { who: "priya", text: "has anyone read the first line of its log", after: 3 },
        {
          who: "bob",
          text: "“23:00: garbage collection. 1 loaf with unknown plan 'crumb' deleted: loaf-grandma.”",
          after: 5,
        },
      ],
      props: [
        {
          id: "operator-old-robot",
          kind: "thing",
          place: "legacy",
          where: "in the corner, under a sheet",
          inspect:
            "The same robot as upstairs, but older, with a hand-painted smile. It has a broom. The alarm clock beside it is set to 06:00, label: “garbage collection. everything i do not know. sorry. – w.”",
        },
        {
          id: "operator-tug",
          kind: "poster",
          place: "legacy",
          where: "beside the door, half torn off",
          picture:
            "Two identical robots pull at the two ends of the same slice of toast, both with a friendly expression, both with a badge that says LEADER.",
          text: "LEADER ELECTION\nWhy have one?",
        },
      ],
    },
  ],
  ending: [
    { who: "dana", text: "Wait. Eleven at night? So it was not Marvin?", after: 3 },
    { who: "marvin", text: "I did not delete her?", after: 4 },
    { who: "priya", text: "marvin, did you actually see yourself delete it?", after: 3 },
    {
      who: "marvin",
      text: "No! It was gone when I looked! I just assumed it was me! It is usually me!",
      after: 4,
    },
    { who: "bob", text: "Come out from under the desk.", after: 3 },
    {
      who: "gertrud",
      text: "Dear young person, it is 06:00. My toast is ready. Five was a mistake, I shall go back to four. Nothing else has caught my attention this morning. I should like you to know that I have noticed that. Regards, Gertrud",
      via: "call",
      after: 6,
    },
  ],
  postmortem: {
    cause:
      "An operator from 2020 woke up at 23:00, met a plan that it did not know, and tidied it away. A junior engineer confessed at once, out of habit.",
    impact:
      "One customer without a cluster for seven hours. She was asleep for six of them. She knows anyway.",
    luck: "Five years ago somebody set the recipes to Retain and left a note. – w.",
    actions: [
      "Take the alarm clock away from the old robot",
      "Exclude the toast police from the toast police",
      "Rename the plan `crumb`. Suggestions so far: `gertrud`",
      "Tell Marvin that a confession needs evidence, too",
    ],
  },
  props: [
    {
      id: "operator-kitchen-clock",
      kind: "screen",
      place: "noc",
      where: "in the middle of the wall of screens",
      text: "TIME UNTIL GERTRUD\n00:48\n(this is not an SLA. this is worse.)",
    },
    {
      id: "operator-under-desk",
      kind: "thing",
      place: "desk",
      where: "under the third desk",
      inspect:
        "A blanket, a laptop charger, half a sandwich and a sign: “I am sorry about everything. – Marvin. (List on request.)”",
    },
    {
      id: "operator-broom",
      kind: "poster",
      place: "kitchen",
      where: "above the sink",
      picture:
        "A proud broom in a superhero pose on a mountain of deleted folders; at the very bottom of the mountain one small slice of toast looks out, worried.",
      text: "CLEAN-UP DAY\nIf in doubt, ask. If not in doubt, ask twice.",
    },
  ],
};
