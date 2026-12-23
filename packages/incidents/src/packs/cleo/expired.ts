/** Case 9. Midnight. Everything that had a date has reached it. */
import type { App, Manifest } from "@vektor/cluster";
import type { Incident } from "../../format";
import {
  bob,
  botty,
  chad,
  dana,
  gertrud,
  kevin,
  marvin,
  olaf,
  pem,
  priya,
  replaceAll,
  rye,
  ute,
} from "./kit";

const CERT = "cert-manager.io/v1";
const ACME = "Let's Encrypt R13";
const OWN_CA = "Hyperloaf Internal CA";
const LAST_WINTER = "2025-12-13T00:00:00Z";
const MIDNIGHT = "2026-03-13T00:00:00Z";
const SPRING = "2026-06-11T00:00:00Z";

const HOUSE = "https://console.hyperloaf.example/";
const LOGIN = "https://login.hyperloaf.example/";
const MEGACORP = "https://megacorp.hyperloaf.example/";
const mailer = "console/deployment/mailer";
const link = "loaf-orbit/deployment/earth-link";

const tlsSecret = (namespace: string, name: string, certificate: string): Manifest => ({
  apiVersion: "v1",
  kind: "Secret",
  metadata: { name, namespace },
  type: "kubernetes.io/tls",
  data: { "tls.crt": btoa(certificate), "tls.key": btoa("-----BEGIN PRIVATE KEY-----\n(no.)\n") },
});
const certificate = (
  namespace: string,
  name: string,
  dnsNames: string[],
  issuer: string,
): Manifest => ({
  apiVersion: CERT,
  kind: "Certificate",
  metadata: { name, namespace },
  spec: {
    secretName: name,
    dnsNames,
    duration: "2160h",
    renewBefore: "360h",
    issuerRef: { kind: "ClusterIssuer", name: issuer },
  },
});
const acmeIssuer: Manifest = {
  apiVersion: CERT,
  kind: "ClusterIssuer",
  metadata: { name: "letsencrypt" },
  spec: {
    acme: {
      server: "https://acme-v02.api.letsencrypt.org/directory",
      email: "kevin@hyperloaf.example",
      privateKeySecretRef: { name: "kevin-account-key" },
      solvers: [{ http01: { ingress: { ingressClassName: "nginx" } } }],
    },
  },
};

/** No shell, no curl, and a log that keeps its secrets. */
const earthLink: App & { tags: readonly string[] } = {
  image: "kevinweck/earth-link",
  tags: ["1.0.0"],
  start: (c) => c.log("earth-link 1.0.0"),
  tick(c) {
    const until = /not after: (\S+)/.exec(c.file("/etc/earth/ca.txt") ?? "")?.[1];
    const good = until !== undefined && until > "2026-03-14";
    c.memory["why"] = good
      ? `ok: ca valid until ${until}\n`
      : `ca in /etc/earth expired on ${until ?? "?"}. the new one is in the configmap earth-ca-2026. sorry. - w.\n`;
    c.memory["good"] = good;
    if (!good && c.age % 15 === 1) c.log("E42");
  },
  serve(c, port, { protocol, path }) {
    if (port === 6060 && protocol === "http") return { status: 200, body: String(c.memory["why"]) };
    if (port !== 8080) return null;
    if (protocol === "tcp") return { status: 200, body: "" };
    const status = c.memory["good"] ? 200 : 503;
    return path === "/ready" ? { status, body: status === 200 ? "ok\n" : "E42\n" } : null;
  },
};
const ca = (name: string, until: string): Manifest => ({
  apiVersion: "v1",
  kind: "ConfigMap",
  metadata: { name, namespace: "loaf-orbit", labels: { owner: "kevin" } },
  data: { "ca.txt": `issuer: Hyperloaf Space CA\nnot after: ${until}\n` },
});

const registryLogin = (password: string): Manifest => ({
  apiVersion: "v1",
  kind: "Secret",
  metadata: { name: "registry-login", namespace: "console" },
  type: "kubernetes.io/dockerconfigjson",
  data: {
    ".dockerconfigjson": btoa(
      JSON.stringify({
        auths: {
          "registry.hyperloaf.example": {
            username: "robot",
            password,
            auth: btoa(`robot:${password}`),
          },
        },
      }),
    ),
  },
});

const everything = (apiGroup: string, resources: string[]) => ({
  apiGroups: [apiGroup],
  resources,
  verbs: ["get", "list", "watch", "create", "patch", "update", "delete"],
});
const RBAC = "rbac.authorization.k8s.io/v1";
const role = (name: string, rules: object[]): Manifest => ({
  apiVersion: RBAC,
  kind: "ClusterRole",
  metadata: { name },
  rules,
});

const reminders = `From: reminder@hyperloaf.example
To: kevin@hyperloaf.example
Subject: [412] Your certificates expire tonight

This is a friendly reminder. It is the 412th friendly reminder.

  console.hyperloaf.example    13 March, 00:00
  login.hyperloaf.example      13 March, 00:00
  registry login "robot"       13 March, 00:00
  space ca                     13 March, 00:00

--
550 5.1.1 <kevin@hyperloaf.example>: mailbox closed on 30 September 2021
`;

