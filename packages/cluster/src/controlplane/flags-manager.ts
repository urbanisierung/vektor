/** The flags of kube-controller-manager 1.38: group, name, type, and the first sentence of the description. */
export const MANAGER = `\
# Debugging flags
contention-profiling||Enable block profiling, if profiling is enabled
profiling||Enable profiling via web interface host:port/debug/pprof/ (default true)
# Leader-migration flags
enable-leader-migration||Whether to enable controller leader migration.
leader-migration-config|string|Path to the config file for controller leader migration, or empty to use the value that reflects default configuration of the controller manager.
# Generic flags
allocate-node-cidrs||Should CIDRs for Pods be allocated and set on the cloud provider.
cidr-allocator-type|string|Type of CIDR allocator to use (default "RangeAllocator")
cloud-config|string|The path to the cloud provider configuration file.
cloud-provider|string|The provider for cloud services.
cluster-cidr|string|CIDR Range for Pods in cluster.
cluster-name|string|The instance prefix for the cluster. (default "kubernetes")
configure-cloud-routes||Should CIDRs allocated by allocate-node-cidrs be configured on the cloud provider. (default true)
controller-shutdown-timeout|duration|Time to wait for the controllers to shut down before terminating the executable (default 10s)
controller-start-interval|duration|Interval between starting controller managers.
controllers|strings|A list of controllers to enable.
emulated-version|strings|The versions different components emulate their capabilities (APIs, features, ...) of.
external-cloud-volume-plugin|string|The plugin to use when cloud provider is set to external.
feature-gates|colonSeparatedMultimapStringString|Comma-separated list of component:key=value pairs that describe feature gates for alpha/experimental features of different components.
kube-api-burst|int32|Burst to use while talking with kubernetes apiserver. (default 30)
kube-api-content-type|string|Content type of requests sent to apiserver. (default "application/vnd.kubernetes.protobuf")
kube-api-qps|float32|QPS to use while talking with kubernetes apiserver. (default 20)
leader-elect||Start a leader election client and gain leadership before executing the main loop. (default true)
leader-elect-lease-duration|duration|The duration that non-leader candidates will wait after observing a leadership renewal until attempting to acquire leadership of a led but unrenewed leader slot. (default 15s)
leader-elect-recovery-deadline|duration|The maximum duration that an acting leader will keep trying to renew its leadership lease after the renew deadline (--leader-elect-renew-deadline) has expired without a successful renewal, before giving up and exiting.
leader-elect-renew-deadline|duration|The interval between attempts by the acting master to renew a leadership slot before it stops leading. (default 10s)
leader-elect-resource-lock|string|The type of resource object that is used for locking during leader election. (default "leases")
leader-elect-resource-name|string|The name of resource object that is used for locking during leader election. (default "kube-controller-manager")
leader-elect-resource-namespace|string|The namespace of resource object that is used for locking during leader election. (default "kube-system")
leader-elect-retry-period|duration|The duration the clients should wait between attempting acquisition and renewal of a leadership. (default 2s)
min-compatibility-version|strings|The min version of control plane components the server should be compatible with.
min-resync-period|duration|The resync period in reflectors will be random between MinResyncPeriod and 2*MinResyncPeriod. (default 12h0m0s)
route-reconciliation-period|duration|The period for reconciling routes created for Nodes by cloud provider. (default 10s)
use-service-account-credentials||If true, use individual service account credentials for each controller.
# Secure serving flags
bind-address|ip|The IP address on which to listen for the --secure-port port. (default 0.0.0.0)
cert-dir|string|The directory where the TLS certs are located.
disable-http2-serving||If true, HTTP2 serving will be disabled [default=false]
http2-max-streams-per-connection|int|The limit that the server gives to clients for the maximum number of streams in an HTTP/2 connection.
permit-address-sharing||If true, SO_REUSEADDR will be used when binding the port.
permit-port-sharing||If true, SO_REUSEPORT will be used when binding the port, which allows more than one instance to bind on the same address and port.
secure-port|int|The port on which to serve HTTPS with authentication and authorization. (default 10257)
tls-cert-file|string|File containing the default x509 Certificate for HTTPS.
tls-cipher-suites|strings|Comma-separated list of cipher suites for the server.
tls-curve-preferences|int32Slice|Comma-separated list of numeric Go crypto/tls CurveID values, as the allowed key exchange mechanisms for the server. (default [])
tls-min-version|string|Minimum TLS version supported.
tls-private-key-file|string|File containing the default x509 private key matching --tls-cert-file.
tls-sni-cert-key|namedCertKey|A pair of x509 certificate and private key file paths, optionally suffixed with a list of domain patterns which are fully qualified domain names, possibly with prefixed wildcard segments. (default [])
# Authentication flags
authentication-kubeconfig|string|kubeconfig file pointing at the 'core' kubernetes server with enough rights to create tokenreviews.authentication.k8s.io.
authentication-skip-lookup||If false, the authentication-kubeconfig will be used to lookup missing authentication configuration from the cluster.
authentication-token-webhook-cache-ttl|duration|The duration to cache responses from the webhook token authenticator. (default 10s)
authentication-tolerate-lookup-failure||If true, failures to look up missing authentication configuration from the cluster are not considered fatal.
client-ca-file|string|If set, any request presenting a client certificate signed by one of the authorities in the client-ca-file is authenticated with an identity corresponding to the CommonName of the client certificate.
requestheader-allowed-names|strings|List of client certificate common names to allow to provide usernames in headers specified by --requestheader-username-headers.
requestheader-client-ca-file|string|Root certificate bundle to use to verify client certificates on incoming requests before trusting usernames in headers specified by --requestheader-username-headers.
requestheader-extra-headers-prefix|strings|List of request header prefixes to inspect. (default [x-remote-extra-])
requestheader-group-headers|strings|List of request headers to inspect for groups. (default [x-remote-group])
requestheader-uid-headers|strings|List of request headers to inspect for UIDs.
requestheader-username-headers|strings|List of request headers to inspect for usernames. (default [x-remote-user])
# Authorization flags
authorization-always-allow-paths|strings|A list of HTTP paths to skip during authorization, i.e. (default [/healthz,/readyz,/livez])
authorization-kubeconfig|string|kubeconfig file pointing at the 'core' kubernetes server with enough rights to create subjectaccessreviews.authorization.k8s.io.
authorization-webhook-cache-authorized-ttl|duration|The duration to cache 'authorized' responses from the webhook authorizer. (default 10s)
authorization-webhook-cache-unauthorized-ttl|duration|The duration to cache 'unauthorized' responses from the webhook authorizer. (default 10s)
# Persistentvolume-attach-detach-controller flags
attach-detach-reconcile-sync-period|duration|The reconciler sync wait time between volume attach detach. (default 1m0s)
disable-attach-detach-reconcile-sync||Disable volume attach detach reconciler sync.
disable-force-detach-on-timeout||Prevent force detaching volumes based on maximum unmount time and node status.
# Certificatesigningrequest-signing-controller flags
cluster-signing-cert-file|string|Filename containing a PEM-encoded X509 CA certificate used to issue cluster-scoped certificates.
cluster-signing-duration|duration|The max length of duration signed certificates will be given. (default 8760h0m0s)
cluster-signing-key-file|string|Filename containing a PEM-encoded RSA, ECDSA or ML-DSA private key used to sign cluster-scoped certificates.
cluster-signing-kube-apiserver-client-cert-file|string|Filename containing a PEM-encoded X509 CA certificate used to issue certificates for the kubernetes.io/kube-apiserver-client signer.
cluster-signing-kube-apiserver-client-key-file|string|Filename containing a PEM-encoded RSA, ECDSA, or ML-DSA private key used to sign certificates for the kubernetes.io/kube-apiserver-client signer.
cluster-signing-kubelet-client-cert-file|string|Filename containing a PEM-encoded X509 CA certificate used to issue certificates for the kubernetes.io/kube-apiserver-client-kubelet signer.
cluster-signing-kubelet-client-key-file|string|Filename containing a PEM-encoded RSA, ECDSA, or ML-DSA private key used to sign certificates for the kubernetes.io/kube-apiserver-client-kubelet signer.
cluster-signing-kubelet-serving-cert-file|string|Filename containing a PEM-encoded X509 CA certificate used to issue certificates for the kubernetes.io/kubelet-serving signer.
cluster-signing-kubelet-serving-key-file|string|Filename containing a PEM-encoded RSA, ECDSA, or ML-DSA private key used to sign certificates for the kubernetes.io/kubelet-serving signer.
cluster-signing-legacy-unknown-cert-file|string|Filename containing a PEM-encoded X509 CA certificate used to issue certificates for the kubernetes.io/legacy-unknown signer.
cluster-signing-legacy-unknown-key-file|string|Filename containing a PEM-encoded RSA, ECDSA or ML-DSA private key used to sign certificates for the kubernetes.io/legacy-unknown signer.
# Deployment-controller flags
concurrent-deployment-syncs|int32|The number of deployment objects that are allowed to sync concurrently. (default 5)
# Disruption-controller flags
concurrent-disruption-syncs|int32|The number of PDB objects that are allowed to sync concurrently. (default 1)
# Device-taint-eviction-controller flags
concurrent-device-taint-eviction-syncs|int32|The number of operations (evicting pods, updating DeviceTaintRule status) allowed to run concurrently. (default 8)
# Resourceclaim-controller flags
concurrent-resourceclaim-syncs|int32|The number of operations (creating or deleting ResourceClaims) allowed to run concurrently. (default 50)
# Statefulset-controller flags
concurrent-statefulset-syncs|int32|The number of statefulset objects that are allowed to sync concurrently. (default 5)
# Daemonset-controller flags
concurrent-daemonset-syncs|int32|The number of daemonset objects that are allowed to sync concurrently. (default 2)
# Endpoints-controller flags
concurrent-endpoint-syncs|int32|The number of endpoint syncing operations that will be done concurrently. (default 5)
endpoint-updates-batch-period|duration|The length of endpoint updates batching period.
# Endpointslice-controller flags
concurrent-service-endpoint-syncs|int32|The number of service endpoint syncing operations that will be done concurrently. (default 5)
endpointslice-updates-batch-period|duration|The length of endpoint slice updates batching period.
max-endpoints-per-slice|int32|The maximum number of endpoints that will be added to an EndpointSlice. (default 100)
# Endpointslice-mirroring-controller flags
mirroring-concurrent-service-endpoint-syncs|int32|The number of service endpoint syncing operations that will be done concurrently by the endpointslice-mirroring-controller. (default 5)
mirroring-endpointslice-updates-batch-period|duration|The length of EndpointSlice updates batching period for endpointslice-mirroring-controller.
mirroring-max-endpoints-per-subset|int32|The maximum number of endpoints that will be added to an EndpointSlice by the endpointslice-mirroring-controller. (default 1000)
# Ephemeral-volume-controller flags
concurrent-ephemeralvolume-syncs|int32|The number of ephemeral volume syncing operations that will be done concurrently. (default 5)
# Evictionrequest-controller flags
concurrent-eviction-request-syncs|int32|The number of eviction requests that are allowed to sync concurrently. (default 5)
# Garbage-collector-controller flags
concurrent-gc-syncs|int32|The number of garbage collector workers that are allowed to sync concurrently. (default 20)
enable-garbage-collector||Enables the generic garbage collector. (default true)
# Horizontal-pod-autoscaler-controller flags
concurrent-horizontal-pod-autoscaler-syncs|int32|The number of horizontal pod autoscaler objects that are allowed to sync concurrently. (default 5)
horizontal-pod-autoscaler-cpu-initialization-period|duration|The period after pod start when CPU samples might be skipped. (default 5m0s)
horizontal-pod-autoscaler-downscale-stabilization|duration|The period for which autoscaler will look backwards and not scale down below any recommendation it made during that period. (default 5m0s)
horizontal-pod-autoscaler-initial-readiness-delay|duration|The period after pod start during which readiness changes will be treated as initial readiness. (default 30s)
horizontal-pod-autoscaler-sync-period|duration|The period for syncing the number of pods in horizontal pod autoscaler. (default 15s)
horizontal-pod-autoscaler-tolerance|float|The minimum change (from 1.0) in the desired-to-actual metrics ratio for the horizontal pod autoscaler to consider scaling. (default 0.1)
# Imperative-eviction-responder-controller flags
concurrent-imperative-eviction-responder-syncs|int32|The number of eviction object syncing and imperative eviction operations that will be done concurrently. (default 5)
# Job-controller flags
concurrent-job-syncs|int32|The number of job objects that are allowed to sync concurrently. (default 5)
# Cronjob-controller flags
concurrent-cron-job-syncs|int32|The number of cron job objects that are allowed to sync concurrently. (default 5)
# Legacy-serviceaccount-token-cleaner-controller flags
legacy-service-account-token-clean-up-period|duration|The period of time since the last usage of an legacy service account token before it can be deleted. (default 8760h0m0s)
# Namespace-controller flags
concurrent-namespace-syncs|int32|The number of namespace objects that are allowed to sync concurrently. (default 10)
namespace-sync-period|duration|The period for syncing namespace life-cycle updates (default 5m0s)
# Node-ipam-controller flags
node-cidr-mask-size|int32|Mask size for node cidr in cluster.
node-cidr-mask-size-ipv4|int32|Mask size for IPv4 node cidr in dual-stack cluster.
node-cidr-mask-size-ipv6|int32|Mask size for IPv6 node cidr in dual-stack cluster.
service-cluster-ip-range|string|CIDR Range for Services in cluster.
# Node-lifecycle-controller flags
large-cluster-size-threshold|int32|Number of nodes from which node-lifecycle-controller treats the cluster as large for the eviction logic purposes. (default 50)
node-eviction-rate|float32|Number of nodes per second on which pods are deleted in case of node failure when a zone is healthy (see --unhealthy-zone-threshold for definition of healthy/unhealthy). (default 0.1)
node-monitor-grace-period|duration|Amount of time which we allow running Node to be unresponsive before marking it unhealthy. (default 50s)
node-monitor-period|duration|The period for syncing NodeStatus in NodeLifecycleController. (default 5s)
node-startup-grace-period|duration|Amount of time which we allow starting Node to be unresponsive before marking it unhealthy. (default 1m0s)
secondary-node-eviction-rate|float32|Number of nodes per second on which pods are deleted in case of node failure when a zone is unhealthy (see --unhealthy-zone-threshold for definition of healthy/unhealthy). (default 0.01)
unhealthy-zone-threshold|float32|Fraction of Nodes in a zone which needs to be not Ready (minimum 3) for zone to be treated as unhealthy. (default 0.55)
# Persistentvolume-binder-controller flags
enable-dynamic-provisioning||Enable dynamic provisioning for environments that support it. (default true)
enable-hostpath-provisioner||Enable HostPath PV provisioning when running without a cloud provider.
flex-volume-plugin-dir|string|Full path of the directory in which the flex volume plugin should search for additional third party volume plugins. (default "/usr/libexec/kubernetes/kubelet-plugins/volume/exec/")
pv-recycler-increment-timeout-nfs|int32|the increment of time added per Gi to ActiveDeadlineSeconds for an NFS scrubber pod (default 30)
pv-recycler-minimum-timeout-hostpath|int32|The minimum ActiveDeadlineSeconds to use for a HostPath Recycler pod. (default 60)
pv-recycler-minimum-timeout-nfs|int32|The minimum ActiveDeadlineSeconds to use for an NFS Recycler pod (default 300)
pv-recycler-pod-template-filepath-hostpath|string|The file path to a pod definition used as a template for HostPath persistent volume recycling.
pv-recycler-pod-template-filepath-nfs|string|The file path to a pod definition used as a template for NFS persistent volume recycling
pv-recycler-timeout-increment-hostpath|int32|the increment of time added per Gi to ActiveDeadlineSeconds for a HostPath scrubber pod. (default 30)
pvclaimbinder-sync-period|duration|The period for syncing persistent volumes and persistent volume claims (default 15s)
# Pod-garbage-collector-controller flags
terminated-pod-gc-threshold|int32|Number of terminated pods that can exist before the terminated pod garbage collector starts deleting terminated pods. (default 12500)
# Replicaset-controller flags
concurrent-replicaset-syncs|int32|The number of replica sets that are allowed to sync concurrently. (default 5)
# Replicationcontroller-controller flags
concurrent-rc-syncs|int32|The number of replication controllers that are allowed to sync concurrently. (default 5)
# Resourcequota-controller flags
concurrent-resource-quota-syncs|int32|The number of resource quotas that are allowed to sync concurrently. (default 5)
resource-quota-sync-period|duration|The period for syncing quota usage status in the system (default 5m0s)
# Serviceaccount-controller flags
concurrent-serviceaccount-token-syncs|int32|The number of service account token objects that are allowed to sync concurrently. (default 5)
root-ca-file|string|If set, this root certificate authority will be included in service account's token secret.
service-account-private-key-file|string|Enables legacy secret-based tokens when set.
# Service-serving-signer-controller flags
cluster-domain|string|Cluster's DNS domain name. (default "cluster.local")
service-serving-signer-cert|string|Path to the signer cert for the service serving signer.
service-serving-signer-key|string|Path to the signer key for the service serving signer.
service-serving-trust-bundle|string|Path to the trust bundle for the service serving signer.
# Ttl-after-finished-controller flags
concurrent-ttl-after-finished-syncs|int32|The number of ttl-after-finished-controller workers that are allowed to sync concurrently. (default 5)
# Validatingadmissionpolicy-status-controller flags
concurrent-validating-admission-policy-status-syncs|int32|The number of ValidatingAdmissionPolicyStatusController workers that are allowed to sync concurrently. (default 5)
# Metrics flags
allow-metric-labels|stringToString|The map from metric-label to value allow-list of this label. (default [])
allow-metric-labels-manifest|string|The path to the manifest file that contains the allow-list mapping.
disabled-metrics|strings|This flag provides an escape hatch for misbehaving metrics.
show-hidden-metrics-for-version|string|The previous version for which you want to show hidden metrics.
# Logs flags
log-flush-frequency|duration|Maximum number of seconds between log flushes (default 5s)
log-json-info-buffer-size|quantity|[Alpha] In JSON format with split output streams, the info messages can be buffered for a while to increase performance.
log-json-split-stream||[Alpha] In JSON format, write error messages to stderr and info messages to stdout.
log-text-info-buffer-size|quantity|[Alpha] In text format with split output streams, the info messages can be buffered for a while to increase performance.
log-text-split-stream||[Alpha] In text format, write error messages to stderr and info messages to stdout.
logging-format|string|Sets the log format. (default "text")
v|Level|number for the log level verbosity
vmodule|pattern=N,...|comma-separated list of pattern=N settings for file-filtered logging (only works for text log format)
# Misc flags
kubeconfig|string|Path to kubeconfig file with authorization and master location information (the master location can be overridden by the master flag).
master|string|The address of the Kubernetes API server (overrides any value in kubeconfig).
# Global flags
help||help for kube-controller-manager
version|version[=true]|--version, --version=raw prints version information and quits; --version=vX.Y.Z...
`;
