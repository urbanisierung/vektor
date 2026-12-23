/**
 * The format of the game's content: ten incidents with up to ten problems each, and everything to
 * read, hear and find around them. `check.ts` plays every solution against the simulated cluster.
 * All texts are English. Texts may contain `code` and **bold**, handbook pages all of Markdown's basics.
 */
import type { App, Manifest, Ref } from "@vektor/cluster";

/** The rooms of the building. What is where: docs/plan/crashloop/README.md, "The building". */
export const PLACES = [
  "lobby",
  "desk",
  "kitchen",
  "warroom",
  "noc",
  "console",
  "customers",
  "operator",
  "platform",
  "vault",
  "storage",
  "nodes",
  "controlplane",
  "security",
  "legacy",
  "rooftop",
] as const;
export type Place = (typeof PLACES)[number];

/** `unknown` in an id fails the check, so typing mistakes show at once. */
export type CharacterId = string;
export type PageId = string;
export type ProblemId = string;

/** 1: first day on call. 5: could do this for a living. */
export type Tier = 1 | 2 | 3 | 4 | 5;

export interface Incident {
  /** 1 to 10. */
  number: number;
  /** Also the name of the file: "friday-deploy". */
  id: string;
  title: string;
  /** One line under the title, the joke that makes you pick it. */
  tagline: string;
  tier: Tier;
  /** What the player knows when picking it: the story so far, 40 to 120 words. */
  briefing: string;
  /** Incidents that must be solved before. Keep it loose: at any time several should be open. */
  after: readonly string[];
  /** Behaviour of images that only this incident has. */
  apps?: readonly App[];
  /** What is different in the cluster while this incident runs, before the first problem. */
  setup?: readonly Change[];
  opening: readonly Line[];
  /** In order. Later ones build on earlier ones: each solution uncovers the next layer. */
  problems: readonly Problem[];
  ending: readonly Line[];
  /** The paper that comes out of the printer at the end. */
  postmortem: { cause: string; impact: string; luck: string; actions: readonly string[] };
  /** Only here while the incident runs. */
  props?: readonly Prop[];
}

export interface Problem {
  id: ProblemId;
  title: string;
  /** Where the trouble shows in the building. */
  place: Place;
  /** The page that wakes you: what the monitoring says. */
  alert: string;
  /** Breaks the cluster, in this order. */
  fault: readonly Change[];
  /** "05:12": what the building's clock shows when this breaks. It never goes back within an incident. */
  clock?: string;
  /** Seconds until the symptoms are there. Default 60. */
  settle?: number;
  /** True once it is broken, false when solved. The first is what the player notices. */
  symptoms: readonly Check[];
  /** Not all true while broken, all true when solved. Judge the result, never the way there. */
  goal: readonly Check[];
  /** The way we expect. Played by the test, line by line. */
  solution: readonly Step[];
  /** Other ways a clever player may take. Tested too. */
  alternatives?: readonly (readonly Step[])[];
  /** Skills it trains, see `SKILLS`. New ones need a handbook page in `pages`. */
  teaches: readonly string[];
  /** Pages lying around near the trouble. */
  pages?: readonly PageId[];
  /** Given one after the other when asked for: a nudge, a direction, nearly the command. */
  hints: readonly [string, string, string];
  /** Rights the player lacks at first and gets through a `Talk`. */
  access?: readonly Grant[];
  talks?: readonly Talk[];
  /** Said while it is broken, for example by impatient people. */
  chatter?: readonly Line[];
  solved: readonly Line[];
  props?: readonly Prop[];
  /** What the cluster or a program cannot do yet. The test skips the problem. None may be left at the end. */
  waitsFor?: string;
}

/** One step of breaking (or of preparing) the cluster. */
export type Change =
  | { apply: Manifest }
  /** JSON merge patch. */
  | { patch: Ref; merge: object }
  | { delete: Ref }
  /** In a container, as `kubectl exec` would: fill a queue, drop a table, eat a disk. A workload means its first pod. */
  | { exec: Ref; command: readonly string[] }
  /** A file on a node, such as a static pod in /etc/kubernetes/manifests. */
  | { host: string; file: string; replace: readonly [from: string, to: string] }
  | { host: string; file: string; remove: true }
  | { wait: number };

/** A statement about the cluster. */
export type Check =
  /**
   * A field by path: "status.readyReplicas", "spec.template.spec.containers[0].image",
   * "metadata.labels['app']". No operator: it exists.
   */
  | {
      that: Ref;
      path: string;
      is?: unknown;
      not?: unknown;
      atLeast?: number;
      atMost?: number;
      /** Regular expression. */
      matches?: string;
    }
  | { exists: Ref }
  | { gone: Ref }
  /** HTTP from outside, or from a pod or workload. `status: 0` means no connection. */
  | { reach: string; from?: Ref; status: number; body?: string }
  /** What a command prints for an administrator, any terminal. */
  | { run: string; prints: string }
  /** The log of a pod or a workload's pods in the last minute. */
  | { log: Ref; matches: string }
  | { log: Ref; never: string };

/** What the player does. A string is a line in the terminal. */
export type Step =
  | string
  /** At another terminal than the player's own laptop. */
  | { at: TerminalId; type: string }
  /** `kubectl edit …` or `vi …`: the change that is made in the editor. */
  | { type: string; replace: readonly (readonly [from: string, to: string])[] }
  /** Picks an option in a talk, by its id. */
  | { say: string }
  | { wait: number };

/** Machines with a screen. Each has its own programs and files; the check knows them. */
export type TerminalId = "laptop" | "noc" | "bastion" | "database" | "vault" | "node" | "legacy";

