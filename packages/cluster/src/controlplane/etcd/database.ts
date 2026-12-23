/** What etcd keeps: the objects, how much room they and their history take, and the alarm. */
import type { Manifest } from "../../api";
import { File } from "../../kubelet/disk";
import type { Change, Store } from "../../store/store";
import { hash } from "../../util/random";

export const PAGE = 4096;
export const DEFAULT_QUOTA = 2 ** 31;
/** The version of the data's format. */
export const STORAGE = "3.7.0";
/** Buckets, free lists, and what else an empty database needs. */
const EMPTY = 5 * PAGE;
/** A key, its revision and its place in a page. */
const OVERHEAD = 200;

const weights = new WeakMap<Manifest, number>();
export function weigh(object: Manifest): number {
  let weight = weights.get(object);
  if (weight === undefined)
    weights.set(object, (weight = JSON.stringify(object).length + OVERHEAD));
  return weight;
}

export const everything = (store: Store): Manifest[] =>
  store.kinds.all().flatMap((kind) => store.list(kind.singular));

export class Database {
  /** While they are not in the store: another database is, or etcd has not read this one yet. */
  objects: readonly Manifest[] | undefined;
  /** How much higher the revisions shall go on, after `--bump-revision`. */
  bump = 0;
  revision: number;
  term = 2;
  alarm = false;
  quota = DEFAULT_QUOTA;
  /** Up to where the history is gone. */
  compacted = 0;
  /** The file; it does not shrink before somebody defragments it. */
  size = EMPTY;
  /** What somebody has put there with `etcdctl put`. */
  readonly extra = new Map<string, string>();
  private live = 0;
  /** History, before and since the last compaction. */
  private older = 0;
  private recent = 0;

  constructor(objects: readonly Manifest[], revision = 1, bump = 0) {
    this.objects = objects;
    this.revision = revision;
    this.bump = bump;
    this.weighAll(objects);
  }

  weighAll(objects: readonly Manifest[]): void {
    this.live = objects.reduce((sum, o) => sum + weigh(o), 0);
    this.grow();
  }

  get used(): number {
    return Math.ceil((EMPTY + this.live + this.older + this.recent) / PAGE) * PAGE;
  }
  private grow(): void {
    this.size = Math.max(this.size, this.used);
  }

  wrote({ type, object, old, revision }: Change): void {
    this.revision = revision;
    if (old) {
      this.live -= weigh(old);
      this.recent += weigh(old);
    }
    if (type !== "DELETED") this.live += weigh(object);
    this.grow();
  }

  /** The API server asks for this every five minutes: it drops what is older than five minutes. */
  compactOld(): void {
    this.older = this.recent;
    this.recent = 0;
  }
  /** `etcdctl compact`: everything before `revision`. */
  compact(revision: number): void {
    const left = (this.revision - revision) / Math.max(1, this.revision - this.compacted);
    this.compacted = revision;
    this.older = 0;
    this.recent = Math.round(this.recent * left);
  }
  defrag(): void {
    this.size = this.used;
  }
}

const MAGIC = `\u0000\u0000\u0000\u0000bbolt\u0002\u0000\u0000${STORAGE}\u0000`;
const SEAL = "\nsha256:";

export interface Snapshot {
  objects: Manifest[];
  revision: number;
  bump: number;
  size: number;
  /** Of the whole file, eight hex digits. */
  hash: string;
  /** `etcdctl snapshot save` puts a checksum at the end; a copy of the file has none. */
  sealed: boolean;
  /** The checksum that is there, and the one that should be. */
  checksums: [expected: string, got: string];
}

const checksum = (text: string): string => {
  const base = `${hash(text)}/${text.length}`;
  return [0, 1, 2, 3, 4, 5, 6, 7]
    .map((n) => hash(`${n}/${base}`).toString(16).padStart(8, "0"))
    .join("");
};

/** The file `db` as text. */
export const write = (
  objects: readonly Manifest[],
  { revision, size, bump = 0 }: { revision: number; size: number; bump?: number },
): string => `${MAGIC}${JSON.stringify({ revision, size, bump })}\n${JSON.stringify(objects)}`;
export const seal = (text: string): string => `${text}${SEAL}${checksum(text)}\n`;

/** Undefined for a file that is no database. A cut one has no `objects` that anybody could read. */
export function read(text: string): Snapshot | "torn" | undefined {
  if (!text.startsWith(MAGIC)) return undefined;
  const at = text.lastIndexOf(SEAL);
  const sealed = at > 0;
  const body = sealed ? text.slice(0, at) : text;
  const line = body.indexOf("\n");
  try {
    const meta = JSON.parse(body.slice(MAGIC.length, line));
    const objects: Manifest[] = JSON.parse(body.slice(line + 1));
    const got = checksum(body);
    const expected = sealed ? text.slice(at + SEAL.length).trim() : got;
    return { objects, ...meta, sealed, hash: got.slice(0, 8), checksums: [expected, got] };
  } catch {
    return "torn";
  }
}

/** The file of a running etcd: as big as the database, and written out when somebody reads it. */
export class LiveFile extends File {
  readonly database: Database;
  constructor(database: Database, at: number, text: () => string) {
    super(0, at);
    this.database = database;
    Object.defineProperty(this, "bytes", { get: () => database.size, set() {} });
    Object.defineProperty(this, "text", { get: text, set() {} });
  }
}
