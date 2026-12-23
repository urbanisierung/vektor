/** cert-manager: its controllers, the ingress-shim and the cainjector, in one program. */
import { ApiError, type App, type Container } from "../../api";
import { OPEN } from "../lib";
import { reconcileCertificate } from "./certificates";
import { injectCa, ingressShim } from "./inject";
import { reconcileIssuer } from "./issuers";
import { log } from "./model";
import { reconcileRequest } from "./requests";

/** Caches fill and the leader is elected. */
const WARM = 4;

const WORK: readonly (readonly [kind: string, run: (c: Container, o: never) => void])[] = [
  ["clusterissuer", reconcileIssuer],
  ["issuer", reconcileIssuer],
  ["ingress", ingressShim],
  ["certificate", reconcileCertificate],
  ["certificaterequest", reconcileRequest],
  ["validatingwebhookconfiguration", injectCa],
  ["mutatingwebhookconfiguration", injectCa],
  ["customresourcedefinition", injectCa],
];

export const certManager: App & { tags: readonly string[] } = {
  image: "jetstack/cert-manager-controller",
  bare: true,
  tags: ["v1.20.0", "v1.19.1"],
  start(c) {
    log(c, "I", "controller.go:247", "starting cert-manager controller", {
      logger: "cert-manager.controller",
      version: c.tag,
    });
  },
  tick(c) {
    if (c.age < WARM) return;
    try {
      for (const [kind, run] of WORK)
        for (const object of c.api.list(kind)) {
          // One may be gone by now: its owner was dealt with before.
          if (!object.metadata["deletionTimestamp"]) run(c, object as never);
        }
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (c.age % 30 === 0)
        log(c, "E", "controller.go:157", "re-queuing item due to error processing", {
          err: error.message,
          logger: "cert-manager.controller",
        });
    }
  },
  serve: (_c, port, { protocol }) => (port === 9402 && protocol === "tcp" ? OPEN : null),
};
