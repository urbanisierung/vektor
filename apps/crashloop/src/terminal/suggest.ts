/**
 * The next words of a command line, from the shell's own completion. It offers what is possible and
 * never says what is right. No DOM.
 */

export interface Chip {
  label: string;
  /** Takes the place of the word at the cursor. */
  word?: string;
  /** Takes the place of the whole line: it was run before. */
  line?: string;
  flag?: boolean;
}

export interface Row {
  chips: Chip[];
  note?: string;
}

export interface Source {
  complete(line: string): Promise<string[]>;
  /** The oldest first. */
  history(): readonly string[];
  /** 0..1, how much of kubectl is here. */
  loading(): number;
  /** The prompt: other words are possible on another machine or in a container. */
  context(): string;
}

export interface Suggest {
  /** The line up to the cursor. */
  update(before: string, busy: boolean): void;
  /** A command has run: what there is may have changed. */
  ran(): void;
}

const MOST = 60;
const RECENT = 8;
const NUMBERS: Record<string, readonly string[]> = {
  "--replicas": ["0", "1", "2", "3", "5"],
  "--current-replicas": ["0", "1", "2", "3", "5"],
  "--min": ["0", "1", "2", "3", "5"],
  "--max": ["0", "1", "2", "3", "5"],
  "--tail": ["10", "20", "50", "100"],
};
const FILTERS = ["grep", "head", "tail", "wc", "sort", "jq"];
const VERBS = (
  "get describe logs edit exec delete rollout scale set apply top explain label annotate patch " +
  "port-forward create cordon uncordon drain auth config cp debug events"
).split(" ");
const TYPES = (
  "pods deployments services nodes events namespaces configmaps secrets ingresses endpoints " +
  "replicasets statefulsets daemonsets jobs cronjobs persistentvolumeclaims persistentvolumes"
).split(" ");
/** Verbs after which resource types follow. */
const TYPED = /^(get|describe|edit|delete|explain|label|annotate|patch)$/;
/** One spelling per flag: the first hides the others. */
const SAME: readonly (readonly string[])[] = [
  ["-n", "--namespace"],
  ["-A", "--all-namespaces"],
  ["-o", "--output"],
  ["-l", "--selector"],
  ["-c", "--container"],
  ["-f", "--filename", "--follow"],
  ["-p", "--previous", "--patch"],
  ["-w", "--watch"],
  ["-i", "--stdin"],
  ["-t", "--tty"],
  ["-h", "--help"],
  ["-R", "--recursive"],
  ["-k", "--kustomize"],
  ["-L", "--label-columns"],
  ["-s", "--server"],
  ["-v", "--v"],
];
const EVERYDAY = (
  "-n -A -o -l -c -f -p -i -t -w --tail --since --replicas --all --show-labels --sort-by " +
  "--all-containers --force --grace-period --dry-run"
).split(" ");
/** What every command takes: last. */
const GLOBAL =
  /^(--(as|as-|cache|certificate|client|cluster|context|disable|insecure|kube|log|match|password|profile|proxy|request|tls|token|user|v|vmodule|warnings)|-s$|-v$)/;
/** Flags whose value is the next word: no flags there. */
const VALUED =
  /^(-[nolcLs]|--(namespace|output|selector|container|replicas|tail|since|context|cluster|user|kubeconfig|server|token|as|as-group|request-timeout))$/;

const kube = (word: string | undefined): boolean => word === "kubectl" || word === "k";
/** The words without flags and their values: program, verb, type and the like. */
const plain = (words: readonly string[]): string[] =>
  words.filter((w, i) => !w.startsWith("-") && !VALUED.test(words[i - 1] ?? ""));
const rank = (list: readonly string[], word: string): number => {
  const at = list.indexOf(word);
  return at < 0 ? list.length : at;
};
const ordered = (words: readonly string[], first: readonly string[]): string[] =>
  words.toSorted((a, b) => rank(first, a) - rank(first, b) || a.localeCompare(b));

function flags(words: readonly string[]): string[] {
  const has = new Set(words);
  const hidden = new Set(
    SAME.flatMap((names) => {
      const shown = names.find((n) => has.has(n));
      return names.filter((n) => n !== shown);
    }),
  );
  const level = (word: string): number => (EVERYDAY.includes(word) ? 0 : GLOBAL.test(word) ? 2 : 1);
  return ordered(
    words.filter((w) => w.startsWith("-") && !hidden.has(w)),
    EVERYDAY,
  ).toSorted((a, b) => level(a) - level(b));
}

/** What a tap on a chip makes of the line. */
export function applyChip(
  chip: Chip,
  text: string,
  cursor: number,
): { text: string; cursor: number } {
  if (chip.line !== undefined) return { text: chip.line, cursor: chip.line.length };
  const word = chip.word!;
  let before = text.slice(0, cursor).replace(/[^\s|;&]*$/, "");
  if (/[|;&]$/.test(before)) before += " ";
  const after = text.slice(cursor);
  const space = /[/=:]$/.test(word) || after.startsWith(" ") ? "" : " ";
  const head = before + word + space;
  return { text: head + after, cursor: head.length };
}

