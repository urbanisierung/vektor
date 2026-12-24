/** The flags of kube-scheduler 1.38: group, name, type, and the first sentence of the description. */
export const SCHEDULER = `\
# Misc flags
config|string|The path to the configuration file.
master|string|The address of the Kubernetes API server (overrides any value in kubeconfig)
write-config-to|string|If set, write the configuration values to this file and exit.
# Secure serving flags
bind-address|ip|The IP address on which to listen for the --secure-port port. (default 0.0.0.0)
cert-dir|string|The directory where the TLS certs are located.
disable-http2-serving||If true, HTTP2 serving will be disabled [default=false]
http2-max-streams-per-connection|int|The limit that the server gives to clients for the maximum number of streams in an HTTP/2 connection.
permit-address-sharing||If true, SO_REUSEADDR will be used when binding the port.
permit-port-sharing||If true, SO_REUSEPORT will be used when binding the port, which allows more than one instance to bind on the same address and port.
secure-port|int|The port on which to serve HTTPS with authentication and authorization. (default 10259)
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
authentication-tolerate-lookup-failure||If true, failures to look up missing authentication configuration from the cluster are not considered fatal. (default true)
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
# Deprecated flags
contention-profiling||DEPRECATED: enable block profiling, if profiling is enabled. (default true)
kube-api-burst|int32|DEPRECATED: burst to use while talking with kubernetes apiserver. (default 100)
kube-api-content-type|string|DEPRECATED: content type of requests sent to apiserver. (default "application/vnd.kubernetes.protobuf")
kube-api-qps|float32|DEPRECATED: QPS to use while talking with kubernetes apiserver. (default 50)
kubeconfig|string|DEPRECATED: path to kubeconfig file with authorization and master location information.
pod-max-in-unschedulable-pods-duration|duration|DEPRECATED: the maximum time a pod can stay in unschedulablePods. (default 5m0s)
profiling||DEPRECATED: enable profiling via web interface host:port/debug/pprof/. (default true)
# Leader election flags
leader-elect||Start a leader election client and gain leadership before executing the main loop. (default true)
leader-elect-lease-duration|duration|The duration that non-leader candidates will wait after observing a leadership renewal until attempting to acquire leadership of a led but unrenewed leader slot. (default 15s)
leader-elect-renew-deadline|duration|The interval between attempts by the acting master to renew a leadership slot before it stops leading. (default 10s)
leader-elect-resource-lock|string|The type of resource object that is used for locking during leader election. (default "leases")
leader-elect-resource-name|string|The name of resource object that is used for locking during leader election. (default "kube-scheduler")
leader-elect-resource-namespace|string|The namespace of resource object that is used for locking during leader election. (default "kube-system")
leader-elect-retry-period|duration|The duration the clients should wait between attempting acquisition and renewal of a leadership. (default 2s)
# Feature gate flags
emulated-version|strings|The versions different components emulate their capabilities (APIs, features, ...) of.
feature-gates|colonSeparatedMultimapStringString|Comma-separated list of component:key=value pairs that describe feature gates for alpha/experimental features of different components.
min-compatibility-version|strings|The min version of control plane components the server should be compatible with.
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
# Global flags
help||help for kube-scheduler
version|version[=true]|--version, --version=raw prints version information and quits; --version=vX.Y.Z...
`;
