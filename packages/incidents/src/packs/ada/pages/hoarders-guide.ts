/** "The Hoarder's Guide to Storage": disks, databases, jobs. */
import type { Page, Place, Tier } from "../../../format";

const page = (
  id: string,
  title: string,
  place: Place,
  skills: string[],
  text: string,
  tier: Tier = 3,
): Page => ({
  id,
  book: "The Hoarder's Guide to Storage",
  title,
  tier,
  place,
  skills,
  text,
});

const YAML = `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: museum
  namespace: console
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: fast
  resources:
    requests:
      storage: 50Gi`;

export const HOARDERS_GUIDE: readonly Page[] = [
  page(
    "ada-full",
    "1. Is It Full or Just Dramatic?",
    "storage",
    ["exec"],
    "“No space left on device” is a claim, not a fact. Go and look. `kubectl exec` runs a program inside a container, next to the disk in question:\n\n```\nkubectl exec -n console accounts-db-0 -- df -h\nkubectl exec -n console accounts-db-0 -- ls -l /var/lib/postgresql/data\n```\n\nEverything after `--` belongs to the container, everything before it to kubectl. `df -h` prints one line for each file system. Look for the one that is mounted at the path of the data, and there at *Use%*.\n\nA database with a full disk is usually still alive. It answers questions and accepts no news, like an uncle. So half of the system seems healthy, and the other half says that writing does not work. Do not restart it. It will need space to start as well, and then you have a second problem, in the dark.",
  ),
  page(
    "ada-pvc",
    "2. Ordering a Bigger Drawer",
    "storage",
    ["pvc", "edit"],
    "Pods come and go, and their data should not. So the data lies on a **PersistentVolume**, and the pod orders it with a **PersistentVolumeClaim**: a slip of paper that says how much, and of what kind.\n\n```\nkubectl get pvc -n console\nkubectl get storageclass\n```\n\nIf the class says `ALLOWVOLUMEEXPANSION true`, the drawer can grow while you watch. Change the order, not the drawer:\n\n```\nkubectl edit pvc data-accounts-db-0 -n console\n```\n\nRaise the number under `spec.resources.requests.storage`, save, and wait some seconds. The lines under `status` are what is there now. Leave those alone, they are not a wish list.\n\nA claim can only grow. You cannot make it smaller again, for the same reason that nobody has ever moved into a smaller garage.",
  ),
  page(
    "ada-classes",
    "3. Words That Cannot Be Taken Back",
    "storage",
    ["pvc", "apply"],
    `A claim that stays \`Pending\` waits for somebody who can fulfil it. \`kubectl describe pvc museum -n console\` says why. A class that does not exist will not be invented for you.

Most of a claim is **immutable**: edit it, and the API server refuses. So let it go and write a new one. Scale its pod to zero first, or the claim will not leave: a claim in use is protected, and \`delete\` waits.

Put this into a file with \`vi museum.yaml\`:

\`\`\`
${YAML}
\`\`\`

Then \`kubectl apply -f museum.yaml\`. **apply** means: make the world look like this file. If the thing is missing, it is made. If it is different, it is changed. If it is the same, nothing happens, and you may apply it again whenever you feel nervous.

This is only safe while the claim is empty. Deleting a claim of class \`fast\` deletes the data as well.`,
  ),
  page(
    "ada-cron",
    "4. Things That Happen at Three in the Morning",
    "platform",
    ["cronjobs"],
    "A **CronJob** starts a Job by the clock. Its schedule has five fields: minute, hour, day, month, weekday. `0 3 * * *` is every night at three. `*/15 * * * *` is every quarter of an hour. `* * * * *` is every single minute, and is nearly always a mistake or a demo.\n\n```\nkubectl get cronjobs -A\nkubectl edit cronjob crumb-counter -n console\n```\n\nThree columns tell you nearly everything. SUSPEND: it is switched off. ACTIVE: how many are running right now. LAST SCHEDULE: whether anybody has come at all.\n\nWhat if the last one is not finished when the next is due? That is `spec.concurrencyPolicy`. `Allow` starts another one beside it, and another, until the cluster is full of people doing the same work. `Forbid` skips. `Replace` throws the old one out. If a job may ever take longer than its interval, and it will, write `Forbid`.",
  ),
  page(
    "ada-jobs",
    "5. One Thing, Then Home",
    "platform",
    ["jobs"],
    "A **Job** runs until its work is done, and then it stops. That is the whole idea. Many people envy it.\n\n```\nkubectl get jobs -n loaf-grandma\nkubectl logs -n loaf-grandma job/first-in-years\n```\n\n`Complete` is good. `Failed` means that it has tried several times (`backoffLimit`) and will not try again. The pods of a finished Job stay there on purpose, so that you can read their logs. So read them, and clean up afterwards with `kubectl delete job` and the name.\n\nYou do not need to wait until night to try out a CronJob. Take one Job out of it now:\n\n```\nkubectl create job try-it --from=cronjob/db-backup -n loaf-grandma\nkubectl get jobs -n loaf-grandma\n```\n\nA Job does not notice that you have repaired something. If it has failed, it has failed. Make a new one, under a new name. We should all be allowed to do that.",
  ),
  page(
    "ada-stateful",
    "6. Pods with a Name and a Past",
    "customers",
    ["statefulset"],
    "Pods of a Deployment are interchangeable. Pods of a **StatefulSet** are not: they are called `toast-engine-0`, `-1`, `-2`, keep those names for ever, and each has a disk of its own that waits for it when it is away: `data-toast-engine-0` belongs to number 0 and to nobody else.\n\n```\nkubectl get statefulsets -n loaf-megacorp\nkubectl get pods -n loaf-megacorp\nkubectl get pvc -n loaf-megacorp\n```\n\nThey start **in order**. Number 1 comes when 0 is ready, and 2 comes after 1. So if you see only the 0, do not look for the others. They are standing in the queue, and they are the only ones here who can. Repair the first one, and the rest follows.\n\nDeleting the pod gives you the same name with the same disk. If the trouble is **on** the disk, it will be there again. That is what the disk is for.",
  ),
  page(
    "ada-exec",
    "7. Going Inside",
    "customers",
    ["exec"],
    "Sometimes you have to go in there yourself.\n\n```\nkubectl exec -n loaf-megacorp toast-engine-0 -- ls /data/snapshots\nkubectl exec -it -n loaf-megacorp toast-engine-0 -- sh\n```\n\nThe first line runs one command and comes back. The second one opens a shell; type `exit` to come home. People forget the second part and then wonder for an hour why their laptop has no kubectl.\n\nThree rules for guests. **One:** only volumes survive. What you change elsewhere in the container is gone after the next restart, together with your fame. **Two:** move things, do not delete them. `mv file file.torn` can be undone, `rm` cannot. The difference is one word on the command line and one weekend in life. **Three:** write down what you did, in the ticket, now. Next month somebody will find a file called `000417.snap.torn` and be afraid of it.",
    2,
  ),
  page(
    "ada-backups",
    "8. The Backup of Schrödinger",
    "customers",
    ["cronjobs", "jobs"],
    "A backup that nobody has looked at is both there and not there. Open the box:\n\n```\nkubectl get cronjobs -A\nkubectl describe cronjob db-backup -n loaf-grandma\nkubectl get jobs -n loaf-grandma\n```\n\nFour questions, in this order. Is it switched **on** (SUSPEND is False)? Has it **run** (LAST SCHEDULE)? Did it **work** (the Job says Complete)? And what is **in** it? Most companies stop after the first question, and find out about the fourth one on a Tuesday.\n\nTo switch it on again: `kubectl edit cronjob db-backup -n loaf-grandma`, and make it `suspend: false`. Then start one by hand at once, while you are still suspicious.\n\nAnd whenever you switch something off “just for the weekend”, write down which weekend.",
  ),
  page(
    "ada-psql",
    "9. Talking to the Elephant",
    "storage",
    ["psql"],
    'The database is called PostgreSQL, its client is **psql**, and the machine at the storage hall has it installed. Without `-h` it goes to the accounts of the console. A customer\'s database has an address of its own:\n\n```\npsql -h db.loaf-grandma\npsql -h db.loaf-grandma -c "select * from toasts"\n```\n\nThe first line opens a conversation; `\\q` ends it. Useful there: `\\dt` lists the tables, `\\d toasts` shows the columns of one, `\\du` lists the users. A command ends with a semicolon. If nothing happens after you press Enter, you have forgotten it, and the elephant is still politely listening.\n\nFrom your laptop you get there through the pod:\n\n```\nkubectl exec -n loaf-grandma db-0 -- psql -U postgres -d toast -c "select * from toasts"\n```\n\nInside the pod nobody asks for a password. That is convenient, and it is the reason why not everybody has the right to `exec`.',
  ),
  page(
    "ada-rotate",
    "10. Changing the Lock and the Key",
    "vault",
    ["secret", "psql"],
    "A password lives in two places: in the **Secret**, where programs read it, and in the **database**, which checks it. If you change only one of them, you have invented a lock.\n\nWhat do the programs think?\n\n```\nkubectl get secret db-credentials -n loaf-grandma -o jsonpath='{.data.password}' | base64 -d\n```\n\nThen tell the database the same:\n\n```\npsql -h db.loaf-grandma -c \"ALTER USER engine PASSWORD 'the-new-one'\"\n```\n\nPrograms that are already connected notice nothing: a password is only asked for at the door. So a half rotated password can look healthy for weeks, until something restarts, or until a job comes at night that has to knock each time. When a login fails and “nobody has changed anything”, ask who changed something **last month**.",
  ),
  page(
    "ada-where",
    "11. WHERE Is the Most Important Word",
    "customers",
    ["psql"],
    "```\nselect * from toasts where browning = 9;\ndelete from toasts where browning = 9;\n```\n\nWrite the `select` first. Look at what comes out. If it is exactly what should go, change `select *` to `delete`. If you leave out the WHERE, you mean *all of it*, and the database believes you. It always believes you. That is its tragedy.\n\nTo put rows back, name the columns and give the values. The `id` comes by itself, and several rows fit into one statement:\n\n```\ninsert into toasts (toaster_id, browning, result) values (1, 4, 'golden'), (2, 5, 'golden');\n```\n\nText goes in single quotes, numbers do not. Around the whole statement on a command line go double quotes.\n\nIf you do not know which rows were there: is there a backup, a log, a printed report, a customer with a notebook? Data has a way of staying with people who care about it.",
  ),
  page(
    "ada-released",
    "12. Free, but Not Available",
    "storage",
    ["pvc"],
    "What happens to a volume when its claim is deleted? That depends on one word, the *reclaim policy*. `Delete`: gone. `Retain`: it stays, with all data, in the state **Released**.\n\n```\nkubectl get pv | grep -v Bound\n```\n\nReleased does not mean available. The volume still carries the name of its old claim, in `spec.claimRef`, with the claim's `uid`, and it will never accept another one, not even one with the same name.\n\nTo give it a new owner, open it with `kubectl edit pv` and its name. In `claimRef`, write the `name` and `namespace` of the new claim, and remove the line `uid`. Now it is reserved. Then apply a claim with exactly that name, the same storage class and not more than the size of the volume. They will find each other.\n\nVolumes live in no namespace, so changing them needs a role of its own.",
  ),
  page(
    "ada-inodes",
    "13. Very Many, Very Small",
    "storage",
    ["exec", "pvc"],
    "The disk is 12 % full and has no space left. You check the numbers. You check them again. You begin to doubt yourself, then arithmetic.\n\nA file system has two things that can run out: **bytes**, and **inodes**. An inode is a label; each file needs one, however small it is. The number is fixed when the disk is made. A few million tiny files use up all the labels long before the space.\n\n```\nkubectl exec -n console deployment/toast-museum -- df -h\nkubectl exec -n console deployment/toast-museum -- df -i\n```\n\nThe `-i` is the entire trick. Look for `IUse% 100%`. Then find out who writes so many files: thumbnails, sessions, cache entries, mails that nobody fetched. Remove what can be made again, and then talk to whoever makes it. Growing the volume helps as well, and costs money, so finance will hear of it.",
  ),
];
