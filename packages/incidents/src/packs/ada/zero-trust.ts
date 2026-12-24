/** Incident 7. Who may do what: rights, accounts, walls between rooms, a vault. And who has too many keys. */
import type { Manifest } from "@vektor/cluster";
import { VAULT } from "@vektor/cluster";
import type { Incident } from "../../format";
import { deployment, hub, type TaggedApp, time } from "./shared";

const backend = "console/deployment/console-backend";
const billing = "console/deployment/billing-worker";
const operator = "loaf-system/deployment/loaf-operator";
const rotator = "platform/deployment/key-rotator";
const ROTATOR = "system:serviceaccount:platform:key-rotator";
const RBAC = "rbac.authorization.k8s.io";

/** Signs again every some seconds what the platform signs with. Needs to read and to change one Secret. */
const keyRotator: TaggedApp = {
  image: "hyperloaf/key-rotator",
  tags: ["1.3.0"],
  start: (c) =>
    c.log(`${time(c)} key-rotator ${c.tag} up. a key a day keeps the auditor away. - w.`),
  tick(c) {
    c.use(4, 40);
    if (c.age % 20 !== 5) return;
    try {
      const ref = "platform/secret/signing-key";
      const next = Number(c.api.get(ref)?.metadata.annotations?.["rotation"] ?? 0) + 1;
      c.api.patch(ref, { metadata: { annotations: { rotation: String(next) } } });
      c.log(`${time(c)} rotated signing-key, turn ${next}`);
    } catch (error) {
      c.log(`${time(c)} ERROR cannot rotate: ${(error as Error).message}`);
    }
  },
};

const bind = (name: string, role: string, subjects: object[]): Manifest => ({
  apiVersion: `${RBAC}/v1`,
  kind: "ClusterRoleBinding",
  metadata: { name },
  roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: role },
  subjects,
});
const can = (user: string, what: string): string => `kubectl auth can-i ${what} --as ${user}`;

const allowConsole = `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-console
  namespace: platform
spec:
  podSelector: {}
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector: {}
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: console
`;
const allowDns = `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: console
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
    - ports:
        - port: 53
          protocol: UDP
        - port: 53
          protocol: TCP
`;

const [butter, crumbs, kevin, bob, donut] = VAULT.shares;
const sealed = "kubectl exec -n platform vault-0 -- vault status | grep Sealed";

