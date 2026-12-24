import type { Container, Output } from "../../api";
import { err, goError } from "../lib";
import type { Data, Result, Table, Value } from "./sql";
import { databaseSize, sizePretty, totalSize } from "./storage";

/** Runs one statement, or throws with the message for the terminal. */
type Ask = (sql: string) => Result;

const show = (v: Value): string =>
  v === null ? "" : v === true ? "t" : v === false ? "f" : String(v);

const middle = (text: string, width: number): string => {
  const left = Math.floor((width - text.length) / 2);
  return " ".repeat(left) + text.padEnd(width - left);
};

const joined = (parts: string[]): string => ` ${parts.join(" | ")} `;

function table(
  columns: readonly string[],
  rows: readonly Value[][],
  title = "",
  footer?: string,
): string {
  const cells = rows.map((r) => r.map(show));
  const widths = columns.map((c, i) => Math.max(c.length, ...cells.map((r) => r[i]!.length)));
  const total = widths.reduce((n, w) => n + w + 3, -1);
  return [
    ...(title ? [`${middle(title, total).trimEnd()}`] : []),
    joined(columns.map((c, i) => middle(c, widths[i]!))),
    widths.map((w) => "-".repeat(w + 2)).join("+"),
    ...cells.map((r, y) =>
      joined(
        r.map((t, i) =>
          typeof rows[y]![i] === "number" ? t.padStart(widths[i]!) : t.padEnd(widths[i]!),
        ),
      ).trimEnd(),
    ),
    footer ?? `(${rows.length} row${rows.length === 1 ? "" : "s"})`,
    "",
    "",
  ].join("\n");
}

const plain = (r: Result, separator: string): string =>
  r.columns.length
    ? r.rows.map((row) => `${row.map(show).join(separator)}\n`).join("")
    : `${r.tag}\n`;

/** The catalog, asked in one piece by the backslash commands. */
export const CATALOG = "\\catalog";

function backslash(line: string, data: Data, database: string): string {
  const [name = "", of] = line.trim().replace(/;$/, "").split(/\s+/);
  const { tables, owner } = data.databases[database]!;
  const more = name.endsWith("+");
  const sized = (size: number): string[] => (more ? [sizePretty(size)] : []);
  const head = more ? ["Size"] : [];
  switch (name.replace(/\+$/, "")) {
    case "\\l":
      return table(
        ["Name", "Owner", "Encoding", "Collate", ...head],
        Object.entries(data.databases)
          .toSorted()
          .map(([n, d]) => [n, d.owner, "UTF8", "en_US.utf8", ...sized(databaseSize(data, n))]),
        "List of databases",
      );
    case "\\dt": {
      const names = Object.keys(tables).toSorted();
      if (names.length === 0) return "Did not find any tables.\n";
      return table(
        ["Schema", "Name", "Type", "Owner", ...head],
        names.map((n) => ["public", n, "table", owner, ...sized(totalSize(tables[n]!))]),
        "List of tables",
      );
    }
    case "\\du":
      return table(
        ["Role name", "Attributes"],
        Object.entries(data.roles)
          .toSorted()
          .map(([n, r]) => [
            n,
            r.superuser ? "Superuser, Create role, Create DB, Replication, Bypass RLS" : "",
          ]),
        "List of roles",
        "",
      );
    case "\\d": {
      const found: Table | undefined = of ? tables[of] : undefined;
      if (!of) return backslash("\\dt", data, database);
      if (!found) return `Did not find any relation named "${of}".\n`;
      return table(
        ["Column", "Type"],
        found.columns.map((c) => [c.name, c.type]),
        `Table "public.${of}"`,
        "",
      );
    }
    case "\\conninfo":
      return `You are connected to database "${database}".\n`;
    case "\\q":
      return "";
    default:
      return `invalid command ${name}\nTry \\? for help.\n`;
  }
}

const HELP =
  "The statements of this psql: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, VACUUM, CHECKPOINT, ALTER USER … PASSWORD. Also \\l \\dt \\d \\du \\q\n";

interface Options {
  host: string | undefined;
  port: number;
  user: string;
  database: string;
  password: string | undefined;
  commands: string[];
  /** -t, not -A, -l */
  bare: boolean;
  aligned: boolean;
  list: boolean;
}

const LONG: Record<string, string> = {
  username: "U",
  host: "h",
  port: "p",
  dbname: "d",
  command: "c",
};

