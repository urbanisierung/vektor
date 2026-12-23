/** A claim that asks for more: first the volume grows, then the file system on the node. */
import type { Manifest } from "../api";
import { condition } from "../store/conditions";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { iso, seconds } from "../util/time";
import type { Core } from "./loop";

/** Seconds that the volume takes to grow, and then the file system. */
const [VOLUME, FILESYSTEM] = [5, 3];

export function expand(
  { store, events }: Core,
  claim: Manifest,
  volume: Manifest,
  inUse: () => Manifest | undefined,
  again: (s: number) => void,
): void {
  const wanted: string = claim["spec"].resources.requests.storage;
  const capacity: string = volume["spec"].capacity.storage;
  const status: Json = claim["status"];
  const resizer = {
    component: `external-resizer ${volume["spec"].csi?.driver ?? "csi.disk.example"}`,
  };
  const stage = (type: string): Json => condition(claim, type);
  const since = (c: Json): number => store.now - seconds(c.lastTransitionTime);
  const set = (type: string, state: string, message?: string): void => {
    store.status(claim, {
      ...status,
      allocatedResourceStatuses: { storage: state },
      allocatedResources: { storage: wanted },
      conditions: [
        {
          type,
          status: "True",
          lastProbeTime: null,
          lastTransitionTime: iso(store.now),
          ...(message && { message }),
        },
      ],
    });
  };

  if (quantity(wanted) > quantity(capacity)) {
    const storage = store.get("storageclass", "", claim["spec"].storageClassName ?? "");
    if (!storage?.["allowVolumeExpansion"]) return;
    const resizing = stage("Resizing");
    if (!resizing) {
      events.normal(
        claim,
        "ExternalExpanding",
        "waiting for an external controller to expand this PVC",
        {
          component: "volume_expand",
        },
      );
      events.normal(
        claim,
        "Resizing",
        `External resizer is resizing volume ${volume.metadata.name}`,
        resizer,
      );
      set("Resizing", "ControllerResizeInProgress");
      again(VOLUME);
    } else if (since(resizing) < VOLUME) again(VOLUME - since(resizing));
    else {
      store.update({ ...volume, spec: { ...volume["spec"], capacity: { storage: wanted } } });
      events.normal(
        claim,
        "FileSystemResizeRequired",
        "Require file system resize of volume on node",
        resizer,
      );
      set(
        "FileSystemResizePending",
        "NodeResizePending",
        "Waiting for user to (re-)start a pod to finish file system resize of volume on node.",
      );
      again(FILESYSTEM);
    }
    return;
  }
  if (quantity(capacity) <= quantity(status.capacity?.storage)) return;
  // Only a kubelet that has it mounted can grow the file system.
  const pod = inUse();
  const pending = stage("FileSystemResizePending");
  if (!pod || (pending && since(pending) < FILESYSTEM)) {
    again(FILESYSTEM);
    return;
  }
  const { conditions: _, allocatedResourceStatuses: __, allocatedResources: ___, ...rest } = status;
  store.status(claim, { ...rest, capacity: { storage: capacity } });
  const node = pod["spec"].nodeName;
  events.normal(
    pod,
    "FileSystemResizeSuccessful",
    `MountVolume.NodeExpandVolume succeeded for volume "${volume.metadata.name}" ${node}`,
    { component: "kubelet", host: node },
  );
  events.normal(
    claim,
    "FileSystemResizeSuccessful",
    "MountVolume.NodeExpandVolume succeeded for volume",
    {
      component: "kubelet",
      host: node,
    },
  );
}
