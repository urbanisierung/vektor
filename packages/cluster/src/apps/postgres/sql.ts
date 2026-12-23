/** A small honest part of SQL over plain rows. What it cannot do, it says. */
export type Value = string | number | boolean | null;
export type Row = Record<string, Value>;
export interface Table {
  columns: { name: string; type: "integer" | "text" | "boolean" | "timestamp" | "numeric" }[];
  rows: Row[];
}
export interface Role {
  password: string;
  superuser: boolean;
}
/** A server's data: what lies on its disk. */
export interface Data {
  roles: Record<string, Role>;
  databases: Record<string, { owner: string; tables: Record<string, Table> }>;
}
export interface Result {
  columns: string[];
  rows: Value[][];
  /** "UPDATE 3" */
  tag: string;
}

/** The message starts with "ERROR:  ". */
export class SqlError extends Error {}

interface Token {
  kind: "word" | "name" | "text" | "number" | "sign" | "end";
  text: string;
  at: number;
}

const TOKEN =
  /\s+|--[^\n]*|([A-Za-z_][\w$]*)|"([^"]+)"|'((?:[^']|'')*)'|(\d+(?:\.\d+)?)|(<>|!=|<=|>=|::|[-+*/=<>(),.;])/y;

function tokens(sql: string): Token[] {
  const list: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < sql.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(sql);
    if (!m)
      throw new SqlError(
        `ERROR:  syntax error at or near "${sql[at]}"\nLINE 1: ${sql}\n${" ".repeat(8 + at)}^`,
      );
    const [, word, name, text, number, sign] = m;
    if (word !== undefined) list.push({ kind: "word", text: word.toLowerCase(), at });
    else if (name !== undefined) list.push({ kind: "name", text: name, at });
    else if (text !== undefined) list.push({ kind: "text", text: text.replaceAll("''", "'"), at });
    else if (number !== undefined) list.push({ kind: "number", text: number, at });
    else if (sign !== undefined) list.push({ kind: "sign", text: sign, at });
  }
  list.push({ kind: "end", text: "", at: sql.length });
  return list;
}

type Test = (row: Row) => boolean;

export interface Session {
  data: Data;
  database: string;
  user: string;
  /** `now()` */
  time: string;
}

class Statement {
  private readonly list: Token[];
  private at = 0;
  private readonly sql: string;
  private readonly s: Session;
  constructor(s: Session, sql: string) {
    this.s = s;
    this.sql = sql;
    this.list = tokens(sql);
  }

  private get next(): Token {
    return this.list[this.at]!;
  }
  private wrong(token = this.next): SqlError {
    const where = `\nLINE 1: ${this.sql}\n${" ".repeat(8 + token.at)}^`;
    return new SqlError(
      token.kind === "end"
        ? `ERROR:  syntax error at end of input${where}`
        : `ERROR:  syntax error at or near "${token.text}"${where}`,
    );
  }
  /** Takes the token when it is this word or sign. */
  private is(text: string): boolean {
    const { kind, text: found } = this.next;
    if ((kind !== "word" && kind !== "sign") || found !== text) return false;
    this.at++;
    return true;
  }
  private need(...texts: string[]): void {
    for (const text of texts) if (!this.is(text)) throw this.wrong();
  }
  private name(): string {
    const { kind, text } = this.next;
    if (kind !== "word" && kind !== "name") throw this.wrong();
    this.at++;
    return text;
  }
  private value(): Value {
    const token = this.next;
    this.at++;
    if (token.kind === "text") return token.text;
    if (token.kind === "number") return Number(token.text);
    if (token.text === "-") return -Number(this.value());
    if (token.kind === "word") {
      if (token.text === "null") return null;
      if (token.text === "true" || token.text === "false") return token.text === "true";
      if (token.text === "now") {
        this.need("(", ")");
        return this.s.time;
      }
    }
    throw this.wrong(token);
  }

  private table(): { name: string; table: Table } {
    const token = this.next;
    let name = this.name();
    if (this.is(".")) name = this.name();
    const table = this.s.data.databases[this.s.database]!.tables[name];
    if (!table)
      throw new SqlError(
        `ERROR:  relation "${name}" does not exist\nLINE 1: ${this.sql}\n${" ".repeat(8 + token.at)}^`,
      );
    return { name, table };
  }
  private column(table: Table): string {
    const token = this.next;
    let name = this.name();
    if (this.is(".")) name = this.name();
    if (!table.columns.some((c) => c.name === name))
      throw new SqlError(
        `ERROR:  column "${name}" does not exist\nLINE 1: ${this.sql}\n${" ".repeat(8 + token.at)}^`,
      );
    return name;
  }

