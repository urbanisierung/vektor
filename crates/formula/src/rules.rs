//! What happens to the cars after each tick: tyres, clocks, limits, damage, flags, places.

use crate::draw::CELLS;
use crate::track::Track;
use crate::tyres::{bite, pressure, warm};
use crate::{Phase, Pit, Racer, Session, World, dice};
use netplay::DT;
use netplay::glam::Vec2;
use racing::car::Control;
use racing::driver::follow;
use racing::maths::{sin, smooth};
use racing::{FORMULA, Surface};

/// Blows, m/s: from here on the front wing suffers, and the car itself.
const WING: f32 = 5.0;
const BODY: f32 = 9.0;
/// And an arm of the front wheels.
const ARM: f32 = 7.0;
/// kg in a trial, which never gets less: every lap is the same.
pub const TRIAL_FUEL: f32 = 6.0;
/// Ticks beyond the edge that count as leaving the road, and warnings before each time costs seconds.
const LEFT: u16 = 24;
const WARNINGS: u8 = 3;
pub const PENALTY: f32 = 5.0;
/// Seconds that a car that is out stands beside the road before it is taken away.
const STANDS: u16 = 60 * 25;

impl World {
    pub(crate) fn rules(&mut self, track: &Track, tick_start: f32) {
        for i in 0..usize::from(self.count) {
            if self.racers[i].gone {
                continue;
            }
            self.tyres(track, i);
            self.damage(i);
            let car = &self.racers[i].car;
            if car.up().y < 0.3 && car.vel.length() < 3.0 && !self.racers[i].out {
                // It lies on its side or on its roof. Marshals turn the player's round; for the others it is over.
                if i == usize::from(self.own) && !self.autopilot || self.session != Session::Race {
                    self.recover(track, i);
                } else {
                    self.racers[i].out = true;
                }
            }
            let (left, right) = track.road.edges(usize::from(self.racers[i].car.seg), 0.5);
            let racer = &mut self.racers[i];
            let car = &racer.car;
            racer.wide = !matches!(racer.pit, Pit::In | Pit::Standing | Pit::Out)
                && (car.d < -left.width - 1.2 || car.d > right.width + 1.2);
            racer.clock.cut |= racer.wide;
            if self.phase == Phase::Lights {
                continue;
            }
            self.limits(track, i);
            self.clocks(track, i, tick_start);
            self.pits(track, i);
            self.pressure(i);
        }
        if self.phase != Phase::Lights {
            self.sky.step(self.time);
            self.ground.wash(self.sky.rain(self.time));
        }
        for cell in (0..CELLS).filter(|c| track.roofed(*c)) {
            (self.sky.water[cell], self.sky.line[cell]) = (0.0, 0.0);
        }
        self.places(track);
        if self.session == Session::Race && self.tick.is_multiple_of(15) {
            self.flags(track);
        }
    }

    /// What the car of this racer does not know by itself, before it drives on: how it is set up, wind, damage, discs.
    pub(crate) fn outfit(&mut self, track: &Track, i: usize) {
        let own = i == usize::from(self.own);
        let wind = self.wind();
        let (garage, kind) = (self.garage, self.strict < 0.5);
        let fixed = self.session == Session::Trial;
        let racer = &mut self.racers[i];
        let more = &mut racer.car.more;
        if own {
            // Turned on the wheel while driving.
            more.setup.front = crate::garage::front_brakes(garage.brakes);
            (more.setup.entry, more.setup.exit) = (garage.entry, garage.exit);
        }
        if fixed {
            more.fuel = TRIAL_FUEL;
        } else if own && kind {
            more.fuel = more.fuel.max(0.3);
        }
        more.wind = wind;
        more.rough = track.rough();
        more.bite = racer.discs.map(bite);
        (more.under, more.bent) = (racer.under, racer.bent);
        for (w, flat) in racer.car.wheels.iter_mut().zip(racer.flat) {
            w.flat = flat;
        }
    }

