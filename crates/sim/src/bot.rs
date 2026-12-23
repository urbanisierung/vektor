//! Computer drivers. A `Goal` says what a car wants, `Bots::drive` turns it into the same `Input` a
//! player sends. Deterministic: what looks random comes from the tick and the slot.

use crate::{
    MAX_CARS, TICK_HZ,
    car::Car,
    input::{BTN_BOOST, BTN_HANDBRAKE, BTN_RESET, Input},
    nav::{Fields, NODES, Nav, Place, Spot, node},
    world::World,
};
use glam::{Vec2, Vec3};

/// The discriminants are ABI (`set_opponents` in crates/sim-wasm).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Skill {
    Easy = 0,
    #[default]
    Normal = 1,
    Hard = 2,
}

impl Skill {
    pub fn from_u8(v: u8) -> Self {
        match v {
            0 => Self::Easy,
            1 => Self::Normal,
            _ => Self::Hard,
        }
    }
}

/// How a skill drives.
struct Manner {
    /// m/s.
    speed: f32,
    /// Ticks between two looks at the others.
    react: u32,
    /// Seconds a hunter aims ahead of its prey.
    lead: f32,
    boosts: bool,
    /// Ticks a new hunter needs to pull itself together. Its prey gets away from a pile-up.
    daze: u32,
    /// A hunter's share of `speed`.
    hunt: f32,
}

const MANNERS: [Manner; 3] = [
    Manner {
        speed: 11.0,
        react: 40,
        lead: 0.0,
        boosts: false,
        daze: 150,
        hunt: 0.9,
    },
    Manner {
        speed: 15.0,
        react: 18,
        lead: 0.3,
        boosts: true,
        daze: 110,
        hunt: 0.93,
    },
    Manner {
        speed: 21.0,
        react: 8,
        lead: 0.5,
        boosts: true,
        daze: 60,
        hunt: 1.0,
    },
];

/// Masks have a bit per slot. Inactive cars and the driver itself in them are ignored.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Goal {
    /// Stand still.
    Stop,
    /// Tour the garage.
    #[default]
    Wander,
    /// Drive to a point on a floor and stay there.
    Go(Vec3),
    /// Ram the one of these cars that is easiest to reach.
    Catch(u8),
    /// Keep away from these cars.
    Avoid(u8),
    /// The same without leaving this deck.
    Hold(u8),
}

/// How far ahead a driver looks, m.
const SIGHT: f32 = 22.0;
/// Metres kept between the car's middle and concrete.
const PAD: f32 = 1.2;
/// The point a driver steers for runs this far ahead of the car around a corner, m.
const CARROT: f32 = 7.0;
/// m/s in a sharp corner.
const CORNER_SPEED: f32 = 6.0;
/// Ticks between two looks at the road.
const LOOK: u32 = 3;
/// Braking a driver counts on, m/s^2.
const BRAKING: f32 = 7.0;
/// Headings tried to either side of the wanted one, rad.
const TURNS: [f32; 8] = [0.0, 0.12, 0.26, 0.42, 0.62, 0.9, 1.25, 1.7];
/// A goal point counts as reached within this, m.
const ARRIVED: f32 = 3.0;
/// Ticks without moving before backing out, and how long to back out.
const STUCK: u32 = 25;
const BACK_OUT: u32 = 90;
/// Failed attempts before the car is put back on the road.
const ATTEMPTS: u32 = 3;
/// Reset needs a second of standing still first.
const RESET: u32 = 3 * TICK_HZ;

#[derive(Clone, Copy, Debug, Default)]
struct Driver {
    goal: Goal,
    /// Chosen car or waypoint, by goal.
    target: usize,
    /// Where to steer for, and over which ramp.
    aim: Vec2,
    via: Option<usize>,
    /// Metres to the next sharp corner.
    corner: f32,
    /// The aim is the goal itself, not a waypoint.
    last_leg: bool,
    /// Metres to the prey or from the closest pursuer.
    gap: f32,
    /// Chosen heading and the free road along it.
    heading: Vec2,
    free: f32,
    /// Free road ahead of the nose and behind the tail.
    front: f32,
    rear: f32,
    still: u32,
    backing: u32,
    attempts: u32,
    resetting: u32,
    dazed: u32,
}

