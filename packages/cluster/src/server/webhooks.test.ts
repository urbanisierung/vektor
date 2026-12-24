import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

const loaf = "loaf/loaf-megacorp";
const patch = (spec: string): string => `patch loaf loaf-megacorp --type merge -p {"spec":${spec}}`;

test("the loaf webhooks guard the Loafs, and what happens without their server", async () => {
  const c = baseline();
  c.advance(60);
  let r = await kubectl(c, "get validatingwebhookconfigurations,mutatingwebhookconfigurations");
  expect(r.out).toContain("loaf-operator   1");
  r = await kubectl(c, patch('{"engines":1}'));
  expect(r.out).toContain(
    'Error from server (Forbidden): admission webhook "loaves.hyperloaf.example" denied the request: engines may not go down by more than 1 at once',
  );
  r = await kubectl(c, patch('{"engines":2}'));
  expect(r.out).toContain("loaf.hyperloaf.example/loaf-megacorp patched");

  c.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 0 } });
  c.advance(40);
  r = await kubectl(c, patch('{"engines":3}'));
  expect(r.out).toContain(
    'Internal error occurred: failed calling webhook "mutate.loaves.hyperloaf.example": failed to call webhook: Post "https://loaf-operator.loaf-system.svc:9443/mutate-loaf?timeout=5s": no endpoints available for service "loaf-operator"',
  );
  expect(c.get(loaf)!["spec"].engines).toBe(2);
  await kubectl(c, "delete mutatingwebhookconfiguration loaf-operator");
  r = await kubectl(c, patch('{"engines":3}'));
  expect(r.out).toContain('failed calling webhook "loaves.hyperloaf.example"');
  r = await kubectl(c, [
    "patch",
    "validatingwebhookconfiguration",
    "loaf-operator",
    "--type",
    "json",
    "-p",
    '[{"op":"replace","path":"/webhooks/0/failurePolicy","value":"Ignore"}]',
  ]);
  expect(r.out).toContain("patched");
  r = await kubectl(c, patch('{"engines":3}'));
  expect(r.out).toContain("patched");
});

test("certificates: expired, unknown, and the pods that a webhook refuses", async () => {
  const c = baseline();
  c.advance(30);
  const ca = c.get("validatingwebhookconfiguration/loaf-operator")!["webhooks"][0].clientConfig
    .caBundle as string;
  expect(atob(ca)).toContain("BEGIN CERTIFICATE");
  c.apply({
    apiVersion: "admissionregistration.k8s.io/v1",
    kind: "ValidatingWebhookConfiguration",
    metadata: { name: "pods" },
    webhooks: [
      {
        name: "pods.example.com",
        admissionReviewVersions: ["v1"],
        sideEffects: "None",
        failurePolicy: "Fail",
        clientConfig: {
          service: { name: "loaf-operator", namespace: "loaf-system", port: 9443, path: "/nope" },
        },
        namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": "console" } },
        rules: [
          { apiGroups: [""], apiVersions: ["v1"], operations: ["CREATE"], resources: ["pods"] },
        ],
      },
    ],
  });
  await kubectl(c, "delete pod -n console -l app=mailer --wait=false");
  c.advance(40);
  const events = await kubectl(c, "get events -n console");
  expect(events.out).toContain(
    'Error creating: Internal error occurred: failed calling webhook "pods.example.com": failed to call webhook: Post "https://loaf-operator.loaf-system.svc:9443/nope?timeout=10s": the server could not find the requested resource',
  );
  const set = await kubectl(c, "describe replicaset -n console -l app=mailer");
  expect(set.out).toMatch(/ReplicaFailure\s+True\s+FailedCreate/);
  const deployment = await kubectl(c, "describe deployment mailer -n console");
  expect(deployment.out).toMatch(/ReplicaFailure\s+True\s+FailedCreate/);

  c.patch("validatingwebhookconfiguration/loaf-operator", {
    webhooks: [
      {
        ...c.get("validatingwebhookconfiguration/loaf-operator")!["webhooks"][0],
        clientConfig: {
          service: { name: "loaf-operator", namespace: "loaf-system", port: 9443, path: "/v" },
          caBundle: btoa("-----BEGIN CERTIFICATE-----\nZm9v\n-----END CERTIFICATE-----\n"),
        },
      },
    ],
  });
  const annotate = "annotate loaf loaf-grandma visited=yes --overwrite --dry-run=server";
  let r = await kubectl(c, annotate);
  expect(r.out).toContain(
    "tls: failed to verify certificate: x509: certificate signed by unknown authority",
  );
  expect(c.get("loaf/loaf-grandma")!.metadata.annotations?.["visited"]).toBeUndefined();
});
