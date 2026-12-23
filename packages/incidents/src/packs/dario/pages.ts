/** "Runbook, Final Final v2": what Kevin left behind for the worst day. */
import type { Page } from "../../format";

const BOOK = "Runbook, Final Final v2";
const page = (
  id: string,
  title: string,
  tier: Page["tier"],
  place: Page["place"],
  skills: readonly string[],
  text: string,
): Page => ({ id, book: BOOK, title, tier, place, skills, text });

export const PAGES: readonly Page[] = [
  page(
    "w-operator",
    "The Robot Is Right",
    5,
    "operator",
    ["operator", "crd", "scale", "delete-pod"],
    `An **operator** is a program that compares what you ordered with what is there, and repairs the difference, for ever. Our order is a \`Loaf\`: \`kubectl get loaves\`. Our robot is a Deployment: \`kubectl get deployment loaf-operator -n loaf-system\`.

If you change something by hand that the operator owns, it changes it back. This is not rude. It is the job. If you switch the operator off, nothing breaks. That is the trap: from then on every small mistake stays.

If many things are wrong in many places at once, do not repair them. Look for the one who normally does: \`kubectl logs -n loaf-system deployment/loaf-operator\`.

A program that reads a setting only at its start does not notice that it is right again. Give it a new start. For a StatefulSet that is not ready, \`rollout restart\` waits politely for the sick pod to recover first, which it never does. Delete the pod: \`kubectl delete pod toast-engine-0 -n loaf-grandma\`.`,
  ),
  page(
    "w-quota",
    "Pods That Were Never Born",
    5,
    "customers",
    ["quota", "events", "describe", "patch"],
    `Sometimes a StatefulSet wants six pods, has three, and there is nothing Pending. Then the other three were refused before they existed, and you cannot describe a pod that does not exist. Describe the one who tried to make it: \`kubectl describe statefulset toast-engine -n loaf-megacorp\`. The last lines are events. Read them.

**exceeded quota** means that a ResourceQuota limits this namespace: \`kubectl describe resourcequota -n loaf-megacorp\` shows used and hard side by side. To raise a limit, edit it, or patch exactly one field:

\`kubectl patch resourcequota NAME -n loaf-megacorp --type merge -p '{"spec":{"hard":{"pods":"12"}}}'\`

A quota has an owner, and the owner had a reason. Ask first. Bring a number. After that the controller tries again on its own, a little later each time, so give it a minute.`,
  ),
  page(
    "w-requests",
    "Full, but Idle",
    5,
    "nodes",
    ["top", "nodes", "resources", "namespaces"],
    `A **request** is a towel on a deck chair. The scheduler counts towels, not people. So a node can be full while it does nothing at all, and the next pod stays Pending with \`Insufficient cpu\`.

Count the towels: \`kubectl describe node node-3\`, under **Allocated resources** and in the table of pods above it. Count the people: \`kubectl top nodes\` and \`kubectl top pods -A --sort-by=cpu\`. A large difference has an owner. Find the namespace, then the Deployment, then the human.

Then scale it down: \`kubectl scale deployment --all --replicas=0 -n NAMESPACE\`, or give it an honest request: \`kubectl set resources deployment --all --requests=cpu=5m -n NAMESPACE\`. The Pending pods find their seats by themselves. You do not have to delete them. They have waited long enough.`,
  ),
  page(
    "w-overlap",
    "Jobs That Meet Themselves",
    5,
    "platform",
    ["cronjobs", "jobs", "rabbitmqctl", "scale"],
    `If a CronJob starts every minute and each run takes ten, then after ten minutes there are ten. \`concurrencyPolicy: Allow\` is the default. For most jobs \`Forbid\` is what you wanted.

Stop it in this order. First the next ones: \`kubectl patch cronjob NAME -n console -p '{"spec":{"suspend":true}}'\`. This does not touch those that already run: \`kubectl get jobs -n console\`, then \`kubectl delete jobs -l KEY=VALUE -n console\`.

Then the queue: \`kubectl exec -n platform rabbitmq-0 -- rabbitmqctl list_queues name messages consumers\`. You can empty it with \`purge_queue mails\`, but good mails die with the bad ones. It is kinder to add consumers for some minutes: \`kubectl scale deployment mailer -n console --replicas=5\`. Look again. Scale back afterwards. Nobody ever scales back afterwards.`,
  ),
  page(
    "w-static",
    "Who Schedules the Scheduler",
    5,
    "controlplane",
    ["static-pods", "logs"],
    `The scheduler gives every pod its node. But the scheduler is a pod itself, so who gave it one? Nobody. The kubelet on control-1 reads files from \`/etc/kubernetes/manifests\` and runs what they say. That is a **static pod**. In \`kubectl get pods -n kube-system\` you see only its reflection; deleting the reflection changes nothing.

To repair one, edit its file on the machine: \`vi /etc/kubernetes/manifests/kube-scheduler.yaml\`. Save, wait up to a minute, done. There is no apply. To stop one, move its file out of the directory. Move, not rename: a \`.bak\` in there is read as well.

Signs: no scheduler, and new pods stay Pending **without any event**. No controller-manager, and nothing heals or scales. No API server, and you are talking to yourself.`,
  ),
  page(
    "w-crictl",
    "When kubectl Has Nobody to Ask",
    5,
    "controlplane",
    ["crictl"],
    `\`kubectl\` asks the API server. If that is down, ask the machine. \`crictl\` talks to the container runtime, right there, without any cluster.

\`crictl ps -a\` lists all containers of this node, the dead ones too. Look at STATE and ATTEMPT: a high number is somebody who keeps trying. \`crictl logs --tail=20 CONTAINER_ID\` prints the log. The first letters of the id are enough.

Read from the bottom up. If the API server says that it cannot reach \`127.0.0.1:2379\`, then it is not the patient. It is the witness. The patient is etcd. And if the kubelet itself is silent: \`journalctl -u kubelet -n 50\`. Below that there is only the power switch, and I have taped it.`,
  ),
  page(
    "w-refused",
    "Refused, Forbidden, Timeout",
    5,
    "controlplane",
    ["crictl", "static-pods"],
    `Three ways in which a cluster says no. They mean three different walks.

**connection refused**: the machine is there, but nobody listens on the port. The program is down or on another port. Go to the machine. \`crictl ps -a\`, then the file in \`/etc/kubernetes/manifests\`.

**i/o timeout**: nobody answers at all. The way is blocked, or the machine is off. Check the network, then the coffee.

**Forbidden**: everything works, and it does not want you. Check your rights: \`kubectl auth can-i --list\`. If yesterday it was allowed and nobody has changed a role, then ask what became of the roles.

One quick test for the whole control plane, once somebody answers: \`kubectl get --raw='/readyz?verbose'\`. Each line is one organ.`,
  ),
  page(
    "w-etcd-full",
    "etcd Is Not a Database for Toast",
    5,
    "controlplane",
    ["etcd"],
    `etcd keeps every object of the cluster. It has a limit: 2 GB, or what \`--quota-backend-bytes\` in its manifest says. \`etcdctl endpoint status -w table\` shows it under QUOTA. At the limit it raises an alarm and refuses every write: **mvcc: database space exceeded**. Reading and deleting still work.

First find out who writes so much, and stop them. Delete what they wrote. Then, on control-1:

\`rev=$(etcdctl endpoint status -w json | jq -r '.[0].Status.header.revision')\`

Should \`kubectl\` on the laptop not be enough, control-1 has a key of its own: \`kubectl --kubeconfig /etc/kubernetes/admin.conf get pods -A\`.

\`etcdctl compact $rev\` forgets old versions. \`etcdctl defrag\` gives the space back. \`etcdctl alarm disarm\` tells etcd that it may write again. Without the last one it stays offended for ever.

Never make room by deleting files in \`/var/lib/etcd\`. That works, in the way in which a fire makes room. Take a snapshot first: \`etcdctl snapshot save /tmp/before.db\`.`,
  ),
  page(
    "w-restore",
    "In Case of Everything",
    5,
    "legacy",
    ["backup-restore", "etcd"],
    `If the cluster has forgotten everything, breathe. The toastmaster has not. Every night at 03:00 it writes a snapshot of etcd to \`/srv/tape\`. Here: \`ls -l /srv/tape\`, then \`scp /srv/tape/etcd-0300.db control-1:/tmp/etcd-0300.db\`.

On control-1:

1. Stop both: \`mv /etc/kubernetes/manifests/etcd.yaml /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/\`
2. \`rm -rf /var/lib/etcd\`
3. \`etcdutl snapshot restore /tmp/etcd-0300.db --data-dir /var/lib/etcd --bump-revision 1000000000 --mark-compacted\`
4. Start both: \`mv /tmp/etcd.yaml /tmp/kube-apiserver.yaml /etc/kubernetes/manifests/\`

Wait two minutes. It is now 03:00. Whatever happened after that has not happened. Write down what you did since, and do it again. A backup that nobody has ever restored is a wish. I try this one on Sundays.`,
  ),
  page(
    "w-super-admin",
    "The Key That Is Not in the Cluster",
    5,
    "vault",
    ["backup-restore", "rbac"],
    `Your rights are objects: Roles and bindings, stored in etcd. If etcd is empty, then so are your rights, and even the administrator reads **Forbidden**.

For that day there is one file on control-1, \`/etc/kubernetes/super-admin.conf\`. Its certificate belongs to the group \`system:masters\`, which the API server lets through without looking at any role:

\`kubectl get namespaces --kubeconfig /etc/kubernetes/super-admin.conf\`

If you see only four of them (\`default\`, \`kube-node-lease\`, \`kube-public\`, \`kube-system\`), do not start to create the others by hand. The cluster is new. Close the terminal, walk to the room with the sign, and ignore the sign.

Use this key for nothing else. It cannot be revoked. That is why it is good, and that is why it is terrible.`,
  ),
  page(
    "w-time-travel",
    "The Morning After a Restore",
    5,
    "customers",
    ["operator", "patch", "crd"],
    `You have restored a backup. Congratulations: it is 03:00. Now make a list of what was different then.

1. **Old mistakes are back.** What you repaired this morning is broken again. You know how it goes.
2. **New orders are gone.** Compare with whoever sold something: \`kubectl get loaves\`. Order again in the Loaf, not below it, or the operator will correct you: \`kubectl patch loaf NAME --type merge -p '{"spec":{"engines":6}}'\`
3. **Rights are old.** Access that you got today is gone. Ask again. Bring coffee.
4. **The data is not old.** Databases live on volumes, not in etcd. They remember everything, also what the cluster has forgotten.

Then do it a second time, on a quiet Tuesday, without the fire. That is called a drill. It is the difference between a plan and a story.`,
  ),
  page(
    "w-cron",
    "Check Whether the Day Exists",
    3,
    "legacy",
    ["cronjobs", "jobs"],
    `Minute, hour, day of the month, month, weekday. \`0 9 * * 5\` is every Friday at nine. \`* * * * *\` is every minute, for ever. The clock is UTC, so nine is not your nine.

Kubernetes checks whether each number is possible. It does not check whether the day exists. A job for the 30th of February is accepted, listed, and never late. Look at the column **LAST SCHEDULE** in \`kubectl get cronjobs -A\`: if it says \`<none>\` and the job is a year old, it has never run, and nobody has missed it. Or everybody has, and nobody said so.

To run one now: \`kubectl create job try-it --from=cronjob/NAME -n legacy\`, then \`kubectl logs -n legacy job/try-it\`. Do that on the day you write it. Not thirteen months later.`,
  ),
];
