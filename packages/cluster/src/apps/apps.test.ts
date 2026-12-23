import { beforeAll, expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { baseline } from "../testing";
import { execute, SqlError } from "./postgres/sql";
import { seed } from "./postgres/seed";
import { split, words } from "./programs/words";

let c: Cluster;
beforeAll(() => {
  c = baseline();
  c.advance(60);
});
const pod = (namespace: string, app: string): string =>
  `${namespace}/pod/${c.list("pod", namespace).findLast((p) => p.metadata.labels?.["app"] === app && !p.metadata["deletionTimestamp"])!.metadata.name}`;
const run = (ref: string, line: string, stdin = "") => c.exec(ref, undefined, words(line), stdin);

test("words and splits", () => {
  expect(words(`a "b $X" 'c $X' d\\ e \${X}f ""`, { X: "1" })).toEqual([
    "a",
    "b 1",
    "c $X",
    "d e",
    "1f",
    "",
  ]);
  expect(split("a; b ';' c && d", /^(;|&&)/)).toEqual(["a", "b ';' c", "d"]);
});

test("SQL", () => {
  const session = {
    data: seed("accounts", "x"),
    database: "accounts",
    user: "postgres",
    time: "now",
  };
  const ask = (sql: string) => execute(session, sql);
  expect(
    ask(
      "SELECT name FROM customers WHERE toasters >= 12 AND NOT plan = 'crumb' ORDER BY toasters DESC, id LIMIT 1;",
    ).rows,
  ).toEqual([["megacorp"]]);
  expect(
    ask("select count(*) from users where customer_id is null or email like '%orbit%'").rows,
  ).toEqual([[2]]);
  expect(
    ask("insert into invoices (customer_id, amount, status) values (1, 5, 'it''s open')").tag,
  ).toBe("INSERT 0 1");
  expect(ask("select id, status from invoices where amount in (5)").rows).toEqual([
    [1005, "it's open"],
  ]);
  expect(ask("update customers set active = false where name <> 'orbit'").tag).toBe("UPDATE 4");
  expect(ask("delete from customers where active = false").tag).toBe("DELETE 4");
  expect(ask("alter user console with password 'new'").tag).toBe("ALTER ROLE");
  expect(session.data.roles["console"]!.password).toBe("new");
  expect(
    ask(
      "select schemaname, relname, pg_size_pretty(pg_total_relation_size(relid)), n_live_tup from pg_stat_user_tables order by pg_total_relation_size(relid) desc",
    ),
  ).toMatchObject({
    columns: ["schemaname", "relname", "pg_size_pretty", "n_live_tup"],
    rows: expect.arrayContaining([
      ["public", "users", expect.stringContaining("kB"), expect.any(Number)],
    ]),
  });
  expect(ask("select relname as t from pg_stat_user_tables order by t limit 1").columns).toEqual([
    "t",
  ]);
  expect(() => ask("select * from toast")).toThrow('ERROR:  relation "toast" does not exist');
  expect(() => ask("select * from users group by id")).toThrow(SqlError);
});

test("psql in the pod and over the network", () => {
  const db = pod("console", "accounts-db");
  expect(
    run(db, `psql -U postgres accounts -At -c "select plan from customers where id = 2"`).stdout,
  ).toBe("baguette\n");
  expect(run(db, "psql -U postgres accounts", "\\dt\nselect 1;\n").stdout).toContain(
    "public | customers | table | console",
  );
  expect(run(db, "psql -c 'select 1'")).toMatchObject({
    code: 2,
    stderr: expect.stringContaining('role "root" does not exist'),
  });
  expect(
    run(db, "psql postgresql://console:wrong@accounts-db/accounts -c 'select 1'").stderr,
  ).toContain('password authentication failed for user "console"');
  expect(c.logs(db).join("\n")).toContain(
    'FATAL:  password authentication failed for user "console"',
  );
  expect(
    run(db, "psql postgresql://console:butter-side-up@accounts-db/accounts -tc 'select 1'").code,
  ).toBe(0);
});

test("redis-cli", () => {
  const redis = pod("platform", "redis");
  const cli = (line: string) => run(redis, `redis-cli ${line}`).stdout.trimEnd();
  expect(cli("PING")).toBe("PONG");
  expect(cli("set toast golden ex 30")).toBe("OK");
  expect(cli("GET toast")).toBe('"golden"');
  expect(cli("TTL toast")).toBe("(integer) 30");
  expect(cli("LPUSH list a b")).toBe("(integer) 2");
  expect(cli("LLEN list")).toBe("(integer) 2");
  expect(cli("GET list")).toMatch(/^\(error\) WRONGTYPE/);
  expect(cli("KEYS t*")).toBe('1) "toast"');
  expect(cli("--scan --pattern t*")).toBe("toast");
  expect(cli("info memory")).toMatch(/^# Memory\r\nused_memory:[\s\S]*maxmemory_policy:\S+$/);
  expect(cli("info keyspace")).toMatch(/^# Keyspace\r\ndb0:keys=\d+,expires=\d+$/);
  c.advance(31);
  expect(cli("GET toast")).toBe("(nil)");
  expect(cli("CONFIG SET maxmemory-policy noeviction")).toBe("OK");
  expect(cli("CONFIG SET maxmemory 1mb")).toBe("OK");
  expect(cli("SET a b")).toContain("OOM command not allowed");
  expect(cli("INFO")).toContain("maxmemory_policy:noeviction");
  expect(cli("CONFIG SET maxmemory 200mb")).toBe("OK");
  expect(cli("FLUSHALL")).toBe("OK");
  expect(cli("DBSIZE")).toBe("(integer) 0");
});

test("rabbitmqctl, and a worker that lost its password", () => {
  const rabbit = pod("platform", "rabbitmq");
  expect(run(rabbit, "rabbitmqctl list_users").stdout).toContain("console\t[]");
  expect(run(rabbit, "rabbitmqctl list_queues name consumers").stdout).toContain("invoices\t2");
  expect(run(rabbit, "rabbitmqctl change_password console other").code).toBe(0);
  c.advance(10);
  const mailer = pod("console", "mailer");
  expect([...c.logs(mailer), ...c.logs(mailer, undefined, true)].join("\n")).toContain(
    "ACCESS_REFUSED - Login was refused",
  );
  expect(run(rabbit, "rabbitmqctl change_password console crumbs").code).toBe(0);
  c.advance(70);
  expect(run(rabbit, "rabbitmqctl purge_queue nope").stderr).toContain('Queue "nope" not found');
});

test("usual programs", () => {
  const backend = pod("console", "console-backend");
  expect(run(backend, "hostname").stdout.trim()).toBe(backend.split("/").at(-1));
  expect(run(backend, "sh -c 'echo $DB_HOST | grep -v x && cat /nope'")).toEqual({
    code: 1,
    stdout: "accounts-db\n",
    stderr: "cat: /nope: No such file or directory\n",
  });
  expect(run(backend, "ls /var/run/secrets/kubernetes.io/serviceaccount").stdout).toBe(
    "ca.crt\nnamespace\ntoken\n",
  );
  expect(
    run(backend, "curl -s -o /dev/null -w %{http_code} http://console-backend:8080/ready").stdout,
  ).toBe("200");
  expect(run(backend, "curl http://nope")).toMatchObject({
    code: 6,
    stderr: "curl: (6) Could not resolve host: nope\n",
  });
  expect(run(backend, "wget -qO- http://redis.platform")).toMatchObject({
    code: 1,
    stderr: expect.stringContaining("Connection refused"),
  });
  expect(run(backend, "nc -zv accounts-db 5432").stderr).toMatch(
    /^accounts-db \(10\.244\.\d\.\d+:5432\) open\n$/,
  );
  expect(run(backend, "vim x").stderr).toContain('exec: "vim": executable file not found in $PATH');
});

test("the operator brings back what it owns", () => {
  expect(c.get("loaf/loaf-orbit")!["status"].ready).toBe("3/3");
  c.delete("loaf-orbit/deployment/archiver");
  c.patch("loaf-orbit/statefulset/toast-engine", { spec: { replicas: 1 } });
  c.advance(60);
  expect(c.get("loaf-orbit/deployment/archiver")!["status"].readyReplicas).toBe(1);
  expect(c.get("loaf-orbit/statefulset/toast-engine")!["status"].readyReplicas).toBe(3);
  c.delete("clusterrolebinding/loaf-operator");
  c.advance(15);
  expect(c.logs(pod("loaf-system", "loaf-operator")).at(-1)).toContain(
    'User \\"system:serviceaccount:loaf-system:loaf-operator\\" cannot list resource \\"loaves\\"',
  );
});

test("the nightly jobs", () => {
  const { spec } = c.get("loaf-grandma/cronjob/db-backup")!["spec"].jobTemplate;
  c.apply({
    apiVersion: "batch/v1",
    kind: "Job",
    metadata: { name: "now", namespace: "loaf-grandma" },
    spec,
  });
  c.advance(15);
  expect(c.get("loaf-grandma/job/now")!["status"].succeeded).toBe(1);
});

test("a mistake in the Corefile stops CoreDNS", () => {
  const { data } = c.get("kube-system/configmap/coredns")!;
  c.patch("kube-system/configmap/coredns", {
    data: { Corefile: data.Corefile.replace("kubernetes", "kubernets") },
  });
  c.advance(20);
  const [first] = c
    .list("pod", "kube-system")
    .filter((p) => p.metadata.labels?.["app"] === "coredns");
  c.delete(`kube-system/pod/${first!.metadata.name}`);
  c.advance(15);
  const logs = c
    .list("pod", "kube-system")
    .filter((p) => p.metadata.labels?.["app"] === "coredns")
    .flatMap((p) => c.logs(`kube-system/pod/${p.metadata.name}`));
  expect(logs).toContain(
    "/etc/coredns/Corefile:4 - Error during parsing: Unknown directive 'kubernets'",
  );
});
