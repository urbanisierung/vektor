/** Images of incident 4: a museum with too many small files, a slow counter, an engine with a torn snapshot, a reader. */
import { type App, APPS, type Container } from "@vektor/cluster";
import { type TaggedApp, text, time } from "./shared";

type Disk = Record<string, unknown>;
type Program = NonNullable<App["programs"]>[string];

const below = (path: string, mount: string): string | undefined =>
  path.startsWith(`${mount}/`) ? path.slice(mount.length + 1).replace(/\/$/, "") : undefined;
/** The files on the disk that a path of the command line means, also a directory or `*`. */
const meant = (disk: Disk, name: string): string[] =>
  Object.keys(disk).filter((k) =>
    name.endsWith("*") ? k.startsWith(name.slice(0, -1)) : k === name || k.startsWith(`${name}/`),
  );

/** `rm` and `mv` for the volume at `mount`. `held`: names that nobody may remove. */
function files(mount: string, held = /^$/): Record<string, Program> {
  const each = (
    c: Container,
    program: string,
    paths: readonly string[],
    act: (disk: Disk, key: string, path: string) => void,
  ) => {
    const disk = c.disk(mount) ?? {};
    let trouble = "";
    for (const path of paths) {
      const name = below(path, mount);
      const keys = name === undefined ? [] : meant(disk, name);
      if (keys.length === 0)
        trouble += `${program}: cannot stat '${path}': No such file or directory\n`;
      for (const key of keys)
        if (held.test(key))
          trouble += `${program}: cannot remove '${mount}/${key}': Operation not permitted (legal hold)\n`;
        else act(disk, key, name!);
    }
    return text(trouble, trouble ? 1 : 0);
  };
  return {
    rm: (c, args) => {
      const paths = args.filter((a) => !a.startsWith("-"));
      if (paths.some((p) => p === "/" || p === "/*"))
        return text("rm: it is dangerous to operate recursively on '/'\n", 1);
      return each(c, "rm", paths, (disk, key) => delete disk[key]);
    },
    mv: (c, args) => {
      const [from = "", to = ""] = args.filter((a) => !a.startsWith("-"));
      const target = below(to, mount);
      if (!from || !to) return text("mv: missing file operand\n", 1);
      if (target === undefined && !to.startsWith("/tmp"))
        return text(`mv: cannot move '${from}' to '${to}': Read-only file system\n`, 1);
      return each(c, "mv", [from], (disk, key, name) => {
        const value = disk[key];
        delete disk[key];
        if (target !== undefined)
          disk[
            to.endsWith("/") ? `${target}/${key.split("/").at(-1)}` : key.replace(name, target)
          ] = value;
      });
    },
  };
}

const MUSEUM = "/museum";
const INODES = 3_276_800;
const YEARS = ["2021", "2022", "2023", "2024", "2025", "2026"];
const count = (disk: Disk): number =>
  Object.values(disk).reduce(
    (n: number, v) => n + (Number(/^(\d+) files/.exec(String(v))?.[1]) || 1),
    0,
  );
const full = (c: Container): boolean => count(c.disk(MUSEUM) ?? {}) >= INODES;

/** One line of `df`. */
const row = (cells: (string | number)[]): string =>
  cells
    .map((x, i) => (i === 0 ? String(x).padEnd(16) : String(x).padStart(i === 5 ? 0 : 9)))
    .join(" ");

