// Builds dist/kubectl.wasm.gz from the pinned kubectl source, and copies Go's loader next to it.
// Needs Go; an older one fetches the version in go/go.mod by itself. Takes a minute the first time.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { constants, gzipSync } from "node:zlib";

const here = import.meta.dirname;
const work = join(here, "dist/go");
const dist = join(here, "dist");
const env = { ...process.env, GOFLAGS: "-mod=mod" };
const go = (args, more = {}) =>
  execFileSync("go", args, {
    cwd: work,
    env: { ...env, ...more },
    stdio: ["ignore", "pipe", "inherit"],
  })
    .toString()
    .trim();

rmSync(work, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(here, "go"), work, { recursive: true });
go(["mod", "vendor"]);

const vendor = join(work, "vendor");
/** Fails when the source is not what the patch was written for. */
const patch = (file, from, to) => {
  const path = join(vendor, file);
  const old = readFileSync(path, "utf8");
  if (!(from instanceof RegExp ? from.test(old) : old.includes(from)))
    throw new Error(`${file}: nothing to patch at ${from}`);
  writeFileSync(path, old.replace(from, to));
};
const K = "k8s.io/kubectl/pkg";
// What a browser has no counterpart for: terminal modes, signals, umask, replacing the process.
const term = join(vendor, "github.com/moby/term");
rmSync(join(term, "termios_unix.go"));
rmSync(join(term, "termios_nonbsd.go"));
cpSync(join(here, "go/patch/term_unix.go.txt"), join(term, "term_unix.go"));
rmSync(join(vendor, K, "util/term/resizeevents.go"));
writeFileSync(
  join(vendor, K, "util/term/resizeevents.go"),
  "package term\n\nfunc monitorResizeEvents(uintptr, chan<- TerminalSize, chan struct{}) {}\n",
);
writeFileSync(
  join(vendor, K, "util/umask.go"),
  "package util\n\nfunc Umask(int) (int, error) { return 0, nil }\n",
);
patch(`${K}/util/interrupt/interrupt.go`, "syscall.SIGHUP, ", "");
patch(`${K}/cmd/plugin.go`, /return syscall\.Exec\(.*\)/, 'return fmt.Errorf("no plugins here")');
patch(`${K}/cmd/plugin.go`, '\t"syscall"\n', "");
// The ways out that are not HTTP requests.
patch(
  `${K}/cmd/exec/exec.go`,
  "\texec, err := createExecutor(url, config)\n",
  `	if code, err := host.Exec(url.RequestURI(), stdin, stdout, stderr, tty); err != nil || code == 0 {
		return err
	} else if code != 0 {
		return utilexec.CodeExitError{Err: fmt.Errorf("command terminated with exit code %d", code), Code: code}
	}
	exec, err := createExecutor(url, config)
`,
);
patch(
  `${K}/cmd/exec/exec.go`,
  '\t"k8s.io/client-go/tools/remotecommand"\n',
  '\t"k8s.io/client-go/tools/remotecommand"\n\tutilexec "k8s.io/client-go/util/exec"\n\t"vektor/kubectl/host"\n',
);
const HOST = '\t"vektor/kubectl/host"\n';
/** Adds our package to the imports, after one that is there. */
const imports = (file, after) => patch(file, `\t"${after}"\n`, `\t"${after}"\n${HOST}`);
patch(
  `${K}/cmd/attach/attach.go`,
  "\texec, err := createExecutor(url, config)\n",
  "\tif done := true; done {\n\t\treturn host.Attach(url.RequestURI(), stdin, stdout, stderr, tty)\n\t}\n\texec, err := createExecutor(url, config)\n",
);
imports(`${K}/cmd/attach/attach.go`, "k8s.io/client-go/tools/remotecommand");
// A server in the page would listen to nobody: Go's network in a browser is its own.
patch(
  `${K}/cmd/proxy/proxy.go`,
  "func (o ProxyOptions) RunProxy() error {\n",
  'func (o ProxyOptions) RunProxy() error {\n\tif true {\n\t\treturn errors.New("kubectl proxy does not work on this terminal: nothing here could connect to it")\n\t}\n',
);
patch(
  `${K}/cmd/portforward/portforward.go`,
  'return o.PortForwarder.ForwardPorts("POST", req.URL(), o)',
  "return host.PortForward(req.URL().RequestURI(), o.Address, o.Ports, o.PortForwarder.(*defaultPortForwarder).Out)",
);
imports(`${K}/cmd/portforward/portforward.go`, "k8s.io/client-go/tools/portforward");
patch(
  `${K}/cmd/diff/diff.go`,
  "\tdiff, cmd := d.getCommand(from, to)\n",
  `	if os.Getenv("KUBECTL_EXTERNAL_DIFF") == "" {
		text, changed := host.Diff(from, to)
		io.WriteString(d.Out, text)
		if changed {
			return utilexec.CodeExitError{Err: fmt.Errorf("exit status 1"), Code: 1}
		}
		return nil
	}
	diff, cmd := d.getCommand(from, to)
`,
);
patch(
  `${K}/cmd/diff/diff.go`,
  '\t"k8s.io/utils/exec"\n',
  `\t"k8s.io/utils/exec"\n\tutilexec "k8s.io/client-go/util/exec"\n${HOST}`,
);
rmSync(join(vendor, K, "cmd/util/editor/launcher_others.go"));
writeFileSync(
  join(vendor, K, "cmd/util/editor/launcher_others.go"),
  'package editor\n\nimport "vektor/kubectl/host"\n\nfunc (e Editor) Launch(path string) error { return host.Edit(path) }\n',
);

