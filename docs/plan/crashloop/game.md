# game: from the pager to the postmortem

Owns `apps/crashloop/src/{story,phone,book,terminal,cluster,sound}`, `game.ts`, `menu.ts`.

- **G1, story in the worker:** runs the packs next to the cluster (`applyChanges`, `evaluate` of
  `@vektor/incidents`): incident chosen, setup, fault, symptoms, goal checked every few seconds, solved lines, next
  problem, ending, postmortem. The state goes to the page through `protocol.ts`. `reset the problem` for players who made it worse. A test plays
  the example with the same steps as the checker, through the protocol.
- **G2, phone and laptop:** pager (alert, sound, acknowledge), messenger with channels, people, statuses, typing dots, talks with
  options, grants that arrive as RoleBindings with a delay and a sigh; phone calls with subtitles; `botty`. New
  messages show in a corner while walking. Handbook: pages lie as books and sheets in the building; picked up, they stay in
  the player's binder, searchable, readable next to the terminal; commands can be copied.
- **G3, display and flow:** quest line (what is wrong, not what to do), hints on demand, name of the thing in view,
  incident board in the NOC (ten cards, open ones lit), results with stars and a printed postmortem, errands, a map, first minutes
  that teach walking, terminal, handbook and messenger without a wall of text. Free roaming without an incident.
- **G4:** saving, settings (as in the other games, plus font size and reduced motion), gamepad for walking, keyboard layout for
  terminals, copy and paste, a message for phones (keyboard needed). Sound by code: fans, steps by floor, pager,
  messenger, alarms, hum per room, a jingle for a green cluster, elevator music while on hold.
- Terminals: the screen in the world shows the last lines of its session; `noc` and others have different looks.

Pure parts tested. `play out/` grows into a run through the first incident in the real page.

## State and how it fits together

- `src/story/story.ts` runs in the worker next to the cluster; `story/view.ts` is the contract with the page (`StoryView`, `Said`, `Deed`).
  Going on in the middle of an incident and "start this problem again" make a new cluster and replay the authors' solutions
  of the problems before, at the same terminals. `serve.ts` puts the new cluster into the building; the page gets `fresh` changes and `rebooted`.
- `src/play/hud.ts` joins the panels, `src/game.ts` decides who has the mouse and the keys. `?example` plays the authors' pattern.
- **For props and machines:** something to use is a `Thing` (`play/things.ts`: place, prompt, use) in the list `things` of `game.ts`.
  Looking at a prop must send `cluster.deed({ type: "find", prop: id })`, or errands stop there. For text use `hud.quest.say(...)`.
- Pages lie on stands beside each `shelf` spot (`book/stands.ts`), screens glow from `terminal/screens.ts` (seven pictures of 512 x 316).
- Stars: solved, no hint, at most twice the authors' commands plus five, nothing healthy broken (`story/health.ts`).
- **One clock:** `Cluster.now` is the time of day in seconds. `startOf` and `ahead` (`packages/incidents/src/clock.ts`) set it from `Problem.clock`, without one the shift starts at 03:00.
- **Going on at a late problem:** `catchUp` applies the authors' solutions from `recorded.json` instead of typing them. After a change to a problem's fault, solution, talks or `settle`: `RECORD=1 ONLY=<incident> pnpm --filter @vektor/incidents exec vp test run src/recorded.test.ts`; without `RECORD` the test says what is stale.
- **Closed doors:** `needs` in `building/plan.ts`. E at the door makes Bob's talk (`story/badges.ts`) appear and opens the phone; the badge is kept in the save. The talk exists in every phase but loading, so no incident can lock anybody out.
- **Real page without pictures:** `errand out/` finishes an errand, takes all pages, opens the vault and reads a long hint. `?drive` puts the player anywhere.
- Machines show a label when one looks at them (`play/label.ts`, from `machines.inspect`). Not done: `inspect` of props, a printer in the world, dialogs by gamepad.
