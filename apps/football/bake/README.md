# The players' anatomy

`src/squad/body/anatomy.bin` holds skin, hands, ears and lids of our players and 109 shapes that make them differ.
`anatomy.mjs` makes it from the body data of [MakeHuman](https://github.com/makehumancommunity/makehuman)
(commit a8bc2d54ff0ac92e78ff71431b1023eda42bf482) and turns it onto our own bones, so motion does not notice.

**Licence.** MakeHuman's base mesh, targets and default rig are released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (section C of its `LICENSE.md`, and stated in every file). The script reads
only these data files and stops at one that does not say CC0; none of MakeHuman's program (AGPL) is used or copied.

```bash
git clone https://github.com/makehumancommunity/makehuman /tmp/makehuman
node apps/football/bake/anatomy.mjs /tmp/makehuman   # 5 s
```

`fans.mjs` makes `packages/people/src/fans/parts.ts` from the same data: four heads (560 and 140 triangles) and a hand for spectators,
coaches and stewards, here and in the formula game. `node apps/football/bake/fans.mjs`, then `vp fmt` in `packages/people`.

# How the players move

`src/squad/moves/recorded.ts` holds how real people walk, jog, run and kick a ball: `motion.py` makes it from recordings of the
[CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), in the BVH conversion by Bruce Hahne. It keeps what our own
code needs, on our own bones: per speed the way of hips, trunk and arms through a stride and of a foot through the air, how three runners
differ from each other, and the mean of six shots.

**Licence.** CMU: "free for use in research and commercial projects worldwide"; the recordings themselves may not be sold. The
conversion adds no conditions. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with
funding from NSF EIA-0196217.

```bash
# clips `SS_NN` of `GAITS` and `KICKS` in motion.py, from data/0SS/SS_NN.bvh of github.com/una-dinosauria/cmu-mocap
cd apps/football/bake
python3 motion.py /tmp/clips > ../src/squad/moves/recorded.ts   # needs numpy; then `vp fmt`
```
