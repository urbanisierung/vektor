# building: architecture and light

Owns `apps/crashloop/src/{building,walk}`. Look at `apps/heist/src/art` and `apps/client/src/content` for how surfaces
and meshes are made by code; copy ideas, do not import them. Boxes with a flat colour are never done.

**The picture to aim for:** the head office of a start-up that had money once, grown around a real data
centre. Polished concrete and oak in the lobby, daylight from the front, cold blue light and perforated doors
in the nodes hall, brass and marble around the control plane, cables that somebody "will tidy next week".

- **B1:** surfaces (concrete, oak, carpet tiles, perforated steel, raised floor, acoustic panels, glass, brass, tiles);
  walls with skirting, door frames, ceilings with ducts, cable trays, sprinklers; stairs; windows with sun and
  sky; every pool of light has a visible lamp; probes, rooms and portals. Each place recognisable from its door.
- **B2:** architecture of each place as in the README's table; the three customer suites as three different worlds;
  furniture that fits. Glass doors that open; badge doors that open with a right (`security`, `vault`,
  `controlplane`: `Door.needs`), with closing in `walk`. Spots for shelves, boards, screens, drawers and post-its:
  props and machines hang their things there, so add many named spots early.
- **B3:** moods: normal, alarm (red strobes, half the lamps), night, power saving; the elevator that is
  "being fixed since Q3"; walking that feels good: head bob, steps by surface, leaning over a desk.
- Tests: every place reachable on foot, spots free, lamps below 256.

Stills of each place from its door, `high`, next to a still of Deck 9.
