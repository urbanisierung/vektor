/** etcd's tools in the container of etcd: with the files and the environment that are there. */
import type { App, Output } from "../../api";
import type { Process } from "../../kubelet/process";
import { onHost } from "../paths";
import type { Plane } from "../plane";
import type { Setting } from "./etcdctl";

export const within =
  (
    plane: Plane,
    run: (args: readonly string[], setting: Setting) => Output,
  ): NonNullable<App["programs"]>[string] =>
  (c, args) => {
    const process = c as Process;
    const outside = (path: string): string | undefined => onHost(process.pod, process.name, path);
    return run(args, {
      host: {
        file: (path) => process.file(path),
        write(path, text) {
          const at = outside(path);
          if (at === undefined) process.root[path.slice(1)] = text;
          else plane.hostOf(process).write(at, text);
        },
        files: (directory) => {
          const at = outside(directory);
          return at === undefined ? [] : plane.hostOf(process).files(at);
        },
      },
      plane,
      address: plane.addressOf(process),
      env: process.env,
      now: process.now,
    });
  };