/** Access as a RoleBinding (or a ClusterRoleBinding without `namespace`) for the player. */
export interface Grant {
  role: "view" | "edit" | "admin" | "cluster-admin" | (string & {});
  namespace?: string;
}

export interface Character {
  id: CharacterId;
  name: string;
  title: string;
  /** How they write, in one line: for all authors. */
  voice: string;
  /** Status in the messenger: "🌴 on vacation since March". */
  status: string;
}

export interface Line {
  who: CharacterId;
  text: string;
  /** Default "chat". `page`: the pager. `speaker`: through the building. `call`: subtitles of a phone call. */
  via?: "chat" | "page" | "speaker" | "call";
  /** Seconds after the previous line. Default 3. */
  after?: number;
  channel?: string;
}

/** A conversation in the messenger that the player starts or answers. */
export interface Talk {
  id: string;
  with: CharacterId;
  /** First message, when they start it. */
  opens?: string;
  options: readonly TalkOption[];
}

export interface TalkOption {
  /** For `Step.say`. Unique within the problem. */
  id: string;
  /** What the player sends. */
  say: string;
  reply: readonly string[];
  /** Seconds they let you wait. Default 4. */
  delay?: number;
  grants?: readonly Grant[];
  /** Goes on. Without it the talk ends, and can be started again unless something was granted. */
  then?: readonly TalkOption[];
}

export interface Page {
  id: PageId;
  /** "Kubectl for the Recently Promoted", see `BOOKS`. */
  book: string;
  title: string;
  tier: Tier;
  place: Place;
  /** What it explains, see `SKILLS`. */
  skills: readonly string[];
  /** Markdown, 60 to 200 words, with commands that work as printed. Useful first, funny second. */
  text: string;
}

/** Things to find in the building. */
export interface Prop {
  id: string;
  kind: PropKind;
  place: Place;
  /** Where exactly, for the people who place it: "on the fridge door", "under the keyboard". */
  where: string;
  /** What is written on it. Line breaks count. Post-its up to 90 characters. */
  text?: string;
  /** What the picture shows, for the people who draw it. Original art only: no logos, no existing characters or photos. */
  picture?: string;
  /** What the player reads or hears on a closer look. */
  inspect?: string;
}
export type PropKind =
  | "postit"
  | "poster"
  | "whiteboard"
  | "screen"
  | "sticker"
  | "mug"
  | "letter"
  | "sign"
  | "food"
  | "thing";

/** A small story of its own, without damage to the cluster: the donut affair, the lost keyboard. */
export interface Errand {
  id: string;
  title: string;
  from: Tier;
  steps: readonly ErrandStep[];
  reward: string;
}
export type ErrandStep = { text: string } & (
  | { find: string }
  | { say: string; talk: Talk }
  | { type: string }
  | { visit: Place }
);

/** Fixed, so that authors can work alone. An incident with one of these ids must have the same values. */
export const INCIDENTS: Readonly<
  Record<string, { number: number; tier: Tier; after: readonly string[] }>
> = {
  "first-day": { number: 1, tier: 1, after: [] },
  "friday-deploy": { number: 2, tier: 2, after: ["first-day"] },
  "nobody-answers": { number: 3, tier: 2, after: ["first-day"] },
  "full-disk": { number: 4, tier: 3, after: ["friday-deploy"] },
  "traffic-jam": { number: 5, tier: 3, after: ["friday-deploy"] },
  "musical-chairs": { number: 6, tier: 3, after: ["nobody-answers"] },
  "keys-to-the-kingdom": { number: 7, tier: 3, after: ["nobody-answers"] },
  "the-operator": { number: 8, tier: 4, after: ["full-disk"] },
  expired: { number: 9, tier: 4, after: ["keys-to-the-kingdom"] },
  "toast-day": { number: 10, tier: 5, after: ["traffic-jam", "musical-chairs"] },
};

/** What the learning curve is made of. An incident may ask for skills of its tier or below. */
export const SKILLS: Readonly<Record<string, Tier>> = {
  get: 1,
  describe: 1,
  logs: 1,
  namespaces: 1,
  labels: 1,
  "delete-pod": 1,
  scale: 1,
  "rollout-restart": 1,
  explain: 1,
  events: 1,
  "logs-previous": 1,
  edit: 2,
  configmap: 2,
  secret: 2,
  "set-image": 2,
  rollout: 2,
  exec: 2,
  "output-jsonpath": 2,
  endpoints: 2,
  "service-selector": 2,
  "port-forward": 2,
  dns: 2,
  curl: 2,
  apply: 2,
  ingress: 2,
  probes: 2,
  resources: 2,
  pvc: 3,
  statefulset: 3,
  psql: 3,
  "redis-cli": 3,
  rabbitmqctl: 3,
  hpa: 3,
  top: 3,
  jobs: 3,
  cronjobs: 3,
  nodes: 3,
  taints: 3,
  drain: 3,
  quota: 3,
  priority: 3,
  networkpolicy: 3,
  "auth-can-i": 3,
  rbac: 3,
  serviceaccount: 3,
  vault: 3,
  pipes: 3,
  crd: 4,
  operator: 4,
  finalizers: 4,
  webhooks: 4,
  helm: 4,
  argocd: 4,
  certificates: 4,
  openssl: 4,
  registry: 4,
  pdb: 3,
  debug: 4,
  patch: 4,
  etcd: 5,
  "static-pods": 5,
  crictl: 5,
  "backup-restore": 5,
};

/** Everything one author delivers. */
export interface Pack {
  author: string;
  incidents: readonly Incident[];
  characters?: readonly Character[];
  pages?: readonly Page[];
  props?: readonly Prop[];
  errands?: readonly Errand[];
  /** What people talk about when nothing else is to be said; each can be started again and again. For `botty` too. */
  smalltalk?: readonly Talk[];
}
