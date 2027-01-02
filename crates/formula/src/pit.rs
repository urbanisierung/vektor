//! The way through the pits, and when to go there.

use crate::draw::BOOST;
use crate::track::Track;
use crate::tyres::{COMPOUNDS, Compound, worn};
use crate::{CARS, Phase, Pit, World, dice};
use netplay::DT;
use racing::FORMULA;
use racing::car::Control;
use racing::driver::follow;
use racing::maths::{smooth, sqrt};

/// From so far before the entry on the computer drives, also the player's car.
const TAKES: f32 = 70.0;
/// Degrees of a new set: blankets may warm it so far since 2024 (from memory).
pub const BLANKET: f32 = 70.0;

impl Track {
    /// The place on the way through the pits: metres since the entry, negative before it.
    fn lane(&self, s: f32) -> f32 {
        self.road.gap(self.facts.pit.entry, s)
    }
    /// Where a car stops: ten boxes, one for each team.
    pub fn stop(&self, car: usize) -> f32 {
        let p = &self.facts.pit;
        self.road.wrap(p.first + p.step * (car % 10) as f32)
    }
    /// Metres right of the road's centre on the way from the entry to the exit.
    fn way(&self, x: f32, stop: Option<f32>) -> f32 {
        let p = &self.facts.pit;
        let slow = self.lane(p.slow[0]);
        let (wall, exit) = (self.lane(p.wall[1]), self.lane(p.exit));
        let out = p.lane_d.signum();
        let onto = 4.0 * out + (p.lane_d - 4.0 * out) * smooth(0.0, slow, x);
        let d = onto + (3.5 * out - p.lane_d) * smooth(wall + 2.0, exit + 10.0, x);
        stop.map_or(d, |at| {
            let near = smooth(at - 20.0, at - 4.0, x) * (1.0 - smooth(at + 3.0, at + 18.0, x));
            d + (p.box_d - p.lane_d) * near
        })
    }
}

impl World {
    /// Drives a car that is `In`, `Standing` or `Out`; None when the road is its own again.
    pub fn pit_drive(&mut self, track: &Track, i: usize) -> Control {
        let me = &self.racers[i];
        let p = &track.facts.pit;
        let (x, stop) = (track.lane(me.car.s), track.lane(track.stop(i)));
        if me.pit == Pit::Standing {
            return Control {
                brake: 1.0,
                ..Control::default()
            };
        }
        let coming = me.pit == Pit::In;
        let v = me.car.speed().max(0.0);
        // The limit holds up to a line; before it one brakes for it.
        let to_slow = track.lane(p.slow[0]) - x;
        // As hard as the tyres can on this road: the wrong ones in the rain need a long way.
        let hold = me.car.wheels.iter().map(|w| w.grip).sum::<f32>() / 4.0;
        let hold = (self.friction() * hold).clamp(0.2, 1.0);
        let mut speed = if x > track.lane(p.slow[1]) {
            f32::MAX
        } else {
            sqrt(p.limit * p.limit + 2.0 * 22.0 * hold * hold * to_slow.max(0.0))
        };
        if !(0.0..track.lane(p.slow[1])).contains(&x) {
            // The road may bend before the entry, and right after the exit.
            speed = speed.min(0.95 * track.line.speed[usize::from(me.car.seg)]);
        }
        // Behind the other car of the team, if that one stands there.
        let mate = self.racers[..usize::from(self.count)]
            .iter()
            .enumerate()
            .any(|(j, o)| j != i && j % 10 == i % 10 && o.pit == Pit::Standing);
        if coming {
            let left = stop - if mate { 7.0 } else { 0.0 } - x;
            speed = speed.min(sqrt(2.0 * 9.0 * hold * hold * (left - 0.2).max(0.0)));
        }
        // Not into the one ahead in the lane.
        let d = track.way(x, None);
        for (j, o) in self.racers[..usize::from(self.count)].iter().enumerate() {
            let ahead = track.lane(o.car.s) - x;
            let in_lane = (o.car.d - me.car.d).abs() < 2.4;
            if j != i
                && !o.gone
                && in_lane
                && (0.0..60.0).contains(&ahead)
                // Before its own box only who stands before it; on the way out everybody.
                && (!coming || ahead < stop - x + 4.0)
            {
                // Faster, on the way out, a tenth of a second more: the first bend comes at once.
                let room = ahead - 6.5 - 0.1 * (v - p.limit).max(0.0);
                let room = room.max(0.0);
                let other = o.car.speed().max(0.0);
                speed = speed.min(sqrt(other * other + 2.0 * 8.0 * hold * hold * room));
            }
        }
        let look = 4.0 + 0.28 * v;
        let own = (coming || x < stop + 20.0).then_some(stop);
        let mut d = if (d - track.way(x + look, own)).abs() < 1e-3 {
            d
        } else {
            track.way(x + look, own)
        };
        if x < 0.0 {
            // Still on the road: over to its side by and by.
            d = me.car.d + (d - me.car.d) * smooth(-TAKES, 20.0, x + look);
        }
        let car = me.car;
        let mut mind = me.mind;
        let mut c = follow(&car, &FORMULA, &track.road, &mut mind, look, d, speed);
        if x > track.lane(p.slow[1]) && speed > v + 5.0 {
            c.throttle = 1.0;
        }
        self.racers[i].mind = mind;
        c
    }

