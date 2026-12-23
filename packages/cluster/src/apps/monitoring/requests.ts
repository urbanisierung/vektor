/** `http_requests_total`: what a web app counts and shows to Prometheus. */
import type { Container, Reply } from "../../api";
import { expose, point } from "./exposition";

const counts = (c: Container): Map<string, number> =>
  (c.memory["requests"] ??= new Map()) as Map<string, number>;

/** Counts the answer and passes it on. */
export function counted(c: Container, uri: string, reply: Reply): Reply {
  if (reply.error === undefined) {
    const key = `${uri} ${reply.status}`;
    counts(c).set(key, (counts(c).get(key) ?? 0) + 1);
  }
  return reply;
}

export const requestMetrics = (c: Container): Reply =>
  expose(
    [...counts(c)].map(([key, total]) => {
      const [uri = "", status = ""] = key.split(" ");
      return point("http_requests_total", total, { method: "GET", uri, status });
    }),
  );
