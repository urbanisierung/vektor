/** Everything on paper and card: one drawing per kind of prop. */
import { seeded } from "../random";
import type { Drawing } from "../types";
import { letter } from "./letter";
import { postit } from "./postit";
import { sign } from "./sign";
import { bookCover, bookSpine, calendar, donutLid, keyLabel, nameplate, ticketStub } from "./small";
import { whiteboard } from "./whiteboard";

export { parseBlocks, parseSpans } from "./blocks";
export { letter, type LetterKind, type LetterOptions } from "./letter";
export { postit, postitFor } from "./postit";
export { sign, type SignStyle } from "./sign";
export { bookCover, bookSpine, calendar, donutLid, keyLabel, nameplate, ticketStub } from "./small";
export { whiteboard } from "./whiteboard";

const NOTES: Record<string, string> = {
  password: "prod root password:\nhunter2-but-longer\n(rotate by 2019)",
  donut: "I ate the last donut. Sorry! I'll bring new ones tomorrow. - M.",
  shouting: "WHO SCALED THE COFFEE MACHINE TO ZERO?!",
  toaster: "Do not restart the toaster. It is load-bearing. - Ops",
  grandma: "Dear night shift, there is soup in the fridge. It is not the staging soup. - Oma",
  friday: "No deploys on Friday!\nAlso no Fridays.",
  dns: "It was DNS.",
  yaml: "indent with 2 spaces or perish - J.",
  meeting: "Meeting about too many meetings: Tue 9, 10, 11 and 14",
  cable: "if you unplug this cable, you own payments now",
};

const PAGE = `## Restarting a stuck deployment
When pods sit in **CrashLoopBackOff**, do not panic. Panic later, with data.

\`\`\`
kubectl -n toast get pods
kubectl -n toast logs deploy/crumb-api --previous
# only then:
kubectl -n toast rollout restart deploy/crumb-api
\`\`\`
- Read the events: \`kubectl describe pod\`
- Check what changed. Something changed.
1. Tell the channel before, not after.`;

const made = (name: string, make: (r: ReturnType<typeof seeded>) => Drawing): [string, Drawing] => [
  name,
  make(seeded(name)),
];

export const PAPER_SAMPLES: Readonly<Record<string, Drawing>> = Object.fromEntries([
  ...Object.entries(NOTES).map(([k, text]) => made(`postit-${k}`, (r) => postit(text, r))),
  made("letter-mail", (r) =>
    letter(
      "From: The Toaster <toaster@hyperloaf.example>\nTo: all-hands\nSubject: Re: Re: Re: who broke prod\nHi all,\n\nplease stop replying to all to ask people to stop replying to all.\n\nThe incident is now older than our newest intern. The intern is taking it for walks.\n\nWarm regards (200 °C),\nThe Toaster",
      r,
      { kind: "mail" },
    ),
  ),
  made("letter-hr", (r) =>
    letter(
      "Dear colleague,\n\nwe are **delighted** to inform you that your on-call week has been extended by popular demand. Nobody else demanded it.\n\nAs a token of our gratitude you will find one (1) voucher for toast, redeemable while the toaster service is healthy.\n\nPlease sign below, or don't, we already did.\n\nWith crusty regards\nPeople & Culture & Crumbs",
      r,
      { kind: "letter", title: "Your exciting new opportunity" },
    ),
  ),
  made("page-restart", (r) => letter(PAGE, r, { kind: "page", title: "Deployments" })),
  made("postmortem-toast", (r) =>
    letter(
      'Cause: a YAML file indented by someone who "prefers tabs".\nImpact: 40,000 customers received bread.\nLuck: it was a Tuesday and they blamed themselves.\n\n## Timeline\n03:14 alert fires. 03:15 alert is snoozed. 07:00 snooze is praised for its reliability.\n\n## Action items\n- Add a linter\n- Delete the snooze button\n- Write the other action items',
      r,
      { kind: "postmortem", title: "The Great Untoasting" },
    ),
  ),
  made("fax-basement", (r) =>
    letter(
      "THE BACKUP TAPES ARE FINE.\n\nTHE ROOM THEY ARE IN IS A SWIMMING POOL.\n\nPLEASE ADVISE. SEND TOWELS.\n\nTHE CABLE GUY",
      r,
      { kind: "fax", title: "URGENT" },
    ),
  ),
  made("ticket-mouse", (r) =>
    letter(
      'User reports: "the internet is slow when it rains".\n\nComment 1: works on my machine.\nComment 2: it is not raining on your machine.\nComment 3: closing as weather.\nComment 4 (auto): reopened.',
      r,
      { kind: "ticket", title: "Internet slow (again)" },
    ),
  ),
  made("whiteboard-arch", (r) =>
    whiteboard(
      "Architecture (simplified)\ningress -> web -> api -> db\napi -> redis\nworker -> db\nqueue -> worker -> the intern's laptop\n- remove the laptop (Q1)\n- remove it for real (Q3)",
      undefined,
      r,
    ),
  ),
  made("whiteboard-retro", (r) =>
    whiteboard(
      "RETRO: what went well\n- the alerting alerted\n- nobody cried on camera\n- the rollback rolled\n- lunch\nAction: fewer retros",
      "a happy toaster",
      r,
    ),
  ),
  made("whiteboard-flow", (r) =>
    whiteboard(
      "How we ship\nidea -> ticket -> meeting -> meeting about meeting -> ticket\nmeeting -> YOLO -> prod",
      undefined,
      r,
    ),
  ),
  made("sign-warning", (r) =>
    sign("DANGER: LEGACY CODE\nDo not touch. Do not look at it directly.\n+ too late - K.", r),
  ),
  made("sign-door", (r) => sign("Server Room\nAuthorised personnel and one cat", r)),
  made("sign-notice", (r) =>
    sign(
      "Please wash your mugs\nThe sink is not a queue. Nobody is consuming it!!\n+ it's eventually consistent",
      r,
    ),
  ),
  made("sign-exit", (r) => sign("EMERGENCY EXIT\nalso usable after standup", r)),
  made("donutlid", (r) => donutLid(r)),
  made("ticketstub", (r) => ticketStub("Change Advisory Board Summer Gala", r)),
  made("nameplate", (r) => nameplate("Dr. K. Loopback\nPrincipal YAML Engineer", r)),
  made("bookspine-kube", (r) => bookSpine("Kubernetes: The Hard Way Back", r)),
  made("bookspine-yaml", (r) => bookSpine("YAML and Its Discontents", r)),
  made("bookcover-pods", (r) => bookCover("Zen and the Art of Pod Maintenance", r)),
  made("bookcover-toast", (r) => bookCover("Toast Driven Development", r)),
  made("calendar", (r) => calendar("December\n24: on call (you)\n31: certificate expires!!", r)),
  made("keylabel", (r) => keyLabel("do not use", r)),
]);
