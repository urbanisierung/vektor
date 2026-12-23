/** The books that lie around in the three cases. */
import type { Page, Tier } from "../../format";

const FEAR = "Networking for People Who Fear It";

const page =
  (book: string, tier: Tier) =>
  (id: string, title: string, place: Page["place"], skills: string[], text: string): Page => ({
    id,
    book,
    title,
    tier,
    place,
    skills,
    text,
  });

const fear = page(FEAR, 2);

export const NOBODY_ANSWERS_PAGES: readonly Page[] = [
  fear(
    "fear-the-front-door",
    "The Front Door",
    "lobby",
    ["ingress", "edit"],
    "Breathe. Traffic from the internet comes in through one door, and a porter called **Ingress controller** stands there with a list. Every line of the list is an **Ingress**: this host and this path go to that Service.\n\n`kubectl get ingress -A` shows all lines with their HOSTS. `kubectl describe ingress console -n console` shows where each path leads.\n\n- **404** from nginx: your host or path is not on the list.\n- **503**: it is on the list, but nobody is at home behind the Service.\n- **502**: somebody is at home and slammed the door.\n\nTo correct a line, use `kubectl edit ingress console -n console`. It opens in an editor; save and close, and it holds at once. The host must match letter by letter. The porter has no imagination. That is why he got the job.",
  ),
  fear(
    "fear-curl",
    "Knocking Politely: curl",
    "lobby",
    ["curl"],
    "Before you repair a door, knock on it. `curl` asks for a page and prints what comes back, without a browser that remembers yesterday.\n\n- `curl -i https://console.hyperloaf.example/` prints the status and the headers too. Look at the first line.\n- `curl -s` keeps the progress to itself.\n- `curl -s -o /dev/null -w '%{http_code}' http://sso.platform:8080/` prints the number alone. This one works from inside a container.\n\nA status, even a terrible one, is good news: somebody answered. The bad news has no number:\n\n- **Could not resolve host**: no such name.\n- **Connection refused**: right machine, nobody listens on that port.\n- **Timed out**: silence. A wall, or a Service with nobody behind it.\n\nKnock again after every repair. Hope is not a status code.",
  ),
  fear(
    "fear-services",
    "The Matchmaker",
    "console",
    ["endpoints", "service-selector"],
    "Pods come and go and change their address each time. A **Service** has a fixed name and keeps a list of the pods that fit. It finds them by **labels**, all of them: a selector with two labels wants pods with both.\n\n`kubectl get endpoints -n console` prints the list of addresses. `<none>` means nobody fits, or nobody who fits is ready.\n\nCompare the two sides:\n\n- `kubectl describe service console-frontend -n console`: what it is looking for, under Selector.\n- `kubectl get pods -n console --show-labels`: what there is.\n\nThen correct the selector with `kubectl edit service console-frontend -n console`, or in one line: `kubectl set selector service console-frontend app=console-frontend -n console`.\n\nNo error is ever reported for this. The matchmaker does not complain. It waits for the right one, for years.",
  ),
  fear(
    "fear-labels",
    "Name Tags at a Party",
    "console",
    ["labels", "get"],
    'Labels are name tags. Everybody believes them and nobody checks them. Whoever wears the tag gets the visitors.\n\n- `kubectl get pods -n console -l app=console-backend` lists all pods with that tag. Read the names: is one of them a stranger?\n- `kubectl get pods -n console --show-labels` prints all tags.\n- `kubectl get pods -A -L app` puts one tag in a column of its own.\n- `kubectl label pod NAME -n console app-` takes the tag `app` off a pod. The minus is not a typing mistake.\n\nA tag on a pod lasts as long as the pod. The next one is made from the **template** in the Deployment, so correct it there if it should last.\n\nIf you find a pod with the wrong tag, ask who owns it: `kubectl describe pod NAME -n console`, the line "Controlled By". Deleting the pod alone only makes its owner cook a new one.',
  ),
  fear(
    "fear-exec",
    "Going In",
    "console",
    ["exec", "logs"],
    "Sometimes you have to stand in the room to hear what is wrong. `kubectl exec` runs a command inside a container:\n\n`kubectl exec -n console deployment/console-backend -- curl -s http://localhost:8080/healthz`\n\nEverything after the two dashes happens in there. If the app answers on `localhost` but not through its Service, the app is innocent. Look at the Service: `port` is the door that callers use, `targetPort` is the door that it knocks on. `kubectl get endpoints console-backend -n console` prints that second number behind each address.\n\nFor a longer visit: `kubectl exec -it -n console deployment/console-backend -- sh`, and `exit` when you are done.\n\nWhat you change in there is gone at the next restart. Look, listen, touch nothing. Think of it as a museum with worse lighting.",
  ),
  fear(
    "fear-port-forward",
    "The Secret Passage",
    "noc",
    ["port-forward"],
    "You want to talk to one pod, without the porter, the matchmaker or the telephone book. There is a tunnel for that:\n\n`kubectl port-forward -n console deployment/console-backend 8080:8080`\n\nLeft is the port on your own machine, right is the port in the pod. While it runs, open a second terminal: `curl http://localhost:8080/ready`. Press Ctrl-C to close the passage.\n\nIt is made for questions, not for customers. Use it to divide the problem in two:\n\n- It answers through the tunnel: the app is well, and the trouble is on the way to it.\n- It does not: stop looking at the network. The network is as surprised as you are.\n\n`kubectl port-forward service/grafana 3000:3000 -n monitoring` works too, but takes just one pod of the Service. Do not leave the tunnel open over the weekend. Somebody will build on it.",
  ),
  fear(
    "fear-sometimes",
    "It Works Sometimes",
    "console",
    ["endpoints", "scale"],
    'The worst word in our trade is "sometimes". But sometimes is a fraction, and a fraction has a bottom half.\n\nA Service deals out its callers to all addresses on its list. If one call in four fails, count the list: `kubectl get endpoints console-backend -n console`. Four addresses, one of them bad? There you go.\n\nFind out who is behind them: `kubectl get pods -n console -l app=console-backend -o wide` prints the address of each pod. One will be older, younger or stranger than the others.\n\nTo take a whole Deployment off the stage without deleting it: `kubectl scale deployment NAME -n console --replicas=0`. It is still there tomorrow if you were wrong. Deleting is also possible, and feels better, until somebody asks.\n\nAnd please never answer "just press reload". That is not a repair. That is a lottery with a queue.',
  ),
  fear(
    "fear-names",
    "The Telephone Book",
    "platform",
    ["dns"],
    'Every Service has a name in the cluster\'s telephone book, **CoreDNS**. In full: `redis.platform.svc.cluster.local`, which is service, namespace, and two words that nobody can explain at parties.\n\nThe short form `redis` works only from the same namespace. From elsewhere you need at least `redis.platform`.\n\nAsk from inside a pod, because outside is another book:\n\n`kubectl exec -n console deployment/console-frontend -- nslookup redis.platform`\n\n- **NXDOMAIN** for one name, other names work: the book is fine. You have the wrong name.\n- **Nothing** works, not even `nslookup kubernetes.default`: the book itself is broken.\n\nTell these two apart before you say "DNS" aloud. Many who said it too early now work in other professions. The rest were right, which is worse, because they will never stop talking about it.',
  ),
  fear(
    "fear-config",
    "The Note on the Fridge",
    "platform",
    ["configmap", "rollout-restart"],
    "A **ConfigMap** is a note with settings that several programs read. `kubectl get configmap console-config -n console -o yaml` prints it, `kubectl edit configmap console-config -n console` changes it.\n\nWho reads it, and when?\n\n- As **environment variables**: once, at the start. A running pod never looks again. Restart it: `kubectl rollout restart deployment console-backend -n console`.\n- As **files** in a volume: the files follow after a minute or so. Whether the program looks at them again is between it and its conscience. CoreDNS does so only with the plugin `reload`. When in doubt, restart.\n\nTo see what a pod really has: `kubectl exec -n console deployment/console-backend -- env`.\n\nIf you changed the note and nothing happened, you are not going mad. Everybody has already read it. That is what notes on fridges are like.",
  ),
  fear(
    "fear-ready",
    "Are We There Yet?",
    "platform",
    ["probes", "describe", "events"],
    "**Running** means the process is alive. **Ready** means it may have visitors. Between the two stands a **readiness probe**: every few seconds Kubernetes asks a question, for example `GET /health/ready`. A status from 200 to 399 is a yes. After some bad answers the pod gets no more visitors, but it is left alone.\n\nA **liveness probe** is less patient: after some bad answers the container is restarted.\n\n`kubectl describe pods -n platform -l app=sso` prints both questions, and at the end, under Events, the answers: `Readiness probe failed: HTTP probe failed with statuscode: 404`. A 404 means that the question is wrong, not the patient.\n\nThe question is written in the Deployment: `kubectl edit deployment sso -n platform`. If it was right yesterday: `kubectl rollout undo deployment sso -n platform`.\n\nChildren in the back seat are a readiness probe with `periodSeconds: 1`.",
  ),
  fear(
    "fear-class",
    "Which Porter?",
    "lobby",
    ["ingress"],
    "A big house can have several porters. Each Ingress names its own with `ingressClassName`, and a porter reads only the lines that are meant for him. A line for a porter who does not exist is not an error. It is just very quiet.\n\n- `kubectl get ingressclass` lists the porters that there are.\n- `kubectl get ingress -A` lists all lines. An empty ADDRESS means that nobody has taken this one.\n\nAnd the opposite happens too: two lines for the same host. Then the **longest path wins**. `/toast` in one Ingress beats `/` in another, even if the second is older, wiser and correct. So when one path fails and the rest works, look for a second line: `kubectl get ingress -n loaf-grandma`.\n\nIf it is of no use to anybody, `kubectl delete ingress NAME -n loaf-grandma`. Ask the owner first. Especially that owner.",
  ),
  fear(
    "fear-always",
    "The Chapter You Were Afraid Of",
    "controlplane",
    ["dns", "configmap"],
    "So. It has happened. No name works, for anybody. Sit down.\n\nCoreDNS is a normal program in normal pods: `kubectl get pods -n kube-system -l k8s-app=kube-dns`. If they run, read their notes: `kubectl logs -n kube-system -l k8s-app=kube-dns`.\n\nWhat it knows is in a ConfigMap: `kubectl get configmap coredns -n kube-system -o yaml`. The line `kubernetes cluster.local in-addr.arpa ip6.arpa` means: for names that end like this, ask the cluster. If that zone is spelled in any other way, every Service in the house becomes a stranger.\n\nCorrect it with `kubectl edit configmap coredns -n kube-system`, then `kubectl rollout restart deployment coredns -n kube-system`.\n\nAddresses still work while names do not. That is how you prove it, and you will have to: by now nobody believes you.",
  ),
];

