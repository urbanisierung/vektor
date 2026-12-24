/** Kevin's repository: `log` and `blame` over a fixed history. */
import type { Builtin } from "../types";

const COMMITS = [
  ["9f1c2ab", "2019-09-02 23:47:12", "initial commit. toast goes in, toast comes out"],
  ["3d07e51", "2020-01-17 02:13:55", "it is not DNS"],
  ["b8a44d0", "2020-01-17 03:02:09", "it was DNS"],
  ["5ce9f13", "2020-10-31 18:59:58", "temporary fix, will clean up on Monday"],
  ["e27b6c4", "2021-02-26 17:58:03", "friday deploy. what could go wrong"],
] as const;

const long = (short: string): string =>
  `${short}${[...short].toReversed().join("").repeat(5)}`.slice(0, 40);

/** Every line with the commit that wrote it. */
const TREE: Record<string, [number, string][]> = {
  "toast.conf": [
    [0, "# toastmaster-2000. Nobody touches this. Not even me."],
    [0, "browning_level = 4"],
    [3, "browning_level = 11  # temporary"],
    [1, "dns_server = 10.96.0.10"],
    [2, "dns_server = 8.8.8.8  # sorry"],
    [4, "restart_policy = hope"],
  ],
  "deploy.sh": [
    [0, "#!/bin/sh"],
    [4, "# tested on my machine"],
    [4, "kubectl -n legacy rollout restart deployment/toastmaster-2000"],
    [3, "sleep 30  # do not ask"],
  ],
};

export const REPO_FILES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(TREE).map(([name, rows]) => [
      `toastmaster/${name}`,
      rows.map(([, line]) => `${line}\n`).join(""),
    ]),
  ),
  "toastmaster/.git/HEAD": "ref: refs/heads/main\n",
};

/** "Fri Feb 26 17:58:03 2021 +0100" */
function date(at: string): string {
  const utc = new Date(`${at.replace(" ", "T")}Z`).toUTCString();
  const [weekday, day, month, year] = utc.replace(",", "").split(" ");
  return `${weekday} ${month} ${Number(day)} ${at.slice(11)} ${year} +0100`;
}

export const git: Builtin = ([command = "", ...args], context) => {
  const fail = (text: string, code = 128) => {
    context.write(2, `${text}\n`);
    return code;
  };
  if (command !== "log" && command !== "blame")
    return fail(`git: '${command}' is not a git command. See 'git --help'.`, 1);
  let root = context.path(".");
  while (context.files.read(`${root}/.git/HEAD`) === null) {
    if (root === "/" || root === "")
      return fail("fatal: not a git repository (or any of the parent directories): .git");
    root = root.slice(0, root.lastIndexOf("/"));
  }

  if (command === "log") {
    let oneline = false;
    let count: number = COMMITS.length;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i]!;
      const found = /^(?:-n|--max-count=|-(?=\d))(\d*)$/.exec(arg);
      if (arg === "--oneline") oneline = true;
      else if (found) count = Number(found[1] || args[++i]);
      else return fail(`fatal: unrecognized argument: ${arg}`);
    }
    const shown = COMMITS.toReversed().slice(0, count);
    context.write(
      1,
      shown
        .map(([hash, at, message], i) => {
          const head = i === 0 ? " (HEAD -> main)" : "";
          return oneline
            ? `${hash}${head} ${message}\n`
            : `commit ${long(hash)}${head}\nAuthor: Kevin <kevin@hyperloaf.example>\nDate:   ${date(at)}\n\n    ${message}\n`;
        })
        .join(oneline ? "" : "\n"),
    );
    return 0;
  }

  const [name] = args;
  if (!name || args.length > 1) return fail("usage: git blame <file>", 129);
  const text = context.file(name);
  const path = context.path(name);
  const tracked = TREE[path.slice(root.length + 1)];
  if (text === null || !tracked) return fail(`fatal: no such path '${name}' in HEAD`);
  const left = [...tracked];
  const lines = text.replace(/\n$/, "").split("\n");
  const width = String(lines.length).length;
  context.write(
    1,
    lines
      .map((line, i) => {
        const at = left.findIndex(([, l]) => l === line);
        const commit = at < 0 ? undefined : COMMITS[left.splice(at, 1)[0]![0]];
        const number = String(i + 1).padStart(width);
        if (!commit)
          return `00000000 (Not Committed Yet 2026-03-13 09:00:00 +0100 ${number}) ${line}\n`;
        const hash = commit === COMMITS[0] ? `^${commit[0]}` : `${commit[0]}0`;
        return `${hash} (Kevin ${commit[1]} +0100 ${number}) ${line}\n`;
      })
      .join(""),
  );
  return 0;
};
