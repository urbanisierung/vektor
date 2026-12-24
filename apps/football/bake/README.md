# The players' anatomy

`src/squad/body/anatomy.bin` holds skin, hands, ears and lids of our players and 109 shapes that make them differ.
`anatomy.mjs` makes it from the body data of [MakeHuman](https://github.com/makehumancommunity/makehuman)
(commit a8bc2d54ff0ac92e78ff71431b1023eda42bf482) and turns it onto our own bones, so motion does not notice.

**Licence.** MakeHuman's base mesh, targets and default rig are released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (section C of its `LICENSE.md`, and stated in every file). The script reads
only these data files and stops at one that does not say CC0; none of MakeHuman's program (AGPL) is used or copied.

```bash
git clone https://github.com/makehumancommunity/makehuman /tmp/makehuman
node apps/football/bake/anatomy.mjs /tmp/makehuman/makehuman   # 5 s; the folder that holds data/
```
