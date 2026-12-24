# Incident 10, `toast-day`: outline (Dario)

**Premise.** World Toast Day, 07:00. At 08:00 sharp every toaster on Earth, and one above it, goes down at once. Chad has announced
it on a plane. Marvin prepared the cluster last night, alone, with love. Every preparation is an outage.

**Twist.** The toastmaster-2000 in `legacy`, which nobody may touch and nobody understands, is the only backup that works. Kevin left it
running: every night at 03:00 it copies etcd. Kevin's account was deactivated in 2021. Kevin's badge was not. Somebody has been changing the
tape.

**Running joke.** Everybody asks "is it DNS?" at every problem. It never is. At the very end Botty is asked nothing, says "DNS", and is
wrong for the tenth time, with a certificate.

**Second line, the donut.** "M." of the donut note is not Marvin (alibi: joined ten months later), not the mailer, not Management. The note hangs upside
down: it says "W.", Kevin Weck. New donuts "tomorrow" were ordered, by a CronJob, for the 31st of February.

| #                        | Clock | Cause                                                                                                                                                      | What one sees                                                                                                    | Room                | Skill                              |
| ------------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------- |
| 1 `helping-hands`        | 07:00 | Marvin scaled loaf-operator to 0, because it "kept undoing my improvements", then improved three customers by hand: a selector, a replica count, a DB host | three customers down in three ways                                                                               | customers, operator | operator, scale, crd               |
| 2 `sold-more-bread`      | 07:15 | Sales sold MegaCorp six engines (Loaf changed); the namespace has a ResourceQuota for three, by Ute                                                        | Loaf says 3/6, no pod is even Pending; events of the StatefulSet: exceeded quota                                 | customers           | quota, events, patch               |
| 3 `intelligence`         | 07:25 | Chad's AI: manager agents, senior agents and intern agents reserve all CPU of all nodes, and wait for each other                                           | engines Pending, Insufficient cpu; `top` says that nobody uses it                                                | nodes               | top, describe, resources           |
| 4 `happy-toast-day`      | 07:40 | a CronJob sends greetings every minute, a run takes many minutes, concurrency Allow; the queue grows, invoices and real mails wait                         | mails queue in the thousands, Gertrud has printed 214 greetings                                                  | platform            | cronjobs, jobs, rabbitmqctl        |
| 5 `no-seat`              | 07:50 | the scheduler's static pod has a flag that does not exist                                                                                                  | Pending without any event, not even a refusal                                                                    | controlplane        | static-pods, crictl                |
| 6 `one-toast-one-object` | 08:00 | Marvin's CRD `Toast`: every slice is an object. etcd reaches its quota                                                                                     | every write fails: "etcdserver: mvcc: database space exceeded"; reads work                                       | controlplane        | etcd                               |
| 7 `secret-port`          | 08:10 | Marvin moved etcd to port 2397 "for security, nobody will guess it", and told nobody, not even the API server                                              | kubectl: connection refused, everywhere; only `node` still works                                                 | controlplane        | crictl, static-pods                |
| 8 `the-toastmaster`      | 08:20 | "to save space" Marvin emptied `/var/lib/etcd` and restarted etcd. The cluster is up and contains nothing                                                  | kubectl: Forbidden, for everybody, because the rights were in etcd too; `super-admin.conf` shows four namespaces | legacy              | backup-restore, etcd               |
| 9 `deja-toast`           | 08:40 | the backup is from 03:00. The operator was already off then; the sale of 07:15 had not happened yet                                                        | Sales asks why MegaCorp has three engines again                                                                  | customers           | the player's own memory: two lines |
| 10 `the-last-donut`      | 09:00 | `donut-order`: schedule `0 9 31 2 *`                                                                                                                       | no donuts for 13 months                                                                                          | legacy, kitchen     | cronjobs, jobs                     |

Timeline: Marvin switched the operator off at 23:00, the backup ran at 03:00, everything else was done from 06:00 on. So the restore brings back
the first mistake and none of the others. The backups are files on the toastmaster's own disk, not objects in the cluster: they survive.

After the sceptic: `etcdutl snapshot restore` (etcd 3.6 took it out of `etcdctl`), with `--bump-revision` and `--mark-compacted`. In 6 stop what makes
the Toasts first, delete, compact, defrag, disarm. In 4 suspending does not stop running jobs, and purging also loses real mail.

Fair: goals judge the result. 1 wants the operator back, not only three repairs by hand. 2 accepts a higher or no quota. 3 accepts fewer agents or
smaller requests. 4 accepts purging, waiting or more mailers. 5 to 8 wait for the control plane (cluster C4, shell S1).
