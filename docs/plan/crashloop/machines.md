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

## How it is made

`createMachines(engine, cluster)` in `src/machines/index.ts` runs one `Section` (`world.ts`) per kind of machine.

- **Data:** `world.view` has all objects; `world.gauges` what is measured (load of nodes, memory of pods, messages in
  queues, fill level of claims); `traffic(…)` the requests and connections of the last second (`traffic.ts`, runs in the worker).
  State of the picture = a pure function of these, tested in `*.test.ts`. Never invent a state.
- **Places:** `places.ts` has the rows of cabinets per namespace, `seating.ts` who stands where. `Stand.companion` is the
  place of the fridge, the conveyor, the card index and the robot.
- **Drawing:** `stage.ts`. A mesh (`shapes.ts`, `Mesher`, `Flat`) and a material of `looks.ts` make a part, `Group.put` places a
  copy. Keep a thing below about 1,500 triangles, share meshes, `castsShadow: false` for small parts, call `Piece.set` per frame only
  while something moves and only when `world.near(pose)`. `Label` writes names (capitals).
- **Looking:** `world.things.set(key, {pose, min, max, describe})`. `state` says what is, never what to do.
- **Requests:** `traffic.ts` gives a `Trip` per visitor; `journey.ts` turns it into steps (pure), `ways.ts` knows where the tubes run
  (`TRUNKS`, 3.25 m above each floor, through the walls above the doors), `tubes.ts` builds them as Services and callers appear,
  `parcels.ts` moves the parcels and the lights in the cables, `desk.ts` is the Ingress desk with a pigeonhole per host. The
  parcel turns red at the machine of the last leg and returns with its status. When a door or a row moves, `ways.test.ts` tells.
- **Stills:** `pnpm build`, then
  `pnpm shot /tmp/a.png "shot=console&fault=pods&ticks=150&settle=4&tier=medium&eye=22.6,1.6,5.6&at=21.6,1.2,8.4" 1280x720`.
  Faults are in `stills/`; `ticks` are 1/60 s.