    /// m/s towards (x, z), with slow gusts. The same for everybody, another one for every seed.
    pub fn wind(&self) -> Vec2 {
        let way = Vec2::from_angle(core::f32::consts::TAU * dice(self.seed, 41));
        let t = self.time;
        let gust = sin(0.19 * t) + 0.6 * sin(0.47 * t + 2.0);
        way * (4.0 * dice(self.seed, 42) * (1.0 + 0.2 * gust))
    }

    /// Heat, wear and what is left of the grip, of each tyre by what it did; discs.
    fn tyres(&mut self, track: &Track, i: usize) {
        // The pit lane is swept.
        let dry = if self.in_pits(i) { 0.3 } else { 1.0 };
        let water = self.water(track, &self.racers[i].car) * dry;
        let feel = Surface::Asphalt.feel(self.sky.mean()).0;
        let (road_heat, air_heat) = (self.sky.road_heat(), self.sky.air_heat());
        let racer = &mut self.racers[i];
        let car = &mut racer.car;
        let v = car.vel.length();
        let way = car.speed().max(0.0) * DT;
        let (cell, (seg, t)) = (track.cell(car.s), track.road.seek(car.s));
        let line = track.line.at(seg, t).0;
        let (left, right) = track.road.edges(seg, t);
        let usual = self.wear_of_lap * racer.compound.wears(water) * way / track.road.length();
        let mut hard = 0.0;
        for (k, w) in car.wheels.iter_mut().enumerate() {
            let (axle, out) = (k / 2, if k % 2 == 0 { -1.0 } else { 1.0 });
            // A standing wheel burns one spot, not the whole tread.
            let locked = w.along < -4.0 && v > 6.0 && w.grounded;
            let stays = if locked { 0.1 } else { [1.05, 0.68][axle] };
            let kneaded = FORMULA.rolling * w.load * v * (1.6 - 0.6 * w.air);
            let (skin, core) = (&mut racer.skin[k], &mut racer.heat[k]);
            warm(
                skin,
                core,
                stays * w.work / DT,
                0.7 * kneaded,
                v,
                water,
                road_heat,
            );
            let heat = 0.5 * (*skin + *core);
            if locked {
                // One second from 250 km/h ruins it (guess).
                racer.flat[k] = (racer.flat[k] + w.work / 7.0e5).min(1.0);
            }
            // Usual is what a good lap rubs off, J a metre; half of the wear comes from rolling alone.
            let work = (w.work / ([57.0, 100.0][axle] * way.max(0.02))).min(6.0);
            let hot = 1.0 + 0.8 * smooth(15.0, 60.0, heat - racer.compound.ideal());
            racer.worn[k] = (racer.worn[k] + usual * (0.5 + 0.5 * work) * hot).min(1.2);
            hard += 0.25 * work;
            // What sticks to it, and goes again within some hundred metres.
            let at = car.d + out * FORMULA.track[axle];
            let off = (at - line).abs() - FORMULA.track[axle];
            let dirt = &mut racer.dirt[k];
            let (goal, far) = match w.surface {
                Surface::Gravel | Surface::Grass => (1.0, 12.0),
                _ if off > 2.0 => (0.6 * self.ground.crumbs[cell], 150.0),
                _ => (0.0, 130.0),
            };
            *dirt += (goal - *dirt) * (way / far).min(1.0);
            // White lines are slippery when wet.
            let edge = if out < 0.0 {
                at + left.width
            } else {
                right.width - at
            };
            let paint = if edge.abs() < 0.12 {
                1.0 - 0.3 * water.min(0.6)
            } else {
                1.0
            };
            w.grip = racer.compound.grip(racer.worn[k], heat, water) / feel
                * self.ground.grip(cell, off.max(0.0), water)
                * (1.0 - 0.09 * *dirt)
                * paint;
            if w.air < 1.0 {
                // A hole lets it out within seconds.
                w.air = (w.air - 0.35 * DT).max(0.0);
            }
            racer.air[k] = pressure(w.air, *core);
        }
        racer.wear = racer.worn.iter().sum::<f32>() / 4.0;
        racer.fuel = car.more.fuel;
        for (axle, disc) in racer.discs.iter_mut().enumerate() {
            let taken = 0.5 * (car.wheels[2 * axle].braked + car.wheels[2 * axle + 1].braked);
            // About 1.4 kg of carbon in front and less behind (guess), cooled by air and, when it glows, by light.
            let heavy = [1_300.0, 600.0][axle];
            let cool = (*disc - air_heat)
                * (0.010 + 0.00045 * v)
                * (1.0 + 0.4 * smooth(500.0, 1100.0, *disc));
            *disc = (*disc + 0.8 * taken / heavy - cool * DT).clamp(20.0, 1300.0);
        }
        // Extra energy first, then the own.
        if racer.boost > 0.0 && car.flow > 0.0 {
            let back = (car.flow * DT).min(racer.boost);
            racer.boost -= back;
            car.store = (car.store + back).min(FORMULA.store);
        }
        if car.speed() > 10.0 && (car.d - line).abs() < 1.6 {
            if water > 0.0 {
                self.sky.pass(cell);
            }
            self.ground.pass(cell, (0.6 * hard).min(1.5));
        }
    }

