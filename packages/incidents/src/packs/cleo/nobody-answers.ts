/** Case 3. Everybody changed one little thing on Thursday evening. And somebody approved it all. */
import type { App, Manifest } from "@vektor/cluster";
import type { Incident } from "../../format";
import {
  bob,
  botty,
  chad,
  dana,
  gertrud,
  healthy,
  marvin,
  olaf,
  priya,
  replaceAll,
  rye,
  ute,
} from "./kit";

const HOUSE = "https://console.hyperloaf.example/";
const LOGIN = "https://login.hyperloaf.example/";
const backend = "console/deployment/console-backend";
const frontend = "console/deployment/console-frontend";
const ready = "http://console-backend:8080/ready";

/** Keycloak answers only the paths that it has. The usual stand-in says yes to everything, also to `/thriving`. */
const keycloak: App = {
  image: "keycloak/keycloak",
  start: (c) =>
    c.log(
      `INFO  [io.quarkus] (main) Keycloak ${c.tag} on JVM (powered by Quarkus) started in 3.871s. Listening on: http://0.0.0.0:8080`,
    ),
  serve(c, port, { protocol, path = "/" }) {
    if (port !== 8080) return null;
    if (protocol === "tcp") return { status: 200, body: "" };
    if (/^\/health(\/(ready|live|started))?$/.test(path))
      return { status: 200, body: '{"status":"UP","checks":[]}\n' };
    if (path === "/" || path.startsWith("/realms/hyperloaf"))
      return { status: 200, body: '{"realm":"hyperloaf"}\n' };
    c.log(`WARN  [org.keycloak.services] (executor-thread-1) GET ${path}: no such resource`);
    return { status: 404, body: '{"error":"Could not find resource for full path"}\n' };
  },
};

const lodger: Manifest = {
  apiVersion: "apps/v1",
  kind: "Deployment",
  metadata: {
    name: "kevin-test-2",
    namespace: "console",
    creationTimestamp: "2021-06-11T16:52:09Z",
    labels: { owner: "kevin" },
    annotations: { note: "temporary. scaled to 0, so it cannot hurt anybody. sorry. - w." },
  },
  spec: {
    replicas: 0,
    selector: { matchLabels: { app: "console-backend", by: "kevin" } },
    template: {
      metadata: { labels: { app: "console-backend", by: "kevin" } },
      spec: { containers: [{ name: "web", image: "docker.io/library/nginx:1.21" }] },
    },
  },
};

const sso = healthy("platform", "sso")["spec"].template.spec.containers[0];

const loginIngress = (className: string): Manifest => ({
  apiVersion: "networking.k8s.io/v1",
  kind: "Ingress",
  metadata: { name: "sso", namespace: "platform", labels: { app: "sso" } },
  spec: {
    ingressClassName: className,
    tls: [{ hosts: ["login.hyperloaf.example"], secretName: "sso-tls" }],
    rules: [
      {
        host: "login.hyperloaf.example",
        http: {
          paths: [
            {
              path: "/",
              pathType: "Prefix",
              backend: { service: { name: "sso", port: { number: 8080 } } },
            },
          ],
        },
      },
    ],
  },
});

