/** The flags of kube-apiserver 1.38 and of etcd 3.7, `name:type`; without a type: true or false. */
export const APISERVER = `\
advertise-address:ip cors-allowed-origins:strings emulated-version:strings
emulation-forward-compatible enable-endpoint-load-metrics external-hostname:string
feature-gates:colonSeparatedMultimapStringString goaway-chance:float livez-grace-period:duration
max-mutating-requests-inflight:int max-requests-inflight:int min-compatibility-version:strings
min-request-timeout:int request-timeout:duration runtime-config-emulation-forward-compatible
shutdown-delay-duration:duration shutdown-send-retry-after
shutdown-watch-termination-grace-period:duration storage-initialization-timeout:duration
strict-transport-security-directives:strings delete-collection-workers:int
enable-garbage-collector encryption-provider-config:string
encryption-provider-config-automatic-reload etcd-cafile:string etcd-certfile:string
etcd-compaction-interval:duration etcd-count-metric-poll-period:duration
etcd-db-metric-poll-interval:duration etcd-healthcheck-timeout:duration etcd-keyfile:string
etcd-prefix:string etcd-readycheck-timeout:duration etcd-servers:strings
etcd-servers-overrides:strings lease-reuse-duration-seconds:int storage-backend:string
storage-compression-config:string storage-media-type:string watch-cache
watch-cache-max-events:int watch-cache-sizes:strings bind-address:ip cert-dir:string
disable-http2-serving http2-max-streams-per-connection:int permit-address-sharing
permit-port-sharing secure-port:int tls-cert-file:string tls-cipher-suites:strings
tls-curve-preferences:int32Slice tls-min-version:string tls-private-key-file:string
tls-sni-cert-key:namedCertKey audit-log-batch-buffer-size:int audit-log-batch-max-size:int
audit-log-batch-max-wait:duration audit-log-batch-throttle-burst:int
audit-log-batch-throttle-enable audit-log-batch-throttle-qps:float32 audit-log-compress
audit-log-format:string audit-log-maxage:int audit-log-maxbackup:int audit-log-maxsize:int
audit-log-mode:string audit-log-path:string audit-log-truncate-enabled
audit-log-truncate-max-batch-size:int audit-log-truncate-max-event-size:int
audit-log-version:string audit-policy-file:string audit-webhook-batch-buffer-size:int
audit-webhook-batch-max-size:int audit-webhook-batch-max-wait:duration
audit-webhook-batch-throttle-burst:int audit-webhook-batch-throttle-enable
audit-webhook-batch-throttle-qps:float32 audit-webhook-config-file:string
audit-webhook-initial-backoff:duration audit-webhook-mode:string audit-webhook-truncate-enabled
audit-webhook-truncate-max-batch-size:int audit-webhook-truncate-max-event-size:int
audit-webhook-version:string contention-profiling debug-socket-path:string
enable-priority-and-fairness profiling anonymous-auth api-audiences:strings
authentication-config:string authentication-token-webhook-cache-ttl:duration
authentication-token-webhook-config-file:string authentication-token-webhook-version:string
client-ca-file:string enable-bootstrap-token-auth oidc-ca-file:string oidc-client-id:string
oidc-groups-claim:string oidc-groups-prefix:string oidc-issuer-url:string
oidc-required-claim:mapStringString oidc-signing-algs:strings oidc-username-claim:string
oidc-username-prefix:string requestheader-allowed-names:strings
requestheader-client-ca-file:string requestheader-extra-headers-prefix:strings
requestheader-group-headers:strings requestheader-uid-headers:strings
requestheader-username-headers:strings service-account-extend-token-expiration
service-account-issuer:stringArray service-account-jwks-uri:string
service-account-key-file:stringArray service-account-lookup
service-account-max-token-expiration:duration token-auth-file:string authorization-config:string
authorization-mode:strings authorization-policy-file:string
authorization-webhook-cache-authorized-ttl:duration
authorization-webhook-cache-unauthorized-ttl:duration authorization-webhook-config-file:string
authorization-webhook-version:string runtime-config:mapStringString
egress-selector-config-file:string admission-control:strings
admission-control-config-file:string default-not-ready-toleration-seconds:int
default-unreachable-toleration-seconds:int disable-admission-plugins:strings
enable-admission-plugins:strings allow-metric-labels:stringToString
allow-metric-labels-manifest:string disabled-metrics:strings
show-hidden-metrics-for-version:string log-flush-frequency:duration
log-json-info-buffer-size:quantity log-json-split-stream log-text-info-buffer-size:quantity
log-text-split-stream logging-format:string v:Level vmodule:pattern=N,...
tracing-config-file:string aggregator-reject-forwarding-redirect allow-privileged
coordinated-leadership-lease-duration:duration coordinated-leadership-renew-deadline:duration
coordinated-leadership-retry-period:duration disable-pod-subresources:strings
enable-aggregator-routing enable-logs-handler endpoint-reconciler-type:string event-ttl:duration
kubelet-certificate-authority:string kubelet-client-certificate:string kubelet-client-key:string
kubelet-preferred-address-types:strings kubelet-timeout:duration
kubernetes-service-node-port:int max-connection-bytes-per-sec:int peer-advertise-ip:string
peer-advertise-port:string peer-ca-file:string proxy-client-cert-file:string
proxy-client-key-file:string service-account-signing-endpoint:string
service-account-signing-key-file:string service-cluster-ip-range:string
service-node-port-range:portRange help version:version[=true]`;

