/** What is in a new database, by its name (POSTGRES_DB). */
import type { Data, Table, Value } from "./sql";

const table = (columns: string, rows: Value[][]): Table => {
  const list = columns.split(" ").map((c) => {
    const [name = "", type = "text"] = c.split(":");
    return { name, type: type as Table["columns"][number]["type"] };
  });
  return {
    columns: list,
    rows: rows.map((r) => Object.fromEntries(list.map((c, i) => [c.name, r[i] ?? null]))),
  };
};

const accounts = (): Record<string, Table> => ({
  customers: table("id:integer name plan toasters:integer active:boolean", [
    [1, "grandma", "crumb", 1, true],
    [2, "megacorp", "baguette", 40000, true],
    [3, "orbit", "sourdough", 12, true],
    [4, "kevin-test", "crumb", 0, false],
    [5, "kevin-test-2-final", "crumb", 0, false],
  ]),
  users: table("id:integer email role customer_id:integer", [
    [1, "grandma@loaf.example", "owner", 1],
    [2, "toast-ops@megacorp.example", "admin", 2],
    [3, "legal@megacorp.example", "lawyer", 2],
    [4, "commander@orbit.example", "owner", 3],
    [5, "kevin@hyperloaf.example", "superadmin", null],
  ]),
  invoices: table("id:integer customer_id:integer amount:numeric status", [
    [1001, 1, 4.99, "paid"],
    [1002, 2, 129999, "disputed"],
    [1003, 3, 899, "paid"],
    [1004, 1, 4.99, "paid in cash, by post"],
  ]),
});

const toast = (): Record<string, Table> => ({
  toasters: table("id:integer name browning:integer online:boolean", [
    [1, "kitchen", 4, true],
    [2, "kitchen-but-the-good-one", 5, true],
  ]),
  toasts: table("id:integer toaster_id:integer browning:integer result", [
    [1, 1, 4, "golden"],
    [2, 1, 9, "charcoal"],
    [3, 2, 5, "golden"],
    [4, 2, 1, "warm bread"],
  ]),
});

const role = (secret: string, superuser = false) => ({ password: secret, superuser });

/** `password`: POSTGRES_PASSWORD of the first start. */
export function seed(database: string, password: string): Data {
  const data: Data = {
    roles: { postgres: role(password, true) },
    databases: {
      postgres: { owner: "postgres", tables: {} },
      [database]: { owner: "postgres", tables: {} },
    },
  };
  if (database === "accounts") {
    data.roles["console"] = role("butter-side-up");
    data.databases[database] = { owner: "console", tables: accounts() };
  } else if (database === "toast") {
    data.roles["engine"] = role(password);
    data.databases[database] = { owner: "engine", tables: toast() };
  }
  return data;
}
