/** The files of one terminal: what the shell, the editor and kubectl read and write. */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Absolute paths. A directory exists when something is in it, or when it was made. */
export class Files {
  private readonly files = new Map<string, Uint8Array>();
  private readonly dirs = new Set<string>(["/", "/tmp"]);

  read(path: string): string | null {
    const bytes = this.files.get(path);
    return bytes ? decoder.decode(bytes) : null;
  }

  bytes(path: string): Uint8Array | undefined {
    return this.files.get(path);
  }

  write(path: string, content: string | Uint8Array): void {
    this.files.set(path, typeof content === "string" ? encoder.encode(content) : content);
    this.mkdir(path.slice(0, path.lastIndexOf("/")) || "/");
  }

  mkdir(path: string): void {
    for (let p = path; p && !this.dirs.has(p); p = p.slice(0, p.lastIndexOf("/"))) this.dirs.add(p);
  }

  isDir(path: string): boolean {
    return this.dirs.has(path);
  }

  remove(path: string): boolean {
    return this.files.delete(path) || this.dirs.delete(path);
  }

  /** Names in a directory, sorted. */
  list(dir: string): string[] {
    const start = dir === "/" ? "/" : `${dir}/`;
    const names = new Set<string>();
    for (const path of [...this.files.keys(), ...this.dirs])
      if (path.startsWith(start) && path !== start)
        names.add(path.slice(start.length).split("/")[0]!);
    return [...names].toSorted();
  }
}

/** `path` as seen from `cwd`, without `.` and `..`. */
export function resolvePath(cwd: string, path: string): string {
  const parts: string[] = [];
  for (const part of (path.startsWith("/") ? path : `${cwd}/${path}`).split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return `/${parts.join("/")}`;
}

type Done = (error: Error | null, value?: unknown) => void;

const fail = (code: string): Error => Object.assign(new Error(code), { code });

const O = {
  O_WRONLY: 1,
  O_RDWR: 2,
  O_CREAT: 64,
  O_EXCL: 128,
  O_TRUNC: 512,
  O_APPEND: 1024,
  O_DIRECTORY: 65536,
};

const ok = (...args: unknown[]): void => (args.at(-1) as Done)(null);

/** Node's `fs` as far as a Go program asks for it. */
export function goFs(
  files: Files,
  cwd: string,
  stdin: string,
  write: (fd: number, text: string) => void,
) {
  const input = encoder.encode(stdin);
  // Characters can be cut in two at the end of a write.
  const decoders = [0, 1, 2].map(() => new TextDecoder());
  const open = new Map<number, { path: string; at: number }>([[0, { path: "", at: 0 }]]);
  let nextFd = 3;
  const abs = (path: string): string => resolvePath(cwd, path);
  const stat = (name: string): object | null => {
    const path = abs(name);
    const dir = files.isDir(path);
    const bytes = files.bytes(path);
    if (!dir && !bytes) return null;
    const zero = { dev: 0, ino: 0, nlink: 1, uid: 0, gid: 0, rdev: 0, blksize: 4096, blocks: 0 };
    const times = { atimeMs: 0, mtimeMs: 0, ctimeMs: 0 };
    return {
      ...zero,
      ...times,
      mode: dir ? 0o40755 : 0o100644,
      size: bytes?.length ?? 0,
      isDirectory: () => dir,
    };
  };
  const statTo = (path: string, done: Done): void => {
    const found = stat(path);
    if (found) done(null, found);
    else done(fail("ENOENT"));
  };
  return {
    constants: O,
    open(name: string, flags: number, _mode: number, done: Done) {
      const path = abs(name);
      const exists = files.bytes(path) || files.isDir(path);
      if (!exists && !(flags & O.O_CREAT)) return done(fail("ENOENT"));
      if (exists && flags & O.O_EXCL) return done(fail("EEXIST"));
      if (!files.isDir(path) && (!exists || flags & O.O_TRUNC)) files.write(path, new Uint8Array());
      open.set(nextFd, { path, at: flags & O.O_APPEND ? files.bytes(path)!.length : 0 });
      done(null, nextFd++);
    },
    close(fd: number, done: Done) {
      open.delete(fd);
      done(null);
    },
    read(
      fd: number,
      into: Uint8Array,
      offset: number,
      length: number,
      at: number | null,
      done: Done,
    ) {
      const file = open.get(fd);
      if (!file) return done(fail("EBADF"));
      const bytes = fd === 0 ? input : files.bytes(file.path);
      if (!bytes) return done(fail("EISDIR"));
      const from = at ?? file.at;
      const part = bytes.subarray(from, from + length);
      into.set(part, offset);
      if (at === null) file.at += part.length;
      done(null, part.length);
    },
    write(
      fd: number,
      from: Uint8Array,
      offset: number,
      length: number,
      at: number | null,
      done: Done,
    ) {
      const part = from.slice(offset, offset + length);
      if (fd <= 2) {
        write(fd, decoders[fd]!.decode(part, { stream: true }));
        return done(null, length);
      }
      const file = open.get(fd);
      if (!file) return done(fail("EBADF"));
      const old = files.bytes(file.path) ?? new Uint8Array();
      const start = at ?? file.at;
      const all = new Uint8Array(Math.max(old.length, start + length));
      all.set(old);
      all.set(part, start);
      files.write(file.path, all);
      if (at === null) file.at += length;
      done(null, length);
    },
    fstat(fd: number, done: Done) {
      if (fd > 2) return statTo(open.get(fd)?.path ?? "", done);
      // A character device: kubectl waits for input only from a pipe.
      done(null, { ...stat("/"), mode: stdin ? 0o10644 : 0o20620, isDirectory: () => false });
    },
    stat: statTo,
    lstat: statTo,
    readdir(path: string, done: Done) {
      if (files.isDir(abs(path))) done(null, files.list(abs(path)));
      else done(fail("ENOENT"));
    },
    mkdir(path: string, _mode: number, done: Done) {
      files.mkdir(abs(path));
      done(null);
    },
    unlink(path: string, done: Done) {
      done(files.remove(abs(path)) ? null : fail("ENOENT"));
    },
    rmdir(path: string, done: Done) {
      done(files.remove(abs(path)) ? null : fail("ENOENT"));
    },
    rename(from: string, to: string, done: Done) {
      const bytes = files.bytes(abs(from));
      if (!bytes) return done(fail("ENOENT"));
      files.write(abs(to), bytes);
      files.remove(abs(from));
      done(null);
    },
    readlink: (_path: string, done: Done) => done(fail("EINVAL")),
    ftruncate(fd: number, length: number, done: Done) {
      const path = open.get(fd)?.path;
      if (!path) return done(fail("EBADF"));
      files.write(path, (files.bytes(path) ?? new Uint8Array()).slice(0, length));
      done(null);
    },
    chmod: ok,
    fchmod: ok,
    chown: ok,
    fchown: ok,
    lchown: ok,
    utimes: ok,
    fsync: ok,
  };
}