export const ETCD = `\
name:string data-dir:string wal-dir:string snapshot-count:int heartbeat-interval:int
election-timeout:int initial-election-tick-advance listen-peer-urls:string
listen-client-urls:string listen-client-http-urls:string max-snapshots:int max-wals:int
memory-mlock:string quota-backend-bytes:int backend-bbolt-freelist-type:string
backend-batch-interval:string backend-batch-limit:int max-txn-ops:int max-request-bytes:int
max-concurrent-streams:string grpc-keepalive-min-time:duration grpc-keepalive-interval:duration
grpc-keepalive-timeout:duration socket-reuse-port socket-reuse-address
enable-grpc-gateway:string raft-read-timeout:duration raft-write-timeout:duration
feature-gates:string initial-advertise-peer-urls:string initial-cluster:string
initial-cluster-state:string initial-cluster-token:string advertise-client-urls:string
discovery:string discovery-token:string discovery-endpoints:string
discovery-dial-timeout:duration discovery-request-timeout:duration
discovery-keepalive-time:duration discovery-keepalive-timeout:duration
discovery-insecure-transport discovery-insecure-skip-tls-verify discovery-cert:string
discovery-key:string discovery-cacert:string discovery-user:string discovery-password:string
discovery-fallback:string discovery-proxy:string discovery-srv:string discovery-srv-name:string
strict-reconfig-check pre-vote auto-compaction-retention:int auto-compaction-mode:string
v2-deprecation:string cert-file:string key-file:string client-cert-auth client-cert-file:string
client-key-file:string client-crl-file:string client-cert-allowed-hostname:string
trusted-ca-file:string auto-tls peer-cert-file:string peer-key-file:string peer-client-cert-auth
peer-client-cert-file:string peer-client-key-file:string peer-trusted-ca-file:string
peer-cert-allowed-cn:string peer-cert-allowed-hostname:string peer-auto-tls
self-signed-cert-validity:int peer-crl-file:string cipher-suites:string cors:string
host-whitelist:string tls-min-version:string tls-max-version:string auth-token:string
bcrypt-cost:int auth-token-ttl:int enable-pprof metrics:string listen-metrics-urls:string
logger:string log-outputs:string log-level:string log-format:string enable-log-rotation
log-rotation-config-json:string warning-unary-request-duration:duration
enable-distributed-tracing distributed-tracing-address:string
distributed-tracing-service-name:string distributed-tracing-instance-id:string
distributed-tracing-sampling-rate:int corrupt-check-time:duration
compact-hash-check-time:duration compaction-batch-limit:int peer-skip-client-san-verification
watch-progress-notify-interval:duration warning-apply-duration:duration
bootstrap-defrag-threshold-megabytes:string max-learners:int compaction-sleep-interval:string
downgrade-check-time:string snapshot-catchup-entries:string force-new-cluster unsafe-no-fsync`;
