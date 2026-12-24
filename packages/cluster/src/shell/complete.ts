/** Tab. */
import type { Shell } from "./shell";

function files(shell: Shell, last: string): string[] {
  const context = shell.context({ out() {}, err() {}, stdin: null });
  const cut = last.lastIndexOf("/") + 1;
  const dir = last.slice(0, cut);
  const at = context.path(dir.replace(/^~/, shell.home) || ".");
  return context.files
    .list(at)
    .map((name) => dir + name + (context.files.isDir(`${at}/${name}`) ? "/" : ""))
    .filter(
      (p) =>
        p.startsWith(last) && (last.slice(cut).startsWith(".") || !p.slice(cut).startsWith(".")),
    );
}

const SUBCOMMANDS: Record<string, string[]> = {
  argocd: ["app", "login"],
  "argocd app": ["diff", "get", "list", "set", "sync"],
  crictl: ["images", "inspect", "logs", "pods", "ps", "rm"],
  etcdctl: ["endpoint", "member", "snapshot"],
  git: ["blame", "log", "show", "status"],
  helm: ["get", "history", "list", "rollback", "status", "upgrade"],
  openssl: ["s_client", "x509"],
  systemctl: ["restart", "start", "status", "stop"],
  "systemctl restart": ["containerd", "kubelet"],
  "systemctl status": ["containerd", "kubelet"],
  vault: ["kv", "login", "operator", "policy", "status", "token"],
  "vault kv": ["get", "list", "put"],
  "vault operator": ["unseal"],
};

export async function complete(shell: Shell, line: string): Promise<string[]> {
  if (shell.sessions.length > 0) return [];
  const segment = line.split(/[|;&]/).at(-1)!.trimStart();
  const words = segment.split(/\s+/);
  const last = words.pop()!;
  const names = [...new Set([...shell.programs.keys(), ...shell.aliases.keys()])];
  if (words.length === 0) return names.filter((n) => n.startsWith(last)).toSorted();
  const first = shell.aliases.get(words[0]!) ?? words[0];
  if (first !== "kubectl") {
    const known = SUBCOMMANDS[words.join(" ")];
    if (first === "ssh" && words.length === 1)
      return shell.cluster
        .list("node")
        .map((n) => n.metadata.name)
        .filter((n) => n.startsWith(last));
    return known ? known.filter((w) => w.startsWith(last)) : files(shell, last);
  }
  let out = "";
  await shell.invoke(["kubectl", "__complete", ...words.slice(1), last], {
    out: (t) => (out += t),
    err() {},
    stdin: null,
  });
  const lines = out.split("\n").filter(Boolean);
  const directive = Number(lines.findLast((l) => l.startsWith(":"))?.slice(1) ?? 0);
  const found = lines
    .filter((l) => !l.startsWith(":"))
    .map((l) => l.split("\t")[0]!)
    .filter((w) => w.startsWith(last));
  return found.length === 0 && !(directive & 4) ? files(shell, last) : found;
}
