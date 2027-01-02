//! What cars leave on the road: rubber on the ideal line, crumbs of it beside.

use crate::draw::CELLS;
use netplay::DT;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ground {
    /// Per piece of the lap: 0 as after a night of rain .. 1 as at the end of a long race.
    pub rubber: [f32; CELLS],
    pub crumbs: [f32; CELLS],
}

impl Ground {
    /// As other races before this one left it.
    pub const START: Self = Self {
        rubber: [0.35; CELLS],
        crumbs: [0.1; CELLS],
    };

    /// A car drives along the line in this cell, working its tyres this hard (1: at the limit).
    pub fn pass(&mut self, cell: usize, work: f32) {
        // Twenty cars need about 25 laps for most of it.
        self.rubber[cell] += (1.0 - self.rubber[cell]) * 0.0028 * (0.4 + work) * DT;
        self.crumbs[cell] += (1.0 - self.crumbs[cell]) * 0.0024 * work * DT;
    }
    /// Friction of the road here, `off` metres beside the line: rubber helps on it while it is dry, crumbs cost beside it.
    pub fn grip(&self, cell: usize, off: f32, water: f32) -> f32 {
        let (rubber, crumbs) = (self.rubber[cell], self.crumbs[cell]);
        let on = 0.99 + 0.02 * rubber * (1.0 - 4.0 * water).max(-1.5);
        let beside = 0.98 - 0.02 * crumbs;
        on + (beside - on) * racing::maths::smooth(1.2, 2.8, off)
    }
    /// Rain washes it away.
    pub fn wash(&mut self, rain: f32) {
        let gone = 1.0 - 0.004 * rain * DT;
        for v in self.rubber.iter_mut().chain(&mut self.crumbs) {
            *v *= gone;
        }
    }
}
