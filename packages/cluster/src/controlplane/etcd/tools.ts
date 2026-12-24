/** etcd's tools for programs outside this package, and the backup of the last night. */
import type { Cluster, NodeHost, Output } from "../../api";
import { planeOf } from "../../cluster";
import { etcdctl as ctl } from "./etcdctl";
import { etcdutl as utl } from "./etcdutl";

export interface EtcdOptions {
  /** Where the certificates and snapshots are, and where the tool runs. */
  host: Pick<NodeHost, "file" | "files" | "write"> & { isDirectory?(path: string): boolean };
  cluster: Cluster;
  /** `ETCDCTL_ENDPOINTS`, `ETCDCTL_CACERT`, `ETCDCTL_CERT`, `ETCDCTL_KEY` stand for the flags. */
  env?: Readonly<Record<string, string>>;
}

const tool =
  (run: typeof ctl | typeof utl) =>
  (args: readonly string[], { host, cluster, env = {} }: EtcdOptions): Output => {
    const plane = planeOf(cluster);
    const address = plane.ground.address("control-1");
    return run(args, { host, plane, address, env, now: cluster.now });
  };

export const etcdctl = tool(ctl);
export const etcdutl = tool(utl);

/** The text of the snapshot that was taken at 03:00, when everything was well. */
export const snapshotOf = (cluster: Cluster): string => planeOf(cluster).nightly();