/// What the drivers are called, by slot. UTF-8, zero padded.
pub const NAMES: [[u8; 16]; MAX_CARS] = [
    *b"Moss\0\0\0\0\0\0\0\0\0\0\0\0",
    *b"Juno\0\0\0\0\0\0\0\0\0\0\0\0",
    *b"Brick\0\0\0\0\0\0\0\0\0\0\0",
    *b"Vesna\0\0\0\0\0\0\0\0\0\0\0",
    *b"Otto\0\0\0\0\0\0\0\0\0\0\0\0",
    *b"Pixel\0\0\0\0\0\0\0\0\0\0\0",
    *b"Lumen\0\0\0\0\0\0\0\0\0\0\0",
    *b"Rook\0\0\0\0\0\0\0\0\0\0\0\0",
];

/// The memory of all computer drivers.
#[derive(Clone, Debug)]
pub struct Bots {
    pub skill: Skill,
    nav: Nav,
    drivers: [Driver; MAX_CARS],
}

fn scramble(a: u32, b: u32) -> u32 {
    let mut h = a ^ b.wrapping_mul(0x9e37_79b9);
    h = (h ^ (h >> 16)).wrapping_mul(0x7feb_352d);
    h = (h ^ (h >> 15)).wrapping_mul(0x846c_a68b);
    h ^ (h >> 16)
}

fn flat(v: Vec3) -> Vec2 {
    Vec2::new(v.x, v.z)
}

/// Slots of the active cars in `mask` without `slot`.
fn others(world: &World, mask: u8, slot: usize) -> impl Iterator<Item = usize> {
    (0..MAX_CARS).filter(move |&i| i != slot && mask & (1 << i) != 0 && world.cars[i].active)
}

impl Bots {
    /// The level must be `Level::deck9`: the drivers know its ways.
    pub fn new(world: &World, skill: Skill) -> Self {
        Self {
            skill,
            nav: Nav::new(&world.level),
            drivers: [Driver::default(); MAX_CARS],
        }
    }

    /// Every driver starts from scratch.
    pub fn restart(&mut self, skill: Skill) {
        self.skill = skill;
        self.drivers = [Driver::default(); MAX_CARS];
    }

    /// The input for the car in `slot` in the next `World::step`. Call it once per tick.
    pub fn drive(&mut self, world: &World, slot: usize, goal: Goal) -> Input {
        let car = &world.cars[slot];
        if !car.active || goal == Goal::Stop {
            self.drivers[slot] = Driver::default();
            return Input {
                buttons: BTN_HANDBRAKE,
                ..Input::default()
            };
        }
        let manner = &MANNERS[self.skill as usize];
        let turn = world.tick.wrapping_add(slot as u32 * 5);
        let changed = core::mem::discriminant(&self.drivers[slot].goal)
            != core::mem::discriminant(&goal)
            || self.drivers[slot].heading == Vec2::ZERO;
        self.drivers[slot].goal = goal;
        if changed {
            let driver = &mut self.drivers[slot];
            driver.target = usize::MAX;
            driver.dazed = match goal {
                Goal::Catch(_) => manner.daze,
                _ => 0,
            };
        }
        if changed || turn.is_multiple_of(manner.react) {
            self.decide(world, slot);
        }
        if changed || turn.is_multiple_of(LOOK) {
            self.route(world, slot);
            self.look(world, slot);
        }
        self.pedals(world, slot)
    }

