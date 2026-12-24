# cluster: the simulated Kubernetes

Owns `packages/cluster` (without `shell/`) and `packages/kubectl`. The original kubectl is the judge: compare
its output with what a real 1.38 cluster gives (documentation, your knowledge), word for word where people read it.

- **C1, first, small merges:** HPA with metrics-server and `kubectl top`; PVC expansion, full disks (`disk` with a
  size; postgres and rabbitmq stop writing), StorageClass errors; Job and CronJob completely (`create job --from`);
  drain, cordon, taints with NoExecute, PDB, ResourceQuota, LimitRange, PriorityClass with preemption; Secrets and
  ConfigMaps as files that update late; ServiceAccount tokens; Warning headers of kubectl.
- **C2:** CRD schema validation, status and printer columns; finalizers, stuck namespaces; validating and mutating
  webhooks whose Service can be down; conversion of `Loaf`; server-side apply with field managers;
  `explain` with fields (cut the published OpenAPI down to what the kinds need, below 300 KB gzip, loaded lazily);
  `port-forward`, `attach`, `run -it`, `debug` (ephemeral containers), `cp`, `diff` through kubectl's host.
- **C3, apps with behaviour:** cert-manager (Certificate, Issuer, CertificateRequest, renewal, expiry; TLS checks by
  ingress and clients), external-secrets with vault (seal, unseal, policies, leases), registry (missing tags, full
  disk, pull secrets), argocd (Application, sync, self-heal that undoes manual changes: a good joke), prometheus
  with rules on the cluster's state and alertmanager, grafana, loki, sso.
- **C4, control plane:** etcd, kube-apiserver, scheduler and controller-manager as static pods on control-1; what
  stops when one is down (a dead scheduler leaves Pending, a dead controller-manager repairs nothing, a dead API
  server refuses the connection); etcd snapshot and restore; kubelet stopped on a node gives NotReady and eviction.
- Everywhere: honest log lines in the style of each program, events with counts, a node that dies.

Search the packs for `waitsFor` at every merge. Each controller and app has its file and its test through kubectl.
Keep a simulated second below 2 ms with 150 pods. `kubectl` gets smaller if you can (`wasm-opt`, unused parts), never less true.
