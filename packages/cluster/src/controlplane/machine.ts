/** What is on the disk of a node that kubeadm has set up. */
import type { Host } from "../kubelet/host";
import { MANIFESTS, manifestsFor } from "./manifests";
import { kubeconfigs, kubeletFiles, pki, type Promised } from "./pki";

const CONFIG = `apiVersion: kubelet.config.k8s.io/v1beta1
authentication:
  anonymous:
    enabled: false
  webhook:
    cacheTTL: 0s
    enabled: true
  x509:
    clientCAFile: /etc/kubernetes/pki/ca.crt
authorization:
  mode: Webhook
  webhook:
    cacheAuthorizedTTL: 0s
    cacheUnauthorizedTTL: 0s
cgroupDriver: systemd
clusterDNS:
- 10.96.0.10
clusterDomain: cluster.local
containerRuntimeEndpoint: ""
cpuManagerReconcilePeriod: 0s
crashLoopBackOff: {}
evictionPressureTransitionPeriod: 0s
fileCheckFrequency: 0s
healthzBindAddress: 127.0.0.1
healthzPort: 10248
httpCheckFrequency: 0s
imageMaximumGCAge: 0s
imageMinimumGCAge: 0s
kind: KubeletConfiguration
logging:
  flushFrequency: 0
  options:
    json:
      infoBufferSize: "0"
    text:
      infoBufferSize: "0"
  verbosity: 0
memorySwap: {}
nodeStatusReportFrequency: 0s
nodeStatusUpdateFrequency: 0s
rotateCertificates: true
runtimeRequestTimeout: 0s
shutdownGracePeriod: 0s
shutdownGracePeriodCriticalPods: 0s
staticPodPath: ${MANIFESTS}
streamingConnectionIdleTimeout: 0s
syncFrequency: 0s
volumeStatsAggPeriod: 0s
`;

const lay = (host: Host, files: Promised): void => {
  for (const [path, text] of Object.entries(files)) if (!host.has(path)) host.put(path, text);
};

/** `control`: the node also gets the control plane. */
export function furnish(host: Host, address: string, control: boolean): void {
  lay(host, {
    "/var/lib/kubelet/config.yaml": () => CONFIG,
    "/var/lib/kubelet/instance-config.yaml": () =>
      "apiVersion: kubelet.config.k8s.io/v1beta1\ncontainerRuntimeEndpoint: unix:///run/containerd/containerd.sock\nkind: KubeletConfiguration\n",
    "/var/lib/kubelet/kubeadm-flags.env": () =>
      `KUBELET_KUBEADM_ARGS="--hostname-override=${host.name} --v=2"\n`,
    ...kubeletFiles(host.name),
  });
  if (!control) return;
  lay(host, { ...pki(host.name, address), ...kubeconfigs });
  for (const [name, text] of Object.entries(manifestsFor(host.name, address)))
    if (!host.has(`${MANIFESTS}/${name}`)) host.put(`${MANIFESTS}/${name}`, text);
}