    /// Chooses the prey or the waypoint to make for.
    fn decide(&mut self, world: &World, slot: usize) {
        let nav = &self.nav;
        let driver = &self.drivers[slot];
        let me = Spot::of(world.cars[slot].pos);
        let spot = |i: usize| Spot::of(world.cars[i].pos);
        let (mut target, mut gap) = (driver.target, 0.0);
        match driver.goal {
            Goal::Stop | Goal::Go(_) => {}
            Goal::Catch(mask) => {
                let field = nav.field(me);
                let mut best = f32::INFINITY;
                target = usize::MAX;
                for i in others(world, mask, slot) {
                    // Spread out: a car that others are after already looks further away.
                    let rivals = (0..MAX_CARS)
                        .filter(|&r| {
                            let r_goal = self.drivers[r].goal;
                            r != slot
                                && matches!(r_goal, Goal::Catch(_))
                                && self.drivers[r].target == i
                        })
                        .count() as f32;
                    let far = nav.distance(spot(i), me, &field);
                    let cost = far + 14.0 * rivals - if i == driver.target { 8.0 } else { 0.0 };
                    if cost < best {
                        (best, target, gap) = (cost, i, far);
                    }
                }
            }
            Goal::Avoid(mask) | Goal::Hold(mask) => {
                let hold = matches!(driver.goal, Goal::Hold(_));
                let deck = match me.place {
                    Place::Deck(d) => d,
                    Place::Ramp(r) => r + 1,
                };
                let mut fields: Fields = [None; MAX_CARS];
                gap = f32::INFINITY;
                let mine = nav.field(me);
                for i in others(world, mask, slot) {
                    let theirs = nav.field(spot(i));
                    gap = gap.min(nav.distance(me, spot(i), &theirs));
                    fields[i] = Some(theirs);
                }
                let mut best = f32::NEG_INFINITY;
                let kept = target;
                for n in 0..NODES {
                    if mine[n] < 12.0 || (hold && node(n).place != Place::Deck(deck)) {
                        continue;
                    }
                    let theirs = fields
                        .iter()
                        .flatten()
                        .map(|f| f[n])
                        .fold(90.0_f32, f32::min);
                    let mut score = theirs - 0.6 * mine[n];
                    if theirs < mine[n] + 4.0 {
                        score -= 60.0;
                    }
                    if n == kept {
                        score += 15.0;
                    }
                    score += (scramble(world.tick / 256, (slot * NODES + n) as u32) % 8) as f32;
                    // Not all through the same gap.
                    score -= 30.0
                        * others(world, 0xff, slot)
                            .filter(|&i| {
                                let other = &self.drivers[i];
                                matches!(other.goal, Goal::Avoid(_))
                                    && other.target < NODES
                                    && nav.apart(n, other.target) < 20.0
                            })
                            .count() as f32;
                    if score > best {
                        (best, target) = (score, n);
                    }
                }
            }
            Goal::Wander => {
                if target >= NODES || nav.field(me)[target] < 6.0 {
                    target = scramble(world.tick, slot as u32) as usize % NODES;
                }
            }
        }
        let driver = &mut self.drivers[slot];
        (driver.target, driver.gap) = (target, gap);
    }

