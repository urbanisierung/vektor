# stadium: four grounds, sixteen homes

`apps/football/src/stadium`: architecture, boards, goals. Today: steps of concrete.

- **S1, the kit**: stands from a plan (outline, tiers, rake, gangways, mouths, rails, roof) moulded in a worker, with real seats up close and simple ones far away; seat rows hand their `Seats` to `fans` (contract there, first milestone). Lamps under the roof or on masts hand their places to `light`.
- **S2, four grounds**, each to be known by its outline alone:
  - _bowl_: round, two tiers, open to the sky, thin steel ring roof with cables;
  - _tight_: four steep separate stands, brick, corner gaps with floodlight masts, terraced houses or a power station behind;
  - _canopy_: white membrane roof on slender masts that glows at night;
  - _harbour_: one side open to water with cranes, ferries or a lighthouse.
- **S3, sixteen homes**: colours, materials, name in the seats, screens, banners, tunnel, one landmark or skyline of the city behind each (own silhouettes of well-known places, no real stadium).
- **S4, beside the pitch**: LED boards that move, with invented brands from `clubs` (never too bright, never shimmering), benches, tunnel, corner flags in the wind, camera gantries, photographers' places, substitutes' area, big screens that show score and replay stills.
- **S5, goals**: round posts, net as cloth: simulated on the page or GPU, bulges where the ball hits (cue `net`), hangs right, tied behind; mesh drawn as lines without shimmer (`Material.lines` or a cutout with mips).

Weathered, detailed, believable at 2 m where cameras go: concrete with stains, painted steel, seats with wear. Limits: 300,000 triangles in view on `high`, phone 70,000; 25 draws; ready within 2 s in the worker. End with a cost table.
