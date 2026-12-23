/** Incident 4. Disks, databases, jobs and backups, and the difficulty of throwing something away. */
import { BASELINE, type Manifest } from "@vektor/cluster";
import type { Incident } from "../../format";
import { archiveReader, crumbCounter, museum, pickyEngine } from "./museum";
import { deployment, hub } from "./shared";

const accounts = "console/statefulset/accounts-db";
const billing = "console/deployment/billing-worker";
const museumApp = "console/deployment/toast-museum";
const engine = "loaf-megacorp/statefulset/toast-engine";
const grandmaDb = "loaf-grandma/statefulset/db";
const backup = "loaf-grandma/cronjob/db-backup";
const reader = "loaf-megacorp/deployment/archive-reader";

const claim = (
  namespace: string,
  name: string,
  storageClassName: string,
  storage: string,
): Manifest => ({
  apiVersion: "v1",
  kind: "PersistentVolumeClaim",
  metadata: { name, namespace },
  spec: { accessModes: ["ReadWriteOnce"], storageClassName, resources: { requests: { storage } } },
});
/** The same as a file, as a player types it. */
const claimFile = (
  namespace: string,
  name: string,
  storageClass: string,
  storage: string,
): string =>
  `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: ${name}
  namespace: ${namespace}
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: ${storageClass}
  resources:
    requests:
      storage: ${storage}
`;

/** Grandma's backup as usual, but made when it last ran: its age tells the story. */
const oldBackup = BASELINE.find(
  (m) => m.metadata.namespace === "loaf-grandma" && m.metadata.name === "db-backup",
)!;

const toasts = (sql: string): string =>
  `kubectl exec -n loaf-grandma db-0 -- psql -U postgres -d toast -Atc "${sql}"`;

