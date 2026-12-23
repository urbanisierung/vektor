//! What the bots do. They press the same buttons as people and turn no faster; `nav` knows the ways.

use crate::{
    Mode, Phase, Solids, Tag, button,
    movement::{Move, RADIUS, Runner, SPEED},
    nav::{self, Link, N, PLACES, Ways, by},
    nav_links::LINKS,
};
use netplay::{Input, MAX_SEATS, glam::Vec3};

struct Skill {
    /// Per tick, 65536 is a full turn.
    turn: u16,
    /// Ticks between two looks around.
    think: u8,
    /// Ticks it may stand at a crossing.
    pause: u32,
    /// How far away (m) it lunges at somebody.
    lunge: f32,
    /// Where it expects somebody in so many seconds.
    lead: f32,
    /// From the lava it plans the whole way ahead, not only up to the next crossing.
    plans: bool,
}

const SKILLS: [Skill; 3] = [
    Skill {
        turn: 900,
        think: 45,
        pause: 40,
        lunge: 0.0,
        lead: 0.0,
        plans: false,
    },
    Skill {
        turn: nav::TURN,
        think: 20,
        pause: 8,
        lunge: 2.6,
        lead: 0.15,
        plans: true,
    },
    Skill {
        turn: 2200,
        think: 8,
        pause: 0,
        lunge: 3.4,
        lead: 0.3,
        plans: true,
    },
];

/// Ticks. Hunters further away do not worry anybody.
const CALM: i32 = 330;
/// Ticks that somebody who plans its flight wants to be somewhere before a hunter can be.
const MARGIN: i32 = 5;
/// A longer lead than this is no better: then room and distance count.
const ENOUGH: i32 = 60;

#[derive(Clone, Copy, Default)]
struct Mind {
    awake: bool,
    /// The place it was at last, or runs to without a link.
    at: usize,
    link: Option<&'static Link>,
    /// In the link, or on the way to `at`.
    ticks: u32,
    think: u8,
    /// Where it flees to.
    goal: usize,
    /// Turned back in the middle of the last link; it does not do that twice in a row.
    turned: bool,
    /// Whom it hunts.
    prey: Option<usize>,
}

impl Mind {
    /// Finds its way anew.
    fn lost(&mut self, at: usize) {
        (self.at, self.link, self.ticks) = (at, None, 0);
    }
}

#[derive(Clone)]
pub struct Bots {
    minds: [Mind; MAX_SEATS],
    ways: Ways,
    dry: Ways,
    /// Where in `LINKS` those of each place begin.
    starts: [u16; N + 1],
}

impl Default for Bots {
    fn default() -> Self {
        Self {
            minds: Default::default(),
            ways: Ways::new(false),
            dry: Ways::new(true),
            starts: core::array::from_fn(|i| {
                LINKS.partition_point(|l| usize::from(l.from) < i) as u16
            }),
        }
    }
}

fn noise(a: u32, b: u32) -> u32 {
    let x = (a.wrapping_mul(0x9e37_79b9) ^ b).wrapping_mul(0x85eb_ca6b);
    (x ^ (x >> 15)).wrapping_mul(0x735a_2d97) >> 8
}

fn chest(r: &Runner) -> Vec3 {
    r.pos + Vec3::Y * (r.height() * 0.65)
}

fn flat(v: Vec3) -> Vec3 {
    Vec3::new(v.x, 0.0, v.z)
}

/// To a place in sight.
fn run_ticks(r: &Runner, to: usize) -> i32 {
    (flat(PLACES[to] - r.pos).length() * (60.0 / SPEED)) as i32
}

fn on_ground(r: &Runner) -> bool {
    matches!(r.state, Move::Ground | Move::Slide)
}

