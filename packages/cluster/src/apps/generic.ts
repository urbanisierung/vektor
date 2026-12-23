/** For all images without an app of their own: it runs, listens on its ports, and says yes. */
import type { App, Container } from "../api";
import type { Json } from "../util/json";
import { OPEN, page, stamp } from "./lib";

const spec = (c: Container): Json => c.pod["spec"].containers.find((x: Json) => x.name === c.name);

/** Listens on 80, whatever the pod says about its ports. */
export const nginx: App = {
  image: "library/nginx",
  start: (c) =>
    c.log(
      `${stamp(c).slice(0, 19).replace("T", " ").replaceAll("-", "/")} [notice] 1#1: nginx/${c.tag} start worker processes`,
    ),
  serve(_c, port, { protocol }) {
    if (port !== 80) return null;
    if (protocol === "tcp") return OPEN;
    return page(
      "<!DOCTYPE html>\n<html>\n<head>\n<title>Welcome to nginx!</title>\n</head>\n</html>\n",
      200,
      "text/html",
    );
  },
};

export const generic: App = {
  image: "",
  start: (c) => c.log(`${spec(c)?.image ?? c.name} started`),
  serve(c, port, { protocol }) {
    if (!spec(c)?.ports?.some((p: Json) => p.containerPort === port)) return null;
    if (protocol === "tcp") return OPEN;
    return protocol === "http" ? page("ok\n") : { error: "reset" };
  },
};

const distroless = (image: string, ...tags: string[]): App & { tags: readonly string[] } => ({
  ...generic,
  image,
  bare: true,
  tags,
});

export const certManager = distroless("jetstack/cert-manager-controller", "v1.20.0");
export const metricsServer = distroless("metrics-server/metrics-server", "v0.8.1");