    /// Whether the computer has the wheel because of the pits.
    pub fn in_pits(&self, i: usize) -> bool {
        matches!(self.racers[i].pit, Pit::In | Pit::Standing | Pit::Out)
    }

    /// One tick of the way through the pits.
    pub fn pits(&mut self, track: &Track, i: usize) {
        let x = track.lane(self.racers[i].car.s);
        let stop = track.lane(track.stop(i));
        match self.racers[i].pit {
            Pit::Called if (-TAKES..-TAKES + 40.0).contains(&x) && self.phase == Phase::Race => {
                let me = &mut self.racers[i];
                if !me.done && !me.out && me.car.speed() > 5.0 {
                    me.pit = Pit::In;
                }
            }
            Pit::In if (x - stop).abs() < 0.9 && self.racers[i].car.speed() < 0.4 => {
                let me = &mut self.racers[i];
                (me.pit, me.stood) = (Pit::Standing, 0.0);
            }
            // Past it, however that happened.
            Pit::In if x > stop + 4.0 => self.racers[i].pit = Pit::Out,
            Pit::Standing => {
                let luck = dice(self.seed ^ self.racers[i].age as u32, 700 + i as u32);
                // Now and then a wheel does not go on.
                let slow = if luck > 0.95 { 2.5 } else { 0.0 };
                let wing = if self.racers[i].car.aero < 0.97 || self.racers[i].bent != 0.0 {
                    4.0
                } else {
                    0.0
                };
                let wait = self.racers[i].penalty;
                let work = 2.0 + 1.2 * luck + slow + wing + wait;
                let traffic = self.racers[..usize::from(self.count)].iter().any(|o| {
                    let far = track.lane(o.car.s) - x;
                    !o.gone
                        && o.car.speed() > 5.0
                        && (o.car.d - track.facts.pit.lane_d).abs() < 2.5
                        && (-24.0..-2.0).contains(&far)
                });
                let me = &mut self.racers[i];
                me.stood += DT;
                if me.stood >= work && !traffic {
                    (me.compound, me.wear, me.age) = (me.next, 0.0, 0);
                    (me.worn, me.flat, me.dirt) = ([0.0; 4], [0.0; 4], [0.0; 4]);
                    (me.air, me.bent) = ([1.5; 4], 0.0);
                    (me.heat, me.skin) = ([BLANKET; 4], [BLANKET; 4]);
                    (me.car.aero, me.harm) = (1.0, 0.0);
                    me.car.wheels.iter_mut().for_each(|w| w.air = 1.0);
                    (me.penalty, me.pit) = (0.0, Pit::Out);
                    me.stops += 1;
                }
            }
            Pit::Out if x > track.lane(track.facts.pit.exit) + 5.0 => {
                let me = &mut self.racers[i];
                me.pit = Pit::None;
                let (seg, t) = track.road.seek(me.car.s);
                me.mind.beside = me.car.d - track.line.at(seg, t).0;
            }
            _ => {}
        }
    }

