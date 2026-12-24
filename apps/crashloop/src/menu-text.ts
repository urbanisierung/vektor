/** Everything the menu says at length, and the toaster's patience. */
import type { Action } from "./settings";

/** Seconds before restart number `restarts + 1`. */
export const backoff = (restarts: number): number => 2 ** Math.min(restarts, 4);

/** Text and code by turns, starting with text. */
export const parts = (text: string): string[] => text.split("`");

export const LABELS: Record<Action, string> = {
  forward: "Forward",
  back: "Back",
  left: "Left",
  right: "Right",
  run: "Run",
  crouch: "Crouch",
  jump: "Jump",
  use: "Use",
  phone: "Phone",
  book: "Handbook",
  map: "Map",
  hint: "Hint",
  pause: "Pause",
};

export const TIPS: readonly string[] = [
  "The `Events` at the bottom of `kubectl describe` are the plot. Read them first.",
  "CrashLoopBackOff is a container being optimistic at longer and longer intervals.",
  "`kubectl logs --previous` shows what the dead container said. Last words matter.",
  "A Secret is base64 encoded. That is not encryption. That is a costume.",
  "`kubectl get events --sort-by=.lastTimestamp` is the office gossip, in order.",
  "ImagePullBackOff: you asked for an image. The registry said “new phone, who dis?”",
  "Exit code 137 is 128 + 9. Something was killed. Usually by its own memory limit.",
  "Deleting a pod of a Deployment gets you a new pod with the same problem.",
  "A Service without endpoints is a phone nobody answers. Check the selector.",
  "`kubectl rollout undo` is Ctrl + Z for people with a pager.",
  "Ask `kubectl config current-context` before, not after.",
  "Readiness means “send me traffic”. Liveness means “restart me”. Do not mix them up.",
  "`-o yaml` shows everything, including things you did not want to know.",
  "Tab completes names. Nobody has ever typed a pod hash correctly.",
  "It is DNS. Or a label with a typo. It is never the thing you just restarted.",
];

export const HELP: readonly (readonly [string, string])[] = [
  [
    "What is this",
    "You are on call at Hyperloaf. The building is their Kubernetes cluster: rooms are namespaces and machines. Something is broken. Walk there, ask around, fix it.",
  ],
  [
    "The terminals",
    "That is real `kubectl` in there, not a quiz. What works at your job works here, and so do your typos.",
  ],
  ["Getting out", "Press `Esc Esc` to leave a terminal. No vim jokes. You are free."],
  [
    "Copy and paste",
    "Select text, then `Ctrl + C` (`Cmd + C` on a Mac). Paste with `Ctrl + V` or `Cmd + V`. Without a selection, `Ctrl + C` stops the running command.",
  ],
  [
    "Stuck",
    "Read the handbook pages on the shelves, call a colleague, or ask for a hint. Nobody is grading you. The stars are, a little.",
  ],
];

/** What `HELP` says in other words while fingers are in use. */
export const TOUCH_HELP: Readonly<Record<string, string>> = {
  "Getting out": "Tap `✕` to leave a terminal. No vim jokes. You are free.",
  "Copy and paste":
    "Tap a word in a terminal to put it on the line. Tap a command in the handbook to copy it; an open terminal gets it typed. `paste` sits above the keyboard.",
};

/** The "Controls" panel while fingers are in use. */
export const TOUCH_CONTROLS: readonly (readonly [string, string])[] = [
  ["Walk", "Hold the left half and push. Push to the rim to run."],
  ["Look", "Drag on the right half."],
  ["Use", "Tap a thing in the world, or the button `Use` when it shows."],
  [
    "Buttons",
    "`Jump` and `Crouch` under your right thumb, `Phone`, `Handbook`, `Map` and `Menu` at the top.",
  ],
  [
    "Terminal",
    "Tap the words above the keyboard to build a command. Tap a word in the output to reuse it. `⌨` shows the keyboard, `wrap` folds long lines, `✕` leaves.",
  ],
];