    pub(crate) fn damage(&mut self, i: usize) {
        let own = i == usize::from(self.own) && !self.autopilot;
        // Whoever plays loses a wing in the first bend, and hardly ever the race, unless they want it all.
        let soft = if own { 0.15 + 0.85 * self.strict } else { 1.0 };
        let small = if own { self.strict } else { 1.0 };
        let luck = dice(self.seed ^ self.tick, 950 + i as u32);
        let racer = &mut self.racers[i];
        let car = &mut racer.car;
        racer.calm = racer.calm.saturating_add(1);
        let race = self.session == Session::Race;
        if race {
            // Stones and a hard landing scrape at the floor.
            let stones = car
                .wheels
                .iter()
                .filter(|w| w.surface == Surface::Gravel)
                .count();
            let scraped = 0.02 * stones as f32 * smooth(20.0, 60.0, car.vel.length()) * DT
                + 1.0e-5 * (car.more.plank - 40_000.0).clamp(0.0, 1e5) * DT;
            racer.under = (racer.under - small * scraped).max(0.5);
        }
        if car.hit < 0.5 {
            return;
        }
        racer.calm = 0;
        if !race {
            return;
        }
        let at = car.hit_at - car.pos;
        let (long, side) = (at.dot(car.forward()), at.dot(car.right()));
        if long > 1.4 && car.hit > WING {
            car.aero = (car.aero - 0.035 * (car.hit - WING)).max(0.55);
        }
        if car.hit * small > 0.7 * WING {
            // A wing's edge cuts a tyre: the one nearest to the blow.
            if luck < 0.05 * (car.hit - 0.7 * WING) {
                let k = usize::from(long < 0.0) * 2 + usize::from(side > 0.0);
                car.wheels[k].air = car.wheels[k].air.min(0.98);
            }
            racer.under = (racer.under - 0.012 * small * car.hit).max(0.5);
        }
        if car.hit * small > ARM && long > 0.6 && side.abs() > 0.5 {
            let bent = racer.bent - side.signum() * 0.12 * (car.hit - ARM + 1.0);
            racer.bent = bent.clamp(-1.0, 1.0);
        }
        if car.hit > BODY {
            racer.harm += soft * (0.25 + (car.hit - BODY) / 18.0);
            racer.out |= racer.harm >= 1.0 && !racer.done;
        }
    }

    /// Leaving the road: warnings first, then seconds.
    fn limits(&mut self, track: &Track, i: usize) {
        let racer = &mut self.racers[i];
        racer.beyond = if racer.wide {
            racer.beyond.saturating_add(1)
        } else {
            0
        };
        if self.phase != Phase::Race || racer.beyond != LEFT || racer.done || racer.out {
            return;
        }
        // Pushed out, or slow after a mistake: nothing won.
        let (seg, t) = track.road.seek(racer.car.s);
        let kept = racer.car.speed() > 0.7 * track.line.at(seg, t).1.min(80.0);
        if racer.calm < 90 || !kept {
            return;
        }
        if racer.warnings < WARNINGS {
            racer.warnings += 1;
        } else {
            racer.penalty += PENALTY;
        }
    }

