//! The hour, and what lies in the light. The rule of the game: see `lit`.

use crate::{
    Valley, flags, map,
    maths::{mix, ramp, sin_cos},
    places::needle,
};
use netplay::{Reader, Writer, glam::Vec3, solid::Solid};

/// Ticks in which the sun moves to another hour.
pub const TURN: u8 = 180;
/// How far a lamp wakes held things, metres.
pub const LAMP: f32 = 6.0;
/// Of the beam of a mirror, how far from its middle.
pub const BEAM: f32 = 0.9;
/// The parasol's canopy: half its width, and its middle above the ground it is planted in.
pub const CANOPY: f32 = 1.1;
pub const POLE: f32 = 1.5;
/// Shade from farther away than this is not looked for.
const FAR: f32 = 1600.0;

/// `Hour` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Hour {
    /// Twenty to five, where it stopped.
    #[default]
    Held,
    Six,
    Nine,
    Noon,
    Dusk,
    Midnight,
}

/// Of the sun: compass degrees (0 north, 90 east) and degrees above the horizon.
const SUN: [(f32, f32); 6] = [
    (255.0, 20.0),
    (97.0, 7.0),
    (135.0, 32.0),
    (180.0, 54.0),
    (277.0, 5.0),
    (360.0, -35.0),
];

