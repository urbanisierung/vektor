/** Argo CD: one image, three programs. Only with the controller and the repo-server does it work. */
import { ApiError, type App } from "../../api";
import { OPEN, page } from "../lib";
import { control } from "./controller";
import { log } from "./report";

const PORTS: Record<string, number> = { "argocd-server": 8080, "argocd-repo-server": 8081 };
/** The caches of its clients need a moment. */
const WARM = 3;

export const argocd: App & { tags: readonly string[] } = {
  image: "argoproj/argocd",
  tags: ["v3.3.0", "v3.2.5"],
  start(c) {
    log(c, `${c.name} is starting version=${c.tag}`);
  },
  tick(c) {
    if (c.name !== "argocd-application-controller" || c.age < WARM) return;
    try {
      control(c);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (c.age % 30 === 0) log(c, error.message, undefined, "error");
    }
  },
  serve(c, port, { protocol }) {
    if (port !== PORTS[c.name]) return null;
    if (protocol === "tcp") return OPEN;
    return protocol === "http" ? page("ok\n") : { error: "reset" };
  },
};
