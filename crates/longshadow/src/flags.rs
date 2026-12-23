//! What has happened: one bit each. `Flag` in packages/longshadow-wasm repeats the numbers, and a test compares them.
//! Take new numbers from your session's range (docs/plan/longshadow/README.md) and never reuse one.

use netplay::{Reader, Writer};

pub const COUNT: usize = 512;

/// The hours that may be turned to, by `Hour`.
pub const HOURS: u16 = 0;
/// The bells that have rung, by `Hour`; the first is unused.
pub const BELLS: u16 = 8;
/// Tarn, wall, road, lamps, warning.
pub const READINGS: u16 = 16;
pub const HELIOGRAPHS: u16 = 24;
/// The lost minutes, 24 of them.
pub const MINUTES: u16 = 32;
/// Set for good once the hour has gone on.
pub const EVENING: u16 = 31;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Flags(pub [u32; COUNT / 32]);

impl Flags {
    pub fn get(&self, flag: u16) -> bool {
        self.0
            .get(usize::from(flag / 32))
            .is_some_and(|w| w >> (flag % 32) & 1 != 0)
    }
    pub fn set(&mut self, flag: u16, on: bool) {
        if let Some(w) = self.0.get_mut(usize::from(flag / 32)) {
            let bit = 1 << (flag % 32);
            *w = if on { *w | bit } else { *w & !bit };
        }
    }
    pub fn count(&self, first: u16, of: u16) -> u32 {
        (first..first + of).map(|f| u32::from(self.get(f))).sum()
    }
    pub fn new_since(&self, old: &Self) -> impl Iterator<Item = u16> {
        let (new, old) = (*self, *old);
        (0..COUNT as u16).filter(move |f| new.get(*f) && !old.get(*f))
    }
    pub fn write(&self, w: &mut Writer<'_>) {
        self.0.iter().for_each(|v| w.u32(*v));
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let mut flags = Self::default();
        for v in &mut flags.0 {
            *v = r.u32()?;
        }
        Some(flags)
    }
}
