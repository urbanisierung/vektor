# life: the city moves

`apps/hudson/src/life`. From above a city lives by what moves in it, and stands dead without. Everything here is picture only, by seed and clock, no sim, no collisions; near more, far less, far away only lights.

1. **Cars** (first): on the map's roads along their real direction, right side, stopping in waves at lights along the avenues; yellow cabs in Manhattan, buses, lorries; parked cars at kerbs. White lamps towards you, red ones away from you: at night rivers of light on every avenue and
   highway out to 8 km. Thousands, placed on the GPU: one draw per shape. Invented shapes, no brands.
2. **Trees**: the 67,000 of the map, avenues and parks filled in from `wood` and `grass`; Central Park as a forest with clearings. Longshadow's trees and far pictures (`apps/longshadow/src/land/plants`, `Engine.addImpostor`) are the start: move what both need to
   `packages/shell`, changing nothing there. Colours by day of the year: green, New England autumn, bare, snow.
3. **Water**: the orange ferry between Whitehall and St. George, small ferries on the East River, barges with tugs, sailing boats in the Upper Bay, container ships under the Verrazzano, each with a wake in `engine-ground`'s map.
4. **Air**: draws the sim's traffic (contract by `flight`): helicopters, airliners with lamps, a blimp; flocks of pigeons over roofs and gulls at the ferry.
5. **Small things**: steam from street vents and chimneys, flags in the wind of `Weather`, cranes, elevated trains, the fountain in the park, people as dots with shadows on Times Square, the park's lawns and the Brooklyn Bridge's walk.

Limits: 1 ms GPU in all, 0.3 ms main thread, 12 draws, no allocation per frame.
