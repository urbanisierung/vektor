/**
 * Console 5.13, "Dark Toast", and the pipeline that brings it. The pipeline breaks things itself, with the
 * rights of its service account, so its log and the objects tell the truth.
 */
import type { App, Container, Manifest, Ref } from "@vektor/cluster";
import { failed, go, java, said, type Tagged, usual } from "./lib";

const REGISTRY = "registry.hyperloaf.example/hyperloaf";
const [oldBackend, oldFrontend] = [
  usual("hyperloaf/console-backend"),
  usual("hyperloaf/console-frontend"),
];

const isDark = (c: Container): boolean => c.tag.startsWith("5.13");
const shades = (c: Container): number => Number(c.env["TOAST_SHADES"] ?? 16) || 16;
/** Seconds to render all shades of toast before the first request. */
const warmUp = (c: Container): number => Math.ceil(shades(c) / 90);

const darkBackend: Tagged = {
  ...oldBackend,
  tags: [...(oldBackend.tags ?? []), "5.13.0"],
  start(c) {
    oldBackend.start?.(c);
    if (isDark(c))
      java(
        c,
        "INFO",
        "e.h.console.theme.ShadeRenderer",
        `Rendering ${shades(c)} shades of toast before accepting requests (TOAST_SHADES)`,
      );
  },
  tick(c) {
    if (!isDark(c)) {
      oldBackend.tick?.(c);
      return;
    }
    const all = shades(c);
    const share = Math.min(1, c.age / warmUp(c));
    const memory = all * 0.03 * share;
    if (share < 1) {
      c.use(700, 110 + memory);
      if (c.age % 5 === 0)
        java(
          c,
          "INFO",
          "e.h.console.theme.ShadeRenderer",
          `${Math.round(all * share)} of ${all} shades rendered, about ${warmUp(c) - c.age} s left, heap ${Math.round(110 + memory)} MB`,
        );
      return;
    }
    oldBackend.tick?.(c);
    c.use(35, 120 + memory);
  },
  serve(c, port, message) {
    const reply = oldBackend.serve?.(c, port, message) ?? null;
    if (!isDark(c) || !reply || reply.error !== undefined || reply.status !== 200) return reply;
    if (!message.path?.startsWith("/api/theme")) return reply;
    const wanted = c.env["TOAST_THEME"] ?? "light";
    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ theme: wanted, shades: shades(c) }),
    };
  },
};

const darkFrontend: Tagged = {
  ...oldFrontend,
  tags: [...(oldFrontend.tags ?? []), "5.13.0", "5.13.1"],
  serve(c, port, message) {
    const reply = oldFrontend.serve?.(c, port, message) ?? null;
    if (c.tag !== "5.13.1" || !reply || reply.error !== undefined) return reply;
    return { ...reply, body: reply.body.replace("<html ", '<html class="dark" ') };
  },
};

const BACKEND = "console/deployment/console-backend";
const FRONTEND = "console/deployment/console-frontend";
/** With the letter. */
const TYPO = `${REGISTRY}/console-frontend:5.13.O`;

interface Box {
  image: string;
  env?: { name: string }[];
  resources?: object;
}

/** Changes the first container of a Deployment and leaves everything else as people have made it. */
function change(c: Container, ref: Ref, to: (box: Box) => object, spec: object = {}): void {
  const found = c.api.get(ref) as Manifest;
  const [first, ...others] = found["spec"].template.spec.containers as Box[];
  c.api.patch(ref, {
    spec: {
      ...spec,
      template: {
        metadata: { annotations: { "release-train/departed": `${c.now}` } },
        spec: { containers: [{ ...first!, ...to(first!) }, ...others] },
      },
    },
  });
}

const fromConfig = (key: string): object => ({
  name: key,
  valueFrom: { configMapKeyRef: { name: "console-config", key } },
});

const STEPS: readonly { title: string; run(c: Container): void }[] = [
  {
    title: "frontend: one tiny change",
    run: (c) => change(c, FRONTEND, () => ({ image: TYPO })),
  },
  {
    title: "backend: dark toast. new settings: TOAST_SHADES (added), TOAST_THEME (todo)",
    run(c) {
      c.api.patch("console/configmap/console-config", { data: { TOAST_SHADES: "16" } });
      change(c, BACKEND, (box) => ({
        image: `${REGISTRY}/console-backend:5.13.0`,
        env: [...(box.env ?? []), fromConfig("TOAST_THEME"), fromConfig("TOAST_SHADES")],
      }));
    },
  },
  {
    title: "security: DB_PASSWORD=$(echo butter-side-up | base64), all pods at once, it is cleaner",
    run(c) {
      c.api.patch("console/secret/console-secrets", {
        data: { DB_PASSWORD: btoa("butter-side-up\n") },
      });
      change(c, BACKEND, () => ({}), { strategy: { type: "Recreate", rollingUpdate: null } });
    },
  },
  {
    title: "quality: TOAST_SHADES 16 -> 4096, as promised to the customer",
    run(c) {
      c.api.patch("console/configmap/console-config", { data: { TOAST_SHADES: "4096" } });
      change(c, BACKEND, () => ({}));
    },
  },
  {
    title: "finance: rightsizing, memory of the backend to 128Mi. saves 3.80 EUR per month",
    run: (c) =>
      change(c, BACKEND, () => ({
        resources: { requests: { cpu: "100m", memory: "128Mi" }, limits: { memory: "128Mi" } },
      })),
  },
  {
    title: "frontend: 5.13.1, dark at last. paused first, to be safe",
    run(c) {
      c.api.patch(FRONTEND, { spec: { paused: true } });
      change(c, FRONTEND, () => ({ image: `${REGISTRY}/console-frontend:5.13.1` }));
    },
  },
  {
    title: "workers: for d in billing-worker mailer; do set image $d *=console-backend:5.13.0",
    run(c) {
      for (const name of ["billing-worker", "mailer"])
        change(c, `console/deployment/${name}`, () => ({
          image: `${REGISTRY}/console-backend:5.13.0`,
        }));
    },
  },
  {
    title: "all steps green! starting again from step 1, to be sure",
    run: (c) => c.api.patch("argocd/configmap/release-train", { data: { repeat: "true" } }),
  },
];

const releaseTrain: Tagged = {
  image: "hyperloaf/release-train",
  tags: ["2.1.0"],
  start: (c) =>
    go(c, "INFO", "release train ready", {
      release: "console 5.13 (Dark Toast)",
      driver: "marvin",
      approved_by: "kevin",
      review: "LGTM. automatic approval, i no longer work here. LGTM. - w.",
    }),
  tick(c) {
    c.use(5, 30);
    if (c.age % 20 !== 5 || c.file("/etc/train/repeat")?.trim() !== "true") return;
    go(c, "INFO", "departing", { step: `1/${STEPS.length}`, title: STEPS[0]!.title });
    const now = c.api.get(FRONTEND);
    if (now?.["spec"].template.spec.containers[0].image !== TYPO) STEPS[0]!.run(c);
  },
  programs: {
    train(c, [verb, number]) {
      const step = STEPS[Number(number) - 1];
      if (verb !== "step" || !step) return failed("usage: train step 1..8\n");
      go(c, "INFO", "departing", { step: `${number}/${STEPS.length}`, title: step.title });
      step.run(c);
      return said("departed\n");
    },
  },
};

export const FRIDAY_APPS: readonly App[] = [darkBackend, darkFrontend, releaseTrain];