  private where(table: Table): Test {
    return this.is("where") ? this.or(table) : () => true;
  }
  private or(table: Table): Test {
    let left = this.and(table);
    while (this.is("or")) {
      const [a, b] = [left, this.and(table)];
      left = (r) => a(r) || b(r);
    }
    return left;
  }
  private and(table: Table): Test {
    let left = this.not(table);
    while (this.is("and")) {
      const [a, b] = [left, this.not(table)];
      left = (r) => a(r) && b(r);
    }
    return left;
  }
  private not(table: Table): Test {
    if (this.is("not")) {
      const test = this.not(table);
      return (r) => !test(r);
    }
    if (this.is("(")) {
      const test = this.or(table);
      this.need(")");
      return test;
    }
    return this.compare(table);
  }
  private compare(table: Table): Test {
    const column = this.column(table);
    if (this.is("is")) {
      const not = this.is("not");
      this.need("null");
      return (r) => (r[column] === null) !== not;
    }
    const not = this.is("not");
    if (this.is("in")) {
      this.need("(");
      const values = this.commas(() => this.value());
      this.need(")");
      return (r) => values.some((v) => same(r[column]!, v)) !== not;
    }
    const like = this.next.text;
    if (this.is("like") || this.is("ilike")) {
      const pattern = String(this.value())
        .replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replaceAll("%", ".*")
        .replaceAll("_", ".");
      const test = new RegExp(`^${pattern}$`, like === "ilike" ? "is" : "s");
      return (r) => test.test(String(r[column])) !== not;
    }
    const sign = this.next;
    this.at++;
    const compare = COMPARE[sign.text];
    if (not || !compare) throw this.wrong(sign);
    const value = this.value();
    return (r) => r[column] !== null && value !== null && compare(r[column]!, value);
  }

  private commas<T>(read: () => T): T[] {
    const list = [read()];
    while (this.is(",")) list.push(read());
    return list;
  }
  private end(): void {
    this.is(";");
    if (this.next.kind !== "end") throw this.wrong();
  }

  run(): Result {
    const token = this.next;
    const verb = this.name();
    switch (verb) {
      case "select":
        return this.select();
      case "update":
        return this.update();
      case "insert":
        return this.insert();
      case "delete":
        return this.delete();
      case "truncate":
        return this.truncate();
      case "alter":
      case "create":
        return this.role(verb);
      case "begin":
      case "commit":
      case "rollback":
        return done(verb.toUpperCase());
      default:
        throw this.wrong(token);
    }
  }

  private select(): Result {
    // Without a table: `select 1`, `select version()`.
    const fixed: { name: string; value: Value }[] = [];
    const picked: string[] = [];
    let [all, count] = [false, false];
    const later: number[] = [];
    do {
      if (this.is("*")) all = true;
      else if (this.next.text === "count") {
        this.at++;
        this.need("(");
        if (!this.is("*")) this.name();
        this.need(")");
        count = true;
      } else if (
        this.next.text === "version" ||
        this.next.text === "current_database" ||
        this.next.text === "now"
      ) {
        const name = this.name();
        this.need("(", ")");
        fixed.push({
          name,
          value:
            name === "now"
              ? this.s.time
              : name === "version"
                ? "PostgreSQL 18.1 on x86_64-pc-linux-gnu, compiled by gcc 14.2.0, 64-bit"
                : this.s.database,
        });
      } else if (this.next.text === "current_user")
        fixed.push({ name: this.name(), value: this.s.user });
      else if (this.next.kind === "number" || this.next.kind === "text")
        fixed.push({ name: "?column?", value: this.value() });
      else {
        later.push(this.at);
        this.name();
        if (this.is(".")) this.name();
      }
    } while (this.is(","));
    if (!this.is("from")) {
      if (later.length)
        throw new SqlError(`ERROR:  column "${this.list[later[0]!]!.text}" does not exist`);
      this.end();
      return {
        columns: fixed.map((f) => f.name),
        rows: [fixed.map((f) => f.value)],
        tag: "SELECT 1",
      };
    }
    const { table } = this.table();
    const back = this.at;
    for (const at of later) {
      this.at = at;
      picked.push(this.column(table));
    }
    this.at = back;
    let rows = table.rows.filter(this.where(table));
    if (this.is("order")) {
      this.need("by");
      const keys = this.commas(() => {
        const column = this.column(table);
        const down = this.is("desc");
        if (!down) this.is("asc");
        return { column, down };
      });
      rows = rows.toSorted((a, b) => {
        for (const { column, down } of keys) {
          const [x, y] = [a[column]!, b[column]!];
          if (same(x, y)) continue;
          return (x === null || (y !== null && less(y, x)) ? 1 : -1) * (down ? -1 : 1);
        }
        return 0;
      });
    }
    let offset = 0;
    let limit = Infinity;
    while (this.next.kind === "word") {
      if (this.is("limit")) limit = Number(this.value());
      else if (this.is("offset")) offset = Number(this.value());
      else throw this.wrong();
    }
    this.end();
    if (count) return { columns: ["count"], rows: [[rows.length]], tag: "SELECT 1" };
    rows = rows.slice(offset, offset + limit);
    const columns = all ? table.columns.map((c) => c.name) : picked;
    return {
      columns,
      rows: rows.map((r) => columns.map((c) => r[c] ?? null)),
      tag: `SELECT ${rows.length}`,
    };
  }

