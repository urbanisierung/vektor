/** Where the rows are: table and WAL files on the data disk, and what a full disk does to them. */
import type { DiskSpace } from "../../api";
import { type Disk, File } from "../../kubelet/disk";
import type { Data, Table } from "./sql";

const PAGE = 8192;
/** What a row takes on a page, with its header. */
const ROW = 128;
const SEGMENT = 16 * 2 ** 20;
/** min_wal_size and max_wal_size. */
const [KEPT, MOST] = [5, 64];
/** The catalogs of an empty database. */
const EMPTY = 7_848_639;

const nodes = (data: Data): Record<string, number> =>
  Object.fromEntries(
    Object.keys(data.databases).map((name) => [name, name === "postgres" ? 5 : 16_384]),
  );

/** The file of a table, as error messages name it. */
export function fileOf(data: Data, database: string, table: string): string {
  const at = Object.keys(data.databases[database]!.tables).indexOf(table);
  return `base/${nodes(data)[database]}/${24_576 + 8 * at}`;
}

const needed = (t: Table): number => Math.ceil(((t.rows.length + (t.dead ?? 0)) * ROW) / PAGE);
const heap = (t: Table): number => (t.pages ?? needed(t)) * PAGE;
export const relationSize = heap;
/** With its index and the free space map. */
export const totalSize = (t: Table): number => heap(t) + 3 * PAGE;
export const databaseSize = (data: Data, name: string): number =>
  EMPTY + Object.values(data.databases[name]!.tables).reduce((n, t) => n + totalSize(t), 0);

export function sizePretty(bytes: number): string {
  if (Math.abs(bytes) < 10 * 1024) return `${bytes} bytes`;
  let value = bytes / 1024;
  for (const unit of ["kB", "MB", "GB"]) {
    if (Math.abs(value) < 10 * 1024 - 0.5) return `${Math.round(value)} ${unit}`;
    value /= 1024;
  }
  return `${Math.round(value)} TB`;
}

/** Writes the files of the data directory as the tables stand. */
export function lay(disk: Disk, data: Data, now: number): void {
  const put = (path: string, bytes: number): void => {
    const old = disk[path];
    if (!(old instanceof File)) disk[path] = new File(bytes, now);
    else if (old.bytes !== bytes) {
      old.bytes = bytes;
      old.at = now;
    }
  };
  const ids = nodes(data);
  for (const [name, { tables }] of Object.entries(data.databases)) {
    put(`base/${ids[name]}/1259`, EMPTY);
    for (const table of Object.keys(tables))
      put(fileOf(data, name, table), totalSize(tables[table]!));
  }
  const segments = Math.min(MOST, Math.max(KEPT, Math.ceil((data.wal ?? 0) / SEGMENT)));
  for (let i = 1; i <= MOST; i++) {
    const path = `pg_wal/0000000100000000000000${i.toString(16).toUpperCase().padStart(2, "0")}`;
    if (i <= segments) put(path, SEGMENT);
    else delete disk[path];
  }
}

export interface Writes {
  /** Throws nothing; false when the disk cannot take another page. */
  room(): boolean;
  /** After a change of `rows` rows. */
  wrote(rows: number): void;
}

export function storage(disk: Disk, space: DiskSpace | undefined, data: Data, now: number): Writes {
  return {
    room: () => !space || space.free >= PAGE,
    wrote(rows) {
      data.wal = (data.wal ?? 0) + PAGE + rows * ROW;
      lay(disk, data, now);
    },
  };
}

/** After rows came or went: the file grows, and does not shrink by itself. */
export function grow(table: Table): void {
  table.pages = Math.max(table.pages ?? 0, needed(table));
}

/** Dead rows become room again; only FULL gives all of it back at once. */
export function vacuum(table: Table): void {
  table.dead = 0;
  table.pages = Math.min(table.pages ?? needed(table), needed(table));
}
