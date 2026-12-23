/** Short forms for the three case files. */
import { BASELINE, type Manifest, type Ref } from "@vektor/cluster";
import type { Change, Line } from "../../format";

const say =
  (who: string, via?: Line["via"]) =>
  (text: string, after?: number): Line => ({
    who,
    text,
    ...(via && { via }),
    ...(after !== undefined && { after }),
  });

export const rye = say("rye");
export const olaf = say("olaf");
export const dana = say("dana");
export const bob = say("bob");
export const kevin = say("kevin");
export const priya = say("priya");
export const marvin = say("marvin");
export const ute = say("ute");
export const chad = say("chad");
export const botty = say("botty");
export const gertrud = say("gertrud", "call");

/** A workload of the healthy cluster. */
export function healthy(namespace: string, name: string): Manifest {
  const found = BASELINE.find(
    (m) => m.metadata.namespace === namespace && m.metadata.name === name && m["spec"]?.template,
  );
  if (!found) throw new Error(`no workload ${namespace}/${name} in the baseline`);
  return found;
}

/**
 * Changes a workload's first container. All old pods go first: a rolling update would keep them, and
 * nobody would notice that the new ones do not work.
 */
export function replaceAll(ref: Ref, container: object, pod: object = {}): Change[] {
  const [namespace = "", , name = ""] = ref.split("/");
  const { replicas, template } = healthy(namespace, name)["spec"];
  const [first, ...others] = template.spec.containers;
  const containers = [{ ...first, ...container }, ...others];
  return [
    { patch: ref, merge: { spec: { replicas: 0 } } },
    { wait: 5 },
    {
      patch: ref,
      merge: { spec: { replicas, template: { spec: { ...pod, containers } } } },
    },
  ];
}

/** Botty has found the speakers. */
export const music = say("botty", "speaker");

/**
 * A certificate as the game's `openssl` and cert-manager read it: a PEM block around JSON
 * (packages/cluster/src/shell/programs/pem.ts).
 */
export function pem(host: string, issuer: string, notBefore: string, notAfter: string): string {
  const fields = {
    subject: `CN=${host}`,
    issuer: `CN=${issuer}`,
    serial: "04:13:0B:AD:C0:FF:EE",
    notBefore,
    notAfter,
    dnsNames: [host],
  };
  const body = btoa(JSON.stringify(fields)).replace(/.{64}(?=.)/g, "$&\n");
  return `-----BEGIN CERTIFICATE-----\n${body}\n-----END CERTIFICATE-----\n`;
}
