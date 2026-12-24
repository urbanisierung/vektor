/** `etcdctl` and `etcdutl` on the control plane, with the files of the machine. */
import type { NodeHost } from "../../api";
import { planeOf } from "../../cluster";
import { etcdctl as ctl, type Setting } from "../../controlplane/etcd/etcdctl";
import { etcdutl as utl } from "../../controlplane/etcd/etcdutl";
import type { Builtin, Context } from "../types";
import { nodeOf } from "./node";

const CONTROL = "control-1";
const PKI = "/etc/kubernetes/pki/etcd";
/** So that nobody has to type the certificates each time. */
export const ETCD_ENV: Record<string, string> = {
  ETCDCTL_ENDPOINTS: "https://127.0.0.1:2379",
  ETCDCTL_CACERT: `${PKI}/ca.crt`,
  ETCDCTL_CERT: `${PKI}/server.crt`,
  ETCDCTL_KEY: `${PKI}/server.key`,
};

/** The files of the terminal; what it does not have may be on the machine. */
function filesOf(context: Context, disk: NodeHost): Setting["host"] {
  const { files } = context;
  const below = (directory: string): string[] =>
    files.list(directory).flatMap((name) => {
      const path = `${directory}/${name}`;
      return files.isDir(path) ? below(path) : [path];
    });
  return {
    file: (path) => context.file(path) ?? disk.file(path),
    write: (path, text) => void context.writeFile(path, text),
    files: (directory) => below(context.path(directory)),
    isDirectory: (path) => files.isDir(context.path(path)),
  };
}

const program =
  (name: string, run: typeof ctl | typeof utl): Builtin =>
  (args, context) => {
    const { cluster } = context;
    const disk = cluster.host(CONTROL);
    if (nodeOf(context) !== CONTROL || !disk) {
      context.write(2, `bash: ${name}: command not found\n`);
      return 127;
    }
    const plane = planeOf(cluster);
    const { code, stdout, stderr } = run(args, {
      host: filesOf(context, disk),
      plane,
      address: plane.ground.address(CONTROL),
      env: context.env,
      now: cluster.now,
    });
    if (stderr) context.write(2, stderr);
    if (stdout) context.write(1, stdout);
    return code;
  };

export const etcdctl = program("etcdctl", ctl);
export const etcdutl = program("etcdutl", utl);
