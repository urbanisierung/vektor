/** A small honest part of SQL over plain rows. What it cannot do, it says. */
import {
  databaseSize,
  fileOf,
  grow,
  relationSize,
  sizePretty,
  totalSize,
  vacuum,
  type Writes,
} from "./storage";

export type Value = string | number | boolean | null;
export type Row = Record<string, Value>;
export interface Table {
  columns: { name: string; type: "integer" | "text" | "boolean" | "timestamp" | "numeric" }[];
  rows: Row[];
  /** Pages of the file, when more than the rows need. */
  pages?: number;
  /** Rows that are deleted or replaced, but still take room. */
  dead?: number;
}
export interface Role {
  password: string;
  superuser: boolean;
}
/** A server's data: what lies on its disk. */
export interface Data {
  roles: Record<string, Role>;
  databases: Record<string, { owner: string; tables: Record<string, Table> }>;
  /** Bytes of WAL since the last checkpoint. */
  wal?: number;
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
  /** Without it there is always room. */
  disk?: Writes;
}

const VERSION = "PostgreSQL 18.1 on x86_64-pc-linux-gnu, compiled by gcc 14.2.0, 64-bit";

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
    const tables = this.s.data.databases[this.s.database]!.tables;
    if (name === "pg_stat_user_tables") return { name, table: statistics(tables) };
    const table = tables[name];
    if (!table)
      throw new SqlError(
        `ERROR:  relation "${name}" does not exist\nLINE 1: ${this.sql}\n${" ".repeat(8 + token.at)}^`,
      );
    return { name, table };
  }
  private named(database: string): string {
    if (!this.s.data.databases[database])
      throw new SqlError(`ERROR:  database "${database}" does not exist`);
    return database;
  }
  private relation(name: string): Table {
    const tables = this.s.data.databases[this.s.database]!.tables;
    const table = /^\d+$/.test(name)
      ? tables[Object.keys(tables)[(Number(name) - OID) / 8]!]
      : tables[name.replace(/^public\./, "")];
    if (!table) throw new SqlError(`ERROR:  relation "${name}" does not exist`);
    return table;
  }

  /** A function of the server, or undefined when the next words are none. */
  private call(row?: Row): Value | undefined {
    const { text } = this.next;
    if (this.next.kind !== "word" || this.list[this.at + 1]?.text !== "(") return undefined;
    const functions: Record<string, (arg: Value) => Value> = {
      now: () => this.s.time,
      version: () => VERSION,
      current_database: () => this.s.database,
      pg_database_size: (a) => databaseSize(this.s.data, this.named(String(a))),
      pg_relation_size: (a) => relationSize(this.relation(String(a))),
      pg_total_relation_size: (a) => totalSize(this.relation(String(a))),
      pg_size_pretty: (a) => sizePretty(Number(a)),
    };
    const found = functions[text];
    if (!found) return undefined;
    this.at += 2;
    let arg: Value = null;
    if (!this.is(")")) {
      arg = this.call(row) ?? (row && this.next.text in row ? row[this.name()]! : this.value());
      if (this.is("::")) this.name();
      this.need(")");
    }
    return found(arg);
  }

  /** Over a function call and its brackets. */
  private skip(): void {
    this.name();
    let depth = 0;
    do {
      if (this.is("(")) depth++;
      else if (this.is(")")) depth--;
      else if (this.next.kind === "end") throw this.wrong();
      else this.at++;
    } while (depth > 0);
  }

  /** A column or a function over one: its title, and what it is in a row. */
  private expression(table: Table): { title: string; of: (row: Row) => Value } {
    if (this.list[this.at + 1]?.text !== "(") {
      const column = this.column(table);
      return { title: column, of: (r) => r[column] ?? null };
    }
    const at = this.at;
    const title = this.next.text;
    const of = (row: Row): Value => {
      const back = this.at;
      this.at = at;
      const value = this.call(row);
      if (value === undefined) throw this.wrong();
      this.at = back;
      return value;
    };
    this.skip();
    return { title, of };
  }

  private write(name: string, table: Table): void {
    if (this.s.disk && !this.s.disk.room())
      throw new SqlError(
        `ERROR:  could not extend file "${fileOf(this.s.data, this.s.database, name)}": No space left on device\nHINT:  Check free disk space.`,
      );
    grow(table);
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
      case "vacuum":
        return this.vacuum();
      case "checkpoint":
        this.end();
        this.s.data.wal = 0;
        this.s.disk?.wrote(0);
        return done("CHECKPOINT");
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
    const picked: { name: string; value: (row: Row) => Value }[] = [];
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
      } else if (this.list[this.at + 1]?.text === "(") {
        // Read over now; with a table it is worked out for every row.
        later.push(this.at);
        this.skip();
        if (this.is("as")) this.name();
      } else if (this.next.text === "current_user")
        fixed.push({ name: this.name(), value: this.s.user });
      else if (this.next.kind === "number" || this.next.kind === "text")
        fixed.push({ name: "?column?", value: this.value() });
      else {
        later.push(this.at);
        this.name();
        if (this.is(".")) this.name();
        if (this.is("as")) this.name();
      }
    } while (this.is(","));
    if (!this.is("from")) {
      const back = this.at;
      for (const at of later) {
        this.at = at;
        if (this.list[at + 1]?.text !== "(")
          throw new SqlError(`ERROR:  column "${this.next.text}" does not exist`);
        const name = this.next.text;
        const value = this.call();
        if (value === undefined) throw this.wrong();
        fixed.push({ name: this.is("as") ? this.name() : name, value });
      }
      this.at = back;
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
      const value = this.expression(table);
      picked.push({ name: this.is("as") ? this.name() : value.title, value: value.of });
    }
    this.at = back;
    let rows = table.rows.filter(this.where(table));
    if (this.is("order")) {
      this.need("by");
      const keys = this.commas(() => {
        const alias = picked.find((p) => p.name === this.next.text);
        const of =
          alias && !table.columns.some((c) => c.name === alias.name)
            ? (this.at++, alias.value)
            : this.expression(table).of;
        const down = this.is("desc");
        if (!down) this.is("asc");
        return { of, down };
      });
      rows = rows.toSorted((a, b) => {
        for (const { of, down } of keys) {
          const [x, y] = [of(a), of(b)];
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
    const items = all
      ? table.columns.map(({ name }) => ({ name, value: (r: Row) => r[name] ?? null }))
      : picked;
    return {
      columns: items.map((i) => i.name),
      rows: rows.map((r) => items.map((i) => i.value(r))),
      tag: `SELECT ${rows.length}`,
    };
  }

  private update(): Result {
    const { name, table } = this.table();
    this.need("set");
    const changes = this.commas(() => {
      const column = this.column(table);
      this.need("=");
      return [column, this.value()] as const;
    });
    const rows = table.rows.filter(this.where(table));
    this.end();
    if (rows.length) this.write(name, table);
    for (const row of rows) for (const [column, value] of changes) row[column] = value;
    table.dead = (table.dead ?? 0) + rows.length;
    this.s.disk?.wrote(rows.length);
    return done(`UPDATE ${rows.length}`);
  }

  private insert(): Result {
    this.need("into");
    const { name, table } = this.table();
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
    this.write(name, table);
    for (const row of rows) {
      // Like a serial: a missing id is the next one.
      if (row["id"] === null)
        row["id"] = Math.max(0, ...table.rows.map((r) => Number(r["id"]))) + 1;
      table.rows.push(row);
    }
    grow(table);
    this.s.disk?.wrote(rows.length);
    return done(`INSERT 0 ${rows.length}`);
  }

  private delete(): Result {
    this.need("from");
    const { table } = this.table();
    const test = this.where(table);
    this.end();
    const kept = table.rows.filter((r) => !test(r));
    const count = table.rows.length - kept.length;
    grow(table);
    table.rows = kept;
    table.dead = (table.dead ?? 0) + count;
    this.s.disk?.wrote(count);
    return done(`DELETE ${count}`);
  }

  private truncate(): Result {
    this.is("table");
    const { table } = this.table();
    this.end();
    table.rows = [];
    table.dead = 0;
    table.pages = 0;
    this.s.disk?.wrote(0);
    return done("TRUNCATE TABLE");
  }

  /** `VACUUM [FULL] [VERBOSE] [table]`. */
  private vacuum(): Result {
    const full = this.is("full");
    this.is("verbose");
    const all = this.s.data.databases[this.s.database]!.tables;
    const list =
      this.next.kind === "end" || this.next.text === ";" ? Object.keys(all) : [this.table().name];
    this.end();
    for (const name of list) {
      // FULL writes a new copy beside the old one.
      if (full) this.write(name, all[name]!);
      vacuum(all[name]!);
    }
    this.s.disk?.wrote(0);
    return done("VACUUM");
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

const OID = 16_384;
/** What the statistics collector knows of each table. */
function statistics(tables: Record<string, Table>): Table {
  return {
    columns: [
      { name: "relid", type: "integer" },
      { name: "schemaname", type: "text" },
      { name: "relname", type: "text" },
      { name: "n_live_tup", type: "integer" },
      { name: "n_dead_tup", type: "integer" },
    ],
    rows: Object.entries(tables).map(([relname, t], i) => ({
      relid: OID + 8 * i,
      schemaname: "public",
      relname,
      n_live_tup: t.rows.length,
      n_dead_tup: t.dead ?? 0,
    })),
  };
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