/** The files with licences and notices of one module. */
const licenceOf = (title, dir) => {
  const files = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice|patents)/i.test(f));
  if (!files.some((f) => !/^(notice|patents)/i.test(f))) throw new Error(`${title}: no licence`);
  const texts = files.toSorted().map((f) => readFileSync(join(dir, f), "utf8").trim());
  return [`${"=".repeat(80)}\n${title}`, ...texts].join("\n\n");
};
/** The licences and notices of Go and of every module that ends up in the file, as their terms ask for. */
function licenses() {
  const list = "{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}}{{end}}{{end}}";
  const modules = go(["list", "-mod=vendor", "-deps", "-f", list, "."], {
    GOOS: "js",
    GOARCH: "wasm",
  });
  return `${[
    "CrashLoopBackOff contains kubectl 1.38.0, compiled to WebAssembly and changed: its ways to a terminal,\nto files and to other programs lead into the game (packages/kubectl/build.mjs).\nkubectl is Apache-2.0. Below: its licence, and those of Go and of the modules in it.",
    licenceOf(`Go ${go(["env", "GOVERSION"])}`, go(["env", "GOROOT"])),
    ...[...new Set(modules.split("\n").filter(Boolean))]
      .toSorted()
      .map((m) => licenceOf(m, join(vendor, m.split(" ")[0]))),
  ].join("\n\n")}\n`;
}

/** An unsigned number as WebAssembly writes it. */
const bytes = (value) => {
  const out = [];
  for (; value > 127; value = Math.floor(value / 128)) out.push((value % 128) | 128);
  return Buffer.from([...out, value]);
};

const text = (word) => Buffer.concat([bytes(word.length), Buffer.from(word)]);

/**
 * Go's module makes a memory of its own, 73 MB for every command. This one imports it, as `gojs.memory`,
 * so that src/index.ts can use one again and again: a phone has no room for those that wait to be collected.
 */
function memoryOutside(module) {
  let at = 8;
  const number = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = module[at++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
  };
  const sections = [];
  while (at < module.length) {
    const id = module[at++];
    const end = number() + at;
    const count = id === 2 || id === 5 ? number() : 0;
    sections.push({ id, count, body: module.subarray(at, end) });
    at = end;
  }
  const memory = sections.find((s) => s.id === 5);
  if (memory?.count !== 1) throw new Error("kubectl.wasm: expected one memory");
  return Buffer.concat([
    module.subarray(0, 8),
    ...sections.flatMap(({ id, count, body }) => {
      if (id === 5) return [];
      const whole =
        id === 2
          ? Buffer.concat([
              bytes(count + 1),
              body,
              text("gojs"),
              text("memory"),
              Buffer.from([2]),
              memory.body,
            ])
          : body;
      return [Buffer.from([id]), bytes(whole.length), whole];
    }),
  ]);
}

const V = "k8s.io/component-base/version";
const version = [
  ["gitVersion", "v1.38.0"],
  ["gitMajor", "1"],
  ["gitMinor", "38"],
  ["buildDate", "2026-12-16T20:00:00Z"],
]
  .map(([name, value]) => `-X ${V}.${name}=${value}`)
  .join(" ");
// Measured, and left out: wasm-opt -O1 takes 6 minutes for 1 % off the download; -gcflags=all=-l takes
// 17 % off, and every command is 20 to 40 % slower.
const wasm = join(dist, "kubectl.wasm");
execFileSync(
  "go",
  ["build", "-mod=vendor", "-trimpath", `-ldflags=-s -w ${version}`, "-o", wasm, "."],
  {
    cwd: work,
    env: { ...process.env, GOOS: "js", GOARCH: "wasm" },
    stdio: "inherit",
  },
);
const packed = gzipSync(memoryOutside(readFileSync(wasm)), { level: constants.Z_BEST_COMPRESSION });
// Cloudflare Pages refuses files above 25 MiB.
if (packed.length > 24.5 * 2 ** 20) throw new Error(`kubectl.wasm.gz: ${packed.length} bytes`);
writeFileSync(`${wasm}.gz`, packed);
const loader = readFileSync(join(go(["env", "GOROOT"]), "lib/wasm/wasm_exec.js"), "utf8");
writeFileSync(join(dist, "wasm_exec.js"), loader);
rmSync(wasm);
writeFileSync(join(dist, "LICENSES.txt"), licenses());
rmSync(work, { recursive: true, force: true });
console.log(`kubectl.wasm.gz: ${(packed.length / 2 ** 20).toFixed(1)} MiB`);