impl Hour {
    pub fn from_u8(v: u8) -> Option<Self> {
        use Hour::{Dusk, Held, Midnight, Nine, Noon, Six};
        [Held, Six, Nine, Noon, Dusk, Midnight]
            .get(usize::from(v))
            .copied()
    }
    /// Set once the player may turn to this hour.
    pub fn flag(self) -> u16 {
        flags::HOURS + self as u16
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Light {
    pub from: Hour,
    pub to: Hour,
    /// Ticks left until `to`.
    pub left: u8,
}

impl Light {
    pub fn turn(&mut self, to: Hour) {
        if !self.turning() && to != self.to {
            *self = Self {
                from: self.to,
                to,
                left: TURN,
            };
        }
    }
    pub fn turning(&self) -> bool {
        self.left > 0
    }
    pub fn step(&mut self) {
        self.left = self.left.saturating_sub(1);
    }

    /// Unit, towards the sun; below the horizon at midnight.
    pub fn sun(&self) -> Vec3 {
        let t = 1.0 - f32::from(self.left) / f32::from(TURN);
        let t = ramp(0.0, 1.0, t);
        let ((a, e), (b, f)) = (SUN[self.from as usize], SUN[self.to as usize]);
        let (sin, cos) = sin_cos(mix(a, b, t).to_radians());
        let (up, flat) = sin_cos(mix(e, f, t).to_radians());
        Vec3::new(sin * flat, up, -cos * flat)
    }

    /// Whether held matter at `p` goes on: the sun sees it, or a lamp or beam reaches it.
    pub fn lit(&self, valley: &Valley, p: Vec3, lights: &Lights) -> bool {
        let glows = lights.glows().iter().any(|g| g.reaches(p, 0.0));
        glows || self.sees(valley, p, lights, None)
    }

    /// The same without the parasol: whether light belongs here.
    pub fn open(&self, valley: &Valley, p: Vec3, lights: &Lights) -> bool {
        let mut glows = lights.glows().iter();
        glows.any(|g| g.reaches(p, 0.0))
            || self.over_land(valley, p + Vec3::Y * 0.3, lights) && {
                let sun = self.sun();
                let walls = valley.field.shapes();
                let glass = needle::in_hall(p);
                let through = |i: usize| glass && walls.solids.get(i).is_some_and(needle::is_dial);
                walls.ray(p, sun, FAR, through).is_none()
                    && !valley.plants.shade(&valley.land, p, sun, FAR)
            }
    }

    /// The same for held thing `own` with its middle at `p`: it neither shades nor lights itself, and a beam only has to
    /// meet its outside, `wide` from the middle.
    pub fn lit_thing(
        &self,
        valley: &Valley,
        p: Vec3,
        lights: &Lights,
        own: u16,
        wide: f32,
    ) -> bool {
        let mut glows = lights.glows().iter();
        glows.any(|g| g.of != Some(own) && g.reaches(p, wide))
            || self.sees(valley, p, lights, Some(own))
    }

    /// Whether the sun reaches p over hills and mountains. In the Quarter it counts for nothing.
    pub fn over_land(&self, valley: &Valley, p: Vec3, lights: &Lights) -> bool {
        let sun = self.sun();
        sun.y > 0.02
            && (lights.struck || !map::quarter(p))
            && valley.land.ray(p, sun, FAR).is_none()
    }

    fn sees(&self, valley: &Valley, p: Vec3, lights: &Lights, own: Option<u16>) -> bool {
        let sun = self.sun();
        let walls = valley.field.shapes().with(&lights.blinds[..lights.blind]);
        let first = walls.solids.len();
        let glass = needle::in_hall(p);
        let through = |i: usize| {
            i >= first && Some(lights.ids[i - first]) == own
                || glass && walls.solids.get(i).is_some_and(needle::is_dial)
        };
        self.over_land(valley, p + Vec3::Y * 0.3, lights)
            && !lights.under_canopy(p, sun)
            && walls.ray(p, sun, FAR, through).is_none()
            && !valley.plants.shade(&valley.land, p, sun, FAR)
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.u8(self.to as u8);
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let to = Hour::from_u8(r.u8()?)?;
        Some(Self {
            from: to,
            to,
            left: 0,
        })
    }
}

/// A lamp, or the beam of a mirror: everything within `reach` of the line between its ends.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Glow {
    pub from: Vec3,
    pub to: Vec3,
    pub reach: f32,
    /// The mirror it comes from.
    pub of: Option<u16>,
}

impl Glow {
    pub fn lamp(at: Vec3) -> Self {
        Self {
            from: at,
            to: at,
            reach: LAMP,
            of: None,
        }
    }
    fn reaches(&self, p: Vec3, wide: f32) -> bool {
        self.meets(p, if self.of.is_some() { wide } else { 0.0 })
    }
    /// Whether it touches the ball of radius `wide` round p.
    pub fn meets(&self, p: Vec3, wide: f32) -> bool {
        let (way, off) = (self.to - self.from, p - self.from);
        let t = (off.dot(way) / way.length_squared().max(1e-6)).clamp(0.0, 1.0);
        let reach = self.reach + wide;
        (off - way * t).length_squared() < reach * reach
    }
}

const GLOWS: usize = 24;
const BLINDS: usize = 24;

/// What makes light and shade near Tam besides the sun and what stands still. Gathered anew in every tick.
#[derive(Clone, Debug, Default)]
pub struct Lights {
    glows: [Glow; GLOWS],
    glow: usize,
    /// Held things large enough to throw a shadow, and which they are.
    blinds: [Solid; BLINDS],
    ids: [u16; BLINDS],
    gaps: [f32; BLINDS],
    blind: usize,
    /// The works are free: the sun counts in the Quarter too.
    pub struck: bool,
    /// Foot of the planted parasol.
    pub canopy: Option<Vec3>,
}

impl Lights {
    /// Drops what does not fit.
    pub fn add(&mut self, glow: Glow) {
        if let Some(slot) = self.glows.get_mut(self.glow) {
            *slot = glow;
            self.glow += 1;
        }
    }
    /// `gap` metres from Tam: the nearest are kept.
    pub fn blind(&mut self, id: u16, solid: Solid, gap: f32) {
        let slot = if self.blind < BLINDS {
            self.blind += 1;
            self.blind - 1
        } else {
            let far = |a: &usize, b: &usize| self.gaps[*a].total_cmp(&self.gaps[*b]);
            match (0..BLINDS).max_by(far) {
                Some(k) if self.gaps[k] > gap => k,
                _ => return,
            }
        };
        self.blinds[slot] = solid;
        self.ids[slot] = id;
        self.gaps[slot] = gap;
    }
    pub fn full(&self) -> bool {
        self.glow == GLOWS
    }
    pub fn glows(&self) -> &[Glow] {
        &self.glows[..self.glow]
    }
    /// The canopy always turns to the sun.
    fn under_canopy(&self, p: Vec3, sun: Vec3) -> bool {
        self.canopy.is_some_and(|foot| {
            let to = foot + Vec3::Y * POLE - p;
            let along = to.dot(sun);
            along > 0.0 && (to - sun * along).length_squared() < CANOPY * CANOPY
        })
    }
}

impl From<Glow> for Lights {
    fn from(glow: Glow) -> Self {
        let mut lights = Self::default();
        lights.add(glow);
        lights
    }
}
