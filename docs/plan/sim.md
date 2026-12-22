# ws/sim: vehicle physics and collision

Make the car a joy to drive: heavy, predictable, easy to slide and hard to spin. It is the game.

Replace the body of `vehicle::step`; add contacts in `world.rs`. Split files as you like
(`tyre.rs`, `contact.rs`). Signatures of `World` and `vehicle::step` stay, except that a step may
return contacts.

**S1, driving (merge)**

- Rigid body, 1250 kg, inertia from `car::HALF`, two or more substeps per tick.
- Suspension: one ray per wheel against slabs and ramps, spring and damper, anti-roll bars.
  `Wheel.length` is the real compression, `grounded` the ray hit.
- Tyres: longitudinal and lateral slip with a combined friction circle, load sensitive. Wet floor,
  so peak grip near 0.95 with a flat falloff that makes long slides stable.
- Rear-wheel drive with engine curve, six gears, automatic, reverse. Handbrake locks the rear.
- Assists, tuned as constants in one place: countersteer help, speed-dependent steering limit, yaw
  damping, air control. Boost: drains in 2.5 s, refills by drifting.
- `BTN_RESET`: upright on the nearest floor, after 1 s of standing or lying still.

**S2, contacts (merge)**

- Car (oriented box) against level boxes and against cars, impulse based with friction and
  restitution near 0.2. Broad phase: a static grid per deck.
- No tunnelling at 45 m/s. No sticking to pillars: glancing hits slide along.
- Emit `Scrape`, `Crash` and `Land` with position, normal and strength.

**Accept**, each a test unless noted

- Same inputs, same bits: a hash of the state after 60 s with 8 cars is equal native and in Wasm
  (run the Wasm one from `packages/sim-wasm`; hand that test to `ws/net` if it needs an export).
- At rest the body stays within 1 mm for 10 s, on the flat and on a ramp with the brake held.
- 0 to 100 km/h in 4 to 5 s. Top speed 160 to 180 km/h on an endless floor.
- Up and down all three ramps at 50 km/h without leaving the car upside down or below a slab.
- Handbrake turn at 60 km/h, then full throttle and steer: slides at 25 to 50 degrees for 3 s.
- Fuzz: 8 cars, random inputs, 10 minutes: finite, inside the garage, speed below 70 m/s.
- `World::step` with 8 cars under 0.1 ms native in release (report it).

Watch: car landing on a car, wedged under a ramp, wheel over a slab seam, spawn overlap.
Trig only through glam. No `f64`, no `HashMap`, no iteration order that depends on addresses.
