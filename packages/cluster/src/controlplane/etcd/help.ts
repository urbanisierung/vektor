/** The help of `etcdctl` and `etcdutl` 3.7: "" is for the program itself. */
export const HELP: Record<string, string> = {
  "": `A simple command line client for etcd3.

Usage:
  etcdctl [command]

Key-value commands
  compaction  Compacts the event history in etcd
  del         Removes the specified key or range of keys [key, range_end)
  get         Gets the key or a range of keys
  lease       Lease related commands. Use \`etcdctl lease --help\` to see subcommands
  put         Puts the given key into the store
  txn         Txn processes all the requests in one transaction
  watch       Watches events stream on keys or prefixes

Cluster maintenance commands
  alarm       Alarm related commands. Use \`etcdctl alarm --help\` to see subcommands
  defrag      Defragments the storage of the etcd members with given endpoints
  downgrade   Downgrade related commands. Use \`etcdctl downgrade --help\` to see subcommands
  endpoint    Endpoint related commands. Use \`etcdctl endpoint --help\` to see subcommands
  member      Membership related commands. Use \`etcdctl member --help\` to see subcommands
  move-leader Transfers leadership to another etcd cluster member.
  snapshot    Manages etcd node snapshots

Concurrency commands
  elect       Observes and participates in leader election
  lock        Acquires a named lock

Authentication commands
  auth        Enable or disable authentication. Use \`etcdctl auth --help\` to see subcommands
  role        Role related commands. Use \`etcdctl role --help\` to see subcommands
  user        User related commands. Use \`etcdctl user --help\` to see subcommands

Utility commands
  check       commands for checking properties of the etcd cluster. Use \`etcdctl check --help\` to see subcommands
  completion  Generate completion script
  help        Help about any command
  make-mirror Makes a mirror at the destination etcd cluster
  options     Show the global command-line flags
  version     Prints the version of etcdctl

Use "etcdctl [command] --help" for more information about a command.
Use "etcdctl options" for a list of global command-line options (applies to all commands).
`,
  endpoint: `Endpoint related commands

Usage:
  etcdctl endpoint [command]

Available Commands:
  hashkv      Prints the KV history hash for each endpoint in --endpoints
  health      Checks the healthiness of endpoints specified in \`--endpoints\` flag
  status      Prints out the status of endpoints specified in \`--endpoints\` flag

Flags:
      --cluster   use all endpoints from the cluster member list
  -h, --help      help for endpoint

Use "etcdctl endpoint [command] --help" for more information about a command.
Use "etcdctl options" for a list of global command-line options (applies to all commands).
`,
  member: `Membership related commands

Usage:
  etcdctl member [command]

Available Commands:
  add         Adds a member into the cluster
  list        Lists all members in the cluster
  promote     Promotes a non-voting member in the cluster
  remove      Removes a member from the cluster
  update      Updates a member in the cluster

Flags:
  -h, --help   help for member

Use "etcdctl member [command] --help" for more information about a command.
Use "etcdctl options" for a list of global command-line options (applies to all commands).
`,
  alarm: `Alarm related commands

Usage:
  etcdctl alarm [command]

Available Commands:
  disarm      Disarms all alarms
  list        Lists all alarms

Flags:
  -h, --help   help for alarm

Use "etcdctl alarm [command] --help" for more information about a command.
Use "etcdctl options" for a list of global command-line options (applies to all commands).
`,
  snapshot: `Manages etcd node snapshots

Usage:
  etcdctl snapshot [command]

Examples:
  # Save snapshot to a given file
  etcdctl snapshot save /backup/etcd-snapshot.db
  
  # Get snapshot from given address and save it to file
  etcdctl snapshot save --endpoints=127.0.0.1:3000 /backup/etcd-snapshot.db
  
  # Get snapshot from given address with certificates
  etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/etcd/ca.crt --cert=/etc/etcd/etcd.crt --key=/etc/etcd/etcd.key snapshot save /backup/etcd-snapshot.db
  
  # Get snapshot with certain user and password
  etcdctl --user=root --password=password123 snapshot save /backup/etcd-snapshot.db
  
  # Get snapshot from given address with timeout
  etcdctl --endpoints=https://127.0.0.1:2379 --dial-timeout=20s snapshot save /backup/etcd-snapshot.db
  
  # Save snapshot with desirable time format
  etcdctl snapshot save /mnt/backup/etcd/backup_$(date +%Y%m%d_%H%M%S).db

Available Commands:
  save        Stores an etcd node backend snapshot to a given file

Flags:
  -h, --help   help for snapshot

Use "etcdctl snapshot [command] --help" for more information about a command.
Use "etcdctl options" for a list of global command-line options (applies to all commands).
`,
};

export const UTL_HELP: Record<string, string> = {
  "": `Usage:
  etcdutl [command]

Available Commands:
  completion  Generate completion script
  defrag      Defragments the storage of the etcd
  hashkv      Prints the KV history hash of a given file
  help        Help about any command
  migrate     Migrates schema of etcd data dir files to make them compatible with different etcd version
  snapshot    Manages etcd node snapshots
  version     Prints the version of etcdutl

Flags:
  -h, --help               help for etcdutl
      --timeout duration   time to wait to obtain a file lock on db file, 0 to block indefinitely (default 10s)
  -w, --write-out string   set the output format (fields, json, protobuf, simple, table) (default "simple")

Use "etcdutl [command] --help" for more information about a command.
`,
  snapshot: `Usage:
  etcdutl snapshot [command]

Available Commands:
  restore     Restores an etcd member snapshot to an etcd directory
  status      Gets backend snapshot status of a given file

Flags:
  -h, --help   help for snapshot

Global Flags:
      --timeout duration   time to wait to obtain a file lock on db file, 0 to block indefinitely (default 10s)
  -w, --write-out string   set the output format (fields, json, protobuf, simple, table) (default "simple")

Use "etcdutl snapshot [command] --help" for more information about a command.
`,
};
