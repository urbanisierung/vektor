//! The wardens. None yet: this is the shape of their state, which the picture already reads.

use crate::{hero::Hero, now::Now};
use netplay::glam::Vec3;

pub const MAX_FOES: usize = 24;

/// `FoeKind` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    #[default]
    None,
    Mower,
    Picker,
    Roller,
    CrowScarer,
    Lampbearer,
    Bell,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Foe {
    pub kind: Kind,
    pub pos: Vec3,
    pub yaw: f32,
    /// Free for the wardens' session: what it does, and for how many ticks.
    pub act: u8,
    pub since: u16,
    /// 0..1.
    pub health: f32,
    /// In shade: a statue.
    pub held: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Foes(pub [Foe; MAX_FOES]);

impl Foes {
    /// Lamps that they carry: call `lights.add(Glow::lamp(p))` for each near one.
    pub fn light_up(&self, _: &mut crate::light::Lights) {}

    /// `Now::lit` tells what is held, `Now::shapes` and `Now::feel` what is in the way.
    pub fn step(&mut self, _: &Now<'_>, _: &mut Hero) {}
}
