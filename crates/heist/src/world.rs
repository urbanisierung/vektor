//! What players change in the building: doors, glass, light barriers, terminals, the alarm.

use crate::{
    HACKED, Heist, NEEDED, NODES, Operator, Phase, ROVERS, Role, SEATS, Solids, TERMINALS, TICK_HZ,
    TURRETS, button,
    drone::{self, Bump, SEEN},
    level::{self, Bounds, Part},
    weapon::Shot,
};
use netplay::{DT, Input, Turn, glam::Vec3};

/// Ticks without contact until the alarm is over, and for which it locks the doors.
pub const ALARM: u16 = 20 * TICK_HZ as u16;
pub const LOCK: u16 = 10 * TICK_HZ as u16;
/// How near a door opens by itself.
const NEAR: f32 = 2.5;
/// Nobody this near is locked into a door.
const IN_THE_WAY: f32 = 0.7;
const HACK_RANGE: f32 = 2.0;
/// Faster than this is no hovering.
const HOVER: f32 = 3.0;
/// Faster than this breaks glass, and faster than CRASH hurts.
const BREAK: f32 = 5.0;
const CRASH: f32 = 6.0;
const CRASH_DAMAGE: f32 = 8.0;
const GLASS_DAMAGE: u8 = 8;
/// What going through glass leaves of the speed.
const THROUGH_GLASS: f32 = 0.65;
/// Above the roof.
const OUTSIDE: f32 = 8.7;

pub mod door {
    pub const OPEN: u32 = 0;
    pub const CLOSED: u32 = 1;
    pub const LOCKED: u32 = 2;
}

/// What players change in the building. Sent only when it changed.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct World {
    /// Two bits each, see `door`.
    pub doors: u32,
    /// Bit set: on.
    pub lasers: u16,
    pub alert: bool,
    /// Bit set: broken.
    pub panes: u64,
    /// How far each is decrypted, up to HACKED.
    pub terminals: [u8; TERMINALS],
}

/// What a seat did in one tick, for `step` to judge.
#[derive(Clone, Copy, Debug, Default)]
pub(crate) struct Act {
    pub bump: Option<Bump>,
    pub shot: Option<Shot>,
    /// The node that fired an EMP.
    pub emp: Option<usize>,
}

fn apart(b: &Bounds, p: Vec3) -> f32 {
    p.distance(p.clamp(b.min, b.max))
}

impl World {
    /// Before a round: all doors closed, the way out locked.
    pub fn closed() -> Self {
        let mut world = Self::default();
        (0..level::HATCH).for_each(|i| world.set_door(i, door::CLOSED));
        world.set_door(level::HATCH, door::LOCKED);
        world
    }

    /// Solids that let everything through now. Pass it to the queries of `Solids`.
    pub fn open(&self, solid: usize) -> bool {
        match level::part(solid) {
            Part::Fixed => false,
            Part::Door(i) => self.door(i as usize) == door::OPEN,
            Part::Pane(i) => self.panes >> i & 1 != 0,
        }
    }

    pub fn door(&self, i: usize) -> u32 {
        self.doors >> (2 * i) & 3
    }

    pub fn set_door(&mut self, i: usize, state: u32) {
        self.doors = self.doors & !(3 << (2 * i)) | state << (2 * i);
    }

    pub(crate) fn unlock(&mut self) {
        for i in 0..level::HATCH {
            if self.door(i) == door::LOCKED {
                self.set_door(i, door::CLOSED);
            }
        }
    }

    /// Breaks the solid if it is a pane.
    pub(crate) fn shatter(&mut self, solid: usize) -> bool {
        let Part::Pane(i) = level::part(solid) else {
            return false;
        };
        self.panes |= 1 << i;
        true
    }

    pub fn decrypted(&self) -> u32 {
        self.terminals.iter().filter(|t| **t == HACKED).count() as u32
    }

    /// Doors open for whoever comes near, locked ones only for `rover`s.
    fn approach(&mut self, pos: Vec3, rover: bool) {
        for (i, leaf) in level::DOORS[..level::HATCH].iter().enumerate() {
            // the vents above the doors do not count
            let near = pos.y < leaf.max.y + 0.4 && apart(leaf, pos) < NEAR;
            if near && (rover || self.door(i) != door::LOCKED) {
                self.set_door(i, door::OPEN);
            }
        }
    }
}

impl Heist {
    pub fn flies(&self, seat: usize) -> bool {
        self.roles[seat] == Role::Drone && self.drones[seat].alive
    }

