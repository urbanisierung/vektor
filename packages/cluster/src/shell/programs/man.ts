/** Short manual pages for the programs of the terminals. */
import type { Builtin } from "../types";

/** What it does, synopsis, the lines that matter, a wink. */
type Page = [about: string, synopsis: string, lines: string[], note: string];

const PAGES: Record<string, Page> = {
  kubectl: [
    "controls the Kubernetes cluster manager",
    "kubectl [command] [TYPE] [NAME] [flags]",
    [
      "get, describe    look; -n NAMESPACE, -A, -o yaml|wide|jsonpath",
      "logs             -f follow, --previous the container that died",
      "exec -it POD -- sh",
      "edit, patch, apply, delete, scale, rollout status|undo|restart",
      "get events --sort-by=.lastTimestamp, auth can-i, explain",
    ],
    "See the handbook pages lying around the building. Somebody spilled coffee on chapter 4.",
  ],
  curl: [
    "transfer a URL",
    "curl [options...] <url>",
    [
      "-v verbose, -i with headers, -I headers only, -s silent, -k no certificate check",
      "-X METHOD, -H 'name: value', -d DATA, -o FILE, -m SECONDS",
      "-w '%{http_code}', --resolve host:port:addr",
    ],
    "-k is not a fix. It is a confession.",
  ],
  grep: [
    "print lines that match patterns",
    "grep [OPTION...] PATTERNS [FILE...]",
    ["-i ignore case, -v invert, -n line numbers, -c count, -r recursive", "-A, -B, -C N context"],
    "grep -i error, then grep -v the errors that were always there.",
  ],
  sed: [
    "stream editor for filtering and transforming text",
    "sed [OPTION]... {script} [input-file]...",
    ["s/old/new/g substitute", "-n '5,10p' print lines, -i edit files in place"],
    "sed -i on a config without a copy is how legends start.",
  ],
  awk: [
    "pattern scanning and processing language",
    "awk [-F fs] 'program' [file ...]",
    ["'{print $1}' first column", "-F: separator", "'$3 > 5' lines that match a condition"],
    "Nobody knows more awk than this. Those who say they do are bluffing.",
  ],
  jq: [
    "command-line JSON processor",
    "jq [options] <jq filter> [file...]",
    [
      '.a.b, .items[], |, comma, select(.x == "y"), map(f), sort_by(f), unique',
      'to_entries, has("k"), length, keys, {name, image: .x}, @base64d, @tsv',
      "-r raw strings, -c compact, -e exit status from the result",
    ],
    "Base64 is not encryption. .data[] | @base64d proves it daily.",
  ],
  vault: [
    "manage secrets",
    "vault <command> [args]",
    ["status, login, kv get PATH, kv put PATH k=v, kv metadata get PATH", "operator unseal"],
    "The unseal key is not on a sticky note. Officially.",
  ],
  helm: [
    "the Kubernetes package manager",
    "helm [command]",
    ["list -A, status, history, get values|manifest RELEASE", "upgrade, rollback RELEASE REVISION"],
    "helm rollback: the closest thing to time travel on the company card.",
  ],
  argocd: [
    "control an Argo CD server",
    "argocd [command]",
    ["app list, app get APP, app diff APP", "app sync APP, app history APP, app rollback APP ID"],
    "Your manual hotfix has 3 minutes to live. Argo CD is counting.",
  ],
  openssl: [
    "OpenSSL command line program",
    "openssl command [options]",
    ["x509 -in FILE -noout -text|-dates|-subject", "s_client -connect host:port -servername host"],
    "Certificates expire on Saturdays. This is not in the RFC but it is true.",
  ],
  dig: [
    "DNS lookup utility",
    "dig [@server] name [type] [+short]",
    ["+short only the answer", "names under cluster.local answer only inside the cluster"],
    "It is not DNS. There is no way it is DNS. It was DNS.",
  ],
  nslookup: [
    "query Internet name servers",
    "nslookup name [server]",
    ["prints the server that was asked and the addresses of the name"],
    "Deprecated since forever. Typed by everybody, daily.",
  ],
  psql: [
    "PostgreSQL interactive terminal",
    "psql [option...] [dbname [username]]",
    ["-U user, -d database, -h host, -c command", "\\dt tables, \\d TABLE, \\q quit"],
    "BEGIN before UPDATE. WHERE before Enter.",
  ],
  crictl: [
    "CLI for CRI-compatible container runtimes",
    "crictl [global options] command [command options]",
    ["ps -a, pods, images, inspect ID, logs ID"],
    "For when the API server is not talking to you and you take it personally.",
  ],
  systemctl: [
    "control the systemd system and service manager",
    "systemctl [OPTIONS...] COMMAND [UNIT...]",
    ["status, start, stop, restart, enable UNIT", "daemon-reload after a change to a unit file"],
    "Have you tried restart? Of course you have.",
  ],
  "redis-cli": [
    "Redis command line interface",
    "redis-cli [-h host] [-p port] [-a password] [cmd [arg...]]",
    ["PING, INFO memory, DBSIZE, --scan, GET key, TTL key"],
    "KEYS * in production is a resignation letter.",
  ],
  rabbitmqctl: [
    "tool for managing RabbitMQ nodes",
    "rabbitmqctl [-n node] command [command_options]",
    ["status, list_queues name messages consumers, list_users, list_permissions"],
    "The queue is not stuck. It is building suspense.",
  ],
  sudo: [
    "execute a command as another user",
    "sudo [options] command",
    ["asks for a password, then decides"],
    "In this building it has always decided no.",
  ],
  man: [
    "an interface to the system reference manuals",
    "man [section] page",
    ["shows the page of a program"],
    "You are reading the manual. Tell nobody, they will expect it again.",
  ],
};

const indent = (all: readonly string[]) => all.map((line) => `       ${line}\n`).join("");

export const man: Builtin = (args, context) => {
  const name = args.find((a) => !/^(-.*|\d)$/.test(a));
  if (name === undefined) {
    context.write(2, "What manual page do you want?\nFor example, try 'man man'.\n");
    return 1;
  }
  if (!Object.hasOwn(PAGES, name)) {
    context.write(2, `No manual entry for ${name}\n`);
    return 16;
  }
  const [about, synopsis, lines, note] = PAGES[name]!;
  const title = `${name.toUpperCase()}(1)`;
  context.write(
    1,
    `${title}                  User Commands                  ${title}\n\n` +
      `NAME\n${indent([`${name} - ${about}`])}\nSYNOPSIS\n${indent([synopsis])}\n` +
      `OPTIONS\n${indent(lines)}\nNOTES\n${indent([note])}`,
  );
  return 0;
};