export const EXPIRED: Incident = {
  number: 9,
  id: "expired",
  title: "Expired",
  tagline: "It was not unexpected. It said so on the certificate.",
  tier: 4,
  after: ["keys-to-the-kingdom"],
  briefing:
    "Friday the thirteenth, shortly after midnight. In the lobby hangs a notice with a black border: “Certificate, aged 90 days. It passed away at the hour that was printed on it. Survived by its private key.” It is not the only one. Everything in this company that had a date has reached it, in the same second. Somebody must have known. Somebody must have been told. Mr Rye is on the case again. His own licence expired at midnight, so this time he is working for free, and it shows.",
  apps: [earthLink],
  setup: [
    {
      apply: role("notary", [
        everything("cert-manager.io", [
          "certificates",
          "certificaterequests",
          "issuers",
          "clusterissuers",
        ]),
        everything("acme.cert-manager.io", ["orders", "challenges"]),
      ]),
    },
    {
      apply: role("conductor", [everything("argoproj.io", ["applications"])]),
    },
    {
      apply: role("boarding-party", [
        {
          apiGroups: [""],
          resources: ["pods/ephemeralcontainers"],
          verbs: ["get", "patch", "update"],
        },
      ]),
    },
    {
      apply: {
        apiVersion: "v1",
        kind: "ConfigMap",
        metadata: { name: "reminders", namespace: "legacy", labels: { owner: "kevin" } },
        data: { "undeliverable.txt": reminders },
      },
    },
  ],
  opening: [
    dana("BROWSERS SAY THAT WE ARE DANGEROUS. ALL OF THEM. ONE CUSTOMER IS FLATTERED.", 0),
    olaf(
      "00:00. All the locks clicked at the same time. 00:01. It was quiet. I did not like it.",
      4,
    ),
    rye(
      "Midnight. Friday the thirteenth. No witnesses, no fingerprints, and I have no licence.",
      5,
    ),
    marvin("The milk is also expired! I checked with my mouth! 🥛", 5),
    bob("*sigh* My badge has stopped opening my door. I am writing this from the corridor.", 5),
    olaf(
      "There is post for Mr Weck again. It comes back every day. I keep it under the stairs.",
      6,
    ),
  ],
  problems: [
    {
      id: "obituary",
      title: "The Obituary",
      place: "lobby",
      alert: "CRITICAL probe console.hyperloaf.example: certificate has expired",
      waitsFor:
        "cert-manager: Certificate, ClusterIssuer, renewal; https with an expired certificate",
      fault: [
        { apply: acmeIssuer },
        {
          apply: certificate(
            "console",
            "console-tls",
            ["console.hyperloaf.example"],
            "letsencrypt",
          ),
        },
        {
          patch: "cert-manager/deployment/cert-manager",
          merge: {
            metadata: {
              annotations: { note: "off for a week to see if anybody needs it! M. 🚀 (January)" },
            },
            spec: { replicas: 0 },
          },
        },
        { wait: 5 },
        {
          apply: tlsSecret(
            "console",
            "console-tls",
            pem("console.hyperloaf.example", ACME, LAST_WINTER, MIDNIGHT),
          ),
        },
      ],
      symptoms: [
        { reach: HOUSE, status: 0 },
        { that: "cert-manager/deployment/cert-manager", path: "status.readyReplicas", atMost: 0 },
      ],
      goal: [
        { reach: HOUSE, status: 200 },
        { that: "cert-manager/deployment/cert-manager", path: "status.readyReplicas", atLeast: 1 },
      ],
      solution: [
        "curl -I https://console.hyperloaf.example/",
        "openssl s_client -connect console.hyperloaf.example:443 -servername console.hyperloaf.example | openssl x509 -noout -subject -dates",
        "kubectl get certificates -A",
        "kubectl describe certificate console-tls -n console",
        "kubectl get pods -n cert-manager",
        "kubectl describe deployment cert-manager -n cert-manager",
        { say: "wake-the-notary" },
        "kubectl scale deployment cert-manager -n cert-manager --replicas=1",
        { wait: 60 },
      ],
      teaches: ["openssl", "certificates", "scale"],
      pages: ["date-openssl", "date-notary"],
      hints: [
        "Read the notice in the lobby again: which date, and who should have made a new one? Certificates do not die, they are left.",
        "The Certificate `console-tls` is due, and nothing happens. Its keeper lives in the namespace `cert-manager`. Is anybody there?",
        "Ask Bob for `cert-manager`, then `kubectl scale deployment cert-manager -n cert-manager --replicas=1`, and wait a minute.",
      ],
      access: [{ role: "edit", namespace: "cert-manager" }, { role: "notary" }],
      talks: [
        {
          id: "bob-notary",
          with: "bob",
          options: [
            {
              id: "wake-the-notary",
              say: "Bob, the program that renews all our certificates has been switched off since January. May I switch it on? And open your door on the way?",
              reply: [
                "*sigh* Edit in `cert-manager`. And the seal of the notary. It is heavy.",
                "Take the door first. I have been standing here since midnight. I did not want to mention it.",
              ],
              delay: 6,
              grants: [{ role: "edit", namespace: "cert-manager" }, { role: "notary" }],
            },
            {
              id: "ignore-warning",
              say: "Bob, can't we just tell the customers to click ‘continue anyway’?",
              reply: ["...", "*sigh* I had to sit down. There is no chair in this corridor."],
            },
          ],
        },
      ],
      chatter: [
        dana(
          "GERTRUD CALLED. SHE DID NOT CLICK ‘CONTINUE ANYWAY’. SHE WROTE DOWN WHO SUGGESTED IT.",
        ),
        rye(
          "The deceased was ninety days old. In perfect health at 23:59. Somebody stopped the clock.",
          8,
        ),
        chad("Quick thought (above Iceland): could certificates be more of a journey?", 9),
      ],
      solved: [
        marvin(
          "I switched that off in January! For one week! To see if anybody needs it! NOBODY COMPLAINED!",
        ),
        priya("that's called a scream test. it works if somebody listens for the scream", 5),
        rye(
          "The kid stopped the clock. But the clock had been ringing. Who was it ringing for?",
          6,
        ),
      ],
      props: [
        {
          id: "obituary-notice",
          kind: "letter",
          place: "lobby",
          where: "in a black frame on the reception desk, with a candle",
          text: "CN=console.hyperloaf.example\n13 Dec – 13 March\nAfter 90 fulfilled days.\nSurvived by its private key.\nNo flowers. No warnings, either.",
          inspect: 'Someone has written below it: "I warned you. 412 times."',
        },
        {
          id: "extinguisher",
          kind: "thing",
          place: "lobby",
          where: "beside the revolving door",
          text: "FIRE EXTINGUISHER\ninspect before 13 March",
          inspect: 'A new sticker: "Moral support only."',
        },
        {
          id: "returned-mail",
          kind: "letter",
          place: "lobby",
          where: "a stack as high as a person, under the stairs",
          text: "To: K. Weck\nREMINDER (412)\n\nRETURN TO SENDER\nmailbox closed 2021",
          inspect:
            "412 envelopes, sorted by date. The last one is from yesterday. The same text is in `legacy`, in a ConfigMap.",
        },
      ],
    },
    {
      id: "dear-kevin",
      title: "In the Name of Kevin",
      place: "platform",
      alert: "CRITICAL login.hyperloaf.example: certificate has expired, renewal fails",
      waitsFor:
        "cert-manager: ACME account that is deactivated, CertificateRequest and Order with reasons",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "Secret",
            metadata: {
              name: "kevin-account-key",
              namespace: "cert-manager",
              annotations: { "acme.hyperloaf.example/account-status": "deactivated" },
            },
            type: "Opaque",
            data: { "tls.key": btoa("kevin") },
          },
        },
        { apply: certificate("platform", "sso-tls", ["login.hyperloaf.example"], "letsencrypt") },
        {
          apply: tlsSecret(
            "platform",
            "sso-tls",
            pem("login.hyperloaf.example", ACME, LAST_WINTER, MIDNIGHT),
          ),
        },
      ],
      settle: 90,
      symptoms: [
        { reach: LOGIN, status: 0 },
        { run: "kubectl describe clusterissuer letsencrypt", prints: "deactivated" },
      ],
      goal: [
        { reach: LOGIN, status: 200 },
        {
          run: "kubectl get certificate sso-tls -n platform -o jsonpath='{.status.conditions[?(@.type==\"Ready\")].status}'",
          prints: "True",
        },
      ],
      solution: [
        "kubectl get certificates -A",
        "kubectl describe certificate sso-tls -n platform",
        "kubectl get certificaterequests -n platform",
        "kubectl describe certificaterequests -n platform",
        "kubectl describe clusterissuer letsencrypt",
        "kubectl get configmap reminders -n legacy -o yaml",
        {
          type: "kubectl edit clusterissuer letsencrypt",
          replace: [
            ["email: kevin@hyperloaf.example", "email: platform@hyperloaf.example"],
            ["name: kevin-account-key", "name: platform-account-key"],
          ],
        },
        { wait: 120 },
      ],
      alternatives: [
        // Without its key the issuer registers again.
        ["kubectl delete secret kevin-account-key -n cert-manager", { wait: 120 }],
      ],
      teaches: ["certificates", "describe", "secret"],
      pages: ["date-chain", "date-issuer"],
      hints: [
        "The notary is awake and works. And is refused. A Certificate asks a request, a request asks an issuer. Follow the papers.",
        "`kubectl describe certificaterequests -n platform`, then `kubectl describe clusterissuer letsencrypt`. In whose name do we ask?",
        "Kevin's account is deactivated. `kubectl edit clusterissuer letsencrypt`: another `email`, and another name in `privateKeySecretRef`, then a new account is made.",
      ],
      chatter: [
        bob(
          "*sigh* An ex-employee requested a certificate at 00:14. I deactivated the account. You are welcome.",
        ),
        dana("NOBODY CAN LOG IN. I LOGGED OUT TO SEE IF IT WAS TRUE. IT IS TRUE.", 8),
        rye(
          "So Weck is alive. Signing papers at midnight. I knew it. He never left. He's in the vents.",
          8,
        ),
      ],
      solved: [
        bob("*sigh* It was not Kevin. It was us, with Kevin's name on. For five years."),
        ute("I have found out who still pays for Kevin's parking space. It is also us.", 5),
        rye(
          "Two suspects, one signature, and the signature is a config file. This job used to have faces.",
          5,
        ),
      ],
      props: [
        {
          id: "kevin-stamp",
          kind: "thing",
          place: "platform",
          where: "on the desk of the certificate press",
          text: "K. WECK\nfor all purposes",
          inspect: "A rubber stamp. The K is worn down. It has signed more after 2021 than before.",
        },
        {
          id: "audit-note",
          kind: "postit",
          place: "platform",
          where: "over the key slot of the certificate press",
          text: "Account of ex-employee.\nDeactivated 00:15.\nSleep well. B. Latch",
        },
      ],
    },
    {
      id: "megacrop",
      title: "A Valid Certificate for Somebody Else",
      place: "customers",
      alert: "CRITICAL megacorp.hyperloaf.example: no alternative certificate subject name matches",
      waitsFor: "cert-manager: CA issuer; https with a certificate for another name",
      fault: [
        {
          apply: {
            apiVersion: CERT,
            kind: "ClusterIssuer",
            metadata: { name: "hyperloaf-ca" },
            spec: { ca: { secretName: "hyperloaf-ca" } },
          },
        },
        {
          apply: tlsSecret(
            "cert-manager",
            "hyperloaf-ca",
            pem(OWN_CA, OWN_CA, LAST_WINTER, "2035-12-13T00:00:00Z"),
          ),
        },
        {
          apply: certificate(
            "loaf-megacorp",
            "toasters-tls",
            ["megacrop.hyperloaf.example"],
            "hyperloaf-ca",
          ),
        },
        {
          apply: tlsSecret(
            "loaf-megacorp",
            "toasters-tls",
            pem("megacrop.hyperloaf.example", OWN_CA, MIDNIGHT, SPRING),
          ),
        },
      ],
      symptoms: [{ reach: MEGACORP, status: 0 }],
      goal: [{ reach: MEGACORP, status: 200 }],
      solution: [
        "curl -I https://megacorp.hyperloaf.example/",
        "openssl s_client -connect megacorp.hyperloaf.example:443 -servername megacorp.hyperloaf.example | openssl x509 -noout -dates -ext subjectAltName",
        "kubectl describe certificate toasters-tls -n loaf-megacorp",
        {
          type: "kubectl edit certificate toasters-tls -n loaf-megacorp",
          replace: [["megacrop.hyperloaf.example", "megacorp.hyperloaf.example"]],
        },
        { wait: 60 },
      ],
      teaches: ["openssl", "certificates", "edit"],
      pages: ["date-names", "date-openssl"],
      hints: [
        "This one is fresh, valid and properly signed. A passport can be all that, and still not be yours.",
        "Print the names in it: `openssl s_client … | openssl x509 -noout -ext subjectAltName`. Read them aloud.",
        "It says `megacrop`. `kubectl edit certificate toasters-tls -n loaf-megacorp`, correct `dnsNames`, and a new one is made.",
      ],
      chatter: [
        dana("ELEVEN LAWYERS ASK WHO MEGACROP IS, AND WHETHER MEGACROP IS A COMPETITOR."),
        marvin("There IS a megacrop! They grow wheat! They're very nice! They're confused! 🌾", 8),
        rye(
          "Same face, same address, one letter off. A twin. It's always a twin or DNS. I didn't say that.",
          8,
        ),
      ],
      solved: [
        dana("I dictated the name over the phone. To the self-service kiosk. In a tunnel."),
        bob("*sigh* Our own CA signed it. Our own CA would sign a potato.", 5),
        dana("The lawyers withdraw nine of eleven letters. The other two are birthday cards.", 5),
      ],
      props: [
        {
          id: "lawyer-letter",
          kind: "letter",
          place: "customers",
          where: "eleven identical envelopes on Megacorp's marble table",
          text: "Dear Sirs,\nwe are not, and have never been, a crop.\nAll rights reserved, including this one.",
        },
        {
          id: "megacrop-basket",
          kind: "food",
          place: "customers",
          where: "at the door of the Megacorp suite, a basket with a card",
          text: "To our new cloud provider!\nWe didn't know we had one.\nMEGACROP e.G.",
          inspect:
            "Wheat, flour, a small loaf. It is the only thing in the building that is fresh.",
        },
        {
          id: "potato-certificate",
          kind: "poster",
          place: "platform",
          where: "framed over the internal certificate press",
          text: "CERTIFICATE\nThis is to certify that\nPOTATO\nis who it says it is.\nHyperloaf Internal CA",
          picture:
            "An ornate certificate with a seal and ribbon, issued to a potato, whose portrait is in an oval frame.",
        },
      ],
    },
    {
      id: "yesterdays-paper",
      title: "Yesterday's Paper",
      place: "operator",
      alert: "CRITICAL loaf-operator: webhook refuses all changes, certificate has expired",
      waitsFor: "webhooks, and an operator that reads its certificate only at the start",
      fault: [
        {
          apply: tlsSecret(
            "loaf-system",
            "loaf-webhook-tls",
            pem("loaf-operator.loaf-system.svc", OWN_CA, LAST_WINTER, MIDNIGHT),
          ),
        },
        { patch: "loaf-system/deployment/loaf-operator", merge: { spec: { replicas: 0 } } },
        { wait: 5 },
        { patch: "loaf-system/deployment/loaf-operator", merge: { spec: { replicas: 1 } } },
        { wait: 30 },
        {
          apply: {
            apiVersion: "admissionregistration.k8s.io/v1",
            kind: "ValidatingWebhookConfiguration",
            metadata: { name: "loaf-operator" },
            webhooks: [
              {
                name: "loaves.hyperloaf.example",
                failurePolicy: "Fail",
                sideEffects: "None",
                admissionReviewVersions: ["v1"],
                clientConfig: {
                  service: {
                    name: "loaf-operator",
                    namespace: "loaf-system",
                    port: 9443,
                    path: "/validate",
                  },
                  caBundle: btoa(pem(OWN_CA, OWN_CA, LAST_WINTER, "2035-12-13T00:00:00Z")),
                },
                rules: [
                  {
                    apiGroups: ["hyperloaf.example"],
                    apiVersions: ["v1"],
                    operations: ["CREATE", "UPDATE"],
                    resources: ["loaves"],
                  },
                ],
              },
            ],
          },
        },
        // Renewed in time, on the disk. The process has read it at the start.
        {
          apply: tlsSecret(
            "loaf-system",
            "loaf-webhook-tls",
            pem("loaf-operator.loaf-system.svc", OWN_CA, MIDNIGHT, SPRING),
          ),
        },
      ],
      settle: 90,
      symptoms: [
        {
          run: "kubectl annotate loaf loaf-grandma visited=yes --overwrite --dry-run=server 2>&1 || true",
          prints: "certificate has expired",
        },
      ],
      goal: [
        {
          run: "kubectl annotate loaf loaf-grandma visited=yes --overwrite --dry-run=server",
          prints: "annotated",
        },
        { that: "loaf-system/deployment/loaf-operator", path: "status.readyReplicas", atLeast: 1 },
        // Switching the guard off is not a repair.
        { exists: "validatingwebhookconfiguration/loaf-operator" },
      ],
      solution: [
        "kubectl get loaves",
        "kubectl get validatingwebhookconfigurations",
        "kubectl get secret loaf-webhook-tls -n loaf-system -o jsonpath='{.data.tls\\.crt}' | base64 -d | openssl x509 -noout -dates",
        "kubectl get pods -n loaf-system",
        { say: "old-paper" },
        "kubectl rollout restart deployment loaf-operator -n loaf-system",
        { wait: 30 },
      ],
      alternatives: [
        [
          { say: "old-paper" },
          "kubectl delete pods -n loaf-system -l app=loaf-operator",
          { wait: 30 },
        ],
      ],
      teaches: ["webhooks", "openssl", "rollout-restart"],
      pages: ["date-old-paper"],
      hints: [
        "The new certificate exists. You can hold it in your hand. So who is still showing people the old one?",
        "Compare the dates in the Secret `loaf-webhook-tls` with the AGE of the operator's pod. Which was there first?",
        "The process read the file at its start and never again. `kubectl rollout restart deployment loaf-operator -n loaf-system`.",
      ],
      access: [{ role: "edit", namespace: "loaf-system" }],
      talks: [
        {
          id: "priya-paper",
          with: "priya",
          options: [
            {
              id: "old-paper",
              say: "Priya, the secret is new, the operator is older than the secret. It still holds the old certificate. Can I restart it?",
              reply: [
                "you worked that out from two timestamps?",
                "edit in loaf-system. also do you want my job. brb",
              ],
              delay: 5,
              grants: [{ role: "edit", namespace: "loaf-system" }],
            },
            {
              id: "delete-hook",
              say: "Priya, I'll just delete the webhook.",
              reply: ["sure. and the seat belts beep too, so we could cut those out as well?"],
            },
          ],
        },
      ],
      chatter: [
        dana("MEGACORP WANTS TO UPGRADE. THEY WANT TO GIVE US MONEY. THE ROBOT WON'T LET THEM."),
        ute("I have never been in this room before. I heard the word money.", 7),
        rye(
          "Fresh paper on the desk. Stale news in his mouth. I know the type. I read them on the bus.",
          8,
        ),
      ],
      solved: [
        priya("it reads the file once at the start. like people with the manual"),
        rye("The robot's innocent. He just hadn't heard. Nobody ever tells the robot.", 5),
        ute(
          "The upgrade is through: €129,999.00 per year. I am going to sit down in this nice room.",
          5,
        ),
      ],
      props: [
        {
          id: "old-newspaper",
          kind: "thing",
          place: "operator",
          where: "in the robot's left hand",
          text: "THE DAILY CRUMB\nyesterday's edition\nCERTIFICATES: ALL FINE",
          inspect: "Today's edition lies on the table in front of the robot, unread, still folded.",
        },
        {
          id: "robot-sign",
          kind: "sign",
          place: "operator",
          where: "around the robot's neck",
          text: "I AM ONLY TOLD THINGS\nWHEN I GET UP",
        },
      ],
    },
    {
      id: "no-entry",
      title: "No Entry, Not Even for Mail",
      place: "platform",
      alert: "WARNING mailer: 0 of 1 ready, ImagePullBackOff",
      waitsFor: "registry login with imagePullSecrets, 401 for an expired password",
      fault: [
        {
          apply: {
            apiVersion: "v1",
            kind: "Secret",
            metadata: {
              name: "registry-users",
              namespace: "platform",
              annotations: { note: "robot's password changes with the season. B. Latch" },
            },
            type: "Opaque",
            data: { robot: btoa("spring-crust-26") },
          },
        },
        { apply: registryLogin("winter-crumb-25") },
        ...replaceAll(
          mailer,
          { imagePullPolicy: "Always" },
          { imagePullSecrets: [{ name: "registry-login" }] },
        ),
      ],
      symptoms: [{ that: mailer, path: "status.readyReplicas", atMost: 0 }],
      goal: [{ that: mailer, path: "status.readyReplicas", atLeast: 1 }],
      solution: [
        "kubectl get pods -n console -l app=mailer",
        "kubectl describe pods -n console -l app=mailer",
        "kubectl get secret registry-login -n console -o jsonpath='{.data.\\.dockerconfigjson}' | base64 -d | jq .",
        { say: "season" },
        "kubectl delete secret registry-login -n console",
        "kubectl create secret docker-registry registry-login -n console --docker-server=registry.hyperloaf.example --docker-username=robot --docker-password=spring-crust-26",
        "kubectl delete pods -n console -l app=mailer",
      ],
      teaches: ["registry", "secret", "describe"],
      pages: ["date-registry"],
      hints: [
        "The image is there. The guard at the warehouse does not know us any more. Whose badge do we show?",
        "Events say 401. The pod shows the Secret `registry-login`. Read it, then ask Bob what the season is.",
        "Delete `registry-login` and make it again with `kubectl create secret docker-registry`, user `robot`, password `spring-crust-26`. Then delete the pod.",
      ],
      talks: [
        {
          id: "bob-season",
          with: "bob",
          options: [
            {
              id: "season",
              say: "Bob, the robot shows the warehouse a password with ‘winter’ in it. Is it possible that the season has changed?",
              reply: [
                "*sigh* On the 13th of March. In my calendar spring begins then. I like to be early.",
                "`spring-crust-26`. I have now written a password into a chat. I need a moment.",
              ],
              delay: 7,
            },
            {
              id: "make-public",
              say: "Bob, let's just make the registry public.",
              reply: ["*sigh* I have closed the window, so that nobody hears what you are saying."],
            },
          ],
        },
      ],
      chatter: [
        dana("NO MAILS SINCE MIDNIGHT. ‘YOUR TOAST IS READY’ IS NOT ARRIVING. THE TOAST IS."),
        gertrud(
          "Dear young person, I got no mail that my toast was ready. I had to look. Regards, Gertrud",
          8,
        ),
        rye("401. Not ‘no such image’. ‘No such friend’. That one hurts more.", 8),
      ],
      solved: [
        dana("All the mails arrived at once. A customer has received 214 toasts. In writing."),
        bob(
          "*sigh* The next season begins on the 13th of June. I have reminded myself. And you. And Olaf.",
          6,
        ),
      ],
      props: [
        {
          id: "season-calendar",
          kind: "poster",
          place: "security",
          where: "Bob's calendar, the only decoration in the room",
          text: "13 March: spring (password)\n13 June: summer (password)\n13 Sept: autumn (password)\n24 Dec: free, 14:00 to 14:30",
        },
        {
          id: "robot-badge",
          kind: "thing",
          place: "platform",
          where: "at the turnstile of the image warehouse",
          text: "ROBOT\nvalid: winter",
          inspect: "The turnstile shows a red light and a small snowflake with a line through it.",
        },
        {
          id: "spring-postit",
          kind: "postit",
          place: "kitchen",
          where: "on a vase with the only flower in the building",
          text: "Spring at last! 🌼\n-crust-26",
          inspect: "Somebody could not resist. The flower is plastic.",
        },
      ],
    },
    {
      id: "the-ghost",
      title: "The Ghost in the Repository",
      place: "operator",
      alert: "WARNING mailer: ImagePullBackOff. Somebody repaired it. It broke again. Twice",
      waitsFor: "argocd: Application with automated sync and selfHeal, helm parameter image.tag",
      fault: [
        {
          apply: {
            apiVersion: "argoproj.io/v1alpha1",
            kind: "Application",
            metadata: { name: "mailer", namespace: "argocd" },
            spec: {
              project: "default",
              destination: { server: "https://kubernetes.default.svc", namespace: "console" },
              source: {
                repoURL: "https://git.hyperloaf.example/platform/mailer.git",
                path: "chart",
                targetRevision: "main",
                helm: { parameters: [{ name: "image.tag", value: "1.18.0" }] },
              },
              syncPolicy: { automated: { selfHeal: true } },
            },
          },
        },
        ...replaceAll(
          mailer,
          { image: "registry.hyperloaf.example/hyperloaf/mailer:1.18.0" },
          { imagePullSecrets: [{ name: "registry-login" }] },
        ),
      ],
      symptoms: [
        { that: mailer, path: "status.readyReplicas", atMost: 0 },
        { that: mailer, path: "spec.template.spec.containers[0].image", matches: ":1\\.18\\.0$" },
      ],
      goal: [
        { that: mailer, path: "status.readyReplicas", atLeast: 1 },
        { that: mailer, path: "spec.template.spec.containers[0].image", matches: ":1\\.19\\.7$" },
        // What the ghost believes, or else it comes back.
        {
          run: "kubectl get application mailer -n argocd -o json || echo exorcised",
          prints: "1.19.7",
        },
      ],
      solution: [
        "kubectl describe pods -n console -l app=mailer",
        "kubectl set image deployment/mailer mailer=registry.hyperloaf.example/hyperloaf/mailer:1.19.7 -n console",
        "sleep 60",
        "kubectl get deployment mailer -n console -o wide",
        { say: "conductor" },
        "argocd app list",
        "argocd app get mailer",
        "argocd app set mailer -p image.tag=1.19.7",
        "argocd app sync mailer",
        { wait: 60 },
      ],
      alternatives: [
        [
          { say: "conductor" },
          {
            type: "kubectl edit application mailer -n argocd",
            replace: [["value: 1.18.0", "value: 1.19.7"]],
          },
          { wait: 120 },
        ],
      ],
      teaches: ["argocd", "set-image", "registry"],
      pages: ["date-ghost"],
      hints: [
        "You repair it, and a minute later it is broken in the same way. Not similar. The same. Somebody is very loyal to a mistake.",
        "Argo CD compares the cluster with what is written down, and corrects the cluster. `argocd app get mailer`.",
        "The tag 1.18.0 is no longer in the registry. Write the new one where the ghost reads it: `argocd app set mailer -p image.tag=1.19.7`.",
      ],
      access: [{ role: "conductor", namespace: "argocd" }],
      talks: [
        {
          id: "marvin-conductor",
          with: "marvin",
          options: [
            {
              id: "conductor",
              say: "Marvin, who puts the old mailer back every time I repair it?",
              reply: [
                "Oh! That's Argo! It's self-healing! It heals the cluster from you! 🚀",
                "I'm allowed to give you the baton for `argocd`! It's my only permission! I've been saving it!",
              ],
              delay: 5,
              grants: [{ role: "conductor", namespace: "argocd" }],
            },
            {
              id: "fast-fingers",
              say: "Marvin, I'll just repair it faster than it can break it.",
              reply: [
                "I tried that! For a whole afternoon! It got faster too! We were sort of friends at the end!",
              ],
            },
          ],
        },
      ],
      chatter: [
        rye("I put my hat on the table. I turn around. The hat is back on my head. It's a ghost."),
        priya("it's not a ghost. who does it think it's helping? slide 9, gotta go", 7),
        dana("THE MAILER WORKED FOR FORTY SECONDS. IT SENT ONE MAIL. IT SAID ‘HELP’.", 8),
      ],
      solved: [
        priya("ok it is a ghost. it haunts git. talk to git and it's lovely"),
        rye("I WAS RIGHT. Write that down. Olaf! Write it in the book!", 4),
        olaf("03:33. Gentleman with a hat was right. 03:34. I checked. It is in the book.", 5),
      ],
      props: [
        {
          id: "ghost-sheet",
          kind: "thing",
          place: "operator",
          where: "over the Argo CD console",
          text: "DESIRED STATE",
          inspect:
            "A white sheet with two holes cut in it. Whenever you pull it off, it is back when you turn around.",
        },
        {
          id: "tag-retention",
          kind: "letter",
          place: "platform",
          where: "at the image warehouse, beside a full skip",
          text: "Images older than 90 days are thrown away. If you miss one, you did not need it.\n(You will miss one.)",
        },
        {
          id: "fix-tally",
          kind: "whiteboard",
          place: "operator",
          where: "beside the Argo CD console, in Marvin's handwriting",
          text: "TIMES REPAIRED\nme:   |||| |||| ||||\nit:   |||| |||| |||| |",
        },
      ],
    },
    {
      id: "no-shell",
      title: "E42",
      place: "customers",
      alert: "CRITICAL orbit: earth-link 0 of 1 ready. Log: E42",
      fault: [
        { apply: ca("earth-ca", "2026-03-13T00:00:00Z") },
        { apply: ca("earth-ca-2026", "2027-03-13T00:00:00Z") },
        {
          apply: {
            apiVersion: "apps/v1",
            kind: "Deployment",
            metadata: {
              name: "earth-link",
              namespace: "loaf-orbit",
              labels: { app: "earth-link", owner: "kevin" },
              annotations: {
                note: "image has no shell, saves 4 mb of rocket fuel. if it says E42 ask it on localhost:6060. - w.",
              },
            },
            spec: {
              replicas: 1,
              selector: { matchLabels: { app: "earth-link" } },
              template: {
                metadata: { labels: { app: "earth-link" } },
                spec: {
                  containers: [
                    {
                      name: "link",
                      image: "docker.io/kevinweck/earth-link:1.0.0",
                      ports: [{ containerPort: 8080 }],
                      readinessProbe: {
                        httpGet: { path: "/ready", port: 8080 },
                        periodSeconds: 5,
                      },
                      volumeMounts: [{ name: "ca", mountPath: "/etc/earth" }],
                    },
                  ],
                  volumes: [{ name: "ca", configMap: { name: "earth-ca" } }],
                },
              },
            },
          },
        },
      ],
      settle: 40,
      symptoms: [
        { that: link, path: "status.readyReplicas", atMost: 0 },
        { log: link, matches: "E42" },
      ],
      goal: [{ that: link, path: "status.readyReplicas", atLeast: 1 }],
      solution: [
        "kubectl get pods -n loaf-orbit -l app=earth-link",
        "kubectl logs -n loaf-orbit deployment/earth-link --tail=5",
        "kubectl describe deployment earth-link -n loaf-orbit",
        { say: "commander" },
        "kubectl debug -n loaf-orbit $(kubectl get pods -n loaf-orbit -l app=earth-link -o name) --image=busybox --target=link --attach -- wget -qO- http://localhost:6060/",
        "kubectl get configmaps -n loaf-orbit",
        {
          type: "kubectl edit deployment earth-link -n loaf-orbit",
          replace: [["name: earth-ca\n", "name: earth-ca-2026\n"]],
        },
      ],
      alternatives: [
        [
          { say: "commander" },
          `kubectl patch deployment earth-link -n loaf-orbit -p '{"spec":{"template":{"spec":{"volumes":[{"name":"ca","configMap":{"name":"earth-ca-2026"}}]}}}}'`,
        ],
      ],
      teaches: ["debug", "exec", "configmap"],
      pages: ["date-no-shell"],
      hints: [
        "It says E42 and nothing else, and it has no shell for you to stand in. Then bring your own room and put it next door.",
        "`kubectl debug` adds a container to a running pod. From there `localhost` is the pod's own. Its author left a note about port 6060.",
        "It asks for a newer CA: in `kubectl edit deployment earth-link -n loaf-orbit`, let the volume `ca` use `earth-ca-2026`.",
      ],
      access: [
        { role: "edit", namespace: "loaf-orbit" },
        { role: "boarding-party", namespace: "loaf-orbit" },
      ],
      talks: [
        {
          id: "dana-orbit",
          with: "dana",
          options: [
            {
              id: "commander",
              say: "Dana, please ask Orbit whether I may come aboard. I have to look into a box without a door.",
              reply: [
                "I HAVE ASKED. THE ANSWER TAKES 600 MILLISECONDS. IT FEELS LONGER.",
                "The commander says: permission granted. And: do not open the window.",
              ],
              delay: 6,
              grants: [
                { role: "edit", namespace: "loaf-orbit" },
                { role: "boarding-party", namespace: "loaf-orbit" },
              ],
            },
            {
              id: "restart-station",
              say: "Dana, ask them to switch the station off and on again.",
              reply: ["I DID NOT ASK THEM THAT. I AM SAVING IT FOR THE CHRISTMAS PARTY."],
            },
          ],
        },
      ],
      chatter: [
        dana("ORBIT CAN'T REACH US. THEY CAN SEE US, THOUGH. THEY SAY THE LIGHTS ARE ON."),
        botty("E42 means error 42! I found 0 articles! That's my best result today! 👍 / 👍", 7),
        rye(
          "A locked room. No door, no window, one voice inside, and it only says ‘E42’. Beautiful.",
          8,
        ),
      ],
      solved: [
        dana("ORBIT IS BACK. Orbit is back. They made toast. It is floating. They are chasing it."),
        kevin("# no shell in here. sorry. bring your own. - w.", 5),
        priya("he saved 4 mb and cost us five years. fair trade in space, actually?", 5),
      ],
      props: [
        {
          id: "sealed-box",
          kind: "thing",
          place: "customers",
          where: "bolted to the wall of the space suite",
          text: "EARTH LINK\nno user serviceable parts\nno shell",
          inspect: "A smooth metal box without a door. A small lamp blinks: dash, dash, E42.",
        },
        {
          id: "fuel-sum",
          kind: "whiteboard",
          place: "customers",
          where: "in the space suite, in small neat letters",
          text: "shell: 4 MB\nper MB to orbit: €38\nsaved: €152 (!!)\ncost of E42: see Ute",
        },
        {
          id: "orbit-window",
          kind: "sign",
          place: "customers",
          where: "under the round window of the space suite",
          text: "DO NOT OPEN\nTHE WINDOW\n(this means you, Marvin)",
        },
      ],
    },
  ],
  ending: [
    dana("Nobody calls us dangerous any more. One customer is disappointed."),
    olaf(
      "I have opened Mr Weck's post. I should not have. There are 412 letters. They all say the same.",
      6,
    ),
    rye("So somebody warned us. Every day, on time. And we'd closed the letter box.", 6),
    bob("*sigh* The reminders now go to four people. And to me. And to the printer.", 6),
    marvin(
      "There's one certificate in the house that ISN'T expired! It's on the toastmaster! Until 2099!",
      6,
    ),
    kevin("# this one never wakes anybody. you have enough of the others. - w.", 6),
    rye(
      "My licence came through. Valid for ninety days. I've asked the kid to remind me. God help us.",
      6,
    ),
  ],
  postmortem: {
    cause:
      "Everything was made on the same December evening, valid for ninety days, and the reminders went to somebody who had left. The machine that would have renewed it all was off, as a test.",
    impact:
      "Every lock in the house, for one night. 214 mails about toast. One very small basket of bread.",
    luck: "The night porter does not throw away other people's post.",
    actions: [
      "An alert 21 days before a certificate ends, to a team and not to a person",
      "Switch things off to see who needs them, but be there to listen",
      "Restart what reads its certificate only once, or teach it to look again",
      "Make next year's certificates on different days",
    ],
  },
  props: [
    {
      id: "milk",
      kind: "food",
      place: "kitchen",
      where: "in the fridge, front row",
      text: "MILK\nuse before 13 March",
      inspect: 'A tick beside the date, a tooth mark in the carton, and a post-it: "confirmed! 🚀"',
    },
    {
      id: "rye-licence",
      kind: "letter",
      place: "warroom",
      where: "pinned to the board, upside down",
      text: "LICENCE\nR. Rye, Root Cause Analyst\nlokal and regional\nvalid until 13 March",
      inspect: 'He has crossed out "until" and written "since".',
    },
    {
      id: "toastmaster-certificate",
      kind: "letter",
      place: "legacy",
      where: "behind glass on the side of the toastmaster-2000",
      text: "CN=toastmaster-2000\nIssuer: kevin\nNot After: 31 Dec 2099",
      inspect: "The glass is clean. It is the only clean thing in this room. Somebody polishes it.",
    },
    {
      id: "spare-candle",
      kind: "thing",
      place: "warroom",
      where: "a box on the table",
      text: "CANDLES, 48 pcs\n(for certificates)",
      inspect: "There are 44 left. Last year must have been hard as well.",
    },
  ],
};