    /// Everything `seat` does by itself: the common part of `step` and `predict`.
    pub(crate) fn act(&mut self, level: &Solids, seat: usize, input: Input) -> Act {
        let mut act = Act::default();
        match self.roles[seat] {
            Role::None => {}
            Role::Drone if self.phase == Phase::Countdown => {
                (self.drones[seat].yaw, self.drones[seat].pitch) = (input.yaw, input.pitch);
            }
            Role::Drone => {
                if self.drones[seat].alive {
                    self.world.approach(self.drones[seat].pos, false);
                }
                let before = self.drones[seat].vel;
                let bump = self.drones[seat].step(level, &self.world, input, DT);
                if let Some(bump) = bump.filter(|b| b.speed > BREAK)
                    && self.world.shatter(bump.solid)
                {
                    self.drones[seat].vel = before * THROUGH_GLASS;
                }
                act.bump = bump;
            }
            Role::Security => {
                self.choose(seat, input);
                let node = usize::from(self.operators[seat].node);
                let gun = &mut self.guns[node];
                gun.cooldown = gun.cooldown.saturating_sub(1);
                let emp = self.operators[seat].emp.saturating_sub(1);
                self.operators[seat].emp = emp;
                gun.emp = emp;
                if node >= TURRETS {
                    let (x, y) = if self.phase == Phase::Countdown {
                        (0.0, 0.0)
                    } else {
                        (f32::from(input.x) / 127.0, f32::from(input.y) / 127.0)
                    };
                    self.world.approach(self.rovers[node - TURRETS].pos, true);
                    self.drive_rover(level, node - TURRETS, x, y);
                }
                self.operate(level, seat, input, &mut act);
            }
        }
        act
    }

    /// What `predict` does for the rovers of other guards, before or after the own seat like
    /// `step` moves them: on as they went. A client's picture of them is a few ticks old, and this
    /// is nearer to the server than leaving them standing there.
    pub(crate) fn coast_rovers(&mut self, seats: core::ops::Range<usize>) {
        for i in 0..ROVERS {
            if self
                .guard_at(TURRETS + i)
                .is_some_and(|s| seats.contains(&s))
            {
                let rover = &mut self.rovers[i];
                rover.pos += rover.vel * DT;
            }
        }
    }

    fn drive_rover(&mut self, level: &Solids, i: usize, x: f32, y: f32) {
        let before = self.rovers[i].vel;
        let other = self.rovers[ROVERS - 1 - i];
        if let Some((solid, _)) = self.rovers[i].step(level, &self.world, Some(&other), x, y, DT)
            && self.world.shatter(solid)
        {
            self.rovers[i].vel = before * THROUGH_GLASS;
        }
    }

    /// Switches to another node. One that a guard has stays theirs.
    fn choose(&mut self, seat: usize, input: Input) {
        let Operator {
            node, held, emp, ..
        } = self.operators[seat];
        let node = usize::from(node);
        let free = |n: usize| self.guard_at(n).is_none_or(|s| s == seat);
        let wanted = usize::from(input.buttons >> button::NODE_SHIFT);
        let pressed = |b: u16| input.pressed(b) && u16::from(held) & b == 0;
        let next = if (1..=NODES).contains(&wanted) {
            wanted - 1
        } else if pressed(button::UP) {
            let mut ways = (1..NODES).map(|i| (node + i) % NODES);
            ways.find(|n| free(*n)).unwrap_or(node)
        } else if pressed(button::DOWN) {
            let mut ways = (1..NODES).map(|i| (node + NODES - i) % NODES);
            ways.find(|n| free(*n)).unwrap_or(node)
        } else {
            node
        };
        let next = if free(next) { next } else { node };
        if next != node {
            self.guns[node].charge = 0;
        }
        self.operators[seat] = Operator {
            node: next as u8,
            yaw: input.yaw,
            pitch: input.pitch,
            held: input.buttons as u8,
            emp,
        };
    }

    pub(crate) fn hurt(&mut self, seat: usize, damage: u8) {
        if self.phase != Phase::Playing {
            return;
        }
        let drone = &mut self.drones[seat];
        drone.health = drone.health.saturating_sub(damage);
        if drone.health == 0 {
            drone.alive = false;
        }
    }

    /// Judges what everybody did this tick. Only on the server and offline.
    pub(crate) fn judge(&mut self, turn: &Turn<'_, Self>, acts: &[Act; SEATS]) {
        for (seat, act) in acts.iter().enumerate() {
            if let Some(bump) = act.bump {
                let glass = matches!(level::part(bump.solid), Part::Pane(_));
                let hard = (bump.speed - CRASH).max(0.0) * CRASH_DAMAGE;
                if glass && bump.speed > BREAK {
                    self.hurt(seat, GLASS_DAMAGE);
                } else {
                    self.hurt(seat, hard as u8);
                }
            }
            if let Some(shot) = act.shot {
                self.hit(turn, seat, &shot);
            }
            if let Some(node) = act.emp {
                self.launch(node);
            }
        }
    }

