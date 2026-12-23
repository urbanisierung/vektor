# Cleo: three case files

Detective stories. In each one all suspects have an alibi, the loudest theory is wrong, and the evidence was
in plain sight from the first minute. Two characters of our own:

- **Rye**, "Detective, Root Cause Analyst (external, by the hour)". Film noir in the messenger, accuses somebody
  in every problem, always wrong. Writes "lokal" for "local", on every card and invoice.
- **Olaf Riegel**, night porter. Has the keys to all nodes and a visitors' book. Writes down what he saw, never what he thinks.

## 3 `nobody-answers`: "Nobody Answers"

**Premise.** Tuesday, 8:02. The console is dead. Every pod in it is green. Everybody was at home last night and nobody
changed anything. Rye opens with "It is DNS" and starts billing. **Joke that runs:** a list in the lobby, "It is not DNS",
signed by everybody after every problem. When it finally is DNS, nobody believes the player.

**Twist.** Nobody did it alone: on Monday evening nine people made one tiny, harmless change each. The ninth is Rye, who
put "cluster.lokal" into CoreDNS to be right for once. And who approved all nine in 41 seconds? The player ("LGTM").
Clues: Rye's card; "approved by: you" on every printout, which everybody takes for the form's text; the prompt says `you@laptop`.

| #   | id             | Cause                                                                                                 | Symptom                             | Who, why                                        | Room         | Skill                       |
| --- | -------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------- | ------------ | --------------------------- |
| 1   | `wrong-number` | Ingress host `consoel.…`                                                                              | 404 from nginx                      | Marvin typed in mittens                         | lobby        | ingress, curl               |
| 2   | `nobody-home`  | frontend Service selects `tier: web` too, no pod has it                                               | 503, no endpoints                   | Priya's label workshop                          | console      | endpoints, service-selector |
| 3   | `wrong-door`   | backend Service `targetPort: 8081`                                                                    | endpoints exist, connection refused | Bob: 8080 is too well known                     | console      | exec, port-forward          |
| 4   | `the-lodger`   | `kevin-test-2`, a forgotten Deployment with the label `app: console-backend`, listens on another port | about one call in four fails        | Olaf: it said 0, it was dark, he switched it on | console      | labels                      |
| 5   | `first-names`  | `REDIS_HOST: redis` without the namespace                                                             | UnknownHostException                | Ute saves bytes                                 | platform     | dns, configmap              |
| 6   | `thriving`     | readiness probe of sso asks `/thriving`                                                               | Running, never Ready                | Chad: "We don't do ready. We do thriving."      | platform     | probes                      |
| 7   | `engine-x`     | Ingress class of login is `engine-x`                                                                  | 404, no ADDRESS                     | Botty made the YAML friendlier                  | lobby        | ingress                     |
| 8   | `sorry-page`   | second Ingress takes `/toast` of Grandma to a Service that is not there                               | `/` works, `/toast` 503             | Dana's apology page                             | customers    | ingress, endpoints          |
| 9   | `always-dns`   | Corefile says `cluster.lokal`                                                                         | all names dead, addresses work      | Rye                                             | controlplane | dns                         |

Asking matters: Gertrud must be asked with "please"; Bob wants the reason in one sentence.

## 6 `musical-chairs`: "Musical Chairs"

**Premise.** The node next to the coffee machine is closed, then others. Pods stand around with a drink and find no seat.
Rye accuses Ute, who has wanted to abolish node-5 for three years and asks what a chair costs. **Joke:** the music from the
speakers; whenever it stops, somebody has no seat.

**Twist.** Ute is innocent: she would have used a form. The nodes are closed by a CronJob, `chair-saver`, Kevin 2021: "saves power: closes one
node. suspended until i have written the part that opens it again". Marvin found a paused job and unpaused it. Ute did one thing
(the quota) and has the form to prove it.

| #   | id                  | Cause                                                                                       | Symptom                             | Who                        | Room      | Skill           |
| --- | ------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------- | --------- | --------------- |
| 1   | `front-row`         | grafana may only sit on `disk: ssd`, and node-4 is cordoned                                 | Pending, mixed reasons              | unknown (chair-saver)      | noc       | nodes, events   |
| 2   | `the-towel`         | taint `towel=kevin:NoSchedule` on all workers                                               | new pods Pending                    | Kevin reserved             | nodes     | taints          |
| 3   | `seating-plan`      | ResourceQuota for pods in console                                                           | no Pending pod at all: FailedCreate | Ute, with a form           | console   | quota           |
| 4   | `the-list`          | `priorityClassName: vip`, class deleted                                                     | FailedCreate                        | Bob: privileges are a risk | platform  | priority        |
| 5   | `two-hundred-fifty` | sso requests 250 CPUs, not 250m                                                             | Insufficient cpu                    | Marvin                     | platform  | resources       |
| 6   | `the-dream`         | Chad's `toast-dreams` with a high priority fills all nodes; must live, he shows it at three | toast Pending                       | Chad                       | customers | priority        |
| 7   | `coffee-inside`     | coffee in node-5: evacuate it. A PDB with one replica stops the drain                       | drain hangs                         | gravity                    | kitchen   | drain           |
| 8   | `the-last-chair`    | `chair-saver` closes nodes again and again                                                  | uncordon does not last              | Kevin                      | nodes     | cronjobs, nodes |

Asking matters: Olaf gives the keys for a donut or for honesty; Ute raises the budget when she gets a number.

## 9 `expired`: "Expired"

**Premise.** Midnight. Everything that had a date has reached it, at the same second. An obituary hangs in the lobby:
"Certificate, 90 days. It was not unexpected." **Joke:** everything in the building is past its date: milk, Rye's licence,
Bob's own password, the fire extinguisher ("moral support only").

**Twist.** There were reminders, from an internal job. 412 of them, on time, all to kevin@, whose mailbox was closed in 2021. Only one thing
in the house has not expired: the last donut, 13 months, still soft. Bob puts it in quarantine.

| #   | id                 | Cause                                                                                 | Symptom                                  | Room      | Skill                    |
| --- | ------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------- | --------- | ------------------------ |
| 1   | `obituary`         | console-tls expired, cert-manager scaled to 0 "for a week"                            | browser refuses                          | lobby     | openssl, certificates    |
| 2   | `dear-kevin`       | the ACME account belongs to Kevin, an audit has deactivated it: orders fail           | Certificate not Ready; read the chain    | platform  | certificates             |
| 3   | `megacrop`         | dnsNames say `megacrop.…` (issued by the company's own CA, which believes everything) | valid, but for somebody else; 11 lawyers | customers | openssl, certificates    |
| 4   | `yesterdays-paper` | certificate renewed, the process holds the old one                                    | file new, answer old                     | operator  | rollout-restart, openssl |
| 5   | `no-entry`         | login for the registry expired                                                        | ImagePullBackOff, 401                    | platform  | registry                 |
| 6   | `the-ghost`        | argocd puts the old value back after every repair                                     | "I fixed that a minute ago"              | operator  | argocd                   |
| 7   | `no-shell`         | gateway of orbit trusts an old CA; the image has no shell                             | exec fails                               | customers | debug                    |

Rye is right once, for the wrong reason.