impl Tag {
    pub(crate) fn think(&self, level: &Solids, bots: &mut Bots, seat: usize, skill: u32) -> Input {
        let me = &self.runners[seat];
        let skill = &SKILLS[skill.min(2) as usize];
        let Bots {
            minds,
            ways,
            dry,
            starts,
        } = bots;
        let mind = &mut minds[seat];
        if self.phase == Phase::Countdown {
            // The runners were put on their spawns.
            *mind = Mind::default();
            return Input {
                yaw: me.yaw,
                ..Input::default()
            };
        }
        if !mind.awake {
            mind.awake = true;
            mind.lost(nav::nearest_open(level, me.pos));
        }
        let playing = self.phase == Phase::Playing;
        let hunting = playing && self.hunters & (1 << seat) != 0;
        let lava = playing && self.mode == Mode::Lava && !hunting;
        let table = if lava { &*dry } else { &*ways };

        let look = mind.think == 0;
        mind.think = if look { skill.think } else { mind.think - 1 };
        if !hunting {
            mind.prey = None;
        } else if look || mind.prey.is_some_and(|p| !self.is_prey(p)) {
            mind.prey = self.choose(ways, me);
        }
        if let Some(prey) = mind.prey
            && let Some(input) = self.chase(level, me, prey, skill)
        {
            mind.lost(nav::nearest_open(level, me.pos));
            return input;
        }

        mind.ticks += 1;
        if let Some(l) = mind.link {
            let (from, to) = (usize::from(l.from), usize::from(l.to));
            let fell = me.pos.y < PLACES[from].y.min(PLACES[to].y) - 0.8;
            if nav::arrived(me, PLACES[to]) {
                mind.lost(to);
                mind.turned = false;
            } else if on_ground(me) && (fell || mind.ticks > u32::from(l.ticks) * 3 / 2 + 60) {
                mind.lost(nav::nearest_open(level, me.pos));
            } else if playing
                && !hunting
                && look
                && !mind.turned
                && on_ground(me)
                && l.by == by::RUN
                && self.threat(ways, to) < run_ticks(me, to)
                && self.threat(ways, from) > run_ticks(me, from)
            {
                // Somebody cuts the way off.
                mind.lost(from);
                mind.turned = true;
            }
        }
        if mind.link.is_none() && on_ground(me) {
            if !nav::arrived(me, PLACES[mind.at]) {
                if mind.ticks > 120 {
                    // Not to be reached from here: try any other near one.
                    let from = noise(self.tick, seat as u32) as usize;
                    let near = (0..N)
                        .map(|i| (from + i) % N)
                        .find(|p| *p != mind.at && PLACES[*p].distance(me.pos) < 6.0);
                    mind.lost(near.unwrap_or(mind.at));
                }
            } else {
                let calm = self.threat(ways, mind.at) > CALM;
                let wait = noise(seat as u32, mind.at as u32 ^ self.tick >> 7) % (skill.pause + 1);
                if calm && !hunting && mind.ticks < wait {
                    return Input {
                        yaw: me.yaw,
                        ..Input::default()
                    };
                }
                // Runners from the lava do not wait until a hunter is near.
                let flight = (lava && skill.plans)
                    .then(|| self.escape(ways, table, starts, mind))
                    .flatten();
                let goal = match mind.prey {
                    Some(prey) => {
                        let r = &self.runners[prey];
                        nav::nearest(r.pos + flat(r.vel) * (skill.lead * 3.0))
                    }
                    None if playing && !calm => self.refuge(ways, table, mind, lava),
                    // On to where it was going.
                    None if mind.goal != mind.at
                        && !(lava && PLACES[mind.goal].y < 1.0)
                        && self.margin(ways, table, mind.at, mind.goal) > 0 =>
                    {
                        mind.goal
                    }
                    None => self.stroll(seat, mind.at, lava),
                };
                mind.goal = goal;
                let first = table.first(mind.at, goal);
                mind.link =
                    first.or_else(|| table.first(mind.at, self.stroll(seat, mind.at, lava)));
                if let Some((goal, first)) = flight {
                    (mind.goal, mind.link) = (goal, Some(first));
                }
                mind.ticks = 0;
            }
        }
        let (to, how) = match mind.link {
            Some(l) => (PLACES[usize::from(l.to)], l.by),
            None => (PLACES[mind.at], by::JUMP),
        };
        let mut input = nav::steer(level, me, to, how, skill.turn);
        if skill.lunge > 0.0
            && playing
            && !hunting
            && me.lunge == 0
            && how == by::RUN
            && on_ground(me)
            && input.y > 120
            && flat(to - me.pos).length() > 3.5
            && self.close(me, seat) < 5.0
        {
            input.buttons |= button::LUNGE;
        }
        if on_ground(me) && how == by::RUN && to.y < me.pos.y - 0.3 && input.y > 120 {
            let floor = level.ray(me.pos + Vec3::Y * 0.2, Vec3::NEG_Y, 0.6, |_| false);
            if floor.is_some_and(|h| h.normal.y < 0.99) {
                input.buttons |= button::CROUCH;
            }
        }
        input
    }