    fn clocks(&mut self, track: &Track, i: usize, tick_start: f32) {
        // Whoever comes over the line after the winner is in, too.
        let flagged = self.racers[usize::from(self.order[0])].done;
        let road = &track.road;
        let racer = &mut self.racers[i];
        racer.clock.lap += DT;
        let before = racer.progress.s;
        let crossed = racer.progress.step(&racer.car, road, 0.0);
        if let Some(x) = crossed.filter(|x| x.lap) {
            let rest = (1.0 - x.share) * DT;
            racer.clock.line(rest, racer.progress.lap > 1);
            racer.age = racer.age.saturating_add(u8::from(racer.progress.lap > 1));
            let laps = if self.phase == Phase::Qualify {
                1
            } else {
                i16::from(self.laps)
            };
            let over = racer.progress.lap > laps || flagged && racer.progress.lap > 1;
            if self.phase != Phase::Trial && over && !racer.done && !racer.out {
                racer.done = true;
                racer.clock.finish = tick_start + x.share * DT + racer.penalty;
                racer.run = racer.progress.lap - 1;
            }
        }
        let s = racer.car.s;
        let passed = |at: f32| before < at && s >= at && s - before < 20.0;
        for (k, at) in track.facts.sectors.iter().enumerate() {
            if passed(*at) {
                if k == 0 {
                    racer.clock.fresh();
                }
                racer.clock.split(k as u8 + 1);
            }
        }
        let clock = &racer.clock;
        if clock.best > 0.0 && (self.fastest == 0.0 || clock.best < self.fastest) {
            (self.fastest, self.fastest_car) = (clock.best, i as u8);
        }
        for (best, own) in self.fastest_sectors.iter_mut().zip(clock.best_sectors) {
            if own > 0.0 && (*best == 0.0 || own < *best) {
                *best = own;
            }
        }
        if passed(track.facts.detection) {
            self.award(track, i);
            if self.session == Session::Race && (i != usize::from(self.own) || self.autopilot) {
                self.decide(track, i);
            }
        }
    }

    /// Mistakes: rare alone, more often with somebody close behind.
    fn pressure(&mut self, i: usize) {
        let racer = &self.racers[i];
        if racer.slip > 0 {
            self.racers[i].slip -= 1;
            return;
        }
        if self.phase != Phase::Race || !(self.tick + i as u32).is_multiple_of(30) {
            return;
        }
        // Machines fail, too: about every third race loses a car to that. Never the player's.
        let fails = 0.018 / (140.0 * f32::from(self.laps.max(1)));
        if i != usize::from(self.own)
            && !racer.done
            && !self.in_pits(i)
            && dice(self.seed ^ self.tick, 900 + i as u32) < fails
        {
            self.racers[i].out = true;
            return;
        }
        let place = usize::from(racer.place);
        let chased = place + 1 < usize::from(self.count) && {
            let next = &self.racers[usize::from(self.order[place + 1])];
            next.progress.lap == racer.progress.lap
                && (0.0..25.0).contains(&(racer.progress.s - next.progress.s))
        };
        // Per half second; a lap has about 140 of them.
        let often = if chased { 0.0014 } else { 0.0003 } * (1.6 - racer.skill.nerve);
        if dice(self.seed ^ self.tick, 800 + i as u32) < often {
            self.racers[i].slip = 100;
        }
    }

    /// A car whose race is over: aside, and stop.
    pub(crate) fn park(&mut self, track: &Track, i: usize) -> Control {
        let me = &mut self.racers[i];
        let (left, right) = track.road.edges(usize::from(me.car.seg), 0.5);
        // To the side with more room behind the edge.
        // Fast along the edge of the road, and off it only when slow: on grass at 200 km/h it would slide back across.
        let slow = 1.0 - smooth(16.0, 32.0, me.car.vel.length());
        let near = |e: &racing::Edge| {
            let edge = e.width - 1.2;
            edge + slow * ((e.width + 5.0).min(e.wall - 1.8) - edge)
        };
        let d = if left.wall - left.width > right.wall - right.width {
            -near(&left)
        } else {
            near(&right)
        };
        let there = slow > 0.9 && (me.car.d - d).abs() < 2.0 || me.stands > 60 * 9;
        let speed = if there { 0.0 } else { 14.0 };
        let mut mind = me.mind;
        let look = 6.0 + 0.4 * me.car.speed().max(0.0);
        let mut c = follow(&me.car, &FORMULA, &track.road, &mut mind, look, d, speed);
        // Not a full stop in front of those behind it.
        c.brake = c.brake.min(if there { 0.5 } else { 0.25 });
        me.mind = mind;
        c
    }