    /// Seconds that the rest of the race costs beyond perfect laps: `left` laps on a set with this wear, water on the road in
    /// lap 0, 1, .. from `water`.
    fn stint(&self, compound: Compound, wear: f32, water: &[f32]) -> f32 {
        let (mut wear, mut cost) = (wear, 0.0);
        for w in water {
            let step = self.wear_of_lap * compound.wears(*w);
            let grip = compound.grip(0.0, compound.ideal(), *w) * worn(wear + 0.5 * step);
            // A lap gets longer by about half of what is missing in grip.
            cost += self.lap_time * (1.0 / sqrt(grip.max(0.05)) - 1.0);
            // Nobody wants to be there when it lets go.
            cost += 6.0 * (wear + step - 1.0).max(0.0);
            wear += step;
        }
        cost
    }

    /// The water on the road in this lap and the ones after it, as the forecast has it.
    fn waters(&self) -> [f32; 80] {
        let mut water = (self.sky.line.iter().sum::<f32>() + self.sky.water.iter().sum::<f32>())
            / (2.0 * self.sky.line.len() as f32);
        core::array::from_fn(|lap| {
            let now = water;
            let rain = self.sky.rain(self.time + lap as f32 * self.lap_time);
            water = crate::sky::later(water, rain, self.lap_time);
            0.5 * (now + water)
        })
    }

    /// The best plan with one more stop at most, or none: laps until it, the set for it, and what it all costs. `sick`:
    /// seconds that each lap costs until then, by what the stop mends.
    fn plan(
        &self,
        compound: Compound,
        wear: f32,
        left: usize,
        stop: f32,
        sick: f32,
    ) -> (f32, Option<(usize, Compound)>) {
        let waters = self.waters();
        let water = &waters[..left.min(80)];
        let mut best = (self.stint(compound, wear, water) + sick * left as f32, None);
        for k in 0..water.len() {
            let before = self.stint(compound, wear, &water[..k]) + sick * k as f32 + stop;
            if before > best.0 {
                break;
            }
            for next in COMPOUNDS {
                let cost = before + self.stint(next, 0.0, &water[k..]);
                if cost < best.0 {
                    best = (cost, Some((k, next)));
                }
            }
        }
        best
    }

    /// The tyres for the start, not the same for everybody.
    pub fn first_set(&self, track: &Track, i: usize) -> Compound {
        let mut best = (f32::MAX, Compound::Medium);
        for (k, c) in COMPOUNDS.into_iter().enumerate() {
            let taste = 3.5 * (dice(self.seed, 500 + (i * 5 + k) as u32) - 0.5);
            let (cost, _) = self.plan(c, 0.0, usize::from(self.laps), track.pit_loss(), 0.0);
            if cost + taste < best.0 {
                best = (cost + taste, c);
            }
        }
        best.1
    }

    /// Once a lap, before the pit entry: does the computer bring car `i` in?
    pub fn decide(&mut self, track: &Track, i: usize) {
        let me = &self.racers[i];
        let left = i32::from(self.laps) - i32::from(me.progress.lap);
        if left < 1 || me.done || me.out || me.pit != Pit::None {
            return;
        }
        // Where it comes back into traffic a stop is worth less, and nobody reckons exactly.
        let taste = 3.0 * (dice(self.seed ^ me.progress.lap as u32, 600 + i as u32) - 0.4);
        let mut stop = track.pit_loss() + taste;
        // A new wing takes time and is worth it while there are laps to go.
        stop += if me.car.aero < 0.97 { 4.0 } else { 0.0 };
        // A flat spot, a hole or a bent arm is mended there, too.
        let flat = me.flat.iter().fold(0.0_f32, |a, b| a.max(*b));
        let hole = me.car.wheels.iter().any(|w| w.air < 0.9);
        let sick = 0.16 * (1.0 - me.car.aero) + 0.01 * flat + 0.01 * me.bent.abs();
        let sick = sick * self.lap_time + if hole { 30.0 } else { 0.0 };
        let (_, plan) = self.plan(me.compound, me.wear, left as usize, stop, sick);
        if let Some((0, next)) = plan {
            let me = &mut self.racers[i];
            (me.pit, me.next) = (Pit::Called, next);
        }
    }

    /// Extra energy for who is within a second at the line for it.
    pub fn award(&mut self, track: &Track, i: usize) {
        let me = &self.racers[i];
        let near = me.place > 0 && me.progress.lap > 1 && self.phase == Phase::Race && {
            let ahead = &self.racers[usize::from(self.order[usize::from(me.place) - 1])];
            self.behind(track, ahead, me) < 1.0
        };
        self.racers[i].boost = if near { BOOST } else { 0.0 };
    }
}

const _: () = assert!(CARS == 20);
