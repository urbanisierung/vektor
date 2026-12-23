/** What the monitoring and the single sign-on need: rights, rules, configuration. */
import type { Manifest } from "../api";
import { Space } from "./build";

const RULES = `groups:
- name: kubernetes-apps
  rules:
  - alert: KubePodCrashLooping
    expr: max_over_time(kube_pod_container_status_waiting_reason{reason="CrashLoopBackOff", job="kube-state-metrics"}[5m]) >= 1
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: Pod is crash looping.
      description: 'Pod {{ $labels.namespace }}/{{ $labels.pod }} ({{ $labels.container }}) is in waiting state (reason: "CrashLoopBackOff").'
  - alert: KubePodNotReady
    expr: sum by (namespace, pod) (kube_pod_status_phase{job="kube-state-metrics", phase=~"Pending|Unknown"}) > 0
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: Pod has been in a non-ready state for more than 15 minutes.
      description: 'Pod {{ $labels.namespace }}/{{ $labels.pod }} has been in a non-ready state for longer than 5 minutes.'
  - alert: KubeDeploymentReplicasMismatch
    expr: kube_deployment_spec_replicas{job="kube-state-metrics"} > kube_deployment_status_replicas_available{job="kube-state-metrics"}
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: Deployment has not matched the expected number of replicas.
      description: 'Deployment {{ $labels.namespace }}/{{ $labels.deployment }} has not matched the expected number of replicas for longer than 5 minutes.'
- name: kubernetes-resources
  rules:
  - alert: KubeNodeNotReady
    expr: kube_node_status_condition{job="kube-state-metrics", condition="Ready", status="true"} == 0
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: Node is not ready.
      description: '{{ $labels.node }} has been unready for more than 2 minutes.'
- name: kubernetes-storage
  rules:
  - alert: KubePersistentVolumeFillingUp
    expr: kubelet_volume_stats_available_bytes{job="kubelet"} / kubelet_volume_stats_capacity_bytes{job="kubelet"} < 0.03
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: PersistentVolume is filling up.
      description: 'The PersistentVolume claimed by {{ $labels.persistentvolumeclaim }} in Namespace {{ $labels.namespace }} is only {{ $value | humanizePercentage }} free.'
- name: general
  rules:
  - alert: TargetDown
    expr: 100 * (count by (job, namespace, service) (up == 0) / count by (job, namespace, service) (up)) > 10
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: One or more targets are unreachable.
      description: '{{ $value }}% of the {{ $labels.job }}/{{ $labels.service }} targets in {{ $labels.namespace }} namespace are down.'
  - alert: Watchdog
    expr: vector(1)
    labels:
      severity: none
    annotations:
      summary: An alert that should always be firing to certify that Alertmanager is working properly.
      description: This is an alert meant to ensure that the entire alerting pipeline is functional.
- name: hyperloaf
  rules:
  - alert: CertificateExpiry
    expr: probe_ssl_earliest_cert_expiry{job="blackbox"} - time() < 86400 * 14
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: Certificate expires soon.
      description: 'The certificate of {{ $labels.instance }} expires in less than 14 days.'
  - alert: QueueGrowing
    expr: rabbitmq_queue_messages{job="rabbitmq"} > 100
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: A queue is not being worked off.
      description: 'Queue {{ $labels.queue }} holds {{ $value }} messages.'
`;

const PROMETHEUS = `global:
  scrape_interval: 15s
  evaluation_interval: 30s
rule_files:
- /etc/prometheus/rules/*.yaml
alerting:
  alertmanagers:
  - static_configs:
    - targets:
      - alertmanager:9093
`;

const ALERTMANAGER = `global:
  resolve_timeout: 5m
route:
  receiver: pager
  group_by: [namespace, alertname]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 12h
  routes:
  - receiver: "null"
    matchers:
    - alertname = Watchdog
receivers:
- name: pager
  webhook_configs:
  - url: http://pager.monitoring.svc:8080/alerts
- name: "null"
`;

const API = "rbac.authorization.k8s.io";

const monitoring = new Space("monitoring")
  .config("prometheus-config", { "prometheus.yml": PROMETHEUS })
  .config("prometheus-rules", { "rules.yaml": RULES })
  .config("alertmanager-config", { "alertmanager.yml": ALERTMANAGER })
  .account("prometheus")
  .deployment("kube-state-metrics", {
    image: "registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.18.0",
    port: 8080,
  });

// It takes hardly any room away from anybody.
const ksm = monitoring.manifests.find((m) => m.kind === "Deployment")!;
ksm["spec"].template.spec.containers[0].resources = {
  requests: { cpu: "10m", memory: "32Mi" },
  limits: { memory: "256Mi" },
};

const platform = new Space("platform").secret("sso-clients", { console: "toast-me-tender" });

/** Without their namespaces, which the baseline has. */
export const OBSERVING: readonly Manifest[] = [
  ...monitoring.manifests.slice(1),
  ...platform.manifests.slice(1),
  {
    apiVersion: `${API}/v1`,
    kind: "ClusterRole",
    metadata: { name: "prometheus" },
    rules: [
      {
        apiGroups: ["", "apps", "networking.k8s.io"],
        resources: [
          "nodes",
          "pods",
          "services",
          "endpoints",
          "persistentvolumeclaims",
          "deployments",
          "statefulsets",
          "daemonsets",
          "ingresses",
        ],
        verbs: ["get", "list", "watch"],
      },
    ],
  },
  {
    apiVersion: `${API}/v1`,
    kind: "ClusterRoleBinding",
    metadata: { name: "prometheus" },
    roleRef: { apiGroup: API, kind: "ClusterRole", name: "prometheus" },
    subjects: [{ kind: "ServiceAccount", name: "prometheus", namespace: "monitoring" }],
  },
];
