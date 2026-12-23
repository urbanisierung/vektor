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
