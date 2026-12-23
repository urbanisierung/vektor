/** The CustomResourceDefinition of Loaf: what `kubectl explain loaf` reads out. */
import type { Manifest } from "../api";

const text = (description: string, more: object = {}): object => ({
  type: "string",
  description,
  ...more,
});

const engines = (description: string): object => ({
  type: "integer",
  minimum: 1,
  maximum: 9,
  description,
});

const status = {
  type: "object",
  description: "What the loaf-operator has seen. Written by it, through the status subresource.",
  properties: {
    ready: text('Toast engines that are ready, of those ordered: "2/3".'),
    conditions: {
      type: "array",
      description: "Ready is True when every engine of the order is ready.",
      items: {
        type: "object",
        required: ["type", "status"],
        properties: {
          type: text("Type of the condition."),
          status: text("True, False or Unknown.", { enum: ["True", "False", "Unknown"] }),
          reason: text("A word for why."),
          message: text("A sentence for why."),
          lastTransitionTime: text("Since when.", { format: "date-time" }),
        },
      },
    },
  },
};

/** `count`: what the number of engines is called in this version. */
const schema = (count: "engines" | "slices"): object => ({
  openAPIV3Schema: {
    type: "object",
    description: "A Loaf is the order of one customer: a toast cluster in a namespace of its name.",
    properties: {
      spec: {
        type: "object",
        description: "What the customer has ordered.",
        required: ["plan"],
        properties: {
          plan: text("What the customer pays for. It limits the number of toast engines.", {
            enum: ["crumb", "baguette", "sourdough", "baguette-royale"],
          }),
          [count]: {
            ...engines(
              count === "engines"
                ? "Number of toast engines."
                : "Number of toast engines, under the name that marketing gave them in 2024.",
            ),
            default: 1,
          },
          version: text("Version of the toast engine, three numbers.", {
            pattern: "^\\d+\\.\\d+\\.\\d+$",
          }),
        },
      },
      status,
    },
  },
});

const columns = (count: "engines" | "slices"): object[] => [
  { name: "Plan", type: "string", jsonPath: ".spec.plan" },
  { name: count === "engines" ? "Engines" : "Slices", type: "integer", jsonPath: `.spec.${count}` },
  { name: "Version", type: "string", jsonPath: ".spec.version" },
  { name: "Ready", type: "string", jsonPath: ".status.ready" },
  { name: "Age", type: "date", jsonPath: ".metadata.creationTimestamp" },
];

export function loafDefinition(domain: string, ca: string): Manifest {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: `loaves.${domain}` },
    spec: {
      group: domain,
      scope: "Cluster",
      names: { plural: "loaves", singular: "loaf", kind: "Loaf", shortNames: ["lf"] },
      conversion: {
        strategy: "Webhook",
        webhook: {
          conversionReviewVersions: ["v1"],
          clientConfig: {
            service: {
              name: "loaf-operator",
              namespace: "loaf-system",
              port: 9443,
              path: "/convert",
            },
            caBundle: btoa(ca),
          },
        },
      },
      versions: [
        {
          name: "v1",
          served: true,
          storage: true,
          schema: schema("engines"),
          subresources: { status: {} },
          additionalPrinterColumns: columns("engines"),
        },
        {
          name: "v1beta1",
          served: true,
          storage: false,
          deprecated: true,
          schema: schema("slices"),
          subresources: { status: {} },
          additionalPrinterColumns: columns("slices"),
        },
      ],
    },
  };
}
