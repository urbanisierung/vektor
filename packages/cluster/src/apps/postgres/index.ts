import type { App, Container, Message, Reply } from "../../api";
import { answer, OPEN, page, stamp } from "../lib";
import { CATALOG, psql } from "./psql";
import { seed } from "./seed";
import { type Data, execute, type Result, SqlError } from "./sql";
import { lay, storage } from "./storage";

const PATH = "/var/lib/postgresql/data";
/** Seconds from the start to "ready to accept connections". */
const START = 2;

const log = (c: Container, level: string, text: string): void =>
  c.log(
    `${stamp(c).replace("T", " ").replace("Z", " UTC")} [${level === "LOG" ? 1 : 60 + (c.age % 900)}] ${level}:  ${text}`,
  );

export function dataOf(c: Container): Data {
  const disk = c.disk(PATH) ?? c.memory;
  return disk["data"] as Data;
}

function run(c: Container, user: string, database: string, sql: string): Result {
  const data = dataOf(c);
  if (sql === CATALOG) {
    const roles = Object.fromEntries(
      Object.entries(data.roles).map(([n, r]) => [n, { ...r, password: "" }]),
    );
    return { columns: ["catalog"], rows: [[JSON.stringify({ ...data, roles })]], tag: "" };
  }
  const disk = c.disk(PATH) ?? c.memory;
  const writes = storage(disk, c.space(PATH), data, c.now);
  try {
    return execute({ data, database, user, time: stamp(c), disk: writes }, sql);
  } catch (error) {
    if (error instanceof SqlError) {
      const [first = "", ...more] = error.message.split("\n");
      log(c, "ERROR", first.replace("ERROR:  ", ""));
      for (const line of more) if (line.startsWith("HINT")) log(c, "HINT", line.slice(7));
      if (more.some((l) => l.startsWith("HINT"))) log(c, "STATEMENT", sql);
    }
    throw error;
  }
}

/** Not even root has a block left: no lock file at the start, no new WAL later. */
function nothingLeft(c: Container): boolean {
  const space = c.space(PATH);
  if (!space || space.size - space.used >= 8192) return false;
  if (c.age === 0)
    log(c, "FATAL", 'could not write lock file "postmaster.pid": No space left on device');
  else {
    log(
      c,
      "PANIC",
      `could not write to file "pg_wal/xlogtemp.${20 + (c.age % 60)}": No space left on device`,
    );
    log(c, "LOG", "WAL writer process (PID 31) was terminated by signal 6: Aborted");
    log(c, "LOG", "terminating any other active server processes");
    log(c, "LOG", "shutting down due to startup process failure");
  }
  c.exit(1);
  return true;
}

const refuse = (c: Container, text: string): string => {
  log(c, "FATAL", text);
  return `FATAL:  ${text}`;
};

function serve(c: Container, message: Message): Reply {
  if (message.protocol === "tcp") return OPEN;
  if (message.protocol !== "sql") return { error: "reset" };
  if (c.age < START) return page("FATAL:  the database system is starting up", 503);
  const { user = "", password = "", database: asked = "", session } = message.headers ?? {};
  const database = asked || user;
  const data = dataOf(c);
  const id = `${c.pod.metadata["uid"]}/${c.now - c.age}/${user}/${database}`;
  if (session !== id) {
    if (!data.roles[user] || data.roles[user].password !== password)
      return page(refuse(c, `password authentication failed for user "${user}"`), 401);
    if (!data.databases[database])
      return page(refuse(c, `database "${database}" does not exist`), 401);
  }
  try {
    const reply = answer(run(c, user, database, message.body ?? "select 1"));
    return reply.error === undefined ? { ...reply, headers: { session: id } } : reply;
  } catch (error) {
    if (error instanceof SqlError) return page(error.message, 400);
    throw error;
  }
}

export const postgres: App & { tags: readonly string[] } = {
  image: "library/postgres",
  tags: ["18.1", "18.0", "17.7", "16.11", "18.1-alpine"],
  start(c) {
    const disk = c.disk(PATH) ?? c.memory;
    if (nothingLeft(c)) return;
    if (disk["data"])
      c.log(
        "\nPostgreSQL Database directory appears to contain a database; Skipping initialization\n",
      );
    else {
      const password = c.env["POSTGRES_PASSWORD"];
      if (!password) {
        c.log(
          'Error: Database is uninitialized and superuser password is not specified.\n       You must specify POSTGRES_PASSWORD to a non-empty value for the\n       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".',
        );
        c.exit(1);
        return;
      }
      disk["data"] = seed(c.env["POSTGRES_DB"] ?? "postgres", password);
      disk["PG_VERSION"] = "18\n";
      c.log("PostgreSQL init process complete; ready for start up.\n");
    }
    lay(disk, disk["data"] as Data, c.now);
    log(
      c,
      "LOG",
      "starting PostgreSQL 18.1 on x86_64-pc-linux-gnu, compiled by gcc 14.2.0, 64-bit",
    );
    log(c, "LOG", 'listening on IPv4 address "0.0.0.0", port 5432');
  },
  tick(c) {
    if (c.age === START) log(c, "LOG", "database system is ready to accept connections");
    if (nothingLeft(c)) return;
    c.use(9, 96);
  },
  serve: (c, port, message) => (port === 5432 ? serve(c, message) : null),
  programs: {
    psql: (c, args, stdin) =>
      psql(c, args, stdin, (user, database, sql) => {
        const socket =
          'psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: ';
        const data = dataOf(c);
        if (!data.roles[user]) throw new Error(socket + refuse(c, `role "${user}" does not exist`));
        if (!data.databases[database])
          throw new Error(socket + refuse(c, `database "${database}" does not exist`));
        return run(c, user, database, sql);
      }),
    pg_isready: (c) => ({
      code: c.age < START ? 1 : 0,
      stdout: `/var/run/postgresql:5432 - ${c.age < START ? "rejecting" : "accepting"} connections\n`,
      stderr: "",
    }),
  },
};
