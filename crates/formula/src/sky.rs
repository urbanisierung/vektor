//! Rain, and the water that it leaves on the road.

use crate::dice;
use crate::draw::CELLS;
use netplay::DT;
use racing::maths::{lerp, smooth};

/// What the day has in store.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Plan {
    #[default]
    Dry = 0,
    /// It begins dry, a shower comes, and it dries again.
    Shower = 1,
    Rain = 2,
    /// It has rained and stops early.
    Drying = 3,
    /// Kept as it is, for pictures.
    Still = 4,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Sky {
    pub plan: Plan,
    /// Seconds from the start: when the rain begins and ends, and how strong it is.
    pub from: f32,
    pub to: f32,
    pub strong: f32,
    /// Water on the road along the lap, 0 dry .. 1 standing: beside the ideal line and on it.
    pub water: [f32; CELLS],
    pub line: [f32; CELLS],
}

impl Sky {
    pub const DRY: Self = Self {
        plan: Plan::Dry,
        from: 0.0,
        to: 0.0,
        strong: 0.0,
        water: [0.0; CELLS],
        line: [0.0; CELLS],
    };

    /// The weather of a session of about `long` seconds.
    pub fn new(plan: Plan, seed: u32, long: f32) -> Self {
        let luck = |salt| dice(seed, salt);
        let (from, to, strong, water) = match plan {
            Plan::Dry | Plan::Still => (0.0, 0.0, 0.0, 0.0),
            Plan::Shower => {
                let from = long * lerp(0.15, 0.45, luck(301));
                let to = from + long * lerp(0.2, 0.4, luck(302));
                (from, to, lerp(0.35, 0.9, luck(303)), 0.0)
            }
            Plan::Rain => (-600.0, 1e6, lerp(0.4, 0.9, luck(303)), 0.0),
            Plan::Drying => (-600.0, long * lerp(0.05, 0.3, luck(302)), 0.6, 0.0),
        };
        let mut sky = Self {
            plan,
            from,
            to,
            strong,
            ..Self::DRY
        };
        let wet = if from < 0.0 { full(strong) } else { water };
        (sky.water, sky.line) = ([wet; CELLS], [wet; CELLS]);
        sky
    }
    /// Always so wet.
    pub fn still(wet: f32) -> Self {
        Self {
            plan: Plan::Still,
            strong: wet,
            water: [wet; CELLS],
            line: [wet; CELLS],
            ..Self::DRY
        }
    }

    /// 0 none .. 1 a downpour, `time` seconds after the start.
    pub fn rain(&self, time: f32) -> f32 {
        if self.plan == Plan::Still {
            return self.strong;
        }
        let begun = smooth(self.from, self.from + 25.0, time);
        self.strong * begun * (1.0 - smooth(self.to, self.to + 25.0, time))
    }

    /// One tick; cars that pass throw water off the line (`pass`).
    pub fn step(&mut self, time: f32) {
        if matches!(self.plan, Plan::Dry | Plan::Still) {
            return;
        }
        let rain = self.rain(time);
        let goal = full(rain);
        for (w, l) in self.water.iter_mut().zip(&mut self.line) {
            // About a minute to get wet, some minutes to dry.
            *w += (goal - *w) * if goal > *w { 0.022 } else { 0.006 } * DT;
            *l += (goal - *l) * if goal > *l { 0.022 } else { 0.007 } * DT;
        }
    }
    /// A car drives over the line in this cell.
    pub fn pass(&mut self, cell: usize) {
        if self.plan != Plan::Still {
            self.line[cell] -= self.line[cell] * 0.011 * DT;
        }
    }
    /// Water under a car that is `off` metres beside the ideal line.
    pub fn under(&self, cell: usize, off: f32) -> f32 {
        lerp(self.line[cell], self.water[cell], smooth(1.0, 2.4, off))
    }
    /// Degrees of the road and of the air.
    pub fn road_heat(&self) -> f32 {
        38.0 - 18.0 * self.mean()
    }
    pub fn air_heat(&self) -> f32 {
        24.0 - 7.0 * self.mean()
    }
    pub fn mean(&self) -> f32 {
        self.water.iter().sum::<f32>() / CELLS as f32
    }
}

/// The water on the road some time from now, with this rain meanwhile and cars that drive.
pub fn later(water: f32, rain: f32, seconds: f32) -> f32 {
    let goal = full(rain);
    let rate = if goal > water { 0.022 } else { 0.010 };
    goal + (water - goal) / (1.0 + rate * seconds)
}

/// The water that stays on the road in a rain that lasts.
fn full(rain: f32) -> f32 {
    smooth(0.0, 0.9, rain)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_shower_comes_and_goes_and_the_line_dries_first() {
        let mut sky = Sky::new(Plan::Shower, 3, 700.0);
        assert_eq!(sky.mean(), 0.0);
        let mut most = 0.0_f32;
        for tick in 0..60 * 1100 {
            sky.step(tick as f32 * DT);
            for _ in 0..6 {
                sky.pass(tick % CELLS);
                sky.pass((tick + 20) % CELLS);
            }
            most = most.max(sky.mean());
        }
        assert!(most > 0.25, "{most}");
        assert!(sky.mean() < 0.3 * most && sky.line[3] < sky.water[3]);
    }
}
