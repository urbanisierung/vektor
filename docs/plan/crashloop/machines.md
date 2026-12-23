# machines: Kubernetes that one can touch

Owns `apps/crashloop/src/{pods,machines}`. Every element shows the live state of the cluster (`ClusterView`), so an
expert can see the problem from the door, and somebody new learns what belongs to what.

| Element                                         | Picture (improve it)                                                                                                                                                                                                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pod                                             | glowing unit in a rack and in its place: glass front, name plate, fans; pulls its image down a tube, boots, runs; CrashLoop coughs smoke and restarts with a longer wait each time; OOMKilled swells; Terminating packs a box; ImagePullBackOff waits at an empty dock |
| Deployment, StatefulSet, DaemonSet              | frame with slots, blueprint of the ReplicaSet; numbered seats; one in each rack                                                                                                                                                                                        |
| Service                                         | switchboard with a cable to each endpoint; no endpoints: cables hang down, light red                                                                                                                                                                                   |
| Ingress                                         | sorting desk in the lobby, requests are parcels with a host on them; 404 and 503 come back                                                                                                                                                                             |
| ConfigMap, Secret                               | binder on a shelf; sealed envelope, key box; a thread leads to the pods that mount it                                                                                                                                                                                  |
| Volume, PVC                                     | drawer or tank with a fill level; Pending: an empty hole with a delivery note                                                                                                                                                                                          |
| CronJob, Job                                    | wall clock with a mechanical arm; a worker robot that ends its shift                                                                                                                                                                                                   |
| Node                                            | rack with load, temperature, taints as warning tape, cordoned: barrier tape                                                                                                                                                                                            |
| Queue, cache, database                          | conveyor with parcels that pile up; fridge; card index                                                                                                                                                                                                                 |
| Operator, CRD, HPA, NetworkPolicy, certificates | robot with blueprints; a hand on a dial; turnstiles; framed diplomas with a date                                                                                                                                                                                       |

- Requests travel visibly from the lobby through the building and turn red where they fail: the most important
  thing you build.
- Looking at an element for a moment shows its name, kind, namespace and state, and the handbook skill for it
  (`inspect(ray)`: the game shows it). Never the solution.
- Instanced, moving parts written only when they change, culled by room. Up to 256 pods.

Stills: each element healthy and broken. Test: state of the cluster to state of the picture, pure functions.