  private update(): Result {
    const { table } = this.table();
    this.need("set");
    const changes = this.commas(() => {
      const column = this.column(table);
      this.need("=");
      return [column, this.value()] as const;
    });
    const rows = table.rows.filter(this.where(table));
    this.end();
    for (const row of rows) for (const [column, value] of changes) row[column] = value;
    return done(`UPDATE ${rows.length}`);
  }

  private insert(): Result {
    this.need("into");
    const { table } = this.table();
    let columns = table.columns.map((c) => c.name);
    if (this.is("(")) {
      columns = this.commas(() => this.column(table));
      this.need(")");
    }
    this.need("values");
    const rows = this.commas(() => {
      this.need("(");
      const values = this.commas(() => this.value());
      this.need(")");
      if (values.length !== columns.length)
        throw new SqlError(
          `ERROR:  INSERT has more ${values.length > columns.length ? "expressions than target columns" : "target columns than expressions"}`,
        );
      return Object.fromEntries([
        ...table.columns.map((c) => [c.name, null]),
        ...columns.map((c, i) => [c, values[i]!]),
      ]) as Row;
    });
    this.end();
    for (const row of rows) {
      // Like a serial: a missing id is the next one.
      if (row["id"] === null)
        row["id"] = Math.max(0, ...table.rows.map((r) => Number(r["id"]))) + 1;
      table.rows.push(row);
    }
    return done(`INSERT 0 ${rows.length}`);
  }

  private delete(): Result {
    this.need("from");
    const { table } = this.table();
    const test = this.where(table);
    this.end();
    const kept = table.rows.filter((r) => !test(r));
    const count = table.rows.length - kept.length;
    table.rows = kept;
    return done(`DELETE ${count}`);
  }

  private truncate(): Result {
    this.is("table");
    const { table } = this.table();
    this.end();
    table.rows = [];
    return done("TRUNCATE TABLE");
  }

  private role(verb: "alter" | "create"): Result {
    if (!this.is("user")) this.need("role");
    const { roles } = this.s.data;
    const name = this.name();
    this.is("with");
    this.is("login");
    let password: string | undefined;
    if (this.is("password")) password = String(this.value());
    this.end();
    if (!roles[this.s.user]?.superuser && name !== this.s.user)
      throw new SqlError(`ERROR:  permission denied to ${verb} role`);
    if (verb === "alter" && !roles[name])
      throw new SqlError(`ERROR:  role "${name}" does not exist`);
    if (verb === "create" && roles[name])
      throw new SqlError(`ERROR:  role "${name}" already exists`);
    const old = roles[name];
    roles[name] = { password: password ?? old?.password ?? "", superuser: old?.superuser ?? false };
    return done(`${verb.toUpperCase()} ROLE`);
  }
}

const done = (tag: string): Result => ({ columns: [], rows: [], tag });
const same = (a: Value, b: Value): boolean =>
  a === b || (a !== null && b !== null && String(a) === String(b));
const less = (a: Value, b: Value): boolean =>
  typeof a === "number" && !Number.isNaN(Number(b)) ? a < Number(b) : String(a) < String(b);
const COMPARE: Record<string, (a: Value, b: Value) => boolean> = {
  "=": same,
  "<>": (a, b) => !same(a, b),
  "!=": (a, b) => !same(a, b),
  "<": less,
  ">": (a, b) => less(b, a),
  "<=": (a, b) => !less(b, a),
  ">=": (a, b) => !less(a, b),
};

export const execute = (session: Session, sql: string): Result => new Statement(session, sql).run();