export const ZERO_TRUST: Incident = {
  number: 7,
  id: "keys-to-the-kingdom",
  title: "Zero Trust",
  tagline: "Bob has gone on holiday. Before that, he read a blog post.",
  tier: 3,
  briefing:
    "Bob Latch is on holiday, for the first time in nine years. The evening before, he read “Zero Trust in Ten Minutes” and carried out all of it, in eight. Since then nothing trusts anything. The robot has no papers, the queue does not open the door, and the console asks everybody who they are, including itself. And since nine o'clock a person with a clipboard has been standing in the lobby: E. Quill, inspector. Everybody whispers one word: *audit*.",
  after: ["nobody-answers"],
  apps: [keyRotator],
  setup: [
    {
      apply: {
        apiVersion: `${RBAC}/v1`,
        kind: "ClusterRole",
        metadata: {
          name: "key-clerk",
          annotations: { note: "may give rights, has none. like a waiter. - bob" },
        },
        rules: [
          {
            apiGroups: [RBAC],
            resources: ["roles", "rolebindings", "clusterroles", "clusterrolebindings"],
            verbs: [
              "get",
              "list",
              "watch",
              "create",
              "update",
              "patch",
              "delete",
              "bind",
              "escalate",
            ],
          },
          {
            apiGroups: [""],
            resources: ["users", "groups", "serviceaccounts"],
            verbs: ["impersonate"],
          },
        ],
      },
    },
    {
      apply: {
        apiVersion: "v1",
        kind: "ServiceAccount",
        metadata: { name: "key-rotator", namespace: "platform" },
      },
    },
    {
      apply: {
        apiVersion: "v1",
        kind: "Secret",
        metadata: { name: "signing-key", namespace: "platform", annotations: { rotation: "1564" } },
        type: "Opaque",
        data: { key: btoa("toast-me-once-shame-on-you") },
      },
    },
    {
      apply: bind("temporary", "cluster-admin", [
        { apiGroup: RBAC, kind: "User", name: "kevin" },
        { kind: "ServiceAccount", name: "key-rotator", namespace: "platform" },
      ]),
    },
    {
      apply: deployment(
        "platform",
        "key-rotator",
        {
          image: hub("key-rotator", "1.3.0"),
          resources: { requests: { cpu: "20m", memory: "48Mi" } },
        },
        { pod: { serviceAccountName: "key-rotator" } },
      ),
    },
  ],
  opening: [
    {
      who: "quill",
      text: "Good morning. My name is Quill. I am here for the inspection. Question 1. Who is responsible for all of this?",
    },
    {
      who: "helga",
      text: "I have given the inspector a biscuit and your name. In that order. 🌷",
      after: 6,
    },
    {
      who: "bob",
      text: "I am on a beach. I am not reachable. This is an automatic reply. *sigh* It is not automatic. What is it.",
      after: 6,
    },
  ],
  problems: [
    {
      id: "locked-out",
      title: "Forbidden",
      place: "security",
      clock: "09:02",
      alert: "INFO on-call person: access removed (policy: trust nobody, start with colleagues)",
      fault: [
        { delete: "console/rolebinding/oncall-edit" },
        { delete: "clusterrolebinding/oncall-view" },
      ],
      settle: 10,
      symptoms: [
        { run: can("you", "list pods -n console"), prints: "no" },
        { run: can("you", "delete pods -n console"), prints: "no" },
      ],
      goal: [
        { run: can("you", "list pods -A"), prints: "yes" },
        { run: can("you", "delete pods -n console"), prints: "yes" },
      ],
      solution: [
        "kubectl get pods -n console",
        "kubectl auth whoami",
        "kubectl auth can-i --list -n console",
        { say: "clerk-ask" },
        "kubectl get clusterroles",
        "kubectl create clusterrolebinding oncall-view --clusterrole=view --user=you",
        "kubectl create rolebinding oncall-edit --clusterrole=edit --user=you -n console",
        "kubectl auth can-i delete pods -n console",
      ],
      alternatives: [
        [
          { say: "clerk-crab" },
          { say: "clerk-anyway" },
          "kubectl create clusterrolebinding my-eyes --clusterrole=view --user=you",
          "kubectl create rolebinding my-hands --clusterrole=admin --user=you -n console",
        ],
      ],
      teaches: ["auth-can-i", "rbac"],
      pages: ["ada-can-i", "ada-roles"],
      hints: [
        "The cluster knows who you are and does not care. Ask it what you may still do: `kubectl auth can-i --list`.",
        "Bob can give you the right to give rights. Then you still have to write the bindings yourself: one role `view` for everywhere, one role `edit` for `console`.",
        "`kubectl create clusterrolebinding oncall-view --clusterrole=view --user=you`, then `kubectl create rolebinding oncall-edit --clusterrole=edit --user=you -n console`.",
      ],
      access: [{ role: "key-clerk" }],
      talks: [
        {
          id: "bob-beach",
          with: "bob",
          options: [
            {
              id: "clerk-ask",
              say: "Bob, I cannot see anything any more. I need `view` everywhere and `edit` in `console`. Can you bind that for me?",
              reply: [
                "No. I have sand in the keyboard. The B is broken. I cannot type “inding”.",
                "I will make you a key clerk. You may *give* rights. You do not *have* any. Fill in the forms yourself. Form 7b. In duplicate.",
                "*sigh* A crab is looking at me. It assumes breach.",
              ],
              grants: [{ role: "key-clerk" }],
            },
            {
              id: "clerk-crab",
              say: "How is the holiday, Bob?",
              reply: [
                "The hotel door opens with a card. All cards look the same. I have written a report. In the evening they put a towel shaped like a swan in my room. Nobody had asked for access.",
              ],
              // oxlint-disable-next-line unicorn/no-thenable
              then: [
                {
                  id: "clerk-anyway",
                  say: "Terrible. By the way, I have no rights at all, and the inspector is here.",
                  reply: [
                    "The swan has more rights than you. All right. You are now a key clerk. You may give. Give carefully.",
                  ],
                  grants: [{ role: "key-clerk" }],
                },
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "quill",
          text: "Question 2. Who here has a key? Question 3. Does that person know it?",
        },
        {
          who: "marvin",
          text: "I cannot do ANYTHING any more! It is very relaxing! Is this how managers feel? 🚀",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "You gave yourself only `edit`, and only there. I have shown the crab. *sigh* It did not understand how rare that is.",
        },
        {
          who: "quill",
          text: "Noted. One person with one key. Question 4. Where are the other doors?",
        },
      ],
      props: [
        {
          id: "ada-form-7b",
          kind: "letter",
          place: "security",
          where: "a waist-high stack on Bob's desk",
          text: "FORM 7b (in duplicate)\nWHO ........\nWHICH ROLE ........\nWHERE ........\nWHY ........\n☐ I will give it back",
          inspect:
            "None of the forms in the cabinet has the last box ticked. Not one. The cabinet goes back to 2017.",
        },
        {
          id: "ada-blog-print",
          kind: "letter",
          place: "security",
          where: "in the printer, still warm in spirit",
          text: "ZERO TRUST IN TEN MINUTES\nStep 1: Remove all access.\nStep 2: (members only)",
          inspect: "The rest of the article is behind a paywall. So Bob did step one, thoroughly.",
        },
      ],
    },
    {
      id: "robot-without-papers",
      title: "A Robot Without Papers",
      place: "operator",
      clock: "09:20",
      alert: "WARNING loaf-operator: reconciler error, forbidden. Customers are no longer repaired",
      fault: [
        {
          patch: "clusterrolebinding/loaf-operator",
          merge: {
            metadata: { annotations: { reviewed: "bob, 23:58, everything in order" } },
            subjects: [{ kind: "ServiceAccount", name: "loaf-operator", namespace: "loaf-sytem" }],
          },
        },
      ],
      settle: 40,
      symptoms: [{ log: operator, matches: "forbidden" }],
      goal: [
        { log: operator, never: "forbidden" },
        {
          run: can(
            "system:serviceaccount:loaf-system:loaf-operator",
            "patch statefulsets -n loaf-grandma",
          ),
          prints: "yes",
        },
      ],
      solution: [
        "kubectl logs -n loaf-system deployment/loaf-operator --tail=3",
        "kubectl get serviceaccounts -n loaf-system",
        "kubectl get clusterrolebinding loaf-operator -o yaml",
        {
          type: "kubectl edit clusterrolebinding loaf-operator",
          replace: [["namespace: loaf-sytem", "namespace: loaf-system"]],
        },
        "kubectl auth can-i list loaves --as system:serviceaccount:loaf-system:loaf-operator",
      ],
      alternatives: [
        [
          "kubectl create clusterrolebinding robot-papers --clusterrole=loaf-operator --serviceaccount=loaf-system:loaf-operator",
        ],
      ],
      teaches: ["serviceaccount", "rbac"],
      pages: ["ada-accounts"],
      hints: [
        "The robot is awake and says in its log exactly what it may not do, and under which name.",
        "Its full name is `system:serviceaccount:loaf-system:loaf-operator`. Who is the binding `loaf-operator` made out to? `kubectl get clusterrolebinding loaf-operator -o yaml`. Letter by letter.",
        "It says `loaf-sytem`. `kubectl edit clusterrolebinding loaf-operator` and put the missing `s` back.",
      ],
      chatter: [
        {
          who: "quill",
          text: "Question 5. This machine. Does it move by itself? Is there an emergency stop? Who has told it that it may?",
        },
        {
          who: "gertrud",
          text: "Dear young person, your robot is standing before my door and ringing. It says it does not know whether it may come in. I have put out a chair for it. Regards, Gertrud",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "One letter. I checked that line three times. At 23:58. By candlelight, because I had also revoked the light switch.",
        },
        {
          who: "gertrud",
          text: "Dear young person, it has come in, repaired nothing, because all was well, and bowed. Regards, Gertrud",
        },
      ],
      props: [
        {
          id: "ada-robot-passport",
          kind: "thing",
          place: "operator",
          where: "in the outstretched hand of the robot",
          text: "PASSPORT\nName: loaf-operator\nPlace of birth: LOAF-SYTEM",
          picture:
            "A small red passport with a gold slice of toast, open, a serious photo of a robot in it",
          inspect: "Stamped VOID. The photo is very good. It has practised that look.",
        },
      ],
    },
    {
      id: "unused-account",
      title: "Tidied Away",
      place: "console",
      clock: "09:45",
      alert: "CRITICAL console-backend: 0 of 3 replicas ready. No pods. No errors. No nothing",
      fault: [
        { delete: "console/serviceaccount/console-backend" },
        { patch: backend, merge: { spec: { replicas: 0 } } },
        { wait: 10 },
        { patch: backend, merge: { spec: { replicas: 3 } } },
      ],
      settle: 30,
      symptoms: [{ that: backend, path: "status.readyReplicas", atMost: 0 }],
      goal: [{ that: backend, path: "status.readyReplicas", atLeast: 3 }],
      solution: [
        "kubectl get pods -n console",
        "kubectl get replicasets -n console",
        "kubectl get events -n console | grep FailedCreate",
        "kubectl get serviceaccounts -n console",
        "kubectl create serviceaccount console-backend -n console",
      ],
      teaches: ["serviceaccount", "events"],
      pages: ["ada-no-pods"],
      hints: [
        "No pods at all, so there is no log and nothing to describe. Who was supposed to make them? Go one level up, and one more.",
        "The Deployment tells its ReplicaSet, and the ReplicaSet makes the pods, or complains: `kubectl get events -n console | grep FailedCreate`.",
        "Bob has deleted “unused” accounts. This one was in use. `kubectl create serviceaccount console-backend -n console`, then have a little patience.",
      ],
      chatter: [
        {
          who: "dana",
          text: "THE CONSOLE IS NOT BROKEN. IT IS *NOT THERE*. A CUSTOMER ASKED WHETHER WE HAVE EVER EXISTED. I SAID I WOULD CALL BACK.",
        },
        {
          who: "quill",
          text: "Question 9. This socket is empty. What was in it? Question 10. Is it missed?",
        },
      ],
      solved: [
        {
          who: "dana",
          text: "We exist! I have told the customer. They were a little disappointed. They had begun to write a poem.",
        },
        {
          who: "bob",
          text: "It had not logged in for thirty days. I thought it was unused. *pause* I have not logged in to the gym for thirty days. *longer pause*",
        },
      ],
      props: [
        {
          id: "ada-empty-desk",
          kind: "thing",
          place: "console",
          where: "three empty pod frames in a row, a small cactus in front",
          text: "ACCOUNT NOT USED?\nremoved for your safety - Bob",
          inspect:
            "The cactus has a label as well: “account not used?” It has been watered. By someone with a conscience.",
        },
      ],
    },
    {
      id: "deny-all",
      title: "The Quiet Neighbour",
      place: "platform",
      clock: "10:10",
      alert:
        "CRITICAL redis, rabbitmq, sso: connection timed out. All three report: never felt better",
      fault: [
        {
          apply: {
            apiVersion: "networking.k8s.io/v1",
            kind: "NetworkPolicy",
            metadata: {
              name: "default-deny",
              namespace: "platform",
              annotations: { note: "nobody comes in. good night. - bob" },
            },
            spec: { podSelector: {}, policyTypes: ["Ingress"] },
          },
        },
      ],
      settle: 60,
      symptoms: [
        { that: backend, path: "status.readyReplicas", atMost: 0 },
        { log: billing, matches: "ETIMEDOUT" },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { log: billing, never: "ETIMEDOUT" },
        { exists: "platform/networkpolicy/default-deny" },
      ],
      solution: [
        "kubectl logs -n console deployment/billing-worker --tail=2",
        "kubectl get pods -n platform",
        "kubectl get networkpolicies -A",
        "kubectl describe networkpolicy default-deny -n platform",
        "kubectl create rolebinding you-edit --clusterrole=edit --user=you -n platform",
        { type: "vi allow-console.yaml", replace: [["", allowConsole]] },
        "kubectl apply -f allow-console.yaml",
      ],
      teaches: ["networkpolicy", "apply"],
      pages: ["ada-walls"],
      hints: [
        "*Timed out* is not *refused*. Refused means that somebody said no. Timed out means that nobody said anything. Something between the rooms swallows the words.",
        "`kubectl get networkpolicies -A`. The policy `default-deny` lets nobody into `platform`. The inspector has already noted it down with approval, so leave it there and **add** a door: another policy that lets the namespace `console` in.",
        "Give yourself `edit` in `platform` (you are the clerk). Then apply a NetworkPolicy with `podSelector: {}` and `ingress.from` a `namespaceSelector` with `kubernetes.io/metadata.name: console`. The handbook page has it ready to copy.",
      ],
      talks: [
        {
          id: "quill-deny",
          with: "quill",
          options: [
            {
              id: "deny-delete",
              say: "May I simply remove this wall?",
              reply: [
                "Question 12. Would you also remove a wall if there were a fire behind it?",
                "The wall is a good wall. I have knocked on it. It lacks a door.",
              ],
            },
            {
              id: "deny-coffee",
              say: "Would you like a coffee?",
              reply: ["No, thank you. I have inspected the coffee machine."],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "ute",
          text: "The platform team has had no visitors since midnight, and they say it is the best Tuesday they have ever had. It is Friday. Should I be worried?",
        },
        {
          who: "quill",
          text: "Finding 1. A wall without a door. That is not safety. That is a cupboard.",
        },
      ],
      solved: [
        {
          who: "quill",
          text: "A door, with a name on it. I am putting a green sticker on it. I do not do that often.",
        },
        {
          who: "priya",
          text: "kept the deny, added the allow. you know there are people with certificates who delete the policy instead? anyway, my turn to",
        },
      ],
      props: [
        {
          id: "ada-bricked-door",
          kind: "thing",
          place: "platform",
          where: "in the passage from the console hall: a brick wall, mortar still wet",
          text: "NOBODY COMES IN.\nGood night. - Bob",
          picture:
            "A freshly bricked-up doorway in a modern machine hall, a small hanging sign, a trowel on the floor",
        },
        {
          id: "ada-green-sticker",
          kind: "sticker",
          place: "platform",
          where: "on the cache fridge, on the kettle beside it, and on the first aid kit",
          text: "INSPECTED ✓\nE. Quill",
          inspect: "Strange: the kettle has a sticker and the firewall has none.",
        },
      ],
    },
    {
      id: "forgot-dns",
      title: "I Know Who I Want to Call, but Not the Number",
      place: "console",
      clock: "10:40",
      alert:
        "CRITICAL console: getaddrinfo EAI_AGAIN for everything. Outbound rules: complete, says the comment",
      fault: [
        {
          apply: {
            apiVersion: "networking.k8s.io/v1",
            kind: "NetworkPolicy",
            metadata: {
              name: "only-whom-we-know",
              namespace: "console",
              annotations: { note: "complete list of everybody the console may talk to. - bob" },
            },
            spec: {
              podSelector: {},
              policyTypes: ["Egress"],
              egress: [
                { to: [{ podSelector: {} }] },
                {
                  to: [
                    {
                      namespaceSelector: {
                        matchLabels: { "kubernetes.io/metadata.name": "platform" },
                      },
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
      settle: 60,
      symptoms: [
        { that: backend, path: "status.readyReplicas", atMost: 0 },
        { log: billing, matches: "EAI_AGAIN" },
      ],
      goal: [
        { that: backend, path: "status.readyReplicas", atLeast: 3 },
        { log: billing, never: "EAI_AGAIN" },
        { exists: "console/networkpolicy/only-whom-we-know" },
      ],
      solution: [
        "kubectl logs -n console deployment/billing-worker --tail=2",
        "kubectl get pods -n kube-system -l k8s-app=kube-dns",
        "kubectl get networkpolicies -n console",
        "kubectl describe networkpolicy only-whom-we-know -n console",
        { type: "vi allow-dns.yaml", replace: [["", allowDns]] },
        "kubectl apply -f allow-dns.yaml",
      ],
      alternatives: [
        [
          {
            type: "kubectl edit networkpolicy only-whom-we-know -n console",
            replace: [
              [
                "  egress:\n",
                "  egress:\n  - ports:\n    - port: 53\n      protocol: UDP\n    - port: 53\n      protocol: TCP\n",
              ],
            ],
          },
        ],
      ],
      teaches: ["networkpolicy", "dns"],
      pages: ["ada-port-53"],
      hints: [
        "Bob's list names every system the console talks to. Is there one that everybody needs before they can talk to anybody?",
        "`EAI_AGAIN` means: could not ask for the address. The phone book, kube-dns, lives in `kube-system` and listens on port 53. It is not on the list.",
        'Add a second policy in `console`: `policyTypes: ["Egress"]`, `egress` with `ports` 53 UDP and TCP. Policies add up; what one of them allows is allowed.',
      ],
      chatter: [
        { who: "botty", text: "It is DNS! 🎉 I say this 400 times a day. Today I am a prophet." },
        {
          who: "bob",
          text: "The list is complete. I went through it by name. *sigh* By **name**. Oh.",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "I had allowed them to call anybody. I had forbidden them to look up the number. I have now read page two of the article. It is only this.",
        },
        {
          who: "quill",
          text: "Question 17. This telephone directory from 1998. Is it fire-resistant?",
        },
      ],
      props: [
        {
          id: "ada-guest-list",
          kind: "letter",
          place: "console",
          where: "on a lectern beside the exit, with a red cord",
          text: "THE CONSOLE MAY TALK TO:\n✓ itself\n✓ everybody in platform\n(this list is complete)",
          inspect:
            "In pencil below it: “and how do we find them? - w.” The pencil is five years older than the list.",
        },
      ],
    },
    {
      id: "sealed",
      title: "Three of Five",
      place: "vault",
      clock: "11:13",
      alert: "CRITICAL vault: sealed. Restarted at 11:12 by: a person looking for the power switch",
      fault: [{ delete: "platform/pod/vault-0" }],
      settle: 60,
      symptoms: [{ run: sealed, prints: "true" }],
      goal: [{ run: sealed, prints: "false" }],
      solution: [
        "kubectl get pods -n platform",
        { at: "vault", type: "vault status | grep -i seal" },
        { at: "vault", type: `vault operator unseal ${crumbs}` },
        { say: "seal-bob" },
        { at: "vault", type: `vault operator unseal ${bob}` },
        { at: "vault", type: `vault operator unseal ${kevin}` },
        { at: "vault", type: "vault status" },
      ],
      alternatives: [
        [
          `kubectl exec -n platform vault-0 -- vault operator unseal ${butter}`,
          `kubectl exec -n platform vault-0 -- vault operator unseal ${donut}`,
          `kubectl exec -n platform vault-0 -- vault operator unseal ${crumbs}`,
        ],
      ],
      teaches: ["vault"],
      pages: ["ada-seal"],
      hints: [
        "Vault forgets its own key at each restart. That is not a defect, that is its character. The key was cut into five parts, and any three will do.",
        "`vault status` at the vault terminal shows the progress. The five parts were given to five trustworthy people. So look where trustworthy people put things: under mugs, on fridges, in farewell cards. And ask Bob.",
        "`vault operator unseal` and a part, three times with three different parts. One is under the mug in the vault room, one in Kevin's farewell card on the legacy machine, and Bob will read you his.",
      ],
      talks: [
        {
          id: "bob-share",
          with: "bob",
          options: [
            {
              id: "seal-bob",
              say: "Bob, the vault is sealed. I need your part of the key.",
              reply: [
                "I have it with me. It is sewn into my swimming trunks. *sound of scissors*",
                `\`${bob}\`. No spaces. I did not choose it. It was generated. I do not want to talk about it.`,
              ],
            },
            {
              id: "seal-why",
              say: "Why does it take three people to open this?",
              reply: [
                "So that one alone cannot do it.",
                "I have just heard that you are doing it alone. *sigh* Carry on.",
              ],
            },
          ],
        },
        {
          id: "gertrud-share",
          with: "gertrud",
          options: [
            {
              id: "seal-gertrud",
              say: "Dear Gertrud, this is a strange question. Do you happen to have a part of our vault key?",
              reply: [
                "Dear young person, but of course. Kevin gave it to me when he left. He said I was the only one here who can keep something to herself.",
                `It reads ${donut}. I have always found the ending vulgar. Regards, Gertrud`,
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "quill",
          text: "I pressed this switch to see what it does. Question 21. What does it do?",
        },
        {
          who: "chad",
          text: "I have a key part?! That explains the napkin! I thought it was a poem. I had it framed. It is at my mother's.",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "Sealed: false. Three parts from three places, in one afternoon. That is excellent. That is also terrible. I shall have to hide them all again.",
        },
        {
          who: "quill",
          text: "The door is very thick. The hinges are oiled. The five keys were in the kitchen. I am drawing a small face in the margin.",
        },
      ],
      props: [
        {
          id: "ada-share-mug",
          kind: "mug",
          place: "vault",
          where: "beside the vault door, upside down",
          text: "TRUST ME,\nI'M ENCRYPTED",
          inspect: `Under it, on a strip of label tape: “part 2 of 5: ${crumbs}”. Beside it a coffee ring from another year.`,
        },
        {
          id: "ada-share-card",
          kind: "letter",
          place: "legacy",
          where: "a farewell card, leaning against the toastmaster-2000",
          text: "all the best, kevin!\n(signed by 31 people)",
          inspect: `On the back, small: “gave this back, nobody wanted it. part 3 of 5: ${kevin}. - w.”`,
        },
        {
          id: "ada-share-fridge",
          kind: "postit",
          place: "kitchen",
          where: "on the butter compartment, inside",
          text: `part 1 of 5\n${butter}\n(this is a SAFE place. it is cold)`,
        },
        {
          id: "ada-share-old",
          kind: "postit",
          place: "vault",
          where: "on the vault door itself, at eye level",
          text: "part 4 of 5: hunter2\n(old! do not use!)",
          inspect:
            "It is the only one that everybody has found, and the only one that does not work.",
        },
      ],
    },
    {
      id: "kevins-ghost",
      title: "Somebody Still Has a Key",
      place: "security",
      clock: "13:00",
      alert: "FINDING 14: a person who left in 2021 can delete the entire company",
      fault: [{ wait: 1 }],
      settle: 5,
      symptoms: [{ run: can("kevin", "delete namespaces"), prints: "yes" }],
      goal: [{ run: can("kevin", "delete namespaces"), prints: "no" }],
      solution: [
        "kubectl get clusterrolebindings -o wide",
        "kubectl auth can-i delete namespaces --as kevin",
        "kubectl describe clusterrolebinding temporary",
        "kubectl delete clusterrolebinding temporary",
      ],
      teaches: ["rbac", "auth-can-i"],
      pages: ["ada-who-can"],
      hints: [
        "Every right in the cluster hangs on a binding. `kubectl get clusterrolebindings -o wide` shows who has got what. Look for `cluster-admin`, and for words like “temporary”.",
        "You can ask on behalf of others: `kubectl auth can-i delete namespaces --as kevin`.",
        "`kubectl delete clusterrolebinding temporary`. And remember that it had more than one name on it.",
      ],
      chatter: [
        {
          who: "quill",
          text: "Question 24. This jacket on the coat stand. Whose is it? Question 25. Since when?",
        },
        {
          who: "helga",
          text: "Kevin's? But he returned his badge! Well, his spare badge. Well, he waved. 🌷",
        },
      ],
      solved: [
        {
          who: "helga",
          text: "I have taken his name off the birthday list as well. It was harder than I thought. We have eaten his cake without him four times.",
        },
        {
          who: "bob",
          text: "Four years and three months. He could have deleted everything, on any day. *sigh* He never even logged in to look. I am a little hurt.",
        },
      ],
      props: [
        {
          id: "ada-kevin-jacket",
          kind: "thing",
          place: "security",
          where: "on the coat stand behind the door",
          text: "back in 5 min",
          picture:
            "A corduroy jacket on a coat stand, a note pinned to it, a thin layer of dust on its shoulders",
          inspect:
            "In the pocket: a donut receipt for twelve pieces, and a note: “one of them is mine”.",
        },
        {
          id: "ada-key-board",
          kind: "whiteboard",
          place: "security",
          where: "a board with rows of hooks",
          text: "KEYS\nadmin: 1 of 1 … returned\nadmin (temporary): out\nadmin (2nd temporary): out\nbicycle shed: LOST, ALARM",
        },
      ],
    },
    {
      id: "ghost-was-working",
      title: "The Ghost Was Doing the Night Shift",
      place: "vault",
      clock: "13:30",
      alert:
        "WARNING key-rotator: cannot rotate the signing key, forbidden. First failure in 1,564 nights",
      fault: [{ delete: "clusterrolebinding/temporary" }],
      settle: 45,
      symptoms: [{ log: rotator, matches: "forbidden" }],
      goal: [
        { log: rotator, matches: "rotated signing-key" },
        { log: rotator, never: "forbidden" },
        { run: can(ROTATOR, "delete namespaces"), prints: "no" },
        { run: can(ROTATOR, "list secrets -n console"), prints: "no" },
      ],
      solution: [
        "kubectl logs -n platform deployment/key-rotator --tail=4",
        "kubectl get deployment key-rotator -n platform -o jsonpath='{.spec.template.spec.serviceAccountName}'",
        "kubectl create role key-rotator --verb=get,patch --resource=secrets --resource-name=signing-key -n platform",
        "kubectl create rolebinding key-rotator --role=key-rotator --serviceaccount=platform:key-rotator -n platform",
      ],
      alternatives: [
        [
          "kubectl create role rotate --verb=get,list,update,patch --resource=secrets -n platform",
          "kubectl create rolebinding rotate --role=rotate --serviceaccount=platform:key-rotator -n platform",
        ],
      ],
      teaches: ["rbac", "serviceaccount"],
      pages: ["ada-smallest-key"],
      hints: [
        "You took a key away from a ghost, and it turns out the ghost had a job. The binding had a second name on it. What does that program need, exactly? Its log says so, one word at a time.",
        "It must `get` and `patch` one Secret in `platform`. That is a Role (what) and a RoleBinding (who), both in the namespace `platform`. Not cluster-admin again: Quill is watching.",
        "`kubectl create role key-rotator --verb=get,patch --resource=secrets --resource-name=signing-key -n platform`, then `kubectl create rolebinding key-rotator --role=key-rotator --serviceaccount=platform:key-rotator -n platform`.",
      ],
      chatter: [
        {
          who: "quill",
          text: "Question 27. There is a small wheel in this machine that turns only at night. Nobody could tell me what it drives.",
        },
        {
          who: "marvin",
          text: "So Kevin has been gone for four years and STILL does more night shifts than me? I have mixed feelings! 🚀",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "Two verbs. One Secret. One namespace. I have read it aloud on the beach. Several people have moved away. It was worth it.",
        },
        {
          who: "quill",
          text: "It has exactly the key that it needs. In thirty years I have seen that twice. The other one was a canary.",
        },
      ],
      props: [
        {
          id: "ada-night-shift",
          kind: "letter",
          place: "vault",
          where: "a duty roster on the inside of the cabinet door",
          text: "NIGHT SHIFT\nMon Kevin\nTue Kevin\nWed Kevin\nThu Kevin\nFri Kevin (sorry)\nuntil further notice: 2021",
        },
        {
          id: "ada-tiny-key",
          kind: "thing",
          place: "vault",
          where: "on a hook of its own, under a magnifying glass",
          text: "key-rotator\n(opens 1 drawer)",
          picture: "A tiny brass key on a large hook, a magnifying glass on a stand in front of it",
        },
      ],
    },
    {
      id: "everybody",
      title: "Dear Young Person, I Can Delete Everything",
      place: "security",
      clock: "14:15",
      alert: "FINDING 15: the number of administrators is: all",
      fault: [
        {
          apply: {
            ...bind("dark-mode", "cluster-admin", [
              { apiGroup: RBAC, kind: "Group", name: "system:authenticated" },
            ]),
            metadata: {
              name: "dark-mode",
              annotations: {
                note: "chad wanted dark mode in the dashboard. now it works. marvin 🚀",
              },
            },
          },
        },
      ],
      settle: 5,
      symptoms: [{ run: can("gertrud", "delete namespaces"), prints: "yes" }],
      goal: [
        { run: can("gertrud", "delete namespaces"), prints: "no" },
        { run: can("chad", "'*' '*'"), prints: "no" },
      ],
      solution: [
        "kubectl auth can-i delete namespaces --as gertrud",
        "kubectl get clusterrolebindings -o wide | grep cluster-admin",
        "kubectl describe clusterrolebinding dark-mode",
        { say: "dark-ask" },
        "kubectl delete clusterrolebinding dark-mode",
      ],
      teaches: ["rbac"],
      pages: ["ada-groups"],
      hints: [
        "Gertrud has no binding of her own. So she has got it together with somebody else. Rights can also be given to **groups**.",
        "`kubectl get clusterrolebindings -o wide` has a column GROUPS. `system:masters` belongs there. `system:authenticated` means: everybody who has ever logged in.",
        "`kubectl delete clusterrolebinding dark-mode`. The sun will come up in Chad's dashboard. He will live.",
      ],
      talks: [
        {
          id: "chad-dark",
          with: "chad",
          options: [
            {
              id: "dark-ask",
              say: "Chad, dark mode has made every customer an administrator. I have to take it away.",
              reply: [
                "Every customer an administrator? That is the most customer-centric thing I have ever heard!",
                "But the dashboard did hurt less. Can it be dark *without* that?",
                "I shall wear sunglasses. Leadership means giving something up.",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "gertrud",
          text: "Dear young person, I noticed this morning that I am able to delete your entire company. I have not done so. I thought you might like to know. Regards, Gertrud",
        },
        { who: "bob", text: "I have read that letter three times. I am swimming home." },
      ],
      solved: [
        {
          who: "gertrud",
          text: "Dear young person, now I cannot do it any more. It is better this way. My cat walks over the keyboard. Regards, Gertrud",
        },
        {
          who: "ute",
          text: "For two hours I was an administrator as well. I only looked at the prices. I cannot unsee them.",
        },
      ],
      props: [
        {
          id: "ada-gertrud-letter",
          kind: "letter",
          place: "security",
          where: "on Bob's desk, on cream paper, sealed with wax",
          text: "Dear Mr. Latch,\nyour door was open.\nI have closed it.\nRegards, Gertrud",
          inspect: "Enclosed is a pressed flower. Security has never been told off so gently.",
        },
        {
          id: "ada-dark-mode-poster",
          kind: "poster",
          place: "security",
          where: "beside the badge reader",
          text: "DARK MODE\nIt saves your eyes.\nIt ends your company.",
          picture: "A completely black poster; in one corner two small eyes and a slice of toast",
        },
      ],
    },
    {
      id: "last-key",
      title: "The Last Finding",
      place: "security",
      clock: "15:30",
      alert:
        "FINDING 16: Bob gave you every key at lunch. One person now has all of them. Name: you",
      fault: [
        {
          apply: {
            ...bind("you-cluster-admin", "cluster-admin", [
              { apiGroup: RBAC, kind: "User", name: "you" },
            ]),
            metadata: {
              name: "you-cluster-admin",
              annotations: { note: "just take all of it. i am going into the water. - bob" },
            },
          },
        },
        {
          apply: bind("you-key-clerk", "key-clerk", [
            { apiGroup: RBAC, kind: "User", name: "you" },
          ]),
        },
      ],
      settle: 10,
      symptoms: [{ run: can("you", "'*' '*'"), prints: "yes" }],
      goal: [
        { run: can("you", "'*' '*'"), prints: "no" },
        { run: can("you", "create clusterrolebindings"), prints: "no" },
        { run: can("you", "list pods -A"), prints: "yes" },
        { run: can("you", "delete pods -n console"), prints: "yes" },
      ],
      solution: [
        "kubectl get clusterrolebindings -o wide | grep -w you",
        "kubectl auth can-i '*' '*'",
        "kubectl get rolebindings -A -o wide | grep -w you",
        { say: "last-give" },
        "kubectl delete clusterrolebinding you-cluster-admin you-key-clerk",
        "kubectl get pods -n console",
      ],
      teaches: ["auth-can-i", "rbac"],
      pages: ["ada-last-key"],
      hints: [
        "Quill's list has one line left. Ask the cluster who has all the rights, and then look into a mirror.",
        "`kubectl get clusterrolebindings -o wide | grep -w you`. What you need for your work is `view` everywhere and `edit` in `console`. Check that you have that **before** you give away the rest.",
        "`kubectl delete clusterrolebinding you-cluster-admin you-key-clerk`. It is a strange feeling. It passes.",
      ],
      talks: [
        {
          id: "bob-last",
          with: "bob",
          options: [
            {
              id: "last-give",
              say: "Bob, I am giving the keys back. All of them.",
              reply: [
                "Back.",
                "*looks at the sea for a long time*",
                "In nine years nobody has ever ticked the last box on form 7b. I would like a photo of it.",
              ],
            },
            {
              id: "last-keep",
              say: "I could keep them. Only until Monday.",
              reply: [
                "Temporary. *sigh* I had a colleague who used to say that. You have just deleted him.",
              ],
            },
          ],
        },
      ],
      chatter: [
        {
          who: "quill",
          text: "Question 30, the last one. If you were gone tomorrow, who would take your keys away? Take your time.",
        },
        {
          who: "priya",
          text: "you have had every key since lunch, huh. how does it feel? don't answer, that *is* the answer. back to slide 112",
        },
      ],
      solved: [
        {
          who: "bob",
          text: "Box ticked. Form filed. *There is a sound. It is not a sigh. Nobody here knows what it is.*",
        },
        {
          who: "quill",
          text: "No more findings on this floor. May I now, please, see the toasters?",
        },
      ],
      props: [
        {
          id: "ada-mirror",
          kind: "thing",
          place: "security",
          where: "on the wall, under a sign, at the end of the row of portraits",
          text: "GREATEST SECURITY RISK\nOF THE MONTH",
          picture:
            "A row of three framed portraits of suspicious office objects, and in the fourth frame a mirror",
          inspect:
            "Portrait one: the printer. Two: Kevin's jacket. Three: the swan. The fourth is a mirror. Oh.",
        },
      ],
    },
  ],
  ending: [
    {
      who: "quill",
      text: "There has been a misunderstanding. I have tried to point it out since nine o'clock, but people kept giving me passwords.",
    },
    {
      who: "quill",
      text: "I inspect **electrical appliances**. Plugs, cables, kettles. Every two years. The form says so at the top.",
      after: 7,
    },
    {
      who: "helga",
      text: "Oh! It does! Right above the part where I wrote “AUDIT!!!” with three exclamation marks.",
      after: 5,
    },
    {
      who: "quill",
      text: "I have one finding. The appliance in the room called `legacy` has no inspection sticker. I went to put one on. It hummed at me. I have left the sticker on the floor, and I shall not be coming back.",
      after: 7,
    },
    {
      who: "bob",
      text: "So there was no audit. We did all of that for nothing. *sigh* It was wonderful. Same time next year?",
      after: 6,
    },
    {
      who: "bob",
      text: "I am extending my holiday by one day. The swan and I have started to trust each other.",
      after: 6,
    },
  ],
  postmortem: {
    cause: "Step one of an article whose step two was behind a paywall.",
    impact:
      "Nobody could do anything for a morning, then one person could do everything for an afternoon.",
    luck: "Kevin never logged in again. Gertrud did, and has manners.",
    actions: [
      "Read an article to the end before carrying it out (Bob)",
      "Take keys away on the last day, not on the 1,565th (Helga)",
      "Keep the key parts anywhere but in the fridge (all five)",
      "Read the top of the form (everybody)",
    ],
  },
  props: [
    {
      id: "ada-clipboard",
      kind: "letter",
      place: "lobby",
      where: "on the counter, while the inspector looks at a lamp",
      text: "INSPECTION (DGUV-ish 3)\nitem: ALL ITEMS WITH A PLUG\nkettle ✓ lamp ✓ lift ✓\nfirewall: ? (“not warm”)",
      inspect:
        "The heading is very clear. You read it and think of nothing in particular. You have been on call for too long.",
    },
    {
      id: "ada-beach-photo",
      kind: "thing",
      place: "security",
      where: "in the messenger printer, a holiday photo",
      picture:
        "A beach at noon; a towel exactly in the middle of a square drawn in the sand, with a small gate and a sign",
      text: "wish you were\n(authorised to be) here",
    },
    {
      id: "ada-trust-poster",
      kind: "poster",
      place: "security",
      where: "over the sofa",
      text: "TRUST IS GOOD.\nA ROLEBINDING\nWITH A NAMESPACE\nIS BETTER.",
    },
    {
      id: "ada-badge-reader-note",
      kind: "postit",
      place: "security",
      where: "on the badge reader",
      text: "broken. just say your name\n(honestly please)",
    },
  ],
};
