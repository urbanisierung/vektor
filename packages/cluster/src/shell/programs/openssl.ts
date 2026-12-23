import type { Manifest } from "../../api";
import { START } from "../../util/time";
import type { Builtin, Context } from "../types";
import { type CertificateFields, readCertificate } from "./pem";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function stamp(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2);
  return `${MONTHS[d.getUTCMonth()]} ${day} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()} GMT`;
}

const san = (c: CertificateFields): string => c.dnsNames.map((n) => `DNS:${n}`).join(", ");
const now = (context: Context): number => START + context.cluster.now * 1000;

const text = (c: CertificateFields): string => `Certificate:
    Data:
        Version: 3 (0x2)
        Serial Number: ${c.serial}
        Signature Algorithm: sha256WithRSAEncryption
        Issuer: ${c.issuer}
        Validity
            Not Before: ${stamp(c.notBefore)}
            Not After : ${stamp(c.notAfter)}
        Subject: ${c.subject}
        X509v3 extensions:
            X509v3 Subject Alternative Name:
                ${san(c)}
`;

function x509(args: string[], context: Context): number {
  let file: string | undefined;
  let noout = false;
  let checkend: number | undefined;
  const show: ((c: CertificateFields) => string)[] = [];
  const fields: Record<string, (c: CertificateFields) => string> = {
    "-subject": (c) => `subject=${c.subject}\n`,
    "-issuer": (c) => `issuer=${c.issuer}\n`,
    "-serial": (c) => `serial=${c.serial}\n`,
    "-startdate": (c) => `notBefore=${stamp(c.notBefore)}\n`,
    "-enddate": (c) => `notAfter=${stamp(c.notAfter)}\n`,
    "-dates": (c) => `notBefore=${stamp(c.notBefore)}\nnotAfter=${stamp(c.notAfter)}\n`,
    "-text": text,
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "-in") file = args[++i];
    else if (arg === "-noout") noout = true;
    else if (arg === "-checkend") checkend = Number(args[++i]);
    else if (arg === "-ext" && args[i + 1] === "subjectAltName") {
      i++;
      show.push((c) => `X509v3 Subject Alternative Name: \n    ${san(c)}\n`);
    } else if (fields[arg]) show.push(fields[arg]);
    else {
      context.write(2, `x509: Unknown option or cipher: ${arg.replace(/^-/, "")}\n`);
      return 1;
    }
  }
  const pem = file === undefined ? context.stdin : context.file(file);
  if (pem === null) {
    context.write(2, `Can't open "${file}" for reading, No such file or directory\n`);
    return 1;
  }
  const certificate = readCertificate(pem);
  if (!certificate) {
    context.write(
      2,
      `Could not read certificate from ${file ?? "<stdin>"}\nUnable to load certificate\n`,
    );
    return 1;
  }
  for (const one of show) context.write(1, one(certificate));
  if (!noout)
    context.write(1, /-----BEGIN CERT[\s\S]*?END CERTIFICATE-----\n?/.exec(pem)![0].trim() + "\n");
  if (checkend === undefined) return 0;
  const expires = Date.parse(certificate.notAfter) <= now(context) + checkend * 1000;
  context.write(1, `Certificate will ${expires ? "" : "not "}expire\n`);
  return expires ? 1 : 0;
}

const covers = (pattern: string | undefined, host: string): boolean =>
  pattern === host ||
  (!!pattern?.startsWith("*.") && host.slice(host.indexOf(".")) === pattern.slice(1));

/** What the Ingress for this host presents. */
function served(context: Context, host: string): string | null {
  const ingress = context.cluster
    .list("ingress")
    .find((i) => i["spec"].rules?.some((r: Manifest["spec"]) => covers(r.host, host)));
  const tls = ingress?.["spec"].tls?.find(
    (t: { hosts?: string[] }) => !t.hosts || t.hosts.some((h) => covers(h, host)),
  );
  if (!tls?.secretName) return null;
  const secret = context.cluster.get(`${ingress!.metadata.namespace}/secret/${tls.secretName}`);
  const data = secret?.["data"]?.["tls.crt"];
  try {
    return data ? atob(data) : (secret?.["stringData"]?.["tls.crt"] ?? null);
  } catch {
    return null;
  }
}

function client(args: string[], context: Context): number {
  let connect = "";
  let servername: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "-connect") connect = args[++i] ?? "";
    else if (arg === "-servername") servername = args[++i];
    else if (arg !== "-showcerts") {
      context.write(2, `s_client: Unknown option: ${arg}\n`);
      return 1;
    }
  }
  const [host = "", port = "4433"] = connect.split(":");
  const reply = context.cluster.dial(context.pod || null, host, Number(port), { protocol: "tcp" });
  if (reply.error === "nxdomain") {
    context.write(2, `BIO_lookup_ex: Name or service not known\nconnect:errno=-2\n`);
    return 1;
  }
  if (reply.error === "refused" || reply.error === "timeout") {
    const [why, errno] =
      reply.error === "refused" ? ["Connection refused", 111] : ["Connection timed out", 110];
    context.write(2, `BIO_connect: ${why}\nconnect:errno=${errno}\n`);
    return 1;
  }
  const pem = served(context, servername ?? host);
  const certificate = pem === null ? null : readCertificate(pem);
  context.write(1, "CONNECTED(00000003)\n");
  if (!certificate) {
    context.write(
      2,
      "00000000:error:0A000458:SSL routines:ssl3_read_bytes:tlsv1 unrecognized name:ssl/record/rec_layer_s3.c:907:SSL alert number 112\n",
    );
    context.write(1, "---\nno peer certificate available\n---\n");
    return 1;
  }
  const { subject, issuer, notAfter } = certificate;
  const verify = Date.parse(notAfter) <= now(context) ? "10 (certificate has expired)" : "0 (ok)";
  context.write(2, `depth=0 ${subject}\nverify return:1\n`);
  context.write(
    1,
    `---\nCertificate chain\n 0 s:${subject}\n   i:${issuer}\n---\nServer certificate\n${pem!.trim()}\nsubject=${subject}\nissuer=${issuer}\n---\nVerify return code: ${verify}\n---\n`,
  );
  context.write(2, "DONE\n");
  return 0;
}

export const openssl: Builtin = ([command = "", ...args], context) => {
  if (command === "x509") return x509(args, context);
  if (command === "s_client") return client(args, context);
  context.write(2, `Invalid command '${command}'; type "help" for a list.\n`);
  return 1;
};
