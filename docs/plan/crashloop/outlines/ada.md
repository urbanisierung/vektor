# Ada: outlines of incidents 1, 4 and 7

**The thread through all three:** everybody in this building is, by some clerical accident, doing somebody else's job,
and is kind about it. The systems have the same illness: they do what somebody once told them, faithfully, for years.

## 1 `first-day`: First Day, Nobody Panic

**Premise.** Friday the 13th, 08:00. Your first day. The team is at an offsite (an escape room; phones are in a locked
box, which is part of the puzzle). Helga from People & Crumbs hands you a laptop and Kevin's onboarding checklist. Your buddy is Kevin.
Kevin left in 2021. Point 3 of the checklist is "fix production (if needed)".

**Twist.** Hyperloaf had two new hires today and swapped them. You applied as **the baker for the test kitchen**. The real
engineer has been downstairs since eight, has flour up to the elbows, and refuses to come back. Clues all along: an
apron in your size on your chair, a mail praising your sourdough, "bring your own rolling pin", and the badge
printer you repair in problem 7 prints VISITOR / BAKER.

**Running joke.** The checklist: each repair ticks a point it was not meant for. And Ute, who has switched off what was
"idle at 3 a.m." with a spreadsheet: mailer (€3.10), the robot (€11), "something called coredns" (€0.80).

| #   | id                | Cause                                                                                                | Symptom                                                | Room                | Skill                                                    |
| --- | ----------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------- | -------------------------------------------------------- |
| 1   | `no-mail`         | Ute scaled `mailer` to 0                                                                             | your welcome mail never comes, mails pile up           | console             | get, scale                                               |
| 2   | `typo-memory`     | Marvin had a typo in `console-config` and corrected it; one pod started in between                   | one new pod 0/1, log: unknown host `redis.platfrom`    | console             | describe, logs, delete-pod                               |
| 3   | `green-and-wrong` | the queue moved last night (Priya), the config was changed, nobody restarted the billing workers     | everything Running, no invoice since 07:40             | platform            | logs, rollout-restart                                    |
| 4   | `second-mailer`   | Marvin's `mailer-test` runs in `default` and eats half of all mails                                  | customers get every second mail                        | platform            | namespaces                                               |
| 5   | `kevins-pod`      | a bare debug pod of 2021 wears the label `app=console-backend`; it came back with its node           | every fourth page is a 502                             | console             | labels                                                   |
| 6   | `toast-gpt`       | Chad's AI asks for 7 CPUs on every node                                                              | new frontend pods Pending                              | nodes               | events, describe                                         |
| 7   | `badge-printer`   | its lock is still held by `kevins-macbook`, since 2021; nobody noticed until it was restarted (by 6) | CrashLoopBackOff; the current log says only "starting" | security            | logs-previous                                            |
| 8   | `grandma-calls`   | Ute switched off the operator, then Grandma's engine stopped being repaired                          | Gertrud phones                                         | customers, operator | first talk with Bob; start the robot, it repairs Grandma |
| 9   | `always-dns`      | Ute, last row of the sheet: `coredns` 0                                                              | everything, everywhere, all at once                    | controlplane        | one cause for many symptoms                              |

## 4 `full-disk`: The Museum of Toast

**Premise.** Megacorp's eleven lawyers sent a letter: a "legal hold". Keep every slice. Since then Hyperloaf photographs each
toast in high resolution, forever. Nobody dares to delete anything; the building looks like the home of someone who might need it one day.

**Twist.** The backups have been switched off since a weekend in 2021. When Marvin tidies up with a `DELETE` without `WHERE`, only one
complete copy of Grandma's toast log exists: **Gertrud's own notebook**, in pencil, since 2019. She reads it out, you type it in.
Epilogue: the lawyers meant the one slice. The physical one. It is in the freezer, exhibit C. Chad ate exhibit D.

**Running joke.** Labels on things that are kept: "KEEP", "KEEP (why?)", "KEEP - ask Kevin". Exhibits in the kitchen.