    /// What the marshals show, four times a second.
    fn flags(&mut self, track: &Track) {
        let (mut yellow, mut double) = (0_u16, 0_u16);
        let racing = self.phase != Phase::Lights && self.time > 8.0;
        for i in 0..usize::from(self.count) {
            let r = &self.racers[i];
            if r.gone {
                continue;
            }
            let in_pits = self.in_pits(i);
            let trouble = r.out || racing && !in_pits && !r.done && r.car.speed() < 12.0;
            if trouble {
                let (left, right) = track.road.edges(usize::from(r.car.seg), 0.5);
                let post = 1 << track.post(r.car.s);
                yellow |= post;
                let on_road = r.car.d > -left.width - 1.0 && r.car.d < right.width + 1.0;
                double |= if on_road { post } else { 0 };
            }
            // A car that is a lap or more ahead and close behind.
            let far = |o: &Racer| o.progress.distance(&track.road, 0.0);
            let lapped = self.phase == Phase::Race && !r.out && !in_pits && {
                let me = far(r);
                self.racers[..usize::from(self.count)].iter().any(|o| {
                    let behind = track.road.gap(o.car.s, r.car.s);
                    !o.out
                        && !o.gone
                        && o.pit == Pit::None
                        && far(o) - me > 0.5 * track.road.length()
                        && (2.0..1.1 * o.car.speed().max(10.0)).contains(&behind)
                })
            };
            let r = &mut self.racers[i];
            r.blue = lapped;
            if r.out {
                r.stands += 15;
                if r.stands > STANDS && i != usize::from(self.own) {
                    r.gone = true;
                    r.car.pos.y = -1000.0;
                    r.car.vel = racing::glam::Vec3::ZERO;
                }
            }
        }
        let cleared = (self.yellow | self.double) & !(yellow | double);
        for (post, left) in self.clear.iter_mut().enumerate() {
            let bit = 1 << post;
            *left = if cleared & bit != 0 {
                20
            } else if (yellow | double) & bit != 0 {
                0
            } else {
                left.saturating_sub(1)
            };
            if *left > 0 {
                self.green |= bit;
            } else {
                self.green &= !bit;
            }
        }
        (self.yellow, self.double) = (yellow | self.shown, double);
    }

    pub(crate) fn places(&mut self, track: &Track) {
        let count = usize::from(self.count);
        let timed = self.session == Session::Qualify;
        // Nearly sorted already: insertion, no allocation.
        let far = |r: &Racer| r.progress.distance(&track.road, 0.0);
        let ahead = |a: &Racer, b: &Racer| match (a.done, b.done) {
            _ if timed => b.clock.best == 0.0 || a.clock.best > 0.0 && a.clock.best < b.clock.best,
            (true, true) if a.run != b.run => a.run > b.run,
            (true, true) => a.clock.finish < b.clock.finish,
            (true, false) => true,
            (false, true) => false,
            _ if a.out != b.out => b.out,
            _ => far(a) > far(b),
        };
        for i in 1..count {
            let mut j = i;
            while j > 0
                && ahead(
                    &self.racers[usize::from(self.order[j])],
                    &self.racers[usize::from(self.order[j - 1])],
                )
            {
                self.order.swap(j, j - 1);
                j -= 1;
            }
        }
        for (place, i) in self.order[..count].iter().enumerate() {
            self.racers[usize::from(*i)].place = place as u8;
        }
        if timed {
            self.qualified = self.order;
        }
    }
}
