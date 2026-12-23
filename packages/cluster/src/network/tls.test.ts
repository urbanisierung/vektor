import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { certificatePem } from "../shell/programs/pem";
import { createTerminal } from "../shell";
import { baseline, kubectl, kubectlProgram } from "../testing";

async function shell(cluster: Cluster) {
  const terminal = createTerminal({
    cluster,
    kubectl: await kubectlProgram(),
    user: "admin",
    host: "laptop",
  });
  return async (line: string) => {
    let out = "";
    let err = "";
    const code = await terminal.run(line, {
      write: (fd, text) => (fd === 1 ? (out += text) : (err += text)),
    });
    return { code, out, err };
  };
}

const tls = (notAfter: string, name: string): { data: object } => ({
  data: {
    "tls.crt": btoa(
      certificatePem({
        subject: `CN=${name}`,
        issuer: "CN=Let's Encrypt R13",
        serial: "01",
        notBefore: "2025-12-13T00:00:00Z",
        notAfter,
        dnsNames: [name],
      }),
    ),
  },
});

const HOST = "console.hyperloaf.example";

test("curl and openssl tell what is wrong with a certificate, and -k passes", async () => {
  const c = baseline();
  await kubectl(c, "scale deployment cert-manager -n cert-manager --replicas=0");
  c.advance(30);
  const run = await shell(c);
  expect((await run(`curl -s -o /dev/null -w '%{http_code}' https://${HOST}/`)).out).toBe("200");
  expect((await run(`curl -sv https://${HOST}/`)).err).toContain("SSL certificate verify ok.");

  c.patch("console/secret/console-tls", tls("2026-03-13T00:00:00Z", HOST));
  const expired = await run(`curl -I https://${HOST}/`);
  expect(expired.code).toBe(60);
  expect(expired.err).toContain(
    "curl: (60) SSL certificate problem: certificate has expired\nMore details here: https://curl.se/docs/sslcerts.html\n",
  );
  expect((await run(`curl -sk -o /dev/null -w '%{http_code}' https://${HOST}/`)).out).toBe("200");
  expect(c.dial(null, HOST, 443, { protocol: "http" })).toMatchObject({ error: "tls" });
  const shown = await run(
    `openssl s_client -connect ${HOST}:443 -servername ${HOST} | openssl x509 -noout -enddate`,
  );
  expect(shown.out).toBe("notAfter=Mar 13 00:00:00 2026 GMT\n");
  expect(shown.err).toContain("verify error:num=10:certificate has expired");

  c.patch("console/secret/console-tls", tls("2026-06-13T00:00:00Z", "consol.hyperloaf.example"));
  expect((await run(`curl -sS https://${HOST}/`)).err).toContain(
    `curl: (60) SSL: no alternative certificate subject name matches target host name '${HOST}'`,
  );

  // No Secret: the fake certificate of nginx. Only who looks at certificates cares.
  c.delete("console/secret/console-tls");
  expect((await run(`curl -sS https://${HOST}/`)).err).toContain(
    "curl: (60) SSL certificate problem: self-signed certificate",
  );
  expect((await run(`openssl s_client -connect ${HOST}:443`)).out).toContain(
    "Kubernetes Ingress Controller Fake Certificate",
  );
  expect(c.dial(null, HOST, 443, { protocol: "http" })).toMatchObject({ status: 200 });
});

test("between pods the company's own authority is unknown, and the webhook's expiry stops writes", async () => {
  const c = baseline();
  c.advance(30);
  const pod = `console/pod/${c.list("pod", "console").find((p) => p.metadata.name.startsWith("console-backend"))!.metadata.name}`;
  const url = "https://loaf-operator.loaf-system.svc:9443/readyz";
  expect(c.exec(pod, undefined, ["curl", "-sS", url], "").stderr).toContain(
    "curl: (60) SSL certificate problem: unable to get local issuer certificate",
  );
  expect(c.exec(pod, undefined, ["curl", "-sk", url], "").stdout).toBe("ok");

  await kubectl(c, "scale deployment cert-manager -n cert-manager --replicas=0");
  c.advance(10);
  c.patch("loaf-system/secret/loaf-webhook-tls", {
    data: {
      "tls.crt": btoa(
        certificatePem({
          subject: "",
          issuer: "CN=Hyperloaf Internal CA",
          serial: "01",
          notBefore: "2025-12-13T00:00:00Z",
          notAfter: "2026-03-13T00:00:00Z",
          dnsNames: ["loaf-operator.loaf-system.svc"],
        }),
      ),
    },
  });
  await kubectl(c, "rollout restart deployment loaf-operator -n loaf-system");
  c.advance(40);
  const write = "annotate loaf loaf-grandma visited=yes --overwrite --dry-run=server";
  expect((await kubectl(c, write)).out).toContain(
    'failed calling webhook "mutate.loaves.hyperloaf.example": failed to call webhook: Post "https://loaf-operator.loaf-system.svc:9443/mutate-loaf?timeout=5s": tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ',
  );

  // Renewed on the disk; the program has read the old one at its start.
  await kubectl(c, "scale deployment cert-manager -n cert-manager --replicas=1");
  c.advance(60);
  expect((await kubectl(c, "get cert loaf-webhook-tls -n loaf-system")).out).toMatch(/True/);
  expect((await kubectl(c, write)).code).toBe(1);
  await kubectl(c, "rollout restart deployment loaf-operator -n loaf-system");
  c.advance(30);
  expect((await kubectl(c, write)).out).toContain("annotated");
});