| #   | id                | Cause                                                                                                             | Symptom                                         | Room      | Skill                                                 |
| --- | ----------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------- | ----------------------------------------------------- |
| 1   | `no-space`        | `accounts-db` full                                                                                                | billing cannot write; "No space left on device" | storage   | exec df, pvc: grow                                    |
| 2   | `fastest-storage` | Chad ordered storage class `fastest` for the museum                                                               | claim Pending, pod Pending                      | storage   | pvc, events, apply                                    |
| 3   | `crumb-counter`   | CronJob every minute, runs ten, overlaps itself                                                                   | a pile of jobs, the nodes fill                  | console   | cronjobs, jobs                                        |
| 4   | `half-an-engine`  | broker 0 of Megacorp has a torn snapshot on its disk, the log names the file; ordered start keeps 1 and 2 waiting | engine 0/3, gateway 503                         | customers | statefulset, exec: move the file aside, do not delete |
| 5   | `weekend-off`     | `db-backup` of Grandma suspended since 2021                                                                       | alert: last backup 1,565 days ago               | customers | cronjobs, create job --from                           |
| 6   | `backup-says-no`  | the password in the Secret was rotated, the database was not told; meanwhile Marvin tidies                        | job Failed                                      | vault     | jobs, logs, psql ALTER USER                           |
| 7   | `where-clause`    | Marvin's DELETE ran before the first backup in four years: a perfect backup of nothing                            | Grandma's toast history is empty                | customers | psql insert, three lines from the notebook            |
| 8   | `released`        | Megacorp's old backup claim was deleted; the volume is Released, the operator made an empty new one               | the archive reader waits for a claim            | storage   | PV, claimRef, reclaim policy                          |
| 9   | `legal-hold`      | ten million thumbnails: space is free, inodes are not                                                             | museum says "No space left" at 12 %             | storage   | exec df -i, find what may go                          |

## 7 `keys-to-the-kingdom`: Zero Trust

**Premise.** Bob is on holiday for the first time in nine years. The night before he read "Zero Trust in Ten Minutes" and did all of it.
Now nothing trusts anything. And at nine a person with a clipboard stands in the lobby: the inspector, Quill. Everybody says: the audit.

**Twist, two of them.** You climb from no rights at all to the key of everything, begging form by form, and then the last finding is **you**:
the most dangerous account in the company. The final repair is to take your own key away. Epilogue: Quill inspects **electrical appliances**.
All the questions fit both ("Who has keys?", "When was this last tested?", "Where does this cable go?"). The only finding is a toaster without a sticker.

**Running joke.** Form 7b, Bob's sighs from the beach (a crab is assuming breach), Quill's stickers.

| #   | id                     | Cause                                                                         | Symptom                                                      | Room     | Skill                                                     |
| --- | ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------ | -------- | --------------------------------------------------------- |
| 1   | `locked-out`           | your own bindings are gone; Bob gives you only the right to give rights       | Forbidden, everywhere                                        | security | auth-can-i, rolebinding                                   |
| 2   | `robot-without-papers` | binding of the operator points to namespace `loaf-sytem`                      | Loafs are not repaired                                       | operator | serviceaccount, clusterrolebinding                        |
| 3   | `unused-account`       | Bob deleted the "unused" ServiceAccount of console-backend                    | ReplicaSet creates no pods, visible only in events           | console  | serviceaccount, events                                    |
| 4   | `deny-all`             | `default-deny` in `platform`                                                  | cache and queue time out                                     | platform | networkpolicy: add an allow, keep the deny                |
| 5   | `forgot-dns`           | egress policy in `console` lists every system, not port 53                    | EAI_AGAIN                                                    | console  | networkpolicy, dns                                        |
| 6   | `sealed`               | vault was restarted, so it is sealed; 3 of 5 key parts are with people        | secrets are not renewed                                      | vault    | vault unseal                                              |
| 7   | `kevins-ghost`         | ClusterRoleBinding `temporary` for `kevin`                                    | finding: a person who left can delete everything             | security | find and delete a binding                                 |
| 8   | `ghost-was-working`    | the nightly key rotation used Kevin's rights                                  | rotator Forbidden                                            | vault    | least privilege: Role and RoleBinding of its own          |
| 9   | `everybody`            | group `system:authenticated` is cluster-admin, so that Chad's dark mode works | Gertrud writes that she could delete everything, and has not | security | bindings of groups                                        |
| 10  | `last-key`             | you                                                                           | finding: `you`                                               | security | a small role for yourself first, then give up the big one |
