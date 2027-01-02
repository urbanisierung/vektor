//! How far each car has come: laps, places, the wrong way, slipstream.

use crate::car::Car;
use crate::maths::smooth;
use crate::ribbon::Ribbon;

/// One car's way since the start.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Progress {
    /// Crossings of the start line, ahead minus back. On the grid behind the line: 0; first lap: 1.
    pub lap: i16,
    /// The highest `lap` so far: going back and over the line again counts nothing.
    pub best: i16,
    /// Where it was a tick ago.
    pub s: f32,
    /// Ticks in a row that it drives against the road.
    pub wrong: u16,
}

/// A line that a car went over in this tick, and which share of the tick was over by then.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Crossing {
    pub share: f32,
    /// The line was the start line, in the right direction and for the first time in this lap.
    pub lap: bool,
}

impl Progress {
    /// `line`: where on the road the start line is.
    pub fn begin(car: &Car, road: &Ribbon, line: f32) -> Self {
        Self {
            // Behind the line on the grid, else on the first lap.
            lap: i16::from(road.gap(line, car.s) >= 0.0),
            best: 0,
            s: car.s,
            wrong: 0,
        }
    }

    pub fn step(&mut self, car: &Car, road: &Ribbon, line: f32) -> Option<Crossing> {
        let moved = road.gap(self.s, car.s);
        let before = road.gap(line, self.s);
        self.s = car.s;
        let ahead = road.heading(usize::from(car.seg), 0.5);
        let along = car.vel.x * ahead.x + car.vel.z * ahead.y;
        self.wrong = if along < -3.0 {
            self.wrong.saturating_add(1)
        } else {
            0
        };
        // Near the line only: `gap` jumps on the far side of a closed road.
        if before.abs() > 60.0 {
            return None;
        }
        let after = before + moved;
        if before < 0.0 && after >= 0.0 {
            self.lap += 1;
            let first = self.lap > self.best;
            self.best = self.best.max(self.lap);
            Some(Crossing {
                share: (-before / moved).clamp(0.0, 1.0),
                lap: first,
            })
        } else {
            if before >= 0.0 && after < 0.0 {
                self.lap -= 1;
            }
            None
        }
    }

    /// Metres since the start line was first in front of it: larger is further ahead.
    pub fn distance(&self, road: &Ribbon, line: f32) -> f32 {
        let within = road.wrap(self.s - line);
        f32::from(self.lap - 1) * road.length() + within
    }
}

/// Share of the downforce that is gone behind another car, `ahead` metres from middle to middle: of the rules of 2026 one
/// reads 80 % left at 10 m behind it and 90 % at 20 m.
pub fn dirty(ahead: f32) -> f32 {
    let gap = (ahead - 5.3).max(4.0);
    (2.0 / gap).min(0.3) * (1.0 - smooth(45.0, 70.0, ahead))
}

/// Sets how deep every car is in the slipstream of others.
pub fn drafts(cars: &mut [Car]) {
    for i in 0..cars.len() {
        let me = cars[i];
        let nose = me.forward();
        let (mut deepest, mut lost) = (0.0_f32, 0.0_f32);
        for other in cars.iter().enumerate().filter(|(j, _)| *j != i) {
            let to = other.1.pos - me.pos;
            let ahead = to.dot(nose);
            if !(2.0..70.0).contains(&ahead) || other.1.speed() < 25.0 {
                continue;
            }
            let aside = (to - nose * ahead).length();
            // The wake gets wider and weaker.
            let wide = 1.1 + 0.03 * ahead;
            let near = 1.0 - smooth(8.0, 70.0, ahead);
            let inside = 1.0 - smooth(0.5 * wide, 1.6 * wide, aside);
            deepest = deepest.max(near * inside);
            lost = lost.max(dirty(ahead) * inside);
        }
        cars[i].draft = deepest;
        // The wing in front stands in the worst of it.
        cars[i].more.wake = [1.25 * lost, 0.8 * lost];
    }
}