const seat = page("Seating for Large Parties", 3);
const casefile = (tier: Tier) => page("Case Files of a Root Cause Analyst", tier);

export const MUSICAL_CHAIRS_PAGES: readonly Page[] = [
  seat(
    "chairs-pending",
    "Reading the Usher's Excuse",
    "noc",
    ["nodes", "events"],
    "A pod that is **Pending** has no node yet. The scheduler has tried and left a note:\n\n`kubectl describe pods -n monitoring -l app=grafana`, last lines, `FailedScheduling`.\n\nIt reads like `0/6 nodes are available: 1 node(s) were unschedulable, 1 node(s) had untolerated taint, 4 node(s) didn't match Pod's node affinity/selector`. That is one reason for each node. Go through them:\n\n- **unschedulable**: somebody closed the node.\n- **untolerated taint**: something lies on the chair.\n- **didn't match selector**: the pod is choosy, see `nodeSelector`.\n- **Insufficient cpu** or **memory**: full, or the pod asks for too much.\n\nThen look at the hall: `kubectl get nodes`, and `kubectl get nodes -L disk` for a label in a column of its own.\n\nThe control plane node nearly always refuses. That is not your problem. It sees itself as management.",
  ),
  seat(
    "chairs-cordon",
    "Closed for Private Function",
    "nodes",
    ["nodes"],
    "`kubectl get nodes` may say `Ready,SchedulingDisabled`. The node is healthy, but it is **cordoned**: whoever sits stays, nobody new comes in.\n\n- `kubectl cordon node-4` closes it.\n- `kubectl uncordon node-4` opens it.\n\nBecause nobody is thrown out, a cordon hurts late: days afterwards, when a pod restarts and wants to go back to its place. Then everybody looks for what changed *today*.\n\nWho did it? The node does not say. Try `kubectl describe node node-4`: people and programs who are polite leave a note under Annotations.\n\nAnd if a node that you have opened is closed again by itself, stop opening it. You are not arguing with a person. Look for a program with a timetable: `kubectl get cronjobs -A`.",
  ),
  seat(
    "chairs-taints",
    "Towels",
    "nodes",
    ["taints"],
    "A **taint** is a towel on a chair. It has a key, a value and an effect: `towel=kevin:NoSchedule`. Pods that do not bring the matching **toleration** do not sit down there.\n\n- `NoSchedule`: nobody new.\n- `PreferNoSchedule`: only if there is no other place.\n- `NoExecute`: also those who already sit must leave.\n\nSee them all: `kubectl describe nodes | grep Taints`.\n\nLay one down: `kubectl taint nodes node-3 towel=mine:NoSchedule`. Take it away, with a minus at the end: `kubectl taint nodes node-3 towel-`. For several nodes, write them one after the other.\n\nTowels have honest uses: expensive machines, sick machines, the control plane. A towel without a note, five years old, belongs to somebody who is not coming back from the pool.",
  ),
  seat(
    "chairs-quota",
    "The Pod That Was Never Born",
    "console",
    ["quota", "describe"],
    'You want three pods and see one. None is Pending, none is crashing. The other two do not exist: the API server refused to make them.\n\nThe Deployment does not make pods. It makes a **ReplicaSet**, and that one gets the refusal. So ask it:\n\n`kubectl describe replicasets -n console -l app=console-backend`\n\nThe events say `Error creating: pods "…" is forbidden: exceeded quota`. A **ResourceQuota** limits a namespace: number of pods, CPU, memory, storage. Look at used and hard:\n\n`kubectl describe quota -n console`\n\n`kubectl edit resourcequota seating-plan -n console` changes it, if you may. Leave room for updates: during a rollout old and new pods sit side by side.\n\nQuotas are good. They stop one team from eating everything. But whoever sets one should count on a weekday.',
  ),
  seat(
    "chairs-priority",
    "Very Important Pods",
    "platform",
    ["priority"],
    'A **PriorityClass** is a name with a number. A pod carries the name in `priorityClassName`, and the higher number gets its seat first. Without a class, a pod has 0.\n\n- `kubectl get priorityclass` lists them. The two `system-…` classes belong to the house.\n- `kubectl create priorityclass vip --value=100000 --description="must never wait"` makes one.\n\nTwo traps:\n\n1. The value cannot be changed later. Delete the class and make it again.\n2. If a class is deleted, nothing happens. Pods that run keep their number. But the next pod that names it is not even made: `no PriorityClass with name vip was found`. You find that sentence in the events of its owner, for example with `kubectl describe statefulset redis -n platform`.\n\nIf everything is important, nothing is. Management may read this sentence twice.',
  ),
  seat(
    "chairs-statefulset",
    "Reserved Seating: StatefulSets",
    "platform",
    ["statefulset"],
    "A Deployment's pods are guests: any chair, any name. A **StatefulSet**'s pods are residents. They have fixed names, `redis-0`, `redis-1`, their own disk that waits for them, and they come and go in order.\n\n- `kubectl get statefulsets -A` shows how many are ready.\n- `kubectl describe statefulset redis -n platform` shows, under Events, why a pod could not be made.\n- `kubectl rollout status statefulset redis -n platform` waits for an update.\n\nIn order means: number 1 is not made before number 0 is ready. An update goes backwards, from the last to the first, and stops at the first one that does not get well.\n\nIf you have repaired the template and the broken pod still sits there, delete that pod: `kubectl delete pod redis-0 -n platform`. The disk stays, the name stays, only the mood is new.",
  ),
  seat(
    "chairs-units",
    "How Big Is an m?",
    "console",
    ["resources", "nodes"],
    "A pod says how much room it needs, in `resources.requests`. The scheduler believes every word.\n\n**CPU:** `1` is one processor. `250m` is 250 thousandths, a quarter. `250` is a data centre.\n\n**Memory:** `128Mi` is 128 mebibytes. `128M` is slightly less. `128m` is 0.128 bytes: valid, accepted, and hopeless.\n\nCompare wish and reality:\n\n- `kubectl describe pods -n console -l app=billing-worker`, under Requests.\n- `kubectl describe node node-1`, under Allocatable, and below that what is already taken.\n\nTo correct it: `kubectl set resources deployment billing-worker -n console --requests=cpu=250m,memory=128Mi`.\n\nThe **request** is the seat that is kept for you. The **limit** is the point at which you are asked to leave. Above the memory limit you are not asked.",
  ),
  seat(
    "chairs-preemption",
    "Please Get Up",
    "customers",
    ["priority", "scale"],
    "When the hall is full and a pod with a higher priority comes, the scheduler asks others to get up. That is **preemption**, and it is not a fault. It does exactly what somebody has ordered.\n\n`kubectl get events -A | grep Preempted` shows who had to leave and for whom.\n\nPriorities can be **negative**. A class with -100 is for work that may use what is left and leaves as soon as anybody else needs the chair:\n\n`kubectl create priorityclass daydream --value=-100`\n\nPods keep the number they were born with. Changing `priorityClassName` in a Deployment makes new pods, and the new, humble ones find no room while the old, proud ones still sit. So let them all get up first: `kubectl scale deployment toast-dreams -n dreams --replicas=0`, change the class, then scale up again.\n\nPending dreams are fine. That is what most dreams are.",
  ),
  seat(
    "chairs-drain",
    "Everybody Out, Please",
    "kitchen",
    ["drain"],
    "Before you open a machine, its guests must leave. `kubectl drain` closes the node and evicts the pods one by one; their owners make new ones elsewhere.\n\n`kubectl drain node-5 --ignore-daemonsets --delete-emptydir-data`\n\n- `--ignore-daemonsets`: those belong to the furniture and stay.\n- `--delete-emptydir-data`: yes, I know that their scratch paper will be lost.\n\nCheck who is left: `kubectl get pods -A -o wide --field-selector spec.nodeName=node-5`.\n\nIf it prints `Cannot evict pod as it would violate the pod's disruption budget` and tries again every five seconds, it will do so until retirement. Press Ctrl-C and turn to the page about budgets.\n\nAfterwards: `kubectl uncordon node-5`. Everybody forgets this. Nobody moves back by themselves, either; the chairs stay empty until the next restart.",
  ),
  seat(
    "chairs-pdb",
    "The Rule That Nobody May Move",
    "security",
    ["pdb"],
    "A **PodDisruptionBudget** protects a group of pods from being moved all at once. It says how many must stay up, `minAvailable`, or how many may be missing, `maxUnavailable`.\n\n`kubectl get pdb -A` prints the important column: **ALLOWED DISRUPTIONS**. If it says 0, no drain in the world gets past.\n\nThe classic mistakes:\n\n- `minAvailable: 1` for something with one replica.\n- `minAvailable: 100%`, which means: this house may never be renovated.\n- An empty selector. It selects everybody.\n\nRepair it with `kubectl edit pdb nobody-moves -n platform`, or run one more replica, so that one can go.\n\nA budget protects only against polite people: drain asks. A power cut does not ask, and neither does coffee.",
  ),
  casefile(3)(
    "case-who-did-it",
    "File 27: The Punctual Killer",
    "nodes",
    ["cronjobs", "jobs"],
    "It was raining. The same thing had happened every minute, on the minute. My clients are never on time. So it was no person.\n\nThe suspect was a **CronJob**. `kubectl get cronjobs -A` shows all of them: SCHEDULE, SUSPEND, and LAST SCHEDULE, which tells you when they last struck. Every strike leaves a **Job** behind, `kubectl get jobs -A`, and the Job leaves a pod with a log. They always write it down. They want to be caught.\n\n`kubectl logs -n platform -l app=chair-saver` was the confession.\n\n`kubectl describe cronjob chair-saver -n platform` was the motive.\n\nTo stop it without destroying evidence, set `suspend: true` with `kubectl edit cronjob chair-saver -n platform`. The timetable `*/5 * * * *` means every five minutes, `0 3 * * *` means three in the morning. I had suspected the accountant. I billed that separately.",
  ),
];

