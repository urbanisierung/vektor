/** The machines that one can sit down at. */
import type { Incident, Place, Problem, TerminalId } from "@vektor/incidents";

export const MACHINES = {
  laptop: "your own laptop, with kubectl",
  noc: "the monitoring room, with k9s",
  bastion: "all tools: kubectl, psql, redis-cli, rabbitmqctl, helm, git, etcdctl, ssh to the nodes",
  database: "psql, redis-cli, rabbitmqctl",
  vault: "the vault's own terminal",
  node: "a shell on control-1, with ssh to node-1 … node-5: crictl, systemctl, journalctl, etcdctl",
  legacy: "the old maintenance machine, with git and backup tapes",
} as const satisfies Record<TerminalId, string>;

export const MACHINE_IDS = Object.keys(MACHINES) as [TerminalId, ...TerminalId[]];

/** Where they stand in the game's building. A bastion terminal is in many rooms. */
const ROOMS: Readonly<Record<TerminalId, readonly Place[]>> = {
  laptop: ["desk"],
  noc: ["noc"],
  bastion: [],
  database: ["storage"],
  vault: ["vault"],
  node: ["nodes", "controlplane"],
  legacy: ["legacy"],
};

/** What lies around it. A player finds these things, and one problem cannot be solved without them. */
export const around = (at: TerminalId, incident: Incident, problem: Problem): string[] =>
  [...(problem.props ?? []), ...(incident.props ?? [])]
    .filter((p) => ROOMS[at].includes(p.place) && (p.text || p.inspect))
    .map((p) =>
      [`${p.kind}, ${p.where}:`, p.text && JSON.stringify(p.text), p.inspect]
        .filter(Boolean)
        .join(" "),
    );