export const museum: TaggedApp = {
  image: "hyperloaf/toast-museum",
  tags: ["1.0.0"],
  start(c) {
    const disk = c.disk(MUSEUM);
    if (disk)
      for (const year of YEARS)
        disk[`originals/${year}.tar`] ??= `every slice of ${year}, front and back\n`;
    c.log(`${time(c)} toast-museum ${c.tag}: 41 rooms, 9 of them about crumbs. Listening on :8080`);
  },
  tick(c) {
    c.use(20, 60);
    if (c.age % 15 !== 5) return;
    if (full(c))
      c.log(
        `${time(c)} ERROR cannot hang a new picture: Error: ENOSPC: no space left on device, open '${MUSEUM}/thumbnails/2026/slice-${c.now}-64x64.webp'`,
      );
    else if (c.age % 60 === 5) c.log(`${time(c)} new picture: slice ${c.now}, “Untitled (golden)”`);
  },
  serve(c, port, { protocol, path = "/" }) {
    if (port !== 8080) return null;
    if (protocol === "tcp") return { status: 200, body: "" };
    if (full(c))
      return {
        status: 507,
        body: "507 Insufficient Storage: the museum cannot hang any more pictures\n",
      };
    return {
      status: 200,
      body:
        path === "/healthz"
          ? "ok\n"
          : "Welcome to the Museum of Toast. Please do not eat the exhibits.\n",
    };
  },
  programs: {
    ...files(MUSEUM, /^originals/),
    df(c, args) {
      const disk = c.disk(MUSEUM) ?? {};
      const used = Math.min(INODES, count(disk));
      const inodes = args.some((a) => /^-\w*i/.test(a));
      return text(
        `${(inodes
          ? [
              row(["Filesystem", "Inodes", "IUsed", "IFree", "IUse%", "Mounted on"]),
              row(["overlay", 6553600, 218400, 6335200, "4%", "/"]),
              row([
                "/dev/sdb",
                INODES,
                used,
                Math.max(0, INODES - used),
                `${Math.ceil((used / INODES) * 100)}%`,
                MUSEUM,
              ]),
            ]
          : [
              row(["Filesystem", "Size", "Used", "Avail", "Use%", "Mounted on"]),
              row(["overlay", "100G", "18G", "82G", "19%", "/"]),
              row([
                "/dev/sdb",
                "50G",
                used > INODES / 2 ? "6.0G" : "2.1G",
                used > INODES / 2 ? "44G" : "48G",
                used > INODES / 2 ? "12%" : "5%",
                MUSEUM,
              ]),
            ]
        ).join("\n")}\n`,
      );
    },
    /** Hangs six years of small pictures: how the problem begins. */
    "make-thumbnails": (c) => {
      const disk = c.disk(MUSEUM) ?? {};
      for (const [i, year] of YEARS.entries())
        disk[`thumbnails/${year}/index.txt`] =
          `${i === 5 ? INODES - 5 * 640_000 : 640_000} files, 64x64 pixels each. can be made again from the originals at any time. - w.\n`;
      return text("done\n");
    },
  },
};

export const crumbCounter: TaggedApp = {
  image: "hyperloaf/crumb-counter",
  tags: ["0.2.0"],
  start: (c) =>
    c.log(`${time(c)} counting all crumbs of all customers, from the beginning, as every minute`),
  tick(c) {
    c.use(480, 90);
    if (c.age % 60 === 30)
      c.log(`${time(c)} ${Math.round(c.age / 6)} % … is somebody else counting here as well?`);
    if (c.age >= 600) {
      c.log(`${time(c)} result: many`);
      c.exit(0);
    }
  },
};

const DATA = "/data";
const SNAPSHOT = "snapshots/000417.snap";
const engine = APPS.find((a) => a.image === "hyperloaf/toast-engine") as TaggedApp;

/** The usual engine, but it reads its snapshot before it starts, and it is picky. */
export const pickyEngine: TaggedApp = {
  ...engine,
  start(c) {
    if (c.disk(DATA)?.[SNAPSHOT] !== "torn") {
      engine.start?.(c);
      return;
    }
    c.memory["torn"] = true;
    c.log(
      `${time(c)} ERROR e.h.toast.engine.Broker: snapshot ${DATA}/${SNAPSHOT} is torn: expected 73400320 bytes, found 41`,
    );
    c.log(
      `${time(c)} ERROR e.h.toast.engine.Broker: refusing to start with half a memory. The journal is complete.`,
    );
    c.log(
      `${time(c)} INFO  e.h.toast.engine.Broker: move the file out of ${DATA}/snapshots, then I rebuild it from the journal`,
    );
  },
  tick(c) {
    if (!c.memory["torn"]) {
      engine.tick?.(c);
      return;
    }
    c.use(5, 80);
    if (c.disk(DATA)?.[SNAPSHOT] !== undefined) return;
    c.log(
      `${time(c)} INFO  e.h.toast.engine.Broker: snapshot is gone, rebuilding from the journal`,
    );
    c.memory["torn"] = false;
    engine.start?.(c);
  },
  serve(c, port, message) {
    if (!c.memory["torn"]) return engine.serve?.(c, port, message) ?? null;
    if (port !== 26500) return null;
    if (message.protocol === "tcp" || message.path === "/healthz")
      return { status: 200, body: '{"status":"UP"}' };
    return { status: 503, body: '{"status":"DOWN","reason":"torn snapshot"}' };
  },
  programs: {
    ...engine.programs,
    ...files(DATA),
    /** What a power cut does: how the problem begins. */
    "tear-snapshot": (c) => {
      const disk = c.disk(DATA) ?? {};
      disk["journal/000417.log"] = "complete\n";
      disk[SNAPSHOT] = "torn";
      return text("torn\n");
    },
  },
};

export const archiveReader: TaggedApp = {
  image: "hyperloaf/archive-reader",
  tags: ["1.0.0"],
  start(c) {
    c.log(`${time(c)} opening the archive in /archive …`);
    c.log(
      `${time(c)} found: megacorp-2021.dump, 40,000 toasters, 3 lawyers (they had only three then)`,
    );
  },
};