export function createSuggest(source: Source, show: (row: Row) => void): Suggest {
  /** Answers by context and question; `keep` outlives commands. */
  const cache = new Map<string, { words: string[]; keep: boolean }>();
  let asking = false;
  /** Counts the commands: an answer from before one is old. */
  let ran = 0;
  let now = { before: "", busy: false };

  /** The answer if it is known, else asks for it, one question at a time. */
  const answer = (line: string, key = line, keep = false): string[] | null => {
    const at = `${source.context()}\n${key}`;
    const known = cache.get(at);
    if (known) return known.words;
    if (!asking) {
      asking = true;
      const then = ran;
      const done = (words: string[]): void => {
        asking = false;
        // Nothing may be a failure: it is asked again after the next command.
        const kept = keep && words.length > 0;
        if (then === ran || kept) cache.set(at, { words, keep: kept });
        update();
      };
      source.complete(line).then(done, () => done([]));
    }
    return null;
  };

  const emptyLine = (): Row => {
    const names = answer("");
    const recent = [
      ...new Set(
        source
          .history()
          .toReversed()
          .map((l) => l.trim()),
      ),
    ].filter(Boolean);
    const rest = names ?? [];
    const first = rest.includes("kubectl") || source.loading() < 1 ? ["kubectl"] : [];
    return {
      chips: [
        ...first.map((word) => ({ label: word, word })),
        ...recent.slice(0, RECENT).map((line) => ({ label: line, line })),
        ...rest.filter((n) => n !== "kubectl").map((word) => ({ label: word, word })),
      ],
    };
  };

  const chips = (before: string): Row => {
    if (before.trim() === "") return emptyLine();
    const last = /[^\s|;&]*$/.exec(before)![0];
    const base = before.slice(0, before.length - last.length);
    const segment = base.split(/[|;&]/).at(-1)!.trim();
    const words = segment ? segment.split(/\s+/) : [];
    const matching = (list: readonly string[], typed = last): Chip[] =>
      list.filter((w) => w.startsWith(typed)).map((word) => ({ label: word, word }));

    const number = /^(--[a-z-]+)=/.exec(last);
    const flag = number?.[1] ?? words.at(-1) ?? "";
    const values = NUMBERS[flag];
    if (values) {
      const head = number ? `${flag}=` : "";
      const typed = last.slice(head.length);
      return {
        chips: values.filter((v) => v.startsWith(typed)).map((v) => ({ label: v, word: head + v })),
      };
    }

    if (words.length === 0 && /(^|[^|])\|\s*$/.test(base)) {
      const names = answer(base) ?? [];
      return { chips: matching(ordered(names, FILTERS)) };
    }

    const kubectl = kube(words[0] ?? last);
    if (kubectl && words.length > 0 && source.loading() < 1)
      return {
        chips: [],
        note: `kubectl is loading: ${Math.floor(source.loading() * 100)} %`,
      };

    // `deploy/` is asked with its type: completion answers with it.
    const stem = last.startsWith("-") ? "" : last.slice(0, last.lastIndexOf("/") + 1);
    const [, verb, ...rest] = plain(words);
    let found: Chip[] = [];
    if (!last.startsWith("-")) {
      // Not where a flag waits for its value.
      const open = kubectl && !VALUED.test(words.at(-1) ?? "") && !stem;
      const verbs = open && verb === undefined;
      const types = open && rest.length === 0 && TYPED.test(verb ?? "");
      const list = answer(base + stem, base + stem, verbs || types);
      if (!list) return { chips: [] };
      found = matching(ordered(list, verbs ? VERBS : types ? TYPES : []));
    }
    // After a lone `--` comes another program.
    const wants =
      words.length > 0 && !words.includes("--") && (last === "" || last.startsWith("-"));
    if (wants && !VALUED.test(words.at(-1)!)) {
      const sub = /^(rollout|set|auth|config|top|create)$/.test(verb ?? "") ? 3 : 2;
      const key = `${plain(words).slice(0, sub).join(" ")} -`;
      const list = answer(`${base}-`, key, true);
      if (list) found.push(...matching(flags(list)).map((c) => ({ ...c, flag: true })));
    }
    return { chips: found };
  };

  const update = (): void => {
    const row = now.busy ? { chips: [] } : chips(now.before);
    show({ ...row, chips: row.chips.slice(0, MOST) });
  };

  return {
    update(before, busy) {
      now = { before, busy };
      update();
    },
    ran() {
      ran++;
      for (const [key, { keep }] of cache) if (!keep) cache.delete(key);
    },
  };
}