export const NOBODY_ANSWERS: Incident = {
  number: 3,
  id: "nobody-answers",
  title: "Nobody Answers",
  tagline: "Everybody was at home last night. Everybody says so. Without being asked.",
  tier: 2,
  after: ["first-day"],
  briefing:
    "Friday, 8:02. The console does not answer. The pods in it are green, all of them, and green is what you look at first. Nobody changed anything on Thursday evening: you know this because nine people have told you so, separately, before you asked. Management has hired a Root Cause Analyst. He is paid by the hour, he wears his hat indoors, and he has already solved it. It is DNS. It is not DNS. You have a laptop, a list of suspects, and a visitors' book in the lobby.",
  apps: [keycloak],
  setup: [{ apply: lodger }],
  opening: [
    dana("THE CONSOLE DOES NOT ANSWER. A CUSTOMER ASKS WHETHER WE HAVE MOVED. HAVE WE MOVED?", 0),
    rye("Name's Rye. Root Cause Analyst. It was raining when they called me. It is DNS.", 4),
    rye("I have not looked yet. I don't look. I know.", 3),
    marvin("Morning! Just so you know, I did NOT change anything last night! 🚀", 5),
    ute("I did not change anything either. I mention it for the file.", 3),
    bob("*sigh* Nor did I. I was not asked. That is suspicious. I am asking me now.", 4),
    olaf("Good morning. The visitors' book is in the lobby. I only write down what I see.", 5),
  ],
  problems: [
    {
      id: "wrong-number",
      title: "Wrong Number",
      place: "lobby",
      alert: "CRITICAL probe console.hyperloaf.example: HTTP 404 from the front door",
      clock: "08:02",
      fault: [
        {
          patch: "console/ingress/console",
          merge: {
            spec: {
              rules: [
                {
                  host: "consoel.hyperloaf.example",
                  http: {
                    paths: [
                      {
                        path: "/",
                        pathType: "Prefix",
                        backend: { service: { name: "console-frontend", port: { number: 8080 } } },
                      },
                    ],
                  },
                },
              ],
            },
          },
        },
      ],
      settle: 15,
      symptoms: [{ reach: HOUSE, status: 404 }],
      goal: [{ reach: HOUSE, status: 200, body: "Your toast, as a service" }],
      solution: [
        "curl -i https://console.hyperloaf.example/",
        "kubectl get ingress -n console",
        "kubectl describe ingress console -n console",
        {
          type: "kubectl edit ingress console -n console",
          replace: [["consoel.hyperloaf.example", "console.hyperloaf.example"]],
        },
        "curl -i https://console.hyperloaf.example/",
      ],
      alternatives: [
        [
          `kubectl patch ingress console -n console --type=json -p '[{"op":"replace","path":"/spec/rules/0/host","value":"console.hyperloaf.example"}]'`,
        ],
      ],
      teaches: ["ingress", "curl", "edit"],
      pages: ["fear-the-front-door", "fear-curl"],
      hints: [
        "A 404 is an answer. Somebody was at the door, looked in a list, and did not find you. Whose list?",
        "Compare the address that customers type with the one in `kubectl get ingress -n console`, letter by letter.",
        "The rule says `consoel`. `kubectl edit ingress console -n console`, and correct the host under `rules`.",
      ],
      chatter: [
        dana("THE WEBSITE SAYS 404. THE CUSTOMER WANTS TO KNOW WHO THE OTHER 403 ARE."),
        rye("A 404. In my town that is what they put on the graves of name servers.", 8),
        olaf("08:04. A gentleman asked for the Console. Not on my list. I have a Consoel.", 9),
      ],
      solved: [
        marvin(
          "Oh! That was me! I sorted the hosts by hand and it looked right! It PASSED REVIEW!",
        ),
        rye("So the kid did it. Case closed. DNS was the accomplice.", 5),
        dana("It is a 503 now. Is that better? It is a bigger number.", 5),
      ],
      props: [
        {
          id: "visitors-book",
          kind: "letter",
          place: "lobby",
          where: "open on the reception desk",
          text: "THURSDAY\n19:58 M. Kern, in. Mittens.\n20:03 M. Kern, out. Whistling.\nLIST OF RESIDENTS: Consoel, Login, Grafana, Grandma, Megacorp, Orbit",
          inspect:
            "The handwriting is perfect. The list of residents was copied from somewhere else.",
        },
        {
          id: "not-dns-list",
          kind: "poster",
          place: "lobby",
          where: "on the wall behind the reception",
          text: "IT IS NOT DNS\nI have checked. Signed:\nMarvin 🚀\n__________\n__________\n__________",
          inspect: "There is room for nine signatures. Somebody has planned ahead.",
        },
        {
          id: "rye-card",
          kind: "thing",
          place: "lobby",
          where: "business card, stuck in the frame of the visitors' book",
          text: "R. RYE\nRoot Cause Analyst\nYour lokal detective\nSatisfaction billed",
          inspect: "A business card. It smells of rain, or of a very wet hat.",
        },
      ],
    },
    {
      id: "nobody-home",
      title: "The Lights Are On, Nobody Is Home",
      place: "console",
      alert: "CRITICAL ingress-nginx: 503, no endpoints for console/console-frontend",
      fault: [
        {
          patch: "console/service/console-frontend",
          merge: { spec: { selector: { tier: "web" } } },
        },
      ],
      settle: 15,
      symptoms: [
        { reach: HOUSE, status: 503 },
        { run: "kubectl get endpoints console-frontend -n console", prints: "<none>" },
      ],
      goal: [
        { reach: HOUSE, status: 200 },
        { that: "console/endpoints/console-frontend", path: "subsets[0].addresses[1]" },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl get endpoints -n console",
        "kubectl describe service console-frontend -n console",
        "kubectl get pods -n console --show-labels",
        {
          type: "kubectl edit service console-frontend -n console",
          replace: [["    tier: web\n", ""]],
        },
      ],
      alternatives: [
        ["kubectl set selector service console-frontend app=console-frontend -n console"],
        [
          `kubectl patch deployment console-frontend -n console -p '{"spec":{"template":{"metadata":{"labels":{"tier":"web"}}}}}'`,
          "kubectl rollout status deployment console-frontend -n console",
        ],
      ],
      teaches: ["endpoints", "service-selector", "labels"],
      pages: ["fear-services", "fear-labels"],
      hints: [
        "The pods are well. The door is open. What stands between them, and does it know the pods?",
        "`kubectl get endpoints -n console`: one line says `<none>`. Compare that Service's selector with the labels of the pods.",
        "No pod has `tier=web`. `kubectl edit service console-frontend -n console`, and take that line out of the selector.",
      ],
      chatter: [
        dana("NOW IT SAYS 'TEMPORARILY UNAVAILABLE'. HOW LONG IS A TEMPORARILY?"),
        rye("Two pods, ready since yesterday, and nobody visits. I know the feeling. DNS.", 8),
        priya("have you asked who the service thinks it's looking for? brb, my slide", 10),
      ],
      solved: [
        priya("ah. the labelling workshop. we labelled the service, then lunch came. mine, sorry"),
        rye("The brilliant one. It's always the brilliant one, or the butler, or DNS.", 5),
        dana("A 502 NOW. CUSTOMERS ARE COLLECTING THEM.", 5),
      ],
      props: [
        {
          id: "label-workshop",
          kind: "whiteboard",
          place: "console",
          where: "opposite the console's pods",
          text: "LABELLING WORKSHOP, THU 20:15\n1. Services: add tier=web  ✔\n2. Pods: add tier=web\n3. Pizza  ✔✔✔",
          inspect: "Item 2 has no tick. Item 3 has three.",
        },
        {
          id: "label-maker",
          kind: "thing",
          place: "console",
          where: "on the bench below the whiteboard",
          text: "LABEL MAKER",
          inspect: 'A label maker. It has a label. The label has a label: "label".',
        },
        {
          id: "chair-labels",
          kind: "sticker",
          place: "console",
          where: "on everything within reach of the whiteboard",
          text: "tier=chair",
          inspect:
            "The plant is `tier=plant`. The fire extinguisher is `tier=web`. That explains a lot.",
        },
      ],
    },
    {
      id: "wrong-door",
      title: "A Knock on the Wrong Door",
      place: "console",
      alert: "CRITICAL console-frontend: connect ECONNREFUSED console-backend:8080",
      fault: [
        {
          patch: "console/service/console-backend",
          merge: {
            spec: { ports: [{ name: "main", port: 8080, targetPort: 8081, protocol: "TCP" }] },
          },
        },
      ],
      settle: 20,
      symptoms: [
        { reach: ready, from: frontend, status: 0 },
        { reach: HOUSE, status: 502 },
      ],
      goal: [
        { reach: ready, from: frontend, status: 200 },
        { reach: HOUSE, status: 200 },
      ],
      // `kubectl port-forward` belongs in here as soon as the cluster can do it.
      solution: [
        "curl -s https://console.hyperloaf.example/",
        "kubectl logs -n console deployment/console-frontend --tail=5",
        "kubectl get endpoints console-backend -n console",
        "kubectl exec -n console deployment/console-backend -- curl -s http://localhost:8080/healthz",
        "kubectl get service console-backend -n console -o yaml",
        {
          type: "kubectl edit service console-backend -n console",
          replace: [["targetPort: 8081", "targetPort: 8080"]],
        },
      ],
      alternatives: [
        [
          `kubectl patch service console-backend -n console --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":8080}]'`,
        ],
      ],
      teaches: ["exec", "port-forward", "logs"],
      pages: ["fear-exec", "fear-port-forward"],
      hints: [
        "This time there are endpoints. So somebody is at home. Refused means: right house, wrong door.",
        "Ask the backend from inside its own pod, then look at the port number behind each address in `kubectl get endpoints`.",
        "The app listens on 8080, the Service sends to `targetPort: 8081`. `kubectl edit service console-backend -n console`.",
      ],
      chatter: [
        rye("Connection refused. She said that to me once, too. Her name was DNS."),
        dana("A CUSTOMER HAS REACHED US. BY WALKING HERE. WITH THE TOASTER.", 9),
        bob("*sigh* Port 8080 is the first one that every attacker tries. I am only saying it.", 9),
      ],
      solved: [
        bob("*sigh* Yes. That was me. 8081. Nobody expects 8081. Including, it turns out, us."),
        rye("The guard. Of course. Who watches the guard? I do, at a different rate.", 5),
        dana("IT WORKS! No. Yes. No. IT WORKS SOMETIMES. That is worse. I had started to hope.", 5),
      ],
      props: [
        {
          id: "port-memo",
          kind: "letter",
          place: "security",
          where: "in the tray for outgoing mail, still there",
          text: "MEMO, Thu 20:40\nPort 8080 is too well known. We move.\nStep 1: the Service.\nStep 2: tell somebody.\n                          B. Latch",
          inspect: "The memo is in the tray for outgoing mail. So is step 2.",
        },
        {
          id: "secret-port",
          kind: "postit",
          place: "security",
          where: "on Bob's monitor, face down",
          text: "new port: TOP SECRET\n(8081)",
        },
        {
          id: "door-8081",
          kind: "sign",
          place: "console",
          where: "on a door in the backend corridor that opens onto a wall",
          text: "8081\nPlease use this door",
          inspect: "Behind the door is a wall. Somebody has knocked here often: there is a dent.",
        },
      ],
    },
    {
      id: "the-lodger",
      title: "The Lodger",
      place: "console",
      alert: "WARNING console: about one request in four fails, no pattern",
      fault: [{ patch: "console/deployment/kevin-test-2", merge: { spec: { replicas: 1 } } }],
      settle: 30,
      symptoms: [{ that: "console/endpoints/console-backend", path: "subsets[0].addresses[3]" }],
      goal: [
        {
          run: "kubectl get endpoints console-backend -n console -o json | jq '.subsets[0].addresses | length'",
          prints: "3",
        },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: HOUSE, status: 200 },
      ],
      solution: [
        "curl -s https://console.hyperloaf.example/",
        "curl -s https://console.hyperloaf.example/",
        "curl -s https://console.hyperloaf.example/",
        "curl -s https://console.hyperloaf.example/",
        "kubectl logs -n console -l app=console-frontend --tail=5",
        "kubectl get endpoints console-backend -n console",
        "kubectl get pods -n console -l app=console-backend --show-labels",
        "kubectl describe deployment kevin-test-2 -n console",
        "kubectl scale deployment kevin-test-2 -n console --replicas=0",
        { wait: 60 },
      ],
      alternatives: [["kubectl delete deployment kevin-test-2 -n console", { wait: 60 }]],
      teaches: ["labels", "endpoints", "scale"],
      pages: ["fear-labels", "fear-sometimes"],
      hints: [
        '"Sometimes" is a number. How many addresses are behind the backend, and how many should there be?',
        "List what the Service finds: `kubectl get pods -n console -l app=console-backend`. One of them is not like the others.",
        "`kubectl scale deployment kevin-test-2 -n console --replicas=0`. Kevin's relic wears the backend's label.",
      ],
      chatter: [
        dana("I HAVE TOLD THE CUSTOMERS TO PRESS RELOAD. THEY ARE GETTING GOOD AT IT."),
        rye("It works three times out of four. So does my knee. DNS gets into the joints.", 8),
        botty("I found 1 article about ‘sometimes’! Did this solve your problem? 👍 / 👍", 8),
        olaf("21:10, my rounds. One lamp was off in the console. It said 0. It was very dark.", 9),
      ],
      solved: [
        olaf(
          "21:10. I switched the lamp on. I see now that I should have written that down first.",
        ),
        rye(
          "The porter! It was him all along! And the guard, the kid and the genius. It is a gang.",
          5,
        ),
        priya("that label from 2021 again? delete it when nobody is looking. nobody ever is", 6),
      ],
      props: [
        {
          id: "lamp-note",
          kind: "postit",
          place: "console",
          where: "on the plate with the replica counts",
          text: "Was at 0. Switched on.\nYou are welcome.\n– O. (night shift)",
        },
        {
          id: "lodger-key",
          kind: "thing",
          place: "lobby",
          where: "on the key board, last hook",
          text: "KEVIN-TEST-2\n(do not rent out)",
          inspect:
            "A room key with a tag. The dust on it is five years old. The hole in the dust is from Thursday.",
        },
        {
          id: "lodger-toothbrush",
          kind: "thing",
          place: "console",
          where: "in a mug beside the fourth backend pod",
          text: "WORLD'S OKAYEST BACKEND",
          inspect: "A mug with a toothbrush in it. Somebody has moved in.",
        },
      ],
    },
    {
      id: "first-names",
      title: "On First Name Terms",
      place: "platform",
      alert: "CRITICAL console-backend: 0 of 3 ready, java.net.UnknownHostException",
      fault: [
        { patch: "console/configmap/console-config", merge: { data: { REDIS_HOST: "redis" } } },
        { patch: backend, merge: { spec: { replicas: 0 } } },
        { wait: 10 },
        { patch: backend, merge: { spec: { replicas: 3 } } },
      ],
      symptoms: [
        { that: backend, path: "status.readyReplicas", atMost: 0 },
        { log: backend, matches: "UnknownHostException: redis" },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { reach: HOUSE, status: 200 },
      ],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=5",
        "kubectl get services -A | grep redis",
        "kubectl exec -n console deployment/console-frontend -- nslookup redis.platform",
        {
          type: "kubectl edit configmap console-config -n console",
          replace: [["REDIS_HOST: redis\n", "REDIS_HOST: redis.platform\n"]],
        },
        "kubectl rollout restart deployment console-backend -n console",
      ],
      alternatives: [
        // Teaches the house the first name instead.
        [
          "kubectl create service externalname redis --external-name=redis.platform.svc.cluster.local -n console",
          { wait: 60 },
        ],
      ],
      teaches: ["dns", "configmap", "rollout-restart"],
      pages: ["fear-names", "fear-config"],
      hints: [
        "It says a host is unknown. Is the telephone book broken, or is the name wrong? Look up another name and you know.",
        "`redis` alone means: redis in my own namespace. In which namespace does it live? `kubectl get services -A`.",
        "Set `REDIS_HOST: redis.platform` with `kubectl edit configmap console-config -n console`, then restart the backend.",
      ],
      chatter: [
        rye("UnknownHost. HA. Look at it! What did I say? WHAT DID I SAY?"),
        priya("does nslookup work for any other name? then it's not dns. slide 61, gotta go", 7),
        dana("RYE IS DANCING IN THE LOBBY. THE CUSTOMER WITH THE TOASTER IS CLAPPING.", 7),
        ute("What does a dot cost? We have nine characters more than necessary in that name.", 9),
      ],
      solved: [
        ute(
          "I shortened a name by nine characters. The outage cost €4,180. I withdraw the proposal.",
        ),
        rye(
          "The phone book was fine. The number was fine. Somebody used a first name. I need a drink.",
          5,
        ),
        olaf("I have added a signature to the list in the lobby. It was not DNS.", 5),
      ],
      props: [
        {
          id: "short-names",
          kind: "letter",
          place: "platform",
          where: "taped to the redis fridge",
          text: "SAVINGS PROPOSAL 112, Thu 21:30\nredis.platform = 14 characters\nredis = 5 characters\nSaved per lookup: 9. Please approve.\n\nApproved by: you",
          inspect: 'Under "Approved by" stands "you". Friendly forms they have here.',
        },
        {
          id: "redis-list",
          kind: "postit",
          place: "platform",
          where: "on the fridge handle",
          text: "This is the fridge REDIS of the family PLATFORM. For other Redises, ask them.",
        },
        {
          id: "phone-book",
          kind: "thing",
          place: "platform",
          where: "under the short leg of the fridge",
          text: "CLUSTER TELEPHONE BOOK\nnow with namespaces",
          inspect: 'Open at R. "redis, see: which one?"',
        },
      ],
    },
    {
      id: "thriving",
      title: "Running, but Is It Happy?",
      place: "platform",
      alert: "CRITICAL sso: 0 of 2 ready. console-backend: health contributor 'sso' is DOWN",
      fault: replaceAll("platform/deployment/sso", {
        readinessProbe: {
          ...sso.readinessProbe,
          httpGet: { path: "/thriving", port: 8080 },
        },
      }),
      symptoms: [
        { that: "platform/deployment/sso", path: "status.readyReplicas", atMost: 0 },
        { reach: LOGIN, status: 503 },
      ],
      goal: [
        { that: "platform/deployment/sso", path: "status.readyReplicas", atLeast: 2 },
        { reach: LOGIN, status: 200 },
        { reach: HOUSE, status: 200 },
      ],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=5",
        "kubectl get pods -n platform",
        "kubectl describe pods -n platform -l app=sso",
        "kubectl logs -n platform deployment/sso --tail=3",
        { say: "reason" },
        {
          type: "kubectl edit deployment sso -n platform",
          replace: [["path: /thriving", "path: /health/ready"]],
        },
      ],
      alternatives: [[{ say: "reason" }, "kubectl rollout undo deployment sso -n platform"]],
      teaches: ["probes", "describe", "events"],
      pages: ["fear-ready"],
      hints: [
        "The pods run. Nobody sends them visitors. Somebody asks them a question and does not like the answer.",
        "`kubectl describe pods -n platform -l app=sso`, and read the events at the end. Which path does the probe ask for?",
        "Keycloak knows `/health/ready`, not `/thriving`. Ask Bob for `platform`, then `kubectl edit deployment sso -n platform`.",
      ],
      access: [{ role: "edit", namespace: "platform" }],
      talks: [
        {
          id: "bob-platform",
          with: "bob",
          options: [
            {
              id: "urgent",
              say: "Bob, I need platform. It's urgent!!",
              reply: ["*sigh* Urgent is a mood. I need a reason. One sentence. With a noun in it."],
            },
            {
              id: "reason",
              say: "Bob, the login probes a path that does not exist, so nobody can log in. I need edit in platform to correct it.",
              reply: [
                "...",
                "That was a reason. With a cause and an effect.",
                "Edit in `platform`. I have printed your message. It hangs over my desk now.",
              ],
              delay: 6,
              grants: [{ role: "edit", namespace: "platform" }],
            },
            {
              id: "rye-says",
              say: "Bob, Mr Rye says it's DNS and I should restart everything.",
              reply: ["*sigh* I have revoked something. I will find out later what it was."],
            },
          ],
        },
      ],
      chatter: [
        chad("Quick thought (landing in 5): 'ready' is such a low bar. Are our pods THRIVING?"),
        dana("NOBODY CAN LOG IN. ONE CUSTOMER HAS TRIED THE PASSWORD OF EVERY PET HE EVER HAD.", 9),
        rye("Two bodies. Pulse, breath, no visitors. Either they're not ready or it's Sunday.", 9),
      ],
      solved: [
        chad("Oh, that was live? I edited it from the plane! We don't do ready. We do thriving."),
        bob("*sigh* The CEO has edit rights. The CEO asked for them with a noun.", 6),
        rye("The boss. It goes all the way up. Then it goes further up, to 11,000 metres.", 5),
      ],
      props: [
        {
          id: "thriving-poster",
          kind: "poster",
          place: "platform",
          where: "above the login machine",
          text: "READY IS A STATE.\nTHRIVING IS A CHOICE.",
          picture:
            "Motivational poster: a slice of toast on a mountain peak at sunrise, arms spread, slightly burnt on one side.",
          inspect:
            "The frame is new. Under it is a paler rectangle: an evacuation plan used to hang here.",
        },
        {
          id: "wellness-form",
          kind: "letter",
          place: "platform",
          where: "clipboard on the login machine",
          text: "HOW ARE YOU, POD?\n( ) ready\n( ) not ready\n(x) thriving\nPod's answer: 404",
        },
        {
          id: "bob-noun",
          kind: "sign",
          place: "security",
          where: "on Bob's counter",
          text: 'REASONS ARE ACCEPTED\nwith a subject, a verb and a noun.\n"Urgent" is an adjective.',
        },
      ],
    },
    {
      id: "engine-x",
      title: "Lost in Pronunciation",
      place: "lobby",
      alert: "CRITICAL probe login.hyperloaf.example: HTTP 404, Ingress has no address",
      fault: [{ delete: "platform/ingress/sso" }, { wait: 5 }, { apply: loginIngress("engine-x") }],
      settle: 20,
      symptoms: [
        { reach: LOGIN, status: 404 },
        { that: "platform/ingress/sso", path: "status.loadBalancer.ingress", is: undefined },
      ],
      goal: [
        { reach: LOGIN, status: 200 },
        { that: "platform/ingress/sso", path: "status.loadBalancer.ingress[0].ip" },
      ],
      solution: [
        "curl -i https://login.hyperloaf.example/",
        "kubectl get ingress -A",
        "kubectl get ingressclass",
        {
          type: "kubectl edit ingress sso -n platform",
          replace: [["ingressClassName: engine-x", "ingressClassName: nginx"]],
        },
      ],
      alternatives: [
        [`kubectl patch ingress sso -n platform -p '{"spec":{"ingressClassName":"nginx"}}'`],
      ],
      teaches: ["ingress", "curl", "get"],
      pages: ["fear-class"],
      hints: [
        "The host is right this time, letter by letter. But is anybody reading that list?",
        "In `kubectl get ingress -A` one line has no ADDRESS. Compare its CLASS with `kubectl get ingressclass`.",
        "There is no class `engine-x`. `kubectl edit ingress sso -n platform` and write `nginx`.",
      ],
      chatter: [
        botty("I made 1 file friendlier last night! It is now spelled the way it sounds! 👍 / 👍"),
        rye(
          "404 again. The killer returns to the scene. They always do, they forget their hats.",
          8,
        ),
        dana("HALF THE CUSTOMERS ARE STILL LOGGED IN. I HAVE TOLD THEM NOT TO BLINK.", 8),
      ],
      solved: [
        botty(
          "I replaced ‘nginx’ with ‘engine-x’ in 1 place! Would you like me to continue? 👍 / 👍",
        ),
        bob("*sigh* I have taken the pen away from the chat bot.", 5),
        rye(
          "The machine did it. I've been saying since the first day: never trust a cheerful one.",
          5,
        ),
      ],
      props: [
        {
          id: "how-to-say",
          kind: "poster",
          place: "lobby",
          where: "beside the lift",
          text: "HOW DO YOU SAY IT?\nnginx = engine-x\nkubectl = please don't\netcd = we do not talk about it",
          inspect:
            'Under "kubectl" people have written eleven suggestions. Three of them are coughs.',
        },
        {
          id: "botty-changelog",
          kind: "screen",
          place: "lobby",
          where: "Botty's kiosk beside the revolving door",
          text: "BOTTY\nThursday 21:58: improved the spelling of 1 file\nReviewer: you\nCustomer satisfaction: 👍 of 👍",
          inspect: '"Reviewer: you". It says that to everybody, probably.',
        },
      ],
    },
    {
      id: "sorry-page",
      title: "Dear Young Person",
      place: "customers",
      alert: "WARNING grandma.hyperloaf.example: 503 on /toast, 200 on everything else",
      fault: [
        {
          apply: {
            apiVersion: "networking.k8s.io/v1",
            kind: "Ingress",
            metadata: {
              name: "sorry",
              namespace: "loaf-grandma",
              labels: { "made-by": "dana" },
              annotations: { note: "Only until everything works again! With a heart. D." },
            },
            spec: {
              ingressClassName: "nginx",
              rules: [
                {
                  host: "grandma.hyperloaf.example",
                  http: {
                    paths: [
                      {
                        path: "/toast",
                        pathType: "Prefix",
                        backend: { service: { name: "sorry-page", port: { number: 80 } } },
                      },
                    ],
                  },
                },
              ],
            },
          },
        },
      ],
      settle: 20,
      symptoms: [{ reach: "https://grandma.hyperloaf.example/toast", status: 503 }],
      goal: [
        { reach: "https://grandma.hyperloaf.example/toast", status: 200, body: "golden" },
        { reach: "https://grandma.hyperloaf.example/", status: 200 },
      ],
      solution: [
        "curl -i https://grandma.hyperloaf.example/",
        "curl -i https://grandma.hyperloaf.example/toast",
        "kubectl get ingress -n loaf-grandma",
        "kubectl describe ingress sorry -n loaf-grandma",
        "kubectl get services -n loaf-grandma",
        { say: "please" },
        "kubectl delete ingress sorry -n loaf-grandma",
      ],
      alternatives: [
        // Dana's page then leads to the toaster, which is kinder than any apology.
        [
          { say: "please" },
          {
            type: "kubectl edit ingress sorry -n loaf-grandma",
            replace: [
              ["name: sorry-page", "name: toaster-gateway"],
              ["number: 80\n", "number: 8080\n"],
            ],
          },
        ],
      ],
      teaches: ["ingress", "endpoints", "curl"],
      pages: ["fear-class", "fear-the-front-door"],
      hints: [
        "Only one path fails. So somebody else is in charge of that path. How many doormen does this house have?",
        "`kubectl get ingress -n loaf-grandma` shows two for one host. Where does the second one send people?",
        "`sorry` leads to a Service that does not exist. Ask Gertrud with a please, then `kubectl delete ingress sorry -n loaf-grandma`.",
      ],
      access: [{ role: "edit", namespace: "loaf-grandma" }],
      talks: [
        {
          id: "gertrud-please",
          with: "gertrud",
          opens:
            "Dear young person, the front page works. The toast does not. In this order I have no use for it. Regards, Gertrud",
          options: [
            {
              id: "open-up",
              say: "I need access to your cluster.",
              reply: [
                "Dear young person, that was a sentence. It was not a question, and a word was missing. Regards, Gertrud",
              ],
              // The format's own field name.
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "please",
                  say: "Dear Gertrud, may I please come in and repair your toast?",
                  reply: [
                    "Dear young person, you may. Wipe your feet.",
                    "There are biscuits in the ConfigMap. Regards, Gertrud",
                  ],
                  delay: 6,
                  grants: [{ role: "edit", namespace: "loaf-grandma" }],
                },
                {
                  id: "policy",
                  say: "According to our terms, section 14, I may enter at any time.",
                  reply: [
                    "Dear young person, I have read section 14. I have also read section 15. Regards, Gertrud",
                  ],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        gertrud(
          "Dear young person, my toaster shows an error and a heart. I did not order the heart.",
        ),
        dana(
          "NOT GRANDMA. ANYBODY BUT GRANDMA. I MADE HER A SPECIAL PAGE SO SHE WOULD NOT WORRY.",
          8,
        ),
        rye("I've stood before killers and tax inspectors. I am not going into that parlour.", 8),
      ],
      solved: [
        gertrud(
          "Dear young person, the toast is golden. It is 9:40. Breakfast was at seven. Regards, Gertrud",
        ),
        dana("The apology page was mine. It was going to say sorry. I forgot the page. Sorry.", 5),
        rye(
          "So the apology did it. That's a new one. Eight suspects, eight confessions, no DNS.",
          5,
        ),
      ],
      props: [
        {
          id: "sorry-draft",
          kind: "letter",
          place: "customers",
          where: "on the lace cloth in Gertrud's parlour",
          text: "Dear valued customer,\nwe are sorry for\n[INSERT REASON]\nWith a heart, D.",
          inspect: 'Corrected in red ink: a comma, the word "valued", and the heart.',
        },
        {
          id: "doormat",
          kind: "thing",
          place: "customers",
          where: "in front of Gertrud's suite",
          text: "WIPE YOUR FEET\n(kubectl does not count)",
        },
        {
          id: "gertrud-log",
          kind: "letter",
          place: "customers",
          where: "a school notebook beside the toaster",
          text: "Thu 22:20. Dana C. called to say that nothing is wrong. I asked what is wrong.\nFri 07:00. No toast.\nFri 07:01. No toast.\nFri 07:02. No toast.",
          inspect: "Her monitoring has a resolution of one minute. Yours has five.",
        },
      ],
    },
    {
      id: "always-dns",
      title: "It Is Always",
      place: "controlplane",
      alert: "CRITICAL everything: no such host",
      fault: [
        {
          patch: "kube-system/configmap/coredns",
          merge: {
            data: {
              Corefile:
                ".:53 {\n    errors\n    health\n    kubernetes cluster.lokal in-addr.arpa ip6.arpa\n    forward . /etc/resolv.conf\n    cache 30\n}\n",
            },
          },
        },
        { patch: "kube-system/deployment/coredns", merge: { spec: { replicas: 0 } } },
        { wait: 5 },
        { patch: "kube-system/deployment/coredns", merge: { spec: { replicas: 2 } } },
      ],
      symptoms: [
        { reach: ready, from: frontend, status: 0 },
        { reach: HOUSE, status: 502 },
        {
          run: "kubectl exec -n console deployment/console-frontend -- nslookup kubernetes.default",
          prints: "no servers could be reached",
        },
      ],
      goal: [
        { reach: ready, from: frontend, status: 200 },
        { reach: HOUSE, status: 200 },
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
      ],
      solution: [
        "kubectl logs -n console deployment/console-backend --tail=5",
        "kubectl exec -n console deployment/console-frontend -- nslookup console-backend || true",
        "kubectl exec -n console deployment/console-frontend -- nslookup kubernetes.default || true",
        "kubectl get pods -n kube-system -l k8s-app=kube-dns",
        "kubectl get configmap coredns -n kube-system -o yaml",
        { say: "it-is-dns" },
        {
          type: "kubectl edit configmap coredns -n kube-system",
          replace: [["cluster.lokal", "cluster.local"]],
        },
        "kubectl rollout restart deployment coredns -n kube-system",
      ],
      alternatives: [
        [
          { say: "it-is-dns" },
          {
            type: "kubectl edit configmap coredns -n kube-system",
            replace: [["cluster.lokal", "cluster.local"]],
          },
          "kubectl delete pods -n kube-system -l k8s-app=kube-dns",
        ],
      ],
      teaches: ["dns", "configmap", "exec"],
      pages: ["fear-always", "fear-names"],
      hints: [
        "Try a name that must exist, such as `kubernetes.default`, from inside a pod. Now one that is not ours. Say it out loud. It's all right.",
        "The phone book lives in `kube-system`: a ConfigMap `coredns` with a `Corefile`. Read the name of the zone slowly.",
        "It says `cluster.lokal`. Priya can let you in. Edit the ConfigMap `coredns`, then `kubectl rollout restart deployment coredns -n kube-system`.",
      ],
      access: [{ role: "edit", namespace: "kube-system" }],
      talks: [
        {
          id: "priya-dns",
          with: "priya",
          options: [
            {
              id: "it-is-dns",
              say: "Priya, I can't believe I am writing this. It is DNS. No name resolves, not even kubernetes.default. I need kube-system.",
              reply: [
                "did you check it's not the service, the port, the label, the probe",
                "all eight?",
                "ok. then today it's dns. edit in kube-system. i'm so sorry. brb",
              ],
              delay: 7,
              grants: [{ role: "edit", namespace: "kube-system" }],
            },
            {
              id: "maybe-dns",
              say: "Priya, I have a feeling that it could be DNS.",
              reply: ["a feeling, or an nslookup? feelings are the other guy's department"],
            },
          ],
        },
      ],
      chatter: [
        rye(
          "I have thought about it. All night. It is not DNS. I was wrong. I retract everything.",
        ),
        marvin("Rye says it's not DNS! And we all signed that it isn't! So that's settled! 🚀", 7),
        dana("NOTHING KNOWS WHERE ANYTHING IS. THE PRINTER ASKED ME WHO I AM.", 7),
        botty("It might be DNS! I say this every time! Statistically, I am due! 👍 / 👍", 9),
      ],
      solved: [
        olaf(
          "Thursday, 22:41. Gentleman with a hat entered the control plane. 22:44. Gentleman left. Humming.",
        ),
        bob("*sigh* `cluster.lokal`. With a k. Who writes local with a k?", 6),
        rye("...", 5),
        rye(
          "I have to be right once a year. It's in the contract. I'll have to bill you for the arrest.",
          6,
        ),
      ],
      props: [
        {
          id: "rye-invoice",
          kind: "letter",
          place: "controlplane",
          where: "on the floor in front of the name server",
          text: "INVOICE\nFinding the cause: 1 h\nPreparing the cause: 3 min\nLokal travel: €12\nTotal: see my hat",
          inspect:
            '"Preparing the cause". Wet footprints lead to the name server, and more slowly away from it.',
        },
        {
          id: "wet-hat",
          kind: "thing",
          place: "controlplane",
          where: "on top of the CoreDNS cabinet",
          inspect: 'A hat, still damp. Sewn into the lining: "If found, return to any lokal bar."',
        },
        {
          id: "days-since-dns",
          kind: "sign",
          place: "controlplane",
          where: "over the door",
          text: "DAYS SINCE IT WAS DNS:\n0",
          inspect: "The other digits are missing. They were never needed.",
        },
      ],
    },
  ],
  ending: [
    dana(
      "Everything answers. All of it. The customer with the toaster is having breakfast with us.",
    ),
    rye(
      "Nine changes, one evening. Each of them harmless. Only one question left: who let them in?",
      6,
    ),
    olaf(
      "Thursday, 22:50. All nine changes were reviewed within 41 seconds. ‘Looks good to me’, nine times.",
      6,
    ),
    bob("*sigh* The form says ‘Approved by: you’. I thought that was the form.", 6),
    priya("wait. what does your prompt say?", 6),
    marvin("Oh! Oh no! It was your first week! You were so nice about it! 🚀", 5),
    rye("I've had many clients. You're the first one I have to arrest and invoice.", 6),
  ],
  postmortem: {
    cause:
      "Nine harmless changes in one evening, each made by somebody who then went home, all approved in 41 seconds by the same person. By you.",
    impact:
      "No console from 7:00 to 11:20. One apology without a page. One Grandma without breakfast.",
    luck: "The night porter writes everything down.",
    actions: [
      "Read a change before approving it. Aloud, if it is short",
      "A test that opens the front door after every change",
      "Mr Rye may look at DNS but not touch it",
      "Give kevin-test-2 a funeral",
    ],
  },
  props: [
    {
      id: "suspects-board",
      kind: "whiteboard",
      place: "warroom",
      where: "the whole wall, with red wool between the pins",
      text: "MARVIN – at home\nPRIYA – at home, in a meeting\nBOB – at home, door locked\nOLAF – on his rounds\nUTE – at home, heating at 18°\nCHAD – above Greenland\nBOTTY – cannot leave\nDANA – on the phone\nDNS – NO ALIBI",
      picture:
        "Investigation board with pinned index cards and red wool. All the wool leads to a card that says DNS. One pin holds an empty card with a question mark, and nobody looks at it.",
      inspect: 'Eight suspects and DNS. The empty card says: "Who else was in the building?"',
    },
    {
      id: "approvals",
      kind: "letter",
      place: "warroom",
      where: "in the printer, nobody has fetched it",
      text: 'CHANGES, THURSDAY\n1 to 9: approved\n22:50:02 to 22:50:43\nComment: "LGTM" (x9)\nApproved by: you',
      inspect:
        '"Approved by: you". The coffee stain is on the line that would explain it. It is your brand of coffee.',
    },
    {
      id: "alibi-form",
      kind: "letter",
      place: "warroom",
      where: "a stack beside the board",
      text: "ALIBI (form 7b)\nI was ( ) at home ( ) in a meeting\nI changed ( ) nothing ( ) almost nothing\nIt is DNS: (x) yes",
      inspect: "The last cross is printed.",
    },
    {
      id: "lgtm-mug",
      kind: "mug",
      place: "desk",
      where: "your own mug, beside the laptop",
      text: "LGTM",
      inspect:
        'A welcome present from your first week. "Looks good to me." You have used it a lot.',
    },
  ],
};