export const FULL_DISK: Incident = {
  number: 4,
  id: "full-disk",
  title: "The Museum of Toast",
  tagline: "Eleven lawyers have asked us to keep every slice. Every slice.",
  tier: 3,
  briefing:
    "Megacorp's eleven lawyers have sent a letter. It is called a “legal hold”, and it says: keep every slice. So since last week Hyperloaf photographs each toast in the world, front and back, and keeps the pictures for ever. Nobody dares to throw anything away any more. There are labels on the chairs. Chad has made a museum out of it. This morning the database that writes the invoices has said its first complete sentence in years: *No space left on device.*",
  after: ["friday-deploy"],
  apps: [museum, crumbCounter, pickyEngine, archiveReader],
  setup: [
    { delete: backup },
    {
      apply: {
        ...oldBackup,
        metadata: { ...oldBackup.metadata, creationTimestamp: "2021-11-26T17:02:00Z" },
      },
    },
    {
      apply: {
        apiVersion: "rbac.authorization.k8s.io/v1",
        kind: "ClusterRole",
        metadata: {
          name: "storage-keeper",
          annotations: { note: "for the person with the key to the cellar" },
        },
        rules: [
          {
            apiGroups: [""],
            resources: ["persistentvolumes"],
            verbs: ["get", "list", "watch", "update", "patch"],
          },
        ],
      },
    },
  ],
  opening: [
    {
      who: "ute",
      text: "Storage has cost €212.40 this week. Last week it was €9.10. What are we keeping, and is it alive?",
    },
    {
      who: "dana",
      text: "Eleven lawyers are in the lobby. They have brought their own chairs. I have labelled the chairs.",
      after: 6,
    },
    {
      who: "chad",
      text: "Quick thought (over the Alps): a legal hold is just a museum with worse lighting. I have fixed the lighting. 🥂",
      after: 6,
    },
  ],
  problems: [
    {
      id: "no-space",
      title: "The Last Free Block",
      place: "storage",
      clock: "07:10",
      alert: "CRITICAL accounts-db: could not extend file: No space left on device",
      fault: [
        {
          exec: accounts,
          command: [
            "fallocate",
            "-l",
            "19G",
            "/var/lib/postgresql/data/legal-hold-please-keep.bin",
          ],
        },
        {
          patch: "console/persistentvolumeclaim/data-accounts-db-0",
          merge: { metadata: { annotations: { note: "KEEP" } } },
        },
      ],
      settle: 120,
      symptoms: [{ log: accounts, matches: "No space left on device" }],
      goal: [
        { log: accounts, never: "No space left on device" },
        { log: billing, matches: "written" },
      ],
      solution: [
        "kubectl logs -n console deployment/billing-worker --tail=5",
        "kubectl logs -n console accounts-db-0 --tail=5",
        "kubectl exec -n console accounts-db-0 -- df -h",
        "kubectl get pvc -n console",
        "kubectl get storageclass",
        {
          type: "kubectl edit pvc data-accounts-db-0 -n console",
          replace: [["storage: 20Gi", "storage: 40Gi"]],
        },
        { wait: 30 },
      ],
      teaches: ["exec", "pvc", "edit"],
      pages: ["ada-full", "ada-pvc"],
      hints: [
        "The database is not ill, it is stuffed. Go inside with `kubectl exec` and ask `df -h`.",
        "The disk of a pod is ordered with a PersistentVolumeClaim. `kubectl get pvc -n console`, and `kubectl get storageclass` tells you which class may grow (ALLOWVOLUMEEXPANSION).",
        "`kubectl edit pvc data-accounts-db-0 -n console` and turn `20Gi` into `40Gi` under `spec`. It can only grow, never shrink. Like the museum.",
      ],
      chatter: [
        {
          who: "ute",
          text: "The invoices have stopped. I notice that you only ever hear from me when invoices stop. That is also a kind of friendship.",
        },
        {
          who: "botty",
          text: "Your disk is full? Try deleting **System32**! (This article is for another product. 👍 / 👍)",
        },
      ],
      solved: [
        {
          who: "ute",
          text: "Invoices again. And the disk is now twice as large at twice the price. You have solved it the way my nephew solves his bedroom.",
        },
      ],
      props: [
        {
          id: "ada-keep-labels",
          kind: "sticker",
          place: "storage",
          where: "on every single drawer, one of them on the light switch",
          text: "KEEP",
          inspect:
            "Further left: “KEEP (why?)”. Further left: “KEEP - ask Kevin”. The oldest one only says “keep going”.",
        },
        {
          id: "ada-tank-level",
          kind: "screen",
          place: "storage",
          where: "on the tank of accounts-db",
          text: "20 of 20 GiB\nwhen the alarm rang\nfeeling: sausage",
        },
      ],
    },
    {
      id: "fastest-storage",
      title: "Only the Fastest",
      place: "storage",
      clock: "07:40",
      alert: "WARNING toast-museum: 0 of 1 ready, claim `museum` is Pending",
      fault: [
        { apply: claim("console", "museum", "fastest", "50Gi") },
        {
          apply: deployment(
            "console",
            "toast-museum",
            {
              image: hub("toast-museum", "1.0.0"),
              ports: [{ containerPort: 8080 }],
              readinessProbe: { httpGet: { path: "/healthz", port: 8080 }, periodSeconds: 5 },
              resources: { requests: { cpu: "50m", memory: "96Mi" } },
              volumeMounts: [{ name: "museum", mountPath: "/museum" }],
            },
            {
              pod: {
                volumes: [{ name: "museum", persistentVolumeClaim: { claimName: "museum" } }],
              },
              annotations: { "hyperloaf.example/owner": "chad" },
            },
          ),
        },
      ],
      settle: 40,
      symptoms: [
        { that: "console/persistentvolumeclaim/museum", path: "status.phase", is: "Pending" },
        { run: "kubectl describe pvc museum -n console", prints: '"fastest" not found' },
      ],
      goal: [
        { that: "console/persistentvolumeclaim/museum", path: "status.phase", is: "Bound" },
        { that: museumApp, path: "status.readyReplicas", atLeast: 1 },
      ],
      solution: [
        "kubectl get pods -n console -l app=toast-museum",
        "kubectl describe pvc museum -n console",
        "kubectl get storageclass",
        "kubectl scale deployment toast-museum -n console --replicas=0",
        "kubectl delete pvc museum -n console",
        { type: "vi museum.yaml", replace: [["", claimFile("console", "museum", "fast", "50Gi")]] },
        "kubectl apply -f museum.yaml",
        "kubectl scale deployment toast-museum -n console --replicas=1",
      ],
      teaches: ["pvc", "events", "apply"],
      pages: ["ada-classes"],
      hints: [
        "The pod waits for its disk, and the disk waits for somebody who can build it. `kubectl describe pvc museum -n console` says for whom.",
        "There is no class `fastest`, only `fast` and `slow`. Try to edit it and you will learn a new word: *immutable*. So the claim has to go and come back.",
        "Scale the museum to 0, `kubectl delete pvc museum -n console`, write a claim with `storageClassName: fast` into a file, `kubectl apply -f` it, scale to 1.",
      ],
      talks: [
        {
          id: "chad-fastest",
          with: "chad",
          options: [
            {
              id: "fastest-why",
              say: "Chad, which storage class is `fastest`?",
              reply: [
                "The one above fast! I did not check, I *believed*. That is what they pay me for.",
              ],
            },
            {
              id: "fastest-slow",
              say: "Would `slow` be all right for a museum?",
              reply: [
                "Slow is not in our values. Look at the wall by the lift. **Fast.** Then there was no more space on the wall.",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "The museum opens at noon! I have invited the lawyers, my mother and a podcast. How is the disk?",
        },
        {
          who: "bob",
          text: "A public museum of evidence. In a legal dispute. With a gift shop. *sigh* I need to lie down between two firewalls.",
        },
      ],
      solved: [
        {
          who: "chad",
          text: "It is OPEN! First visitor was a lawyer. They photographed our photographs. This is what a platform looks like!",
        },
        {
          who: "priya",
          text: "you deleted the claim and wrote a new one? most people argue with it for an hour. gotta go, slide 61 has a question about slide 12",
        },
      ],
      props: [
        {
          id: "ada-museum-poster",
          kind: "poster",
          place: "storage",
          where: "at the entrance of the drawers",
          text: "THE MUSEUM OF TOAST\nNow showing: “Slice 4,711”\nPlease do not eat the exhibits",
          picture:
            "An exhibition poster: one slice of toast in a gold frame on a white wall, lit by a spotlight, a small velvet rope in front",
        },
        {
          id: "ada-order-form",
          kind: "letter",
          place: "storage",
          where: "in the slot “orders”",
          text: "STORAGE ORDER\nsize: 50\nof what: yes\nclass: ☐ slow ☐ fast ☒ FASTEST\nsigned: C. Hyper",
          inspect: "The third box has been drawn on with a pen.",
        },
      ],
    },
    {
      id: "crumb-counter",
      title: "The Meeting That Calls Itself",
      place: "platform",
      clock: "08:07",
      alert: "WARNING console: jobs of `crumb-counter` pile up, one more each minute",
      fault: [
        {
          apply: {
            apiVersion: "batch/v1",
            kind: "CronJob",
            metadata: {
              name: "crumb-counter",
              namespace: "console",
              annotations: { note: "real-time crumbs for the museum! 🚀 marvin" },
            },
            spec: {
              schedule: "* * * * *",
              concurrencyPolicy: "Allow",
              jobTemplate: {
                spec: {
                  template: {
                    metadata: { labels: { app: "crumb-counter" } },
                    spec: {
                      restartPolicy: "Never",
                      containers: [
                        {
                          name: "crumb-counter",
                          image: hub("crumb-counter", "0.2.0"),
                          resources: { requests: { cpu: "500m", memory: "128Mi" } },
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      ],
      settle: 250,
      symptoms: [
        {
          that: "console/cronjob/crumb-counter",
          path: "status.active[2].name",
          matches: "crumb-counter",
        },
      ],
      goal: [
        { that: "console/cronjob/crumb-counter", path: "status.active[1]", is: undefined },
        {
          run: "kubectl get cronjob crumb-counter -n console -o jsonpath='{.spec.concurrencyPolicy},{.spec.suspend},{.spec.schedule}' | grep -E 'Forbid|Replace|true|,[0-9]+ |/([2-5][0-9]|1[1-9]) ' | wc -l",
          prints: "1",
        },
      ],
      solution: [
        "kubectl get jobs -n console",
        "kubectl get cronjobs -n console",
        "kubectl logs -n console -l app=crumb-counter --tail=2",
        {
          type: "kubectl edit cronjob crumb-counter -n console",
          replace: [
            ["concurrencyPolicy: Allow", "concurrencyPolicy: Forbid"],
            ["'* * * * *'", "'0 * * * *'"],
          ],
        },
        "kubectl delete jobs -n console --all",
      ],
      teaches: ["cronjobs", "jobs"],
      pages: ["ada-cron", "ada-jobs"],
      hints: [
        "Every minute one more, and none of them ever leaves. How long does one of them take?",
        "It starts each minute and needs ten. `kubectl get cronjobs -n console` shows the SCHEDULE and how many are ACTIVE. A CronJob has a rule for this case: `concurrencyPolicy`.",
        "`kubectl edit cronjob crumb-counter -n console`: `concurrencyPolicy: Forbid`, a calmer schedule like `0 * * * *`. Then clear the pile: `kubectl delete jobs -n console --all`.",
      ],
      chatter: [
        {
          who: "marvin",
          text: "I made the crumbs REAL TIME! Every minute it counts all crumbs from the beginning! It is so busy! I am so proud! 🚀",
        },
        {
          who: "ute",
          text: "There are now several programs that count the same crumbs. Do they compare the results afterwards?",
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "So it started before it had finished, and then again, and then again. Like my thesis! Noted! Once an hour, and only one! 🚀",
        },
        {
          who: "helga",
          text: "We have the same thing with the meeting about meeting rooms. Can you `Forbid` that one, too? 🌷",
        },
      ],
      props: [
        {
          id: "ada-crumb-board",
          kind: "whiteboard",
          place: "platform",
          where: "beside the conveyor",
          text: "CRUMBS (real time)\n08:01 many\n08:02 many\n08:03 many\n08:04 (still counting)\n08:05 (still counting)\n08:06 (who are all of you?)",
        },
        {
          id: "ada-cron-stars",
          kind: "poster",
          place: "platform",
          where: "on a pillar",
          text: "* * * * *\nIt is not a rating.",
          picture: "Five big golden stars on a dark blue sky, a tiny exhausted worker under them",
        },
      ],
    },
    {
      id: "half-an-engine",
      title: "Half a Memory",
      place: "customers",
      clock: "09:00",
      alert:
        "CRITICAL loaf-megacorp: toast-engine 0 of 3 ready. 40,000 toasters offline. 11 lawyers online",
      fault: [
        { exec: "loaf-megacorp/pod/toast-engine-0", command: ["tear-snapshot"] },
        { delete: "loaf-megacorp/pod/toast-engine-2" },
        { delete: "loaf-megacorp/pod/toast-engine-1" },
        { delete: "loaf-megacorp/pod/toast-engine-0" },
      ],
      settle: 60,
      symptoms: [
        { that: engine, path: "status.readyReplicas", atMost: 0 },
        { reach: "https://megacorp.hyperloaf.example/", status: 503 },
      ],
      goal: [
        { that: engine, path: "status.readyReplicas", atLeast: 3 },
        { reach: "https://megacorp.hyperloaf.example/", status: 200 },
      ],
      solution: [
        "kubectl get pods -n loaf-megacorp",
        "kubectl logs -n loaf-megacorp toast-engine-0",
        "kubectl get pvc -n loaf-megacorp",
        { say: "engine-please" },
        "kubectl exec -n loaf-megacorp toast-engine-0 -- ls /data/snapshots",
        "kubectl exec -n loaf-megacorp toast-engine-0 -- mv /data/snapshots/000417.snap /data/000417.snap.torn",
        "kubectl rollout status statefulset toast-engine -n loaf-megacorp",
      ],
      alternatives: [
        [
          { say: "engine-exhibit" },
          { say: "engine-move" },
          "kubectl exec -n loaf-megacorp toast-engine-0 -- rm /data/snapshots/000417.snap",
        ],
      ],
      teaches: ["statefulset", "exec"],
      pages: ["ada-stateful", "ada-exec"],
      hints: [
        "There should be three engines and you see only number 0. The others are not lost: they queue politely until 0 is ready. So what is wrong with 0?",
        "`kubectl logs -n loaf-megacorp toast-engine-0`. It names one file, says what is wrong with it, and what it would like you to do. It is the best error message in the company.",
        "Get `edit` in `loaf-megacorp`, then `kubectl exec -n loaf-megacorp toast-engine-0 -- mv /data/snapshots/000417.snap /data/000417.snap.torn`. Move, do not delete: there are lawyers.",
      ],
      access: [{ role: "edit", namespace: "loaf-megacorp" }],
      talks: [
        {
          id: "bob-engine",
          with: "bob",
          options: [
            {
              id: "engine-please",
              say: "Bob, `edit` in `loaf-megacorp` for an hour. I have to move one broken file out of the way. Move, not delete.",
              reply: [
                "Move. Not delete. *sigh*, but of the good kind.",
                "Granted. Write down the old name and the new name. The lawyers will ask. They have asked me what a file is.",
              ],
              grants: [{ role: "edit", namespace: "loaf-megacorp" }],
            },
            {
              id: "engine-exhibit",
              say: "Bob, I would like to delete something at Megacorp.",
              reply: [
                "You would like to delete something. At the customer with the legal hold. While the lawyers sit in the lobby.",
                "Say it differently.",
              ],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "engine-move",
                  say: "I would like to *repair* something at Megacorp. `edit` in `loaf-megacorp`, one hour.",
                  reply: ["Much better. You could work in security. Granted."],
                  grants: [{ role: "edit", namespace: "loaf-megacorp" }],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "dana",
          text: "A LAWYER HAS PUT A SLICE OF COLD BREAD ON MY DESK AND SAID “EXHIBIT A”. THEN THEY TOOK A PICTURE OF MY FACE.",
        },
        {
          who: "priya",
          text: "why would 1 and 2 wait for 0? what does the order protect? think about it. i will think about lunch",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "40,000 toasters. All of them at once. You can feel it in the floor.",
        },
        {
          who: "bob",
          text: "The torn file has a new name, a date and a witness. I have printed it out. It was 41 bytes. It looks good in the folder.",
        },
      ],
      props: [
        {
          id: "ada-queue-rope",
          kind: "sign",
          place: "customers",
          where: "on a velvet rope in the lobby of Megacorp",
          text: "ENGINES 1 AND 2:\nplease wait here\nuntil engine 0 is ready",
          picture:
            "A brass stand with a velvet rope, two dark machines standing behind it in a neat line",
        },
        {
          id: "ada-exhibits",
          kind: "food",
          place: "kitchen",
          where: "in the freezer compartment, in evidence bags",
          text: "EXHIBIT A: toast, cold\nEXHIBIT B: toast, colder\nEXHIBIT C: DO NOT EAT\nEXHIBIT D:",
          inspect: "The bag of exhibit D is empty. There are crumbs, and a boarding pass.",
        },
        {
          id: "ada-lawyer-chairs",
          kind: "letter",
          place: "lobby",
          where: "on the eleventh folding chair",
          text: "Reserved for\nBROWN, BROWN, BROWN\nBURNT & PARTNERS",
        },
      ],
    },
    {
      id: "weekend-off",
      title: "Just for the Weekend",
      place: "customers",
      clock: "10:15",
      alert:
        "WARNING loaf-grandma: last backup was 1,565 days ago, and none is running. (Snoozed 1,564 times)",
      fault: [
        {
          patch: backup,
          merge: {
            metadata: {
              annotations: {
                note: "switched off just for the weekend, the disk was slow. back on monday. - w. (26 Nov 2021)",
              },
            },
            spec: { suspend: true },
          },
        },
        {
          patch: "loaf-grandma/secret/db-credentials",
          merge: {
            metadata: { annotations: { rotated: "last month, by the book. bob" } },
            data: { password: btoa("strawberry-2026") },
          },
        },
      ],
      settle: 20,
      symptoms: [{ that: backup, path: "spec.suspend", is: true }],
      goal: [
        { that: backup, path: "spec.suspend", is: false },
        {
          run: "kubectl get jobs -n loaf-grandma -o name | grep -q . && echo some",
          prints: "some",
        },
      ],
      solution: [
        "kubectl get cronjobs -A",
        "kubectl describe cronjob db-backup -n loaf-grandma",
        { say: "weekend-key" },
        {
          type: "kubectl edit cronjob db-backup -n loaf-grandma",
          replace: [["suspend: true", "suspend: false"]],
        },
        "kubectl create job first-in-years --from=cronjob/db-backup -n loaf-grandma",
      ],
      teaches: ["cronjobs", "jobs"],
      pages: ["ada-backups"],
      hints: [
        "Three customers have a backup every night, and one of them has had none for a while. Compare the three CronJobs: `kubectl get cronjobs -A`.",
        "Look at the column SUSPEND. Somebody switched it off “just for the weekend”. Of which year is in `kubectl describe cronjob db-backup -n loaf-grandma`.",
        "Get `edit` in `loaf-grandma`, `kubectl edit cronjob db-backup -n loaf-grandma`, `suspend: false`. And do not wait for three in the morning: `kubectl create job first-in-years --from=cronjob/db-backup -n loaf-grandma`.",
      ],
      access: [{ role: "edit", namespace: "loaf-grandma" }],
      talks: [
        {
          id: "bob-weekend",
          with: "bob",
          options: [
            {
              id: "weekend-key",
              say: "Bob, `edit` in `loaf-grandma`, two hours. Her backup has been on a weekend since 2021.",
              reply: [
                "A weekend. Since 2021.",
                "*sigh, looks out of the window*",
                "I envy the backup. Granted.",
              ],
              grants: [{ role: "edit", namespace: "loaf-grandma" }],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "marvin",
          text: "I am helping! I am making some space at Grandma's! Lots of old rows in there! I will tell you when I am done! 🚀",
        },
        {
          who: "ute",
          text: "I have found a line “backup, €0.12 a month, unused”. For once I did not switch it off. It was already off.",
        },
      ],
      solved: [
        {
          who: "priya",
          text: "it is on. good. does it *work* though? a backup is a rumour until someone looks at the job. brb",
        },
      ],
      props: [
        {
          id: "ada-weekend-note",
          kind: "postit",
          place: "customers",
          where: "on the switch of the backup machine in the parlour",
          text: "off just for the weekend\nback on monday - w.",
          inspect: "It does not say which Monday. In a way, that was honest.",
        },
        {
          id: "ada-snooze",
          kind: "thing",
          place: "noc",
          where:
            "an alarm clock on the desk under the wall of screens, the snooze button worn smooth",
          text: "backup-too-old\nSNOOZE ×1564",
        },
      ],
    },
    {
      id: "backup-says-no",
      title: "Strawberry, the Database Said, Is Not a Flavour I Know",
      place: "customers",
      clock: "10:40",
      alert:
        "CRITICAL loaf-grandma: job of `db-backup` has failed. It was the first one since 2021",
      fault: [
        {
          exec: grandmaDb,
          command: ["psql", "-U", "postgres", "-d", "toast", "-c", "DELETE FROM toasts"],
        },
      ],
      settle: 120,
      symptoms: [{ run: "kubectl get jobs -n loaf-grandma | grep -c Complete", prints: "0" }],
      goal: [{ run: "kubectl get jobs -n loaf-grandma", prints: "Complete" }],
      solution: [
        "kubectl get jobs -n loaf-grandma",
        "kubectl logs -n loaf-grandma job/first-in-years",
        "kubectl get secret db-credentials -n loaf-grandma -o jsonpath='{.data.password}' | base64 -d",
        {
          at: "database",
          type: "psql -h db.loaf-grandma -c \"ALTER USER engine PASSWORD 'strawberry-2026'\"",
        },
        "kubectl create job second-try --from=cronjob/db-backup -n loaf-grandma",
        { wait: 15 },
        "kubectl logs -n loaf-grandma job/second-try",
      ],
      alternatives: [
        [
          "kubectl exec -n loaf-grandma db-0 -- psql -U postgres -d toast -c \"ALTER USER engine WITH PASSWORD 'strawberry-2026'\"",
          "kubectl create job again --from=cronjob/db-backup -n loaf-grandma",
        ],
      ],
      teaches: ["jobs", "logs", "psql", "secret"],
      pages: ["ada-psql", "ada-rotate"],
      hints: [
        "The job ran and lost. Jobs leave their pods lying around for exactly this reason: `kubectl get jobs -n loaf-grandma`, then `kubectl logs -n loaf-grandma job/` and its name.",
        "The password in the Secret `db-credentials` is new. Has anybody told the database? A Secret is a piece of paper. The lock has to be changed as well.",
        "Read the new password with `kubectl get secret … | base64 -d`, then at the database terminal: `psql -h db.loaf-grandma -c \"ALTER USER engine PASSWORD '…'\"`. Then make a new job from the CronJob.",
      ],
      chatter: [
        {
          who: "bob",
          text: "I rotated that password myself. By the book. Page one says: change the Secret. *turns page* Oh.",
        },
        {
          who: "marvin",
          text: "All done at Grandma's! It is so tidy in there now! You can hear an echo! 🚀",
        },
      ],
      solved: [
        {
          who: "marvin",
          text: "The backup is GREEN! And super fast! It took no time at all! It is only 41 bytes! We are so efficient!",
        },
        { who: "priya", text: "41 bytes? marvin, what exactly did you tidy", after: 6 },
        { who: "marvin", text: "oh no", after: 5 },
      ],
      props: [
        {
          id: "ada-rotation-book",
          kind: "letter",
          place: "vault",
          where: "a thin book on a lectern, open at the first page",
          text: "HOW TO ROTATE A PASSWORD\n1. Change the Secret.\n(please turn over)",
          inspect:
            "The second page says: “2. Change it in the database as well.” It has never been touched. It creaks.",
        },
        {
          id: "ada-jam-shelf",
          kind: "food",
          place: "customers",
          where: "in the glass cabinet of the parlour, a row of jam jars",
          text: "2019 plum\n2020 plum\n2021 apricot (a mistake)\n2026 strawberry",
          inspect: "She labels her jam better than we label our Secrets.",
        },
      ],
    },
    {
      id: "where-clause",
      title: "DELETE FROM toasts",
      place: "customers",
      clock: "11:20",
      alert: "CRITICAL loaf-grandma: table `toasts` has 0 rows. Yesterday it had 4",
      fault: [{ wait: 1 }],
      settle: 10,
      symptoms: [{ run: `${toasts("select id from toasts")} | wc -l`, prints: "0" }],
      goal: [
        { run: toasts("select count(*) from toasts"), prints: "4" },
        { run: toasts("select result from toasts where browning = 9"), prints: "charcoal" },
        { run: toasts("select result from toasts where browning = 1"), prints: "warm bread" },
      ],
      solution: [
        { at: "database", type: 'psql -h db.loaf-grandma -c "select * from toasts"' },
        { at: "database", type: 'psql -h db.loaf-grandma -c "\\d toasts"' },
        { say: "notebook-ask" },
        {
          at: "database",
          type: "psql -h db.loaf-grandma -c \"insert into toasts (toaster_id, browning, result) values (1, 4, 'golden'), (1, 9, 'charcoal'), (2, 5, 'golden'), (2, 1, 'warm bread')\"",
        },
        { at: "database", type: 'psql -h db.loaf-grandma -c "select * from toasts"' },
      ],
      alternatives: [
        [
          { say: "notebook-truth" },
          "kubectl exec -n loaf-grandma db-0 -- psql -U postgres -d toast -c \"insert into toasts (toaster_id, browning, result) values (1, 4, 'golden'), (1, 9, 'charcoal')\"",
          "kubectl exec -n loaf-grandma db-0 -- psql -U postgres -d toast -c \"insert into toasts (toaster_id, browning, result) values (2, 5, 'golden'), (2, 1, 'warm bread')\"",
        ],
      ],
      teaches: ["psql"],
      pages: ["ada-where"],
      hints: [
        "We have a perfect backup of an empty table. Does anybody else keep a copy? Somebody careful. Somebody with a pencil.",
        "Ask Gertrud. She has written down every toast since 2019. The notebook lies on the table in the parlour.",
        "At the database terminal: `psql -h db.loaf-grandma -c \"insert into toasts (toaster_id, browning, result) values (1, 4, 'golden'), …\"`, all four lines of the notebook.",
      ],
      talks: [
        {
          id: "gertrud-notebook",
          with: "gertrud",
          options: [
            {
              id: "notebook-ask",
              say: "Dear Gertrud, do you happen to have a copy of your toast history?",
              reply: [
                "Dear young person, of course. One does not leave such things to a computer.",
                "Kitchen toaster: degree 4, golden. Kitchen toaster: degree 9, charcoal, my grandson was here. The good one: degree 5, golden. The good one: degree 1, warm bread.",
                "I shall read slowly. I know that you type with two fingers. Regards, Gertrud",
              ],
            },
            {
              id: "notebook-truth",
              say: "Dear Gertrud, we have deleted all your toast. I am very sorry.",
              reply: [
                "Dear young person, thank you for telling me. Most people say “a synchronisation issue”.",
                "The notebook lies open on the table in the parlour. Do wash your hands first. Regards, Gertrud",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "marvin",
          text: "I typed `DELETE FROM toasts` and then I wanted to type WHERE and then I was so happy with it that I pressed Enter! I am not happy any more!",
        },
        { who: "marvin", text: "But we have the backup! From after it! Oh." },
      ],
      solved: [
        {
          who: "gertrud",
          text: "Dear young person, all four are there. Please tell Marvin that I burnt down a shed in 1961. One goes on. Regards, Gertrud",
        },
        {
          who: "marvin",
          text: "She sent me a pencil. It is engraved. It says WHERE. I will keep it for ever. 🚀",
        },
      ],
      props: [
        {
          id: "ada-notebook",
          kind: "letter",
          place: "customers",
          where: "a school notebook on the lace cloth in the parlour, open, a pencil in the fold",
          text: "TOAST (since 2019)\ntoaster 1 (kitchen) | 4 | golden\ntoaster 1 (kitchen) | 9 | charcoal\ntoaster 2 (the good one) | 5 | golden\ntoaster 2 (the good one) | 1 | warm bread",
          inspect:
            "In pencil, with a ruler. Uptime: seven years. Data loss: one coffee ring, documented.",
        },
        {
          id: "ada-where-tattoo",
          kind: "poster",
          place: "customers",
          where: "cross-stitched and framed, beside the door of the parlour",
          text: "HOME IS WHERE\nTHE WHERE IS",
          picture:
            "A cross-stitch in a wooden hoop, little roses around the words, one rose has been deleted",
        },
      ],
    },
    {
      id: "released",
      title: "Released, but Not Free",
      place: "storage",
      clock: "13:30",
      alert: "WARNING loaf-megacorp: archive-reader is Pending. The lawyers would like to see 2021",
      fault: [
        { delete: "loaf-megacorp/persistentvolumeclaim/backup" },
        { wait: 30 },
        {
          apply: deployment(
            "loaf-megacorp",
            "archive-reader",
            {
              image: hub("archive-reader", "1.0.0"),
              resources: { requests: { cpu: "50m", memory: "64Mi" } },
              volumeMounts: [{ name: "archive", mountPath: "/archive" }],
            },
            {
              pod: {
                volumes: [{ name: "archive", persistentVolumeClaim: { claimName: "backup-2021" } }],
              },
            },
          ),
        },
      ],
      settle: 30,
      symptoms: [
        { run: "kubectl get pv", prints: "Released" },
        { that: reader, path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [
        {
          that: "loaf-megacorp/persistentvolumeclaim/backup-2021",
          path: "status.phase",
          is: "Bound",
        },
        { that: reader, path: "status.readyReplicas", atLeast: 1 },
        { run: "kubectl get pv | grep Released | wc -l", prints: "0" },
      ],
      solution: [
        "kubectl describe pods -n loaf-megacorp -l app=archive-reader | grep -A 4 Events",
        "kubectl get pvc -n loaf-megacorp",
        "kubectl get pv | grep -v Bound",
        { say: "cellar-key" },
        {
          type: "kubectl edit pv $(kubectl get pv | grep Released | cut -d' ' -f1)",
          replace: [
            [
              "    name: backup\n    namespace: loaf-megacorp\n    uid: ",
              "    name: backup-2021\n    namespace: loaf-megacorp\n    # old uid: ",
            ],
          ],
        },
        {
          type: "vi backup-2021.yaml",
          replace: [["", claimFile("loaf-megacorp", "backup-2021", "slow", "100Gi")]],
        },
        "kubectl apply -f backup-2021.yaml",
        "kubectl get pvc -n loaf-megacorp",
      ],
      teaches: ["pvc", "apply"],
      pages: ["ada-released"],
      hints: [
        "The reader waits for a claim `backup-2021` that nobody has made. And the old disk? `kubectl get pv` knows all disks, also those without an owner.",
        "One volume is `Released`: its data is still there, but it remembers its old claim and refuses all others. That memory is `spec.claimRef`.",
        "Get the key to the cellar from Bob. `kubectl edit pv` the released one: under `claimRef` set the name to `backup-2021` and delete the `uid` line. Then apply a claim `backup-2021` in `loaf-megacorp` with class `slow` and `100Gi`.",
      ],
      access: [{ role: "edit", namespace: "loaf-megacorp" }, { role: "storage-keeper" }],
      talks: [
        {
          id: "bob-cellar",
          with: "bob",
          options: [
            {
              id: "cellar-key",
              say: "Bob, I need to change a PersistentVolume. They are not in any namespace. Is there a role for that?",
              reply: [
                "There is. `storage-keeper`. It comes with an actual key. The last person who had it was Kevin.",
                "The third step of the cellar stairs is missing. That is not a metaphor. Granted.",
              ],
              grants: [{ role: "storage-keeper" }, { role: "edit", namespace: "loaf-megacorp" }],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "dana",
          text: "THE LAWYERS WANT TO SEE THE YEAR 2021. I SAID NOBODY WANTS TO SEE THE YEAR 2021.",
        },
        {
          who: "marvin",
          text: "I only deleted the *claim*! Not the disk! I am learning to delete smaller and smaller things! 🚀",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "They have opened 2021 and are reading it aloud to each other. One of them is crying. I think it is about the banana bread.",
        },
        {
          who: "bob",
          text: "Nothing was lost, because somebody once wrote `Retain`. *looks at the commit* Kevin. Of course.",
        },
      ],
      props: [
        {
          id: "ada-lonely-drawer",
          kind: "thing",
          place: "storage",
          where: "one drawer at the far end, unlocked, with a lamp of its own",
          text: "RELEASED\n(still full)\nremembers: backup",
          picture:
            "An old metal filing drawer, half open, a warm light inside, a faded name tag on its handle",
          inspect: "Free to go, and still wearing the ring.",
        },
        {
          id: "ada-policy-sign",
          kind: "sign",
          place: "storage",
          where: "over two doors",
          text: "← Retain | Delete →",
          inspect:
            "The left door leads to a warm room full of boxes. Behind the right one is a hole.",
        },
      ],
    },
    {
      id: "legal-hold",
      title: "Three Million Small Things",
      place: "storage",
      clock: "15:00",
      alert: "CRITICAL toast-museum: No space left on device. Disk usage: 12 %",
      fault: [{ exec: museumApp, command: ["make-thumbnails"] }],
      settle: 60,
      symptoms: [
        { that: museumApp, path: "status.readyReplicas", atMost: 0 },
        { log: museumApp, matches: "ENOSPC" },
      ],
      goal: [
        { that: museumApp, path: "status.readyReplicas", atLeast: 1 },
        { log: museumApp, never: "ENOSPC" },
      ],
      solution: [
        "kubectl logs -n console deployment/toast-museum --tail=3",
        "kubectl exec -n console deployment/toast-museum -- df -h",
        "kubectl exec -n console deployment/toast-museum -- df -i",
        "kubectl exec -n console deployment/toast-museum -- ls /museum",
        "kubectl exec -n console deployment/toast-museum -- cat /museum/thumbnails/2021/index.txt",
        "kubectl exec -n console deployment/toast-museum -- rm -rf /museum/thumbnails",
      ],
      alternatives: [
        [
          "kubectl exec -n console deployment/toast-museum -- rm -r /museum/thumbnails/2021 /museum/thumbnails/2022",
        ],
      ],
      teaches: ["exec", "pvc"],
      pages: ["ada-inodes"],
      hints: [
        "The disk says it is full, and `df -h` says that it is nearly empty. Both are telling the truth. What else can run out?",
        "`df -i` counts files, not bytes. Something in `/museum` consists of very many very small files. Look around with `ls` and read what lies there.",
        "The thumbnails can be made again from the originals, it says so in their own `index.txt`. `kubectl exec -n console deployment/toast-museum -- rm -rf /museum/thumbnails`. The originals stay. They are nailed down.",
      ],
      talks: [
        {
          id: "ute-inodes",
          with: "ute",
          options: [
            {
              id: "inodes-explain",
              say: "Ute, the disk is 12 % full and has no space left.",
              reply: [
                "I understand that perfectly. My drawer has room for four more folders, and I have run out of labels.",
                "Do computers have labels?",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "chad",
          text: "Lawyer number four is stuck between two pictures. Is that part of the exhibition? The podcast loves it.",
        },
        {
          who: "botty",
          text: "Your disk has 88 % free space! Problem solved! 🎉 I am having a very good month.",
        },
      ],
      solved: [
        {
          who: "chad",
          text: "It is so EMPTY in there! So minimal! The podcast calls it “brave”. Whoever took the small pictures down: genius.",
        },
        {
          who: "ute",
          text: "So one can own a great deal of nothing. I shall think about this in the evening.",
        },
      ],
      props: [
        {
          id: "ada-stamp-album",
          kind: "thing",
          place: "storage",
          where: "in the middle of the hall, a mountain of tiny framed pictures",
          picture:
            "A waist-high heap of stamp-sized picture frames, every one with the same slice of toast in it",
          inspect:
            "All of the same slice, from slightly different angles. One is upside down and has a red dot: sold.",
        },
        {
          id: "ada-inode-joke",
          kind: "postit",
          place: "storage",
          where: "on the back of the tank gauge, where one looks last",
          text: "bytes are not the only thing\nthat runs out. df -i. - w.",
        },
      ],
    },
  ],
  ending: [
    {
      who: "dana",
      text: "I have asked the lawyers what exactly they want us to keep. Nobody had asked them that.",
    },
    {
      who: "dana",
      text: "One slice. They meant ONE slice. The burnt one, from the 4th of March. The actual, physical one. It is called “exhibit D”.",
      after: 6,
    },
    {
      who: "chad",
      text: "Funny story! I got back late, the kitchen was dark, there was one slice in the freezer in a little bag. Bit dry. Why?",
      after: 7,
    },
    { who: "bob", text: "*There is no asterisk for this sigh.*", after: 5 },
    {
      who: "gertrud",
      text: "Dear lawyers, I have a very similar slice here. My grandson made it. I shall lend it to you, against a receipt. Regards, Gertrud",
      after: 6,
    },
    {
      who: "ute",
      text: "The case is closed. The eleven chairs have stayed here. Do we keep them?",
      after: 6,
    },
  ],
  postmortem: {
    cause: "Nobody asked what “every slice” meant. Everything was kept, except for the backup.",
    impact:
      "40,000 toasters down, four toasts deleted and restored from pencil, one exhibit eaten.",
    luck: "Gertrud does not trust computers. Somebody wrote `Retain` in 2021.",
    actions: [
      "Try to restore a backup once a month, on purpose (Priya)",
      "Ask lawyers what they mean, in the first week (Dana)",
      "WHERE first, then DELETE (Marvin, has the pencil)",
      "Lock the freezer (Bob)",
    ],
  },
  props: [
    {
      id: "ada-legal-letter",
      kind: "letter",
      place: "lobby",
      where: "in a glass frame at the reception",
      text: "LEGAL HOLD\nYou shall keep every slice\n(see appendix D)",
      inspect:
        "There is no appendix. A paper clip holds nothing. A yellow note says: “appendix is with Chad”.",
    },
    {
      id: "ada-usb-stick",
      kind: "thing",
      place: "vault",
      where: "on a velvet cushion behind glass",
      text: "BACKUP (final) (2) (use this one)",
      inspect:
        "It is a USB stick in the shape of a slice of toast. It is not a USB stick. It is a slice of toast.",
    },
    {
      id: "ada-storage-cheap",
      kind: "mug",
      place: "storage",
      where: "on top of the tank gauge",
      text: "STORAGE IS CHEAP",
      inspect: "Somebody has added in biro: “€212.40”.",
    },
  ],
};
