import type { Builtin, Context } from "../types";

/** Whether the name exists is the cluster's to say; the address is made up from the name. */
function resolve(context: Context, host: string): string | null {
  const reply = context.cluster.dial(null, host, 80, {
    protocol: "http",
    method: "HEAD",
    path: "/",
  });
  if (reply.error === "nxdomain") return null;
  const hash = [...host].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 254, 0);
  return `203.0.113.${hash + 1}`;
}

export const dig: Builtin = (args, context) => {
  const host = args.find((a) => !/^[+@-]/.test(a) && !/^(A|AAAA|ANY)$/.test(a)) ?? ".";
  const address = resolve(context, host);
  if (args.includes("+short")) {
    if (address) context.write(1, `${address}\n`);
    return 0;
  }
  const status = address ? "NOERROR" : "NXDOMAIN";
  const answer = address ? `;; ANSWER SECTION:\n${host}.\t\t30\tIN\tA\t${address}\n\n` : "";
  context.write(
    1,
    `; <<>> DiG 9.20 <<>> ${args.join(" ")}\n;; ->>HEADER<<- opcode: QUERY, status: ${status}\n\n` +
      `;; QUESTION SECTION:\n;${host}.\t\tIN\tA\n\n${answer};; SERVER: 192.0.2.53#53\n`,
  );
  return 0;
};

export const nslookup: Builtin = (args, context) => {
  const host = args.find((a) => !a.startsWith("-")) ?? "";
  const address = resolve(context, host);
  context.write(1, "Server:\t\t192.0.2.53\nAddress:\t192.0.2.53#53\n\n");
  context.write(
    1,
    address ? `Name:\t${host}\nAddress: ${address}\n` : `** server can't find ${host}: NXDOMAIN\n`,
  );
  return address ? 0 : 1;
};
