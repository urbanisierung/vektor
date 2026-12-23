/** Small things that all three incidents use. */
import type { App, Container, Manifest } from "@vektor/cluster";
import type { Character } from "../../format";

/** Images of our own `apps`: the registry knows those only by their short name. */
export const hub = (name: string, tag: string): string => `hyperloaf/${name}:${tag}`;

export const own = (name: string, tag: string): string =>
  `registry.hyperloaf.example/hyperloaf/${name}:${tag}`;

/** "2026-03-13 08:00:05", as many small programs write it. */
export const time = (c: Container): string =>
  new Date(Date.UTC(2026, 2, 13, 8) + c.now * 1000).toISOString().slice(0, 19).replace("T", " ");

export const text = (stdout: string, code = 0) =>
  code === 0 ? { code, stdout, stderr: "" } : { code, stdout: "", stderr: stdout };

/** A Deployment of one small container. */
export function deployment(
  namespace: string,
  name: string,
  container: object,
  {
    replicas = 1,
    pod = {},
    annotations = {},
  }: { replicas?: number; pod?: object; annotations?: Record<string, string> } = {},
): Manifest {
  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: { name, namespace, labels: { app: name }, annotations },
    spec: {
      replicas,
      selector: { matchLabels: { app: name } },
      template: {
        metadata: { labels: { app: name } },
        spec: { ...pod, containers: [{ name, ...container }] },
      },
    },
  };
}

/** Which tags the registry has: an `App` of ours says it as the cluster's own do. */
export type TaggedApp = App & { tags: readonly string[] };

export const PEOPLE: readonly Character[] = [
  {
    id: "helga",
    name: "Helga Brandt",
    title: "People & Crumbs (HR)",
    voice:
      "Warm, organised, unshakeable. Treats every catastrophe as a part of onboarding. Signs with a small useful fact about the building. “Lovely! Then that is point four ticked. The fire door sticks, push with the hip. 🌷”",
    status: "🌷 my door is open (it does not close)",
  },
  {
    id: "quill",
    name: "E. Quill",
    title: "Inspector",
    voice:
      "Speaks only in questions and findings, numbered, without any expression. Is offered coffee and declines in writing. “Question 14. This cable. Who is responsible for it? You may take your time.”",
    status: "📋 inspecting",
  },
];
