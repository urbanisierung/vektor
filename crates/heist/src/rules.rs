//! The course of a match: lobby, countdown, round, results, and who plays which side.

use crate::{
    Backstage, Gun, HACKED, Heist, Phase, ROUND_TICKS, Role, SEATS, TICK_HZ, TURRETS,
    drone::{Drone, RECHARGE},
    level,
    rover::Rover,
    world::World,
};

pub const COUNTDOWN_TICKS: u32 = 5 * TICK_HZ;
pub const RESULTS_TICKS: u32 = 10 * TICK_HZ;

/// One guard for up to four players, two for more, none for one alone.
fn guards_for(players: usize) -> usize {
    match players {
        0 | 1 => 0,
        2..=4 => 1,
        _ => 2,
    }
}

impl Heist {
    fn count(&self, role: Role) -> usize {
        self.roles.iter().filter(|r| **r == role).count()
    }

    fn players(&self) -> usize {
        SEATS - self.count(Role::None)
    }

    /// At least half of the drones. Nobody makes it easier by leaving.
    fn count_needed(&mut self) {
        let half = self.count(Role::Drone).div_ceil(2) as u8;
        self.needed = self.needed.max(half);
    }

    /// The part of `referee` that a client can foresee.
    pub(crate) fn foresee_clock(&mut self) {
        self.ticks_left = self.ticks_left.saturating_sub(1);
        if self.phase == Phase::Countdown && self.ticks_left == 0 {
            self.play();
        }
        self.lock = self.lock.saturating_sub(1);
        if self.lock == 0 {
            self.world.unlock();
        }
    }

    fn play(&mut self) {
        self.phase = Phase::Playing;
        self.ticks_left = ROUND_TICKS;
        self.winner = Role::None;
    }

    /// The side a newcomer takes until the next round.
    pub(crate) fn enter(&mut self, seat: usize) {
        self.roles[seat] = match (seat, self.backstage.wish) {
            (0, Role::Security) => Role::Security,
            (0, Role::Drone) => Role::Drone,
            _ if self.count(Role::Security) < guards_for(self.players() + 1) => Role::Security,
            _ => Role::Drone,
        };
        let bit = 1 << seat;
        let backstage = &mut self.backstage;
        // One fresh start per seat and round, or leaving and coming back would cheat death.
        let dead = backstage.lost & bit != 0 && backstage.reborn & bit != 0;
        if backstage.lost & bit != 0 {
            backstage.reborn |= bit;
        }
        self.place(seat);
        self.count_needed();
        let health = core::mem::take(&mut self.backstage.health[seat]);
        if self.phase == Phase::Playing && self.roles[seat] == Role::Drone && health > 0 {
            self.drones[seat].health = health;
            self.drones[seat].recharge = RECHARGE;
        }
        if self.phase == Phase::Playing && (dead || self.escaped & bit != 0) {
            self.drones[seat].alive = false;
        }
    }

    /// Puts a seat where its side starts.
    fn place(&mut self, seat: usize) {
        let before = |role| self.roles[..seat].iter().filter(|r| **r == role).count();
        match self.roles[seat] {
            Role::None => {}
            Role::Drone => self.drones[seat] = Drone::at(level::spawn(before(Role::Drone))),
            Role::Security => {
                self.drones[seat] = Drone::default();
                let node = (0..TURRETS).find(|n| {
                    !(0..SEATS).any(|s| {
                        s != seat
                            && self.roles[s] == Role::Security
                            && usize::from(self.operators[s].node) == *n
                    })
                });
                self.operators[seat].node = node.unwrap_or(0) as u8;
            }
        }
    }

    /// Hands out the sides for the next round, taking turns as guards.
    fn assign(&mut self) {
        let wish = self.backstage.wish;
        let players = self.players();
        let mut guards = guards_for(players);
        let seated = self.roles.map(|r| r != Role::None);
        self.roles = seated.map(|s| if s { Role::Drone } else { Role::None });
        if wish == Role::Security && seated[0] {
            self.roles[0] = Role::Security;
            guards = guards.saturating_sub(1);
        }
        let first = usize::from(self.backstage.turn);
        for i in 0..SEATS {
            let seat = (first + i) % SEATS;
            if guards > 0 && self.roles[seat] == Role::Drone && !(seat == 0 && wish == Role::Drone)
            {
                self.roles[seat] = Role::Security;
                self.backstage.turn = ((seat + 1) % SEATS) as u8;
                guards -= 1;
            }
        }
    }

    fn start(&mut self) {
        self.assign();
        self.backstage = Backstage {
            lost: 0,
            reborn: 0,
            health: [0; SEATS],
            ..self.backstage
        };
        self.needed = 0;
        self.count_needed();
        self.phase = Phase::Countdown;
        self.ticks_left = COUNTDOWN_TICKS;
        self.world = World::closed();
        self.rovers = level::ROVERS.map(Rover::at);
        self.guns = Gun::parked();
        self.bolts = Default::default();
        (self.escaped, self.alarm, self.lock) = (0, 0, 0);
        self.operators = Default::default();
        // no guard keeps a node while the others are placed
        self.operators.iter_mut().for_each(|o| o.node = u8::MAX);
        (0..SEATS).for_each(|seat| self.place(seat));
        self.operators
            .iter_mut()
            .filter(|o| o.node == u8::MAX)
            .for_each(|o| o.node = 0);
    }

    /// A round for one: no end, two terminals are done, and a wreck starts again.
    fn teach(&mut self) {
        self.ticks_left = self.ticks_left.saturating_sub(1);
        if self.phase != Phase::Playing {
            self.play();
            self.world = World::closed();
            self.world.terminals[3..].fill(HACKED);
            self.drones[0] = Drone::at(level::LESSON);
        } else if self.ticks_left == 0 {
            self.ticks_left = ROUND_TICKS;
        }
        if !self.drones[0].alive && self.escaped == 0 {
            self.drones[0] = Drone::at(level::LESSON);
        }
    }

    /// Clock and phases, after everything has moved.
    pub(crate) fn referee(&mut self) {
        if self.backstage.lesson {
            return self.teach();
        }
        let both = self.count(Role::Drone) > 0 && self.count(Role::Security) > 0;
        self.ticks_left = self.ticks_left.saturating_sub(1);
        if !both {
            // alone: a building to fly around in
            if self.phase != Phase::Lobby {
                self.phase = Phase::Lobby;
                self.ticks_left = 0;
                self.winner = Role::None;
                if self.players() > 1 {
                    self.start();
                }
            }
            return;
        }
        match self.phase {
            Phase::Lobby => self.start(),
            Phase::Countdown if self.ticks_left == 0 => self.play(),
            Phase::Playing => {
                for seat in 0..SEATS {
                    if self.roles[seat] == Role::Drone && !self.drones[seat].alive {
                        self.backstage.lost |= 1 << seat;
                    }
                }
                let alive = (0..SEATS).filter(|s| self.flies(*s)).count() as u32;
                let out = self.escaped.count_ones();
                if out >= self.needed.into() {
                    self.finish(Role::Drone);
                } else if out + alive < self.needed.into() || self.ticks_left == 0 {
                    self.finish(Role::Security);
                }
            }
            Phase::Results if self.ticks_left == 0 => self.start(),
            _ => {}
        }
    }

    fn finish(&mut self, winner: Role) {
        self.winner = winner;
        self.phase = Phase::Results;
        self.ticks_left = RESULTS_TICKS;
    }
}
