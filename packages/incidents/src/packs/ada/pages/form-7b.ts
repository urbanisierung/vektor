/** "Form 7b and You": who may do what, walls between rooms, a vault. */
import type { Page, Place, Tier } from "../../../format";

const page = (
  id: string,
  title: string,
  place: Place,
  skills: string[],
  text: string,
  tier: Tier = 3,
): Page => ({ id, book: "Form 7b and You", title, tier, place, skills, text });

const DOOR = `apiVersion: networking.k8s.io/v1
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
              kubernetes.io/metadata.name: console`;

const PHONE = `apiVersion: networking.k8s.io/v1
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
          protocol: TCP`;

export const FORM_7B: readonly Page[] = [
  page(
    "ada-can-i",
    "1. May I?",
    "security",
    ["auth-can-i"],
    "*Forbidden* does not mean broken. It means that the cluster has understood you perfectly and does not want to. You can ask it politely, before you try:\n\n```\nkubectl auth whoami\nkubectl auth can-i delete pods -n console\nkubectl auth can-i --list -n console\n```\n\nThe first line tells you who you are. Some people pay a lot of money for that. The second answers `yes` or `no`. The third prints everything that you may do in one namespace.\n\nRights always have three parts: a **verb** (`get`, `list`, `delete`), a **resource** (`pods`, `secrets`), and a **place** (one namespace, or everywhere). An error message names all three. Read it aloud, and you have already written half of your application.",
  ),
  page(
    "ada-roles",
    "2. The Role and the Handshake",
    "security",
    ["rbac"],
    "A *role* is a list of rights. On its own it does nothing, like a job title. A *binding* gives the role to somebody. Only then does something happen.\n\nFour roles are ready to use in every cluster: `view`, `edit`, `admin` and `cluster-admin`, in the order in which you should be afraid.\n\n```\nkubectl create rolebinding edit-here --clusterrole=edit --user=you -n console\nkubectl create clusterrolebinding look-everywhere --clusterrole=view --user=you\n```\n\nA **RoleBinding** counts in one namespace, a **ClusterRoleBinding** counts everywhere. So the same role can be a pocket knife or a chainsaw. Take the pocket knife, and afterwards ask `kubectl auth can-i` whether it cuts.\n\nThe role inside a binding cannot be changed later. Delete the binding and make a new one. It does not take it personally.",
  ),
  page(
    "ada-accounts",
    "3. Machines Have Names Too",
    "operator",
    ["serviceaccount", "rbac"],
    "Programs in the cluster log in as well. Their identity is called a **ServiceAccount**, and it lives in a namespace. Its full name looks like a title of nobility:\n\n```\nsystem:serviceaccount:loaf-system:loaf-operator\n```\n\nFirst the namespace, then the name. Both must be right. If a program complains about *forbidden*, compare three things: the name in its error message, the accounts that exist, and the name on the binding.\n\n```\nkubectl get serviceaccounts -n loaf-system\nkubectl get clusterrolebinding loaf-operator -o yaml\nkubectl auth can-i list loaves --as system:serviceaccount:loaf-system:loaf-operator\n```\n\nNobody checks whether the person on a binding exists. You may give all rights to `loaf-sistem`, `grandma` or `the moon`. Kubernetes will say `created` and wish you a nice day.",
  ),
  page(
    "ada-no-pods",
    "4. The Case of the Missing Pods",
    "console",
    ["events", "serviceaccount"],
    "Sometimes a pod is not broken. It never was. Then there is no log, and `describe pod` has nobody to describe. Ask its parents:\n\n```\nkubectl get replicasets -n console\nkubectl get events -n console\n```\n\nThe Deployment makes a ReplicaSet, and the ReplicaSet makes the pods. If it says *DESIRED 3, CURRENT 0*, it is trying and may not. The reason is in the events, as `FailedCreate`.\n\nA popular reason: the ServiceAccount of the pods does not exist. Without an identity nobody is born here. Make one:\n\n```\nkubectl create serviceaccount somebody -n console\n```\n\nThe ReplicaSet tries again by itself, but with longer and longer pauses, like a person who has been ignored on a chat. Give it a minute before you start the next theory.",
  ),
  page(
    "ada-walls",
    "5. Walls, and How to Put a Door In",
    "platform",
    ["networkpolicy", "apply"],
    `Without a NetworkPolicy everybody talks to everybody. As soon as one policy selects a pod, only what some policy allows gets through. The rest is not refused. It is ignored, so you see *timed out*.\n\n\`\`\`\nkubectl get networkpolicies -A\n\`\`\`\n\nPolicies cannot forbid anything twice; they only add up. So you do not need to tear down a wall. Add a door. Write this with \`vi allow-console.yaml\`, then \`kubectl apply -f allow-console.yaml\`:\n\n\`\`\`yaml\n${DOOR}\n\`\`\`\n\nAn empty \`podSelector: {}\` means *all*, not *none*. This has surprised better people than you.`,
  ),
  page(
    "ada-port-53",
    "6. Port 53, or: You Forgot the Phone Book",
    "console",
    ["dns", "networkpolicy"],
    `If you limit where pods may call (\`Egress\`), you will forget one thing. Everybody does. Before a program calls \`redis.platform\`, it asks DNS for the number, and DNS lives in \`kube-system\`, on port 53. Blocked, it looks like this: \`EAI_AGAIN\`, or *i/o timeout*.\n\n\`\`\`\nkubectl get pods -n kube-system -l k8s-app=kube-dns\nkubectl get networkpolicies -n console\n\`\`\`\n\nThe remedy is a small second policy, for example \`allow-dns.yaml\`:\n\n\`\`\`yaml\n${PHONE}\n\`\`\`\n\nUDP *and* TCP, because long answers come by TCP. Then \`kubectl apply -f allow-dns.yaml\`, and say aloud: “It was DNS.” It is tradition.`,
  ),
  page(
    "ada-seal",
    "7. The Vault That Forgets on Purpose",
    "vault",
    ["vault"],
    "After every restart, Vault is **sealed**. It has all the secrets and cannot read a single one, because it never writes its own key down. Unlike everybody else in this building.\n\n```\nvault status\n```\n\nLook at *Sealed*, *Threshold* and *Unseal Progress*. The key was cut into several parts, and a few of them together are enough. With *Total Shares 5* and *Threshold 3* you need any three different ones. Hand them in one at a time, in any order:\n\n```\nvault operator unseal\n```\n\nIt asks for the part. The progress goes up by one. The same part twice does not count twice; Vault has thought of you.\n\nThe parts belong to five different people in five different places. So if you ever find all of them in one kitchen, please tell nobody, and wash your hands.",
  ),
  page(
    "ada-who-can",
    "8. Who Else Has a Key?",
    "security",
    ["rbac", "auth-can-i"],
    "Rights are given on a Monday, in a hurry, and taken away never. So go through the bindings from time to time, with a hot drink:\n\n```\nkubectl get clusterrolebindings -o wide\nkubectl get rolebindings -A -o wide\n```\n\n`-o wide` adds the people. Read the column ROLE first and stop at each `cluster-admin`. Is this person still here? Is it a person?\n\nWith enough rights you can also ask in the name of others:\n\n```\nkubectl auth can-i delete namespaces --as kevin\n```\n\nBefore you delete a binding, describe it. There may be **several** names on it, and one of them may be doing something useful at night. The word “temporary” in a name means: older than the coffee machine.",
  ),
  page(
    "ada-smallest-key",
    "9. The Smallest Key That Opens the Drawer",
    "vault",
    ["rbac", "serviceaccount"],
    "“Give it cluster-admin, then it works.” Yes. A bulldozer also opens a jar of jam.\n\nBetter: read in the log what the program was not allowed to do, and give it exactly that. A **Role** says what, in one namespace, if you like even for one single object:\n\n```\nkubectl create role jam-opener --verb=get,patch --resource=secrets --resource-name=jam -n platform\n```\n\nThen give it to the account, as `namespace:name`:\n\n```\nkubectl create rolebinding jam-opener --role=jam-opener --serviceaccount=platform:default -n platform\n```\n\nIf it still says *forbidden*, the message now names the next verb. Two or three rounds, and you are done. It takes five minutes longer than cluster-admin, and about four years less in the long run.",
  ),
  page(
    "ada-groups",
    "10. Everybody Is a Group",
    "security",
    ["rbac"],
    "Rights can be given to a user, to a ServiceAccount, or to a **group**. Groups are practical and treacherous. Three that you should know by sight:\n\n- `system:masters`: may do everything, always. Belongs to `cluster-admin`. Leave it alone.\n- `system:serviceaccounts`: every program in the cluster.\n- `system:authenticated`: everybody who can log in. *Everybody.* Also the customer with the cat.\n\n```\nkubectl get clusterrolebindings -o wide\nkubectl describe clusterrolebinding cluster-admin\n```\n\nTwo harmless bindings to `system:authenticated` come with every cluster, `system:basic-user` and `system:discovery`. They let people ask who they are. If you see a third, find out who wanted what, and whether it was really only dark mode.",
  ),
  page(
    "ada-last-key",
    "11. Giving It Back",
    "security",
    ["rbac", "auth-can-i"],
    "In an emergency you collect keys. That is allowed. What nobody writes down is the way back, so here it is.\n\nFirst look at what you have:\n\n```\nkubectl get clusterrolebindings -o wide\nkubectl get rolebindings -A -o wide\nkubectl auth can-i --list\n```\n\nSecond, check that a **small** binding remains, enough for your daily work: `view` everywhere, `edit` where you work. If it is missing, make it now, while you still can. The order matters. Whoever saws first and then looks for the ladder is called a case study.\n\nThird, delete the large one with `kubectl delete clusterrolebinding` and its name. Then run `kubectl auth can-i '*' '*'`. The answer `no` is good news here, for the first time today.",
  ),
];