const date = page("Best Before: Certificates and Other Perishables", 4);

export const EXPIRED_PAGES: readonly Page[] = [
  date(
    "date-openssl",
    "Reading the Small Print",
    "lobby",
    ["openssl"],
    "A certificate is a passport for a server: a name, somebody who vouches for it, and a date. When a browser refuses, ask for the papers yourself:\n\n`openssl s_client -connect console.hyperloaf.example:443 -servername console.hyperloaf.example | openssl x509 -noout -subject -issuer -dates`\n\n- **notAfter** in the past: expired. Do not discuss it.\n- **subject** is somebody else: see the page about names.\n\nThe certificate usually lies in a Secret. Read it there and compare the two:\n\n`kubectl get secret console-tls -n console -o jsonpath='{.data.tls\\.crt}' | base64 -d | openssl x509 -noout -dates`\n\nIf the Secret is new and the server shows the old one, somebody has not looked for a while.\n\n`-checkend 1814400` tells you whether it ends within 21 days. Run it on a Tuesday, by daylight. Everybody else runs it at midnight.",
  ),
  date(
    "date-notary",
    "The Notary Who Never Sleeps",
    "platform",
    ["certificates"],
    '**cert-manager** makes certificates and renews them before they end. You write down what you want, in a **Certificate**: names, a duration, and the Secret to put it in. It does the rest, as long as it is running.\n\n- `kubectl get certificates -A`: READY should be True for all.\n- `kubectl describe certificate console-tls -n console`: Not After, Renewal Time, and what went wrong last.\n- `kubectl get pods -n cert-manager`: is the notary in the office?\n\nIf the pod is missing, nothing breaks. Not today. Certificates last ninety days, so the damage arrives long after everybody has forgotten the cause. That is why switching it off "to see if anybody needs it" is such a popular experiment, and why the answer always comes at night.\n\nTo bring it back: `kubectl scale deployment cert-manager -n cert-manager --replicas=1`.',
  ),
  date(
    "date-chain",
    "Follow the Papers",
    "platform",
    ["certificates"],
    "A Certificate that is not Ready has a paper trail. Every office blames the next one, so go through them in order until one gives a real reason:\n\n1. **Certificate**: `kubectl describe certificate sso-tls -n platform`. Says: waiting for a request.\n2. **CertificateRequest**: `kubectl describe certificaterequests -n platform`. Says: waiting for the issuer.\n3. **Order** and **Challenge**, only for public authorities: `kubectl get orders,challenges -A`. Can they reach us, and do they believe us?\n4. **Issuer** or **ClusterIssuer**: `kubectl describe clusterissuer letsencrypt`. Are we known there at all?\n\nThe first three are usually messengers. The truth is at the end, in one sentence, in a Message field, in English.\n\nIf you correct the last office, the others try again by themselves after a while. This is the only bureaucracy in the world of which that can be said.",
  ),
  date(
    "date-issuer",
    "In Whose Name?",
    "platform",
    ["certificates", "secret"],
    "A public authority wants an account before it signs anything. In cert-manager the account belongs to the issuer:\n\n`kubectl get clusterissuer letsencrypt -o yaml`\n\n- `email`: who is responsible.\n- `privateKeySecretRef`: the Secret with the account's key. The key *is* the account.\n\nIf the account is deactivated, a new e-mail alone does not help, because the old key still knocks. Give the issuer a new name for the key too, with `kubectl edit clusterissuer letsencrypt`. If that Secret does not exist, cert-manager makes a key and registers it.\n\nUse the address of a team, never of a person. People leave. They take their mailbox with them, and the reminders go on knocking at a bricked up door, politely, every day, for years.\n\nBefore somebody leaves, search for their name: `kubectl get clusterissuers -o yaml | grep email`.",
  ),
  date(
    "date-names",
    "It's a Nice Passport, but Is It Yours?",
    "customers",
    ["openssl", "certificates"],
    "`no alternative certificate subject name matches` means: the certificate may be perfect, but it was made out to somebody else.\n\nBrowsers look only at the list of **Subject Alternative Names**:\n\n`openssl s_client -connect megacorp.hyperloaf.example:443 -servername megacorp.hyperloaf.example | openssl x509 -noout -ext subjectAltName`\n\nThat list comes from `dnsNames` in the Certificate: `kubectl get certificate toasters-tls -n loaf-megacorp -o yaml`. Correct it with `kubectl edit certificate toasters-tls -n loaf-megacorp`, and a new one is made at once.\n\nA star covers one level: `*.hyperloaf.example` fits `megacorp.hyperloaf.example`, but not `a.megacorp.hyperloaf.example`.\n\nA public authority would have noticed the mistake, because it checks that the name is yours. An internal one signs what it is given. Trust it the way you trust a cousin with a stamp.",
  ),
  date(
    "date-old-paper",
    "New Paper, Old News",
    "operator",
    ["webhooks", "rollout-restart"],
    "An operator often guards its objects with a **webhook**: before the API server saves a change, it calls the operator over https and asks. If that call fails, and `failurePolicy` is `Fail`, nobody can change anything.\n\nThe error names the webhook and the reason: `failed calling webhook … x509: certificate has expired`.\n\n- `kubectl get validatingwebhookconfigurations` lists the guards.\n- `kubectl describe validatingwebhookconfiguration loaf-operator` shows whom they call.\n\nThen look at the Secret with the certificate. If that one is valid, compare its age with the pod's: `kubectl get pods -n loaf-system`. A mounted Secret renews itself on the disk after a minute or so, but many programs read it only once, at the start.\n\n`kubectl rollout restart deployment loaf-operator -n loaf-system`\n\nDeleting the webhook also makes the error go away. So does taking the battery out of a smoke detector.",
  ),
  date(
    "date-registry",
    "The Warehouse Wants to See Your Badge",
    "platform",
    ["registry", "secret"],
    "**ImagePullBackOff** has two families of reasons. `kubectl describe pods -n console -l app=mailer` tells you which:\n\n- **not found**: we are known, but that tag is not on the shelf.\n- **401 Unauthorized**: the shelf may be full, but we do not get in.\n\nThe badge is a Secret that the pod names under `imagePullSecrets`. Read it:\n\n`kubectl get secret registry-login -n console -o jsonpath='{.data.\\.dockerconfigjson}' | base64 -d`\n\nTo make a new one, delete the old one first, then:\n\n`kubectl create secret docker-registry registry-login -n console --docker-server=registry.hyperloaf.example --docker-username=robot --docker-password=PASSWORD`\n\nThen delete the waiting pod, or wait: it tries again, but more slowly each time, up to five minutes. It is the most patient sulk in computing.\n\nPods that already run do not notice anything. They have their image. That is why this always hits whoever restarts first.",
  ),
  date(
    "date-ghost",
    "Things That Repair Themselves Back",
    "operator",
    ["argocd"],
    "You correct an object. A minute later it is wrong again, in exactly the old way. You are not alone in the house: **Argo CD** compares the cluster with what is written in Git, and with `selfHeal` it corrects the cluster. It means well.\n\n- `argocd app list` shows its applications and whether they are Synced.\n- `argocd app get mailer` shows source, parameters and what it looks after.\n\nSo change what it believes, not what it does:\n\n`argocd app set mailer -p image.tag=1.19.7`, then `argocd app sync mailer`.\n\nEven better, change it in Git, where others can see it.\n\nIn an emergency you can ask the ghost to look away: `argocd app set mailer --sync-policy none`. Do switch it on again. A cluster in which everybody corrects things by hand is also haunted, only by more people.",
  ),
  date(
    "date-no-shell",
    "Bring Your Own Shell",
    "customers",
    ["debug"],
    "Good images are small: one program, no shell, no tools. Then `kubectl exec … -- sh` says `executable file not found`, and you stand outside.\n\n`kubectl debug` puts a second container into the running pod, with everything that you miss:\n\n`kubectl debug -it -n loaf-orbit POD --image=busybox --target=link -- sh`\n\nTake the name of the pod from `kubectl get pods -n loaf-orbit`. Both containers share the network, so `localhost` in yours is `localhost` in theirs: `wget -qO- http://localhost:6060/`. With `--target` you also see its processes, and its files under `/proc/1/root`.\n\nThe guest cannot be removed from the pod again. It leaves when the pod does.\n\nIf only a port interests you, `kubectl port-forward` is shorter. And read the annotations with `kubectl describe` first: sometimes the person who built the box has left a note. Sometimes it even helps.",
  ),
];