    /// The next point on the way.
    fn route(&mut self, world: &World, slot: usize) {
        let driver = &mut self.drivers[slot];
        let me = Spot::of(world.cars[slot].pos);
        let to = match driver.goal {
            Goal::Go(at) => Spot::of(at + Vec3::Y * crate::car::RIDE_HEIGHT),
            Goal::Catch(_) => match world.cars.get(driver.target) {
                Some(prey) if prey.active => Spot::of(prey.pos),
                _ => me,
            },
            _ => node(driver.target.min(NODES - 1)),
        };
        let field = self.nav.field(to);
        let (corner, via) = self.nav.next(me, to, &field);
        (driver.aim, driver.via) = (corner.at, via);
        driver.last_leg = corner.at == to.at && corner.place == to.place;
        driver.corner = f32::INFINITY;
        let far = me.at.distance(corner.at);
        if driver.last_leg {
            if let Goal::Go(_) = driver.goal {
                // Arrive slowly.
                driver.corner = far + ARRIVED;
            }
        } else {
            // Follow the way around the corner instead of driving up to it.
            let (then, via) = self.nav.next(corner, to, &field);
            let into = (corner.at - me.at).normalize_or_zero();
            let out = (then.at - corner.at).normalize_or_zero();
            if into.dot(out) < 0.8 {
                driver.corner = far;
            }
            if far < CARROT && corner.place == me.place {
                driver.aim = corner.at + out * (CARROT - far);
                driver.via = via;
            }
        }
        if driver.last_leg
            && let Goal::Catch(_) = driver.goal
            && let Some(prey) = world.cars.get(driver.target)
        {
            // Aim ahead, but not so far that a hunter beside its prey turns away from it.
            driver.gap = me.at.distance(to.at);
            let lead = MANNERS[self.skill as usize].lead.min(driver.gap / 20.0);
            driver.aim += flat(prey.vel) * lead;
        }
    }

    /// Picks the heading with the most open road among those that lead to the aim.
    fn look(&mut self, world: &World, slot: usize) {
        let car = &world.cars[slot];
        let driver = &self.drivers[slot];
        let me = Spot::of(car.pos);
        let way = driver.aim - me.at;
        let far = way.length();
        let straight = if far > 0.1 {
            way / far
        } else {
            flat(car.forward()).normalize_or(Vec2::X)
        };
        let prey = matches!(driver.goal, Goal::Catch(_)).then_some(driver.target);
        let feared = match driver.goal {
            Goal::Avoid(mask) | Goal::Hold(mask) => mask,
            _ => 0,
        };
        // Beyond the aim the road does not matter much; the wall behind it does for the speed.
        let need = far.clamp(4.0, SIGHT);
        let mut best = (f32::NEG_INFINITY, straight, 0.0);
        for (k, turn) in TURNS.into_iter().enumerate() {
            for sign in [1.0, -1.0] {
                if k == 0 && sign < 0.0 {
                    continue;
                }
                let dir = Vec2::from_angle(sign * turn).rotate(straight);
                let open = self.nav.clear(me, dir, SIGHT, PAD, driver.via);
                let mut free = open;
                for i in others(world, 0xff, slot) {
                    let other = &world.cars[i];
                    if Some(i) == prey || (other.pos.y - car.pos.y).abs() > 1.8 {
                        continue;
                    }
                    let room = if feared & (1 << i) != 0 { 4.0 } else { 2.2 };
                    let to = flat(other.pos + other.vel * 0.3) - me.at;
                    let along = to.dot(dir);
                    if along > 0.0 && (to - dir * along).length() < room {
                        free = free.min((along - room).max(0.0));
                    }
                }
                let score = (free / need).min(1.0) * 2.0 - turn + 0.25 * dir.dot(driver.heading);
                if score > best.0 {
                    best = (score, dir, free);
                }
            }
        }
        let nose = flat(car.forward()).normalize_or(Vec2::X);
        // Tighter: this is about what the car would really hit.
        let run = |dir: Vec2| self.nav.clear(me, dir, SIGHT, 0.8, driver.via);
        let (front, rear) = (run(nose), run(-nose));
        let driver = &mut self.drivers[slot];
        (_, driver.heading, driver.free) = best;
        (driver.front, driver.rear) = (front, rear);
    }

