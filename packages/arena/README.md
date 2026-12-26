# The on-call arena

The 85 problems of CrashLoopBackOff as a benchmark: an AI agent, a script or a person gets the pager's alert and four tools, and
repairs the cluster with the original kubectl. Everything runs in one Node process, without a container, a network or a page.

```bash
pnpm --filter "@vektor/arena..." build              # kubectl needs Go; a minute the first time
cd packages/arena
node dist/arena.js list                             # all problems
node dist/arena.js brief typo-memory                # what a player is told
node dist/arena.js serve typo-memory --player me    # one drill, as an MCP server on stdin and stdout
node dist/arena.js play author typo-memory          # a player that does not think: author, nothing or restart
```

Any harness that speaks MCP can play. For Claude Code, for example:

```json
{
  "mcpServers": {
    "on-call": {
      "command": "node",
      "args": [
        "/path/to/vektor/packages/arena/dist/arena.js",
        "serve",
        "typo-memory",
        "--player",
        "me"
      ]
    }
  }
}
```

**Take every other tool away from the player.** The tools of the arena show nothing about the judge or the solution, but an agent
with a shell of its own can read this repository.

## Rules

- **Tools:** `run` (a command line at one of seven terminals), `wait`, `talk` (colleagues, some of whom give access) and `done`.
- **Time** is the cluster's. It stands still while the player thinks and passes only while a command waits, while one talks and with
  `wait`. So a slow model or a slow computer changes nothing, and the same calls always give the same answers.
- **The end:** `done`, or 100 calls, or two hours of the cluster, or the player disconnects.
- **The judge** looks at the cluster when the drill ends and again ten minutes later. All goals of the problem must be met both times. It does not
  look at how the player got there. `harmed` lists what was healthy before and is not any more: shown, but without effect on the score.
- **Each problem is a drill of its own.** In the game problems build on each other. Here the earlier ones have already been solved.
- **No hints.** The player gets the alert, the terminals, the colleagues and what lies around a terminal, but not the hints and handbook
  pages of the game.

## Results

`results/<player>/<problem>/<run>/` (another place with `--out`) gets `transcript.jsonl`, written while the drill goes on, and `result.json`:

| Field                          | Meaning                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| `solved`, `goals`              | The verdict, and each goal at both looks                                                      |
| `ended`                        | `done`, `calls`, `time` or `closed`                                                           |
| `sign`                         | Changes with the problem: compare only results with the same one                              |
| `calls`, `commands`, `seconds` | How much the player needed; `seconds` are the cluster's                                       |
| `harmed`                       | What the player broke                                                                         |
| `unknown`                      | Commands that the simulated shell does not have. A fair benchmark needs those that many try   |
| `crashes`                      | Errors of the simulation. Not the player's fault, so look at such a drill before you count it |

Tokens and cost are not in there: only the harness that runs the model knows them.

**The scale:** the authors' solutions solve 85 of 85, doing nothing solves 0 (`src/all.test.ts`), deleting every pod once solves 3.

## Where what is

| File                      | What                                                     |
| ------------------------- | -------------------------------------------------------- |
| `world.ts`                | Brings the cluster to the moment when the pager goes off |
| `drill.ts`                | One player and one problem: tools, limits, transcript    |
| `judge.ts`                | The verdict                                              |
| `talks.ts`, `machines.ts` | Colleagues, terminals and what lies around them          |
| `brief.ts`                | What the player is told                                  |
| `server.ts`, `arena.ts`   | MCP, command line                                        |