    /// The building during a round.
    pub(crate) fn guard_building(&mut self, level: &Solids) {
        self.watch(level);
        self.light_barriers();
        self.decrypt();
        for seat in 0..SEATS {
            if self.flies(seat) && self.drones[seat].pos.y > OUTSIDE {
                self.escaped |= 1 << seat;
                self.drones[seat].alive = false;
            }
        }
        self.alarm = self.alarm.saturating_sub(1);
        self.lock = self.lock.saturating_sub(1);
        self.world.alert = self.alarm > 0;
    }

    fn raise_alarm(&mut self) {
        if self.alarm == 0 {
            self.lock = LOCK;
        }
        self.alarm = ALARM;
    }

    /// A drone that stays in a guard's picture raises the alarm.
    fn watch(&mut self, level: &Solids) {
        for seat in 0..SEATS {
            let seen = (0..SEATS).any(|guard| {
                self.roles[guard] == Role::Security
                    && self.sees(level, self.operators[guard].node.into(), seat)
            });
            let drone = &mut self.drones[seat];
            drone.seen = if seen {
                (drone.seen + 1).min(SEEN)
            } else {
                drone.seen.saturating_sub(1)
            };
            if drone.seen == SEEN && drone.alive {
                self.raise_alarm();
            }
        }
    }

    /// Every other barrier blinks, all are on during the alarm.
    fn light_barriers(&mut self) {
        let mut on = 0;
        for i in 0..level::LASERS.len() {
            let blink = i % 2 == 0 && (self.ticks_left / TICK_HZ + 2 * i as u32) % 5 < 3;
            on |= u16::from(self.world.alert || blink) << i;
        }
        self.world.lasers = on;
        let crossed = (0..SEATS).any(|s| {
            self.flies(s)
                && level::LASERS.iter().enumerate().any(|(i, b)| {
                    on >> i & 1 != 0 && apart(b, self.drones[s].pos) < 0.7 * drone::RADIUS
                })
        });
        if crossed {
            self.raise_alarm();
        }
    }

    fn decrypt(&mut self) {
        if !self.ticks_left.is_multiple_of(2) {
            return;
        }
        for (i, at) in level::TERMINALS.iter().enumerate() {
            let busy = (0..SEATS).any(|s| {
                let drone = &self.drones[s];
                self.flies(s)
                    && drone.stunned == 0
                    && drone.pos.distance(*at) < HACK_RANGE
                    && drone.vel.length() < HOVER
            });
            if busy && self.world.terminals[i] < HACKED {
                self.world.terminals[i] += 1;
            }
        }
        if self.world.decrypted() >= NEEDED {
            self.world.set_door(level::HATCH, door::OPEN);
        }
    }

    /// Closes the doors behind everybody, and locks them.
    pub(crate) fn close_doors(&mut self) {
        let near = |leaf: &Bounds, reach: f32| {
            let drones = (0..SEATS)
                .filter(|s| self.flies(*s))
                .map(|s| self.drones[s].pos);
            let rovers = self.rovers.iter().map(|r| r.pos);
            drones
                .chain(rovers)
                .any(|p| p.y < leaf.max.y + 0.4 && apart(leaf, p) < reach)
        };
        let guard = |leaf: &Bounds| {
            (0..self.rovers.len()).any(|i| {
                self.guard_at(TURRETS + i).is_some() && apart(leaf, self.rovers[i].pos) < NEAR
            })
        };
        let mut world = self.world;
        for (i, leaf) in level::DOORS[..level::HATCH].iter().enumerate() {
            let open = world.door(i) == door::OPEN;
            let state = if open && (near(leaf, IN_THE_WAY) || guard(leaf)) {
                door::OPEN
            } else if self.lock > 0 {
                door::LOCKED
            } else if open && near(leaf, NEAR) {
                door::OPEN
            } else {
                door::CLOSED
            };
            world.set_door(i, state);
        }
        self.world = world;
    }

    pub(crate) fn rest_rovers(&mut self, level: &Solids) {
        for i in 0..self.rovers.len() {
            if self.guard_at(TURRETS + i).is_none() {
                self.drive_rover(level, i, 0.0, 0.0);
            }
        }
    }
}
