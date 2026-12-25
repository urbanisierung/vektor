# air: light, weather and everything alive

`apps/hudson/src/{sky,weather}.ts` and `apps/hudson/src/life` do much of this over New York. Move what both can use to `packages/shell` (Hudson's stills stay the same) or write anew what differs.

1. **Hours:** a day of light in 20 minutes by default, held at any hour by the player (`?hour=`), latitude 50 north. Morning haze, long evenings, blue hour with windows and street lamps coming on one after the other. Night is beautiful and readable, never black.
2. **Seasons and weather** from the sim's calendar and the scenario: spring green, high summer, autumn colours, snow on roofs and ground, rain with wet streets, fog in the valley, thunder far away. Weather is chosen by the calendar's seed, so it is the same after loading.
3. **Trees** first (A1): woods of the land's cover as real woods with edges, single trees in meadows, avenue trees along streets, trees on plots (tile data of `town`, places of `civic`). Gone where somebody builds, the same change as the ground's. Three levels of detail and pictures far away; woods of 60,000 trees from 3 km high within the limits.
4. **Life without a purpose:** birds, boats and their wakes, sheep and cows outside the city, smoke by the sim's industry and heating (reads tables, no numbers of its own), steam, flags, clouds' shadows, hot air balloons on summer mornings.
5. **Lamps:** street lamps along all roads, by kind of road; lit windows by the share of people at home. From high up the night city is what everybody will take pictures of.

Limits: 12 draws, 1 ms GPU on high, 0.3 ms on the main thread, no allocation. On `phone` fewer and nearer. Cars and people on foot belong to `traffic`.