    fn pedals(&mut self, world: &World, slot: usize) -> Input {
        let car: &Car = &world.cars[slot];
        let manner = &MANNERS[self.skill as usize];
        let driver = &mut self.drivers[slot];
        let me = Spot::of(car.pos);
        let speed = car.vel.length();
        let ahead = flat(car.forward());
        let right = Vec2::new(-ahead.y, ahead.x);

        if driver.resetting > 0 {
            driver.resetting -= 1;
            // Standing up again starts a new count of still ticks.
            if driver.resetting < RESET - 5 && car.still == 0 && car.rot.mul_vec3(Vec3::Y).y > 0.7 {
                driver.resetting = 0;
            }
            return Input {
                buttons: BTN_RESET | BTN_HANDBRAKE,
                ..Input::default()
            };
        }
        if let Goal::Go(_) = driver.goal
            && driver.last_leg
            && me.at.distance(driver.aim) < ARRIVED
        {
            (driver.still, driver.attempts) = (0, 0);
            return Input {
                brake: if speed > 1.0 { 255 } else { 0 },
                buttons: BTN_HANDBRAKE,
                ..Input::default()
            };
        }

        if driver.dazed > 0 {
            driver.dazed -= 1;
            return Input {
                brake: if speed > 3.0 { 120 } else { 0 },
                ..Input::default()
            };
        }

        // Positive to the right.
        let angle = Vec2::new(ahead.dot(driver.heading), right.dot(driver.heading)).to_angle();
        if speed > 4.0 {
            driver.attempts = 0;
        }
        driver.still = if speed < 0.8 { driver.still + 1 } else { 0 };
        if driver.still > STUCK && driver.backing == 0 {
            driver.still = 0;
            driver.attempts += 1;
            // With a wall behind, forward at full lock is the way out.
            driver.backing = if driver.rear > 2.0 { BACK_OUT } else { 0 };
            if driver.attempts > ATTEMPTS || car.rot.mul_vec3(Vec3::Y).y < 0.5 {
                (driver.attempts, driver.backing) = (0, 0);
                driver.resetting = RESET;
            }
        }
        let turn = angle.abs();
        // No room to swing around: back out at once.
        if driver.backing == 0
            && turn > 0.7
            && speed < 4.0
            && driver.front < 3.0
            && driver.rear > 4.0
        {
            driver.backing = BACK_OUT;
        }
        if driver.backing > 0 {
            driver.backing -= 1;
            if driver.still > 35
                || (driver.front > 7.0 && driver.backing < BACK_OUT / 2)
                || turn < 0.4 && driver.front > 3.0
            {
                driver.backing = 0;
            }
            return Input {
                steer: if angle > 0.0 { -127 } else { 127 },
                brake: 255,
                ..Input::default()
            };
        }

        let mut wanted = (manner.speed * (1.15 - turn)).clamp(4.5, manner.speed);
        if matches!(driver.goal, Goal::Catch(_)) {
            wanted *= manner.hunt;
        }
        if matches!(me.place, Place::Ramp(_)) {
            wanted = wanted.min(14.0);
        }
        let hunting = matches!(driver.goal, Goal::Catch(_)) && driver.last_leg;
        let pressed = match driver.goal {
            Goal::Catch(_) => driver.gap < 30.0,
            Goal::Avoid(_) | Goal::Hold(_) => driver.gap < 20.0,
            // The road to an exit or the roof is a race.
            Goal::Go(_) => !driver.last_leg,
            _ => {
                wanted *= 0.75;
                false
            }
        };
        // Until the car has turned, it is the wall before the nose that counts.
        let road = if turn > 0.3 && !hunting {
            driver.free.min(driver.front + 2.0)
        } else {
            driver.free
        };
        let room = (road - 1.0).max(0.0);
        let too_fast = speed * speed > 2.0 * BRAKING * room && speed > 5.0;
        let brake_for = (driver.corner - CARROT).max(0.0);
        let too_fast =
            too_fast || speed * speed > CORNER_SPEED * CORNER_SPEED + 2.0 * BRAKING * brake_for;
        let braking = too_fast || speed > wanted + 2.0;
        let mut buttons = 0;
        // Swing the tail around: that is faster, looks good and fills the boost.
        if turn > 0.75 && speed > 7.5 && !hunting {
            buttons |= BTN_HANDBRAKE;
        }
        if manner.boosts && pressed && turn < 0.15 && driver.free > 15.0 && !braking {
            buttons |= BTN_BOOST;
        }
        Input {
            steer: ((angle * 2.2).clamp(-1.0, 1.0) * 127.0) as i8,
            throttle: if braking {
                0
            } else if speed < wanted {
                255
            } else {
                60
            },
            brake: if braking { 200 } else { 0 },
            buttons,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::level::{Level, STOREY};

    fn world(slots: usize) -> World {
        let mut w = World::new(Level::deck9());
        (0..slots).for_each(|s| w.spawn(s));
        w
    }

    /// Ticks until `done`, at most `max`.
    fn run(
        w: &mut World,
        bots: &mut Bots,
        max: u32,
        goal: impl Fn(&World, usize) -> Goal,
        done: impl Fn(&World) -> bool,
    ) -> Option<u32> {
        (0..max).find(|_| {
            let mut inputs = [Input::default(); MAX_CARS];
            for (slot, input) in inputs.iter_mut().enumerate() {
                if w.cars[slot].active {
                    *input = bots.drive(w, slot, goal(w, slot));
                }
            }
            w.step(&inputs);
            done(w)
        })
    }

    #[test]
    fn drives_to_the_roof_and_stays() {
        for skill in [Skill::Easy, Skill::Normal, Skill::Hard] {
            let mut w = world(1);
            let mut bots = Bots::new(&w, skill);
            let roof = Vec3::new(-10.0, 3.0 * STOREY, -5.0);
            let near = |w: &World| (w.cars[0].pos - roof).length() < ARRIVED + 1.0;
            let ticks = run(&mut w, &mut bots, 60 * 60, |_, _| Goal::Go(roof), near);
            assert!(ticks.is_some(), "{skill:?} at {}", w.cars[0].pos);
            run(&mut w, &mut bots, 300, |_, _| Goal::Go(roof), |_| false);
            assert!(near(&w) && w.cars[0].vel.length() < 0.5);
        }
    }

    #[test]
    fn catches_a_parked_car_on_any_deck() {
        for (x, deck, z) in [
            (20.0, 0, 3.0),
            (-28.0, 1, 18.0),
            (8.0, 0, 12.0),
            (0.0, 3, -18.0),
        ] {
            let mut w = world(2);
            w.cars[1].pos = Vec3::new(x, deck as f32 * STOREY + 0.7, z);
            let mut bots = Bots::new(&w, Skill::Normal);
            let goal = |_: &World, s: usize| if s == 0 { Goal::Catch(!1) } else { Goal::Stop };
            let hit = |w: &World| (w.cars[0].pos - w.cars[1].pos).length() < 4.4;
            let ticks = run(&mut w, &mut bots, 60 * 60, goal, hit);
            assert!(ticks.is_some(), "{x} {deck} {z}: at {}", w.cars[0].pos);
        }
    }

    #[test]
    fn a_car_on_its_roof_gets_back_on_the_road() {
        let mut w = world(1);
        w.cars[0].rot = glam::Quat::from_rotation_z(core::f32::consts::PI);
        w.cars[0].pos.y = 0.5;
        let mut bots = Bots::new(&w, Skill::Normal);
        let away = |w: &World| w.cars[0].vel.length() > 5.0;
        assert!(run(&mut w, &mut bots, 60 * 10, |_, _| Goal::Wander, away).is_some());
    }

    #[test]
    fn the_same_match_twice_gives_the_same_bits() {
        let play = || {
            let mut w = world(8);
            let mut bots = Bots::new(&w, Skill::Hard);
            let goal = |_: &World, s: usize| {
                if s < 2 {
                    Goal::Catch(!3)
                } else {
                    Goal::Avoid(3)
                }
            };
            run(&mut w, &mut bots, 1200, goal, |_| false);
            w.cars
        };
        assert_eq!(play(), play());
    }
}
