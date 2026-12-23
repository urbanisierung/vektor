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
/// The works are free: the last sequence runs, `EVENING` follows when it is over.
pub const HOUR_STRUCK: u16 = 30;
/// What Tam has been given: lamp, parasol, striker.
pub const TOOLS: u16 = 64;
/// Broken, by `Hour` of the bell; the first is the Escapement.
pub const BELL_WARDENS: u16 = 96;
/// Haverley: the wheel in the mill's shade has been woken.
pub const MILL_WHEEL: u16 = 128;
/// Haverley: the stones of the old wall have left for Sallow.
pub const WALL_STONES: u16 = 129;
/// Corrie Wood: the props have gone down the slide.
pub const WALL_TIMBER: u16 = 144;
/// Saltreach: Tam has the lens of the lighthouse.
pub const LENS: u16 = 160;
/// Saltreach: the light can reach the whole valley.
pub const LIGHTHOUSE: u16 = 161;
/// The Stair: the sluice of the tarn is open.
pub const TARN_SLUICE: u16 = 224;
/// The Stair: nothing blocks the channel any more.
pub const TARN_CHANNEL: u16 = 225;
/// The Stair: where the water goes, one of two.
pub const TARN_TO_LAKE: u16 = 226;
pub const TARN_TO_BURN: u16 = 227;
/// Sallow: the gap in the old wall is closed.
pub const WALL_GAP: u16 = 232;
/// Sallow: what fills the gap lies there; the capstone is still missing.
pub const WALL_LAID: u16 = 233;
/// Sallow, all three from moment to moment: she has a lamp to hang, there is something to fill the gap with, and the
/// capstone hangs still where it belongs.
pub const LAMP_AT_HAND: u16 = 235;
pub const WALL_READY: u16 = 236;
pub const CAPSTONE_SITS: u16 = 237;
/// The slope over Sallow lets go: in the last sequence, a little after the hour has struck.
pub const SLOPE_FALLS: u16 = 238;
/// Sallow: the heap is off the road.
pub const ROAD_CLEAR: u16 = 240;
/// Sallow: the bridge has its planks.
pub const BRIDGE: u16 = 241;
/// Sallow: six posts along the road, a lamp on each.
pub const LAMP_POSTS: u16 = 248;
/// The Needle: three landings on the way up.
pub const LANDINGS: u16 = 256;
/// The Needle: a bell has rung, and the door is open.
pub const NEEDLE_OPEN: u16 = 259;
/// The Stair: its own, 8 of them.
pub const STAIR_OWN: u16 = 264;
/// The Burn: its own, 8 of them.
pub const BURN_OWN: u16 = 272;
/// Story: Tam has planks for the bridge.
pub const PLANKS: u16 = 320;
/// Story: Bram lets the old stones go.
pub const MASONS: u16 = 321;
/// Story: Corvin gives timber for the wall.
pub const TIMBER: u16 = 322;
/// Story: lamps people have given her, ten; as many may hang on `LAMP_POSTS`.
pub const LAMPS: u16 = 328;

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
