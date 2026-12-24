# shell: terminals and their programs

Owns `packages/cluster/src/shell/`. A program is a file with a `run`; true syntax, true output, for what the
incidents need; for the rest an honest `unknown flag`, never a pretence.

- **S1, first:** `kubectl` in pipes that stream (`logs -f | grep`), `cd` that stays in a container's shell,
  `vault` (status, operator unseal, login, kv get/put/list, policy, token), `helm` (list, history, status, get
  values, rollback, upgrade --set, on real release Secrets), `psql` and `redis-cli` and `rabbitmqctl` from machines
  that have them, `openssl` (x509 -noout -dates -subject, s_client, with real certificate fields), `argocd` (app list,
  get, sync, diff, set), `dig`/`nslookup` with real addresses, `curl -k -v --resolve`, `crictl`, `etcdctl`, `systemctl` and
  `journalctl` on `node`, `git log`/`git blame` (it was Kevin), `jq` for what the pages use.
- **S2, machines:** what each `TerminalId` is: programs, files, motd, prompt. `laptop` has kubectl and the player's
  notes, `noc` a k9s-like live view, `bastion` everything, `database` psql, `vault`, `node` crictl and systemctl,
  `legacy` a green tube terminal with Kevin's home directory. Files worth finding: `.bash_history`, `TODO.txt`,
  `do-not-run.sh`.
- **S3, fun:** `sl`, `cowsay`, `fortune` (ops wisdom), `sudo`, `rm -rf /`, `:q` typed in bash, `exit` at the last level,
  `make coffee`, `man` pages with a wink. A joke never costs the player work.
- Tab completion for all programs, history search with Ctrl-R, `k` alias, colours like the originals.

Each program has a test against the baseline. Search the packs for `waitsFor`.
