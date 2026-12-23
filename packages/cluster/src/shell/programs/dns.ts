import { PUBLIC_IP } from "../../network/addresses";
import type { Builtin, Context } from "../types";

/** As `Network.resolve` answers outside the cluster: public names of an Ingress, nothing else. */
export function address(context: Context, host: string): string | null {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return host;
  if (host === "localhost") return "127.0.0.1";
  const name = host.replace(/\.$/, "");
  const served = context.cluster
    .list("ingress")
    .some((ingress) =>
      ingress["spec"].rules?.some(
        ({ host: rule }: { host?: string }) =>
          rule === name || (rule?.startsWith("*.") && name.endsWith(rule.slice(1))),
      ),
    );
  return served ? PUBLIC_IP : null;
}

export const dig: Builtin = (args, context) => {
  const host = args.find((a) => !/^[+@-]/.test(a) && !/^(A|AAAA|ANY)$/.test(a)) ?? ".";
  const found = address(context, host);
  if (args.includes("+short")) {
    if (found) context.write(1, `${found}\n`);
    return 0;
  }
  const status = found ? "NOERROR" : "NXDOMAIN";
  const internal = /\.(svc|cluster\.local)\.?$/.test(host)
    ? ";; cluster.local is known only inside the cluster; ask from a pod.\n"
    : "";
  const answer = found ? `;; ANSWER SECTION:\n${host}.\t\t30\tIN\tA\t${found}\n\n` : "";
  context.write(
    1,
    `; <<>> DiG 9.20 <<>> ${args.join(" ")}\n;; ->>HEADER<<- opcode: QUERY, status: ${status}\n${internal}\n` +
      `;; QUESTION SECTION:\n;${host}.\t\tIN\tA\n\n${answer};; SERVER: 192.0.2.53#53\n`,
  );
  return 0;
};

export const nslookup: Builtin = (args, context) => {
  const host = args.find((a) => !a.startsWith("-")) ?? "";
  const found = address(context, host);
  context.write(1, "Server:\t\t192.0.2.53\nAddress:\t192.0.2.53#53\n\n");
  context.write(
    1,
    found ? `Name:\t${host}\nAddress: ${found}\n` : `** server can't find ${host}: NXDOMAIN\n`,
  );
  return found ? 0 : 1;
};
