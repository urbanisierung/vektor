//! Match rules (Infected). Runs on the server; clients show the state they receive.
//! Foundation stub: the clock runs, nobody gets infected. Owner: ws/game.

use crate::{MAX_CARS, TICK_HZ, world::World};

pub const MATCH_TICKS: u32 = 3 * 60 * TICK_HZ;

/// The discriminants are ABI and wire format.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Lobby = 0,
    Countdown = 1,
    Playing = 2,
    Results = 3,
}

impl Phase {
    pub fn from_u8(v: u8) -> Option<Self> {
        [Self::Lobby, Self::Countdown, Self::Playing, Self::Results]
            .into_iter()
            .find(|p| *p as u8 == v)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Match {
    pub phase: Phase,
    /// Bit per slot.
    pub infected: u8,
    /// Until the phase ends.
    pub ticks_left: u32,
    pub scores: [u16; MAX_CARS],
}

impl Match {
    /// Call once per tick after `World::step`.
    pub fn step(&mut self, _world: &World) {
        self.ticks_left = self.ticks_left.saturating_sub(1);
    }
}
