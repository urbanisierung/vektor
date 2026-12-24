/** What each terminal in the building is: its greeting, its files, its programs. */
import type { Cluster } from "../../api";
import { planeOf } from "../../cluster";
import type { Builtin } from "../types";
import { psql, rabbitmqctl, redisCli } from "./data";
import { git, REPO_FILES } from "./git";
import { mv, scp } from "./transfer";
import { k9s } from "./k9s";
import { crictl } from "./crictl";
import { ETCD_ENV, etcdctl, etcdutl } from "./etcd";
import { journalctl, ssh, systemctl } from "./node";

export { git, k9s, psql, rabbitmqctl, redisCli };
export { mv, scp };
export { crictl, etcdctl, etcdutl, journalctl, ssh, systemctl };

export type TerminalId = "laptop" | "noc" | "bastion" | "database" | "vault" | "node" | "legacy";

export interface Machine {
  motd: string;
  /** Relative to the home directory, or absolute. */
  files: Record<string, string>;
  /** Absolute; made when somebody reads them. */
  promised?: Record<string, (cluster: Cluster) => string>;
  env?: Record<string, string>;
  programs: Record<string, Builtin>;
  promptColor?: never;
}

const data = (): Record<string, Builtin> => ({ psql, "redis-cli": redisCli, rabbitmqctl });
const node = (): Record<string, Builtin> => ({
  crictl: crictl(),
  systemctl,
  journalctl,
  etcdctl,
  etcdutl,
  ssh,
  scp,
});

const NOTES = `Day 1 at Hyperloaf GmbH, "Toast as a Service"
==============================================
- This laptop has kubectl. "k" is short for it.
- Look before you touch:  kubectl get pods -A
- Then ask why:           kubectl describe pod NAME -n NAMESPACE
                          kubectl logs NAME -n NAMESPACE
                          kubectl get events -n NAMESPACE --sort-by=.lastTimestamp
- Pages of the handbook lie around the building. Read them. Somebody wrote them at 3 a.m. for you.
- Other terminals have other tools (NOC, bastion, database, vault, node).
- "help" lists what a terminal can do.
- It is always DNS. When it is not DNS, check DNS again.
`;

const TODO = `TODO
[ ] rotate the logs (and the person who was on call)
[ ] find out what toastmaster-2000 does (DO NOT TOUCH IT while finding out)
[ ] move node-5 away from the coffee machine, it smells of arabica
[ ] replace the last donut. somebody ate it. we know who.
[x] blame DNS
`;

const DANGER = `#!/bin/sh
# DO NOT RUN. Last run: Friday, 16:59.
echo "kubectl delete namespace legacy   # would delete toastmaster-2000"
echo "Nothing happened. This time."
`;

const history = (...lines: string[]): string => `${lines.join("\n")}\n`;

const shared = { "TODO.txt": TODO, "do-not-run.sh": DANGER };

const MACHINES: Record<TerminalId, () => Machine> = {
  laptop: () => ({
    motd: 'Your laptop. Sticker on the lid: "It works in my cluster".\nStart with: cat notes.txt\n',
    files: {
      ...shared,
      "notes.txt": NOTES,
      ".bash_history": history("cat notes.txt", "kubectl get pods -A", "how to exit vim", ":q!"),
    },
    programs: {},
  }),
  noc: () => ({
    motd: "NOC. Six screens, five of them show the lunch menu.\nThe sixth: k9s (or k9s -n console)\n",
    files: {
      ...shared,
      ".bash_history": history("k9s", "k9s -n loaf-orbit", "kubectl get nodes", "clear", "k9s"),
    },
    programs: { k9s },
  }),
  bastion: () => ({
    motd: "bastion.hyperloaf.example\nAll tools, all access, all consequences. help lists them.\n",
    files: {
      ...shared,
      ...REPO_FILES,
      ".bash_history": history(
        'psql -h db.loaf-orbit -c "\\dt"',
        "redis-cli ping",
        "ssh node-5",
        "systemctl status kubelet",
        "cd toastmaster && git blame toast.conf",
        "dig console-backend.console.svc.cluster.local  # it is always DNS",
      ),
    },
    env: ETCD_ENV,
    programs: { k9s, git, ...data(), ...node() },
  }),
  database: () => ({
    motd: "Database terminal. psql, redis-cli, rabbitmqctl.\npsql goes to accounts-db; a customer's database: psql -h db.loaf-NAME\nA WHERE clause costs nothing. A missing one costs the weekend.\n",
    files: {
      ...shared,
      ".bash_history": history(
        "psql -l",
        'psql -c "\\dt"',
        "redis-cli info memory",
        "rabbitmqctl list_queues name messages consumers",
        "history -c  # did not work",
      ),
    },
    programs: data(),
  }),
  vault: () => ({
    motd: "Vault room. Speak quietly, the secrets can hear you.\nA sealed vault gives nothing to anybody: cat unsealing.txt\n",
    files: {
      ...shared,
      "unsealing.txt": `How to unseal Vault
1. vault status                  Sealed: true means nobody gets secrets.
2. vault operator unseal         once per key share, until the threshold is reached.
3. The key shares are with different people, on purpose. Ask them nicely.
External Secrets cannot sync while Vault is sealed. The apps notice later. That is the fun part.
`,
      "key-ceremony-minutes.txt":
        "Present: everybody with a key share. Absent: everybody who knows where theirs is.\nDecision: do not keep all shares on one sticky note. Again.\n",
      ".bash_history": history("vault status", "vault operator unseal", "vault status"),
    },
    programs: {},
  }),
  node: () => ({
    motd: "Node console. You start on control-1; ssh node-1 … node-5 for the others.\ncrictl, systemctl, journalctl; etcdctl on control-1.\n",
    files: {
      ...shared,
      ".bash_history": history(
        "ssh node-5",
        "journalctl -u kubelet -n 20",
        "crictl ps -a",
        "systemctl restart kubelet",
        "etcdctl snapshot save before-i-try-something.db",
      ),
    },
    env: ETCD_ENV,
    programs: node(),
  }),
  legacy: () => ({
    motd: "\x1b[32mTOASTMASTER-2000 MAINTENANCE TERMINAL\nUPTIME: 1987 DAYS. DO NOT TOUCH.\nHOME OF KEVIN (LEFT 2021).\x1b[0m\nkubectl here is only you, with your rights. What this machine has of its own: the tapes (ls /srv/tape).\n",
    files: {
      ...shared,
      ...REPO_FILES,
      "README.txt":
        "If you are reading this, I am gone. The history is in git. -- Kevin\ncd toastmaster && git log\nWhat I save every night is in /srv/tape.\n",
      ".bash_history": history(
        "cd toastmaster",
        "git log --oneline",
        "git blame toast.conf",
        "./deploy.sh",
        "exit  # forever",
      ),
    },
    promised: { "/srv/tape/etcd-0300.db": (cluster) => planeOf(cluster).nightly() },
    programs: { git, scp },
  }),
};

export function machine(host: string): Machine {
  return Object.hasOwn(MACHINES, host)
    ? MACHINES[host as TerminalId]()
    : { motd: "", files: {}, programs: {} };
}