function options({ env }: Container, args: readonly string[]): Options {
  const o: Options = {
    host: env["PGHOST"],
    port: Number(env["PGPORT"] ?? 5432),
    user: env["PGUSER"] ?? "root",
    database: env["PGDATABASE"] ?? "",
    password: env["PGPASSWORD"],
    commands: [],
    bare: false,
    aligned: true,
    list: false,
  };
  const free: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const [, long = "", inline] = /^--(\w[\w-]*)(?:=(.*))?$/s.exec(a) ?? [];
    // Letters may stand together, the last one with a value: "-Atc".
    const [, flags = "", letter = LONG[long], stuck] =
      /^-([AtlqXwW]*)(?:([UhpdcF])(.*))?$/s.exec(a) ?? [];
    o.bare ||= flags.includes("t") || long === "tuples-only";
    o.aligned &&= !flags.includes("A") && long !== "no-align";
    o.list ||= flags.includes("l") || long === "list";
    if (letter) {
      const value = stuck || (inline ?? args[++i] ?? "");
      if (letter === "U") o.user = value;
      else if (letter === "h") o.host = value;
      else if (letter === "p") o.port = Number(value);
      else if (letter === "d") free.unshift(value);
      else if (letter === "c") o.commands.push(value);
    } else if (!a.startsWith("-")) free.push(a);
  }
  const [database = "", user] = free;
  const uri = /^postgres(?:ql)?:\/\/([^:@/]+)(?::([^@]*))?@([^:/]+)(?::(\d+))?\/(\w+)/.exec(
    database,
  );
  if (uri) {
    const [, name = "", password, host, port = "5432", of = ""] = uri;
    return {
      ...o,
      user: name,
      password: password ?? o.password,
      host,
      port: Number(port),
      database: of,
    };
  }
  o.user = user ?? o.user;
  o.database = database || o.database || (o.list ? "postgres" : o.user);
  return o;
}

/** `local`: the server in this very container, over its socket, where nobody is asked for a password. */
export function psql(
  c: Container,
  args: readonly string[],
  stdin: string,
  local?: (user: string, database: string, sql: string) => Result,
): Output {
  const { host, port, user, database, password, commands, bare, aligned, list } = options(c, args);
  const near = !host || host === "localhost" || host === "127.0.0.1";
  const ask: Ask = (sql) => {
    if (near) {
      if (local) return local(user, database, sql);
      throw new Error(
        'psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: No such file or directory\n\tIs the server running locally and accepting connections on that socket?',
      );
    }
    const reply = c.dial(host!, port, {
      protocol: "sql",
      headers: { user, password: password ?? "", database },
      body: sql,
    });
    if (reply.error === "nxdomain")
      throw new Error(
        `psql: error: could not translate host name "${host}" to address: Name or service not known`,
      );
    if (reply.error !== undefined) {
      const why =
        reply.error === "timeout"
          ? "Connection timed out"
          : reply.error === "refused"
            ? "Connection refused"
            : goError(reply, host!, port);
      throw new Error(
        `psql: error: connection to server at "${host}", port ${port} failed: ${why}\n\tIs the server running on that host and accepting TCP/IP connections?`,
      );
    }
    if (reply.status === 401) {
      const why = password === undefined ? "fe_sendauth: no password supplied" : reply.body;
      throw new Error(
        `psql: error: connection to server at "${host}", port ${port} failed: ${why}`,
      );
    }
    if (reply.status !== 200) throw new Error(reply.body);
    return JSON.parse(reply.body);
  };

  const lines = commands.length
    ? commands.flatMap((text) => (text.trim().startsWith("\\") ? [text.trim()] : statements(text)))
    : list
      ? ["\\l"]
      : statements(stdin);
  let stdout = "";
  let stderr = "";
  let code = 0;
  if (lines.length === 0) {
    try {
      ask("select 1");
      stdout = HELP;
    } catch (error) {
      return err(`${(error as Error).message}\n`, 2);
    }
  }
  for (const line of lines) {
    try {
      if (line.startsWith("\\")) {
        const catalog = ask(CATALOG).rows[0]![0] as string;
        stdout += backslash(line, JSON.parse(catalog), database);
        continue;
      }
      const result = ask(line);
      if (bare || !aligned) stdout += plain(result, aligned ? " | " : "|");
      else stdout += result.columns.length ? table(result.columns, result.rows) : `${result.tag}\n`;
    } catch (error) {
      const { message } = error as Error;
      stderr += `${message}\n`;
      if (message.startsWith("psql: error")) return { code: 2, stdout, stderr };
      code = 1;
    }
  }
  return { code: commands.length ? code : 0, stdout, stderr };
}

/** At semicolons and line ends of backslash commands, outside quotes. */
export function statements(text: string): string[] {
  const list: string[] = [];
  let now = "";
  let quoted = false;
  for (const line of text.split("\n")) {
    if (!now.trim() && line.trim().startsWith("\\")) {
      list.push(line.trim());
      continue;
    }
    for (const ch of line) {
      if (ch === "'") quoted = !quoted;
      if (ch === ";" && !quoted) {
        if (now.trim()) list.push(now.trim());
        now = "";
      } else now += ch;
    }
    now += "\n";
  }
  if (now.trim()) list.push(now.trim());
  return list;
}
