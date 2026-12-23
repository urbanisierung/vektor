import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

test("on a good day every certificate is Ready, and stays so without any noise", async () => {
  const c = baseline();
  c.advance(60);
  const certs = (await kubectl(c, "get certificates -A")).out;
  expect(certs).toMatch(/NAMESPACE +NAME +READY +SECRET +AGE\n/);
  expect(certs).toMatch(/console +console-tls +True +console-tls/);
  expect(certs).toMatch(/loaf-system +loaf-webhook-tls +True +loaf-webhook-tls/);
  expect(certs).not.toContain("False");
  expect((await kubectl(c, "get clusterissuers")).out).toMatch(/hyperloaf-ca +True +/);
  expect((await kubectl(c, "get cr -n console")).out).toMatch(
    /console-tls-1 +True +True +letsencrypt +system:serviceaccount:cert-manager:cert-manager/,
  );
  expect((await kubectl(c, "get orders -n console")).out).toMatch(/console-tls-1-\w+ +valid/);
  expect(c.list("certificaterequest").length).toBe(c.list("certificate").length);
  expect(c.list("event").filter((e) => /^(Issuing|Failed|Requested)$/.test(e["reason"]))).toEqual(
    [],
  );
  expect(
    c.dial(null, "console.hyperloaf.example", 443, { protocol: "http", tls: true }),
  ).toMatchObject({
    status: 200,
  });
});

test("a changed name is issued anew, through Order and Challenge", async () => {
  const c = baseline();
  c.advance(40);
  c.patch("console/certificate/console-tls", {
    spec: { dnsNames: ["console.hyperloaf.example", "www.hyperloaf.example"] },
  });
  c.advance(8);
  expect((await kubectl(c, "get challenges -n console")).out).toMatch(
    /pending +www.hyperloaf.example/,
  );
  expect((await kubectl(c, "describe cr console-tls-2 -n console")).out).toContain(
    "Waiting on certificate issuance from order console/console-tls-2-",
  );
  c.advance(40);
  const described = (await kubectl(c, "describe certificate console-tls -n console")).out;
  expect(described).toContain(
    "Fields on existing CertificateRequest resource not up to date: [spec.dnsNames]",
  );
  expect(described).toContain('Created new CertificateRequest resource "console-tls-2"');
  expect(described).toContain("The certificate has been successfully issued");
  expect(described).toContain("Certificate is up to date and has not expired");
  expect(c.list("challenge")).toEqual([]);
  expect(c.list("certificaterequest", "console").map((r) => r.metadata.name)).toEqual([
    "console-tls-2",
  ]);
});

test("without cert-manager nothing renews; when it is back, it does", async () => {
  const c = baseline();
  c.advance(20);
  await kubectl(c, "scale deployment cert-manager -n cert-manager --replicas=0");
  c.advance(5);
  c.delete("console/secret/console-tls");
  c.advance(60);
  expect(c.get("console/secret/console-tls")).toBeUndefined();
  // Nobody is there to say so.
  expect((await kubectl(c, "get cert -n console")).out).toMatch(/console-tls +True/);
  const fake = c.dial(null, "console.hyperloaf.example", 443, { protocol: "http" });
  expect(fake).toMatchObject({ status: 200 });
  await kubectl(c, "scale deployment cert-manager -n cert-manager --replicas=1");
  c.advance(60);
  expect((await kubectl(c, "describe cert console-tls -n console")).out).toContain(
    "Issuing certificate as Secret does not exist",
  );
  expect(c.get("console/secret/console-tls")).toBeDefined();
});

test("a CA of one's own, selfSigned, an Ingress with the annotation, and the cainjector", async () => {
  const c = baseline();
  c.advance(20);
  const yaml = `apiVersion: cert-manager.io/v1
kind: Issuer
metadata: { name: own, namespace: console }
spec: { selfSigned: {} }
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: me, namespace: console }
spec: { secretName: me-tls, dnsNames: [me.console.svc], issuerRef: { name: own } }
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: lost, namespace: console }
spec: { secretName: lost-tls, dnsNames: [lost.console.svc], issuerRef: { name: nobody } }
`;
  await kubectl(c, "apply -f a.yaml", { files: { "a.yaml": yaml } });
  await kubectl(
    c,
    "annotate ingress console -n console cert-manager.io/cluster-issuer=hyperloaf-ca",
  );
  await kubectl(
    c,
    "annotate validatingwebhookconfiguration loaf-operator cert-manager.io/inject-ca-from=loaf-system/loaf-webhook-tls",
  );
  c.advance(10);
  expect((await kubectl(c, "get cert -n console")).out).toMatch(/me +True +me-tls/);
  expect((await kubectl(c, "describe cr lost-1 -n console")).out).toContain(
    'Referenced "Issuer" not found: issuer.cert-manager.io "nobody" not found',
  );
  expect((await kubectl(c, "get cert lost -n console -o wide")).out).toContain(
    "Issuing certificate as Secret does not exist",
  );
  // The Certificate is not owned by the Ingress, so ingress-shim leaves it alone.
  expect(c.get("console/certificate/console-tls")!["spec"].issuerRef.name).toBe("letsencrypt");
  const [hook] = c.get("validatingwebhookconfiguration/loaf-operator")!["webhooks"];
  expect(hook.clientConfig.caBundle).toBe(
    c.get("loaf-system/secret/loaf-webhook-tls")!["data"]["ca.crt"],
  );
});