    /// Metres to the nearest hunter.
    fn close(&self, me: &Runner, seat: usize) -> f32 {
        (0..MAX_SEATS)
            .filter(|s| *s != seat && self.hunters & (1 << s) != 0)
            .map(|s| self.runners[s].pos.distance(me.pos))
            .fold(f32::INFINITY, f32::min)
    }

    fn is_prey(&self, seat: usize) -> bool {
        self.runners[seat].active
            && self.hunters & (1 << seat) == 0
            && usize::from(self.safe) != seat
    }

    /// Who is caught soonest.
    fn choose(&self, ways: &Ways, me: &Runner) -> Option<usize> {
        let from = nav::nearest(me.pos);
        (0..MAX_SEATS)
            .filter(|s| self.is_prey(*s))
            .min_by_key(|s| ways.ticks(from, nav::nearest(self.runners[*s].pos)))
    }

    /// Straight at `prey`, if nothing is in the way.
    fn chase(&self, level: &Solids, me: &Runner, prey: usize, skill: &Skill) -> Option<Input> {
        let r = &self.runners[prey];
        let d = r.pos - me.pos;
        let far = flat(d).length();
        if far > 7.0 || d.y.abs() > 1.2 || me.state.on_wall() {
            return None;
        }
        let (eye, to) = (chest(me), chest(r) - chest(me));
        let len = to.length();
        if len > 0.1 && level.ray(eye, to / len, len, |_| false).is_some() {
            return None;
        }
        let floor = |part: f32| {
            let at = me.pos + d * part + Vec3::Y * 0.5;
            level.ray(at, Vec3::NEG_Y, 1.8, |_| false)
        };
        if far > 1.5 && (floor(0.35).is_none() || floor(0.7).is_none()) {
            return None;
        }
        let aim = r.pos + flat(r.vel) * (skill.lead * (far / 3.0).min(1.0));
        let mut input = nav::steer(level, me, aim, by::JUMP, skill.turn);
        let off = nav::yaw_to(d).wrapping_sub(input.yaw) as i16;
        if far < skill.lunge && me.lunge == 0 && off.unsigned_abs() < 2500 {
            input.buttons |= button::LUNGE;
        }
        // Looks at the chest.
        let tilt = (to.y / far.max(RADIUS)).clamp(-1.0, 1.0);
        input.pitch = (tilt * 0.78 / core::f32::consts::FRAC_PI_2 * 32767.0) as i16;
        Some(input)
    }

    /// Ticks until the first hunter can be at `place`.
    fn threat(&self, ways: &Ways, place: usize) -> i32 {
        (0..MAX_SEATS)
            .filter(|s| self.hunters & (1 << s) != 0 && self.runners[*s].active)
            .map(|s| i32::from(ways.ticks(nav::nearest(self.runners[s].pos), place)))
            .min()
            .unwrap_or(i32::MAX)
    }

    /// How much sooner than any hunter somebody at `from` is at `to`.
    fn margin(&self, ways: &Ways, table: &Ways, from: usize, to: usize) -> i32 {
        self.threat(ways, to) - i32::from(table.ticks(from, to))
    }

