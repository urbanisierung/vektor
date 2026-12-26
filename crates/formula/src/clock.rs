//! Laps, sectors and gaps of one car.

/// Seconds. 0 where there is none yet.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Clock {
    /// Since the start of this lap.
    pub lap: f32,
    pub last: f32,
    pub best: f32,
    /// Of this lap, then of the last one; the sectors that are not over yet are 0.
    pub sectors: [f32; 3],
    pub best_sectors: [f32; 3],
    /// Which of the three it is in.
    pub sector: u8,
    /// All wheels were beyond the edge of the road in this lap: it does not count as a best one.
    pub cut: bool,
    /// Race time at the finish.
    pub finish: f32,
}

impl Clock {
    fn close(&mut self) {
        let i = usize::from(self.sector);
        let before: f32 = self.sectors[..i].iter().sum();
        self.sectors[i] = self.lap - before;
        let best = &mut self.best_sectors[i];
        if !self.cut && (*best == 0.0 || self.sectors[i] < *best) {
            *best = self.sectors[i];
        }
    }
    /// Goes over the line into sector 1 or 2.
    pub fn split(&mut self, sector: u8) {
        if sector == self.sector + 1 {
            self.close();
            self.sector = sector;
        }
    }
    /// Over the start line. `rest`: seconds of this tick after it. The first time only starts the clock.
    pub fn line(&mut self, rest: f32, timed: bool) {
        if timed {
            self.lap -= rest;
            self.close();
            self.last = self.lap;
            if !self.cut && (self.best == 0.0 || self.lap < self.best) {
                self.best = self.lap;
            }
        }
        self.lap = rest;
        self.sector = 0;
        self.cut = false;
    }
    /// The first moment of a sector after the start line, when what was shown of the last lap goes.
    pub fn fresh(&mut self) {
        self.sectors = [0.0; 3];
    }
}