    /// Where to run from the hunters.
    fn refuge(&self, ways: &Ways, table: &Ways, mind: &Mind, lava: bool) -> usize {
        let at = mind.at;
        // Where the hunters are, once for all places.
        let mut hunters = [0; MAX_SEATS];
        let mut n = 0;
        for s in (0..MAX_SEATS).filter(|s| self.hunters & (1 << s) != 0) {
            hunters[n] = nav::nearest(self.runners[s].pos);
            n += 1;
        }
        let threat = |place: usize| {
            let ticks = hunters[..n].iter().map(|h| ways.ticks(*h, place));
            i32::from(ticks.min().unwrap_or(u16::MAX))
        };
        let score = |place: usize| {
            let way = i32::from(table.ticks(at, place));
            let mut score = (threat(place) - way).min(400) - way / 6;
            if let Some(l) = table.first(at, place) {
                let next = usize::from(l.to);
                if threat(next) < i32::from(l.ticks) + 15 {
                    score -= 500;
                }
            }
            // Makes up its mind.
            score + if place == mind.goal { 150 } else { 0 }
        };
        (0..N)
            .filter(|p| *p != at && !(lava && PLACES[*p].y < 1.0))
            .max_by_key(|p| score(*p))
            .unwrap_or(at)
    }

    /// The way to the place that stays furthest ahead of every hunter all along: where to, and
    /// its first link. None if every way out of here leads into one.
    fn escape(
        &self,
        ways: &Ways,
        table: &Ways,
        starts: &[u16; N + 1],
        mind: &Mind,
    ) -> Option<(usize, &'static Link)> {
        let at = mind.at;
        // Ticks until a hunter can be at each place.
        let mut threat = [i32::MAX; N];
        for s in (0..MAX_SEATS).filter(|s| self.hunters & (1 << s) != 0) {
            let h = &self.runners[s];
            let from = nav::nearest(h.pos);
            for (place, threat) in threat.iter_mut().enumerate() {
                let mut ticks = i32::from(ways.ticks(from, place));
                // Straight there, which the places are too coarse to tell.
                let d = PLACES[place] - h.pos;
                if d.y.abs() < 1.5 {
                    ticks = ticks.min((flat(d).length() * (60.0 / SPEED)) as i32);
                }
                *threat = (*threat).min(ticks);
            }
        }

        // The quickest safe way to every place, the least lead on it, and its first link.
        let mut time = [i32::MAX; N];
        let mut lead = [i32::MAX; N];
        let mut first = [u16::MAX; N];
        let mut done = [false; N];
        time[at] = 0;
        let mut best: Option<(i32, usize)> = None;
        while let Some(place) = (0..N)
            .filter(|p| !done[*p] && time[*p] < i32::MAX)
            .min_by_key(|p| time[*p])
        {
            done[place] = true;
            let (from, to) = (usize::from(starts[place]), usize::from(starts[place + 1]));
            let mut exits = 0;
            for (i, l) in LINKS.iter().enumerate().take(to).skip(from) {
                let next = usize::from(l.to);
                let t = time[place] + i32::from(table.ticks(place, next).min(u16::from(l.ticks)));
                let ahead = threat[next].saturating_sub(t);
                // Over the lava only where there is no other way.
                if ahead <= MARGIN || (l.wet && table.ticks(place, next) > u16::from(l.ticks)) {
                    continue;
                }
                exits += 1;
                if !done[next] && t < time[next] {
                    time[next] = t;
                    lead[next] = lead[place].min(ahead);
                    first[next] = if place == at { i as u16 } else { first[place] };
                }
            }
            if place == at || PLACES[place].y < 1.0 {
                continue;
            }
            // Room to go on counts, so that it does not run into a corner.
            let score = lead[place].min(ENOUGH) + threat[place].min(600) / 2 + exits.min(6) * 25
                - time[place] / 6
                + if place == mind.goal { 50 } else { 0 };
            if best.is_none_or(|(most, _)| score > most) {
                best = Some((score, place));
            }
        }
        let (_, goal) = best?;
        Some((goal, LINKS.get(usize::from(first[goal]))?))
    }

    /// Somewhere, for a few seconds the same place.
    fn stroll(&self, seat: usize, at: usize, lava: bool) -> usize {
        let mut salt = self.tick / 400;
        loop {
            let place = noise(seat as u32 + 1, salt) as usize % N;
            if place != at && !(lava && PLACES[place].y < 1.0) {
                return place;
            }
            salt = salt.wrapping_add(77_777);
        }
    }
}
