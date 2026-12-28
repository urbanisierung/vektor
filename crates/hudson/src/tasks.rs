//! What there is to do. The texts are the page's; it knows a task by its `id`.
//! `TASKS` in packages/hudson-wasm/src/tasks.ts is the same list in the same order; its test compares them.

use crate::body::Body;
use crate::city::{City, RUNWAY};
use crate::maths::{atan2, cos, sin, sqrt, wrap};
use crate::place::Place;
use crate::{HERON, KITE, WASP, wing};
use netplay::DT;
use netplay::glam::Vec3;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Against the clock.
    Run,
    Landing,
    Errand,
    /// Flies by itself.
    Tour,
}
/// The numbers of `StepKind` in packages/hudson-wasm.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum What {
    /// Cross the line below `at.y + 20`, one way or the other.
    Through,
    /// Touch down inside and stand (or drift) still.
    Land,
    /// Take a picture from inside, the nose towards `next`.
    Look,
    /// Stay inside for some seconds.
    Within,
    /// Come by.
    Follow,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Step {
    pub what: What,
    pub at: Vec3,
    pub radius: f32,
    /// Degrees clockwise from north, -1 for any.
    pub heading: f32,
}

pub struct Task {
    pub id: &'static str,
    pub kind: Kind,
    /// Bits `1 << KITE` and so on: who can do it.
    pub machines: u8,
    /// Where it begins, and the heading there.
    pub from: (Vec3, f32),
    pub steps: &'static [Step],
    /// Seconds for gold, silver, bronze.
    pub times: [f32; 3],
}

const K: u8 = 1 << KITE;
const H: u8 = 1 << HERON;
const W: u8 = 1 << WASP;

const fn step(what: What, x: f32, y: f32, z: f32, radius: f32, heading: f32) -> Step {
    Step {
        what,
        at: Vec3::new(x, y, z),
        radius,
        heading,
    }
}
const fn by(x: f32, y: f32, z: f32, radius: f32) -> Step {
    step(What::Follow, x, y, z, radius, -1.0)
}
/// Beneath a bridge: the middle of the free water, half its width, heading.
const fn under(x: f32, z: f32, half: f32, heading: f32) -> Step {
    step(What::Through, x, 18.0, z, half, heading)
}
const fn land(x: f32, y: f32, z: f32, radius: f32, heading: f32) -> Step {
    step(What::Land, x, y, z, radius, heading)
}
const fn task(
    id: &'static str,
    kind: Kind,
    machines: u8,
    from: (f32, f32, f32, f32),
    steps: &'static [Step],
) -> Task {
    Task {
        id,
        kind,
        machines,
        from: (Vec3::new(from.0, from.1, from.2), from.3),
        steps,
        times: [235.0, 265.0, 320.0],
    }
}

/// New ones go to the end: saves know them by their id, the page by their index.
pub static TASKS: [Task; 24] = [
    task(
        "bridge-run",
        Kind::Run,
        K | H | W,
        (-3500.0, 60.0, 3950.0, 46.0),
        &[
            // Brooklyn, Manhattan, Williamsburg.
            under(-2222.0, 2700.0, 170.0, 46.0),
            under(-1726.0, 2558.0, 170.0, 67.0),
            by(-820.0, 25.0, 2380.0, 190.0),
            under(-180.0, 1824.0, 190.0, 22.0),
            by(170.0, 25.0, 700.0, 250.0),
            by(240.0, 25.0, -900.0, 250.0),
            by(440.0, 25.0, -2080.0, 190.0),
            // Queensboro, west of Roosevelt Island: the middle between its piers.
            under(1073.0, -3118.0, 150.0, 30.0),
            by(1480.0, 25.0, -3660.0, 170.0),
            by(2100.0, 25.0, -4560.0, 170.0),
            by(2760.0, 25.0, -5400.0, 200.0),
            // Triborough, Hell Gate.
            under(3653.0, -5516.0, 150.0, 60.0),
            under(4050.0, -5835.0, 110.0, 45.0),
        ],
    ),
    task(
        "land-jfk",
        Kind::Landing,
        K,
        (19_300.0, 170.0, 12_870.0, 301.0),
        &[land(16_464.0, 3.0, 11_174.0, 2600.0, 301.0)],
    ),
    task(
        "land-laguardia",
        Kind::Landing,
        K,
        (5176.0, 180.0, -7405.0, 122.0),
        &[land(7971.0, 3.0, -5649.0, 1800.0, 122.0)],
    ),
    task(
        "land-newark",
        Kind::Landing,
        K,
        (-14_600.0, 170.0, 376.0, 206.0),
        &[land(-16_035.0, 3.0, 3346.0, 2600.0, 206.0)],
    ),
    task(
        "land-teterboro",
        Kind::Landing,
        K,
        (-7337.0, 170.0, -17_193.0, 183.0),
        &[land(-7521.0, 3.0, -13_898.0, 1400.0, 183.0)],
    ),
    task(
        "land-east-river",
        Kind::Landing,
        H,
        (-120.0, 170.0, 2600.0, 10.0),
        &[land(240.0, 0.0, -500.0, 600.0, -1.0)],
    ),
    task(
        "land-upper-bay",
        Kind::Landing,
        H,
        (-4700.0, 170.0, 8200.0, 341.0),
        &[land(-5750.0, 0.0, 5150.0, 600.0, -1.0)],
    ),
    task(
        "land-heliport",
        Kind::Landing,
        W,
        (400.0, 130.0, -200.0, 334.0),
        &[land(-178.0, 2.0, -1372.0, 25.0, -1.0)],
    ),
    task(
        "land-roof",
        Kind::Landing,
        W,
        (-2700.0, 230.0, -1500.0, 55.0),
        &[land(-1560.0, 64.2, -2288.0, 22.0, -1.0)],
    ),
    task(
        "photo-sunset",
        Kind::Errand,
        K | H | W,
        (-6400.0, 300.0, 9200.0, 10.0),
        &[step(What::Look, -5300.0, 300.0, 5600.0, 900.0, 47.0)],
    ),
    task(
        "parcel-pier",
        Kind::Errand,
        H | W,
        (-5200.0, 170.0, 7000.0, 35.0),
        &[
            by(-3700.0, 110.0, 4900.0, 350.0),
            land(-2690.0, 1.0, 3850.0, 330.0, -1.0),
        ],
    ),
    task(
        "parcel-island",
        Kind::Errand,
        W,
        (-2900.0, 120.0, 3700.0, 230.0),
        &[land(-3950.0, 6.0, 4480.0, 70.0, -1.0)],
    ),
    task(
        "evening-tour",
        Kind::Tour,
        K | H | W,
        (-6300.0, 330.0, 7000.0, 20.0),
        &[
            by(-5300.0, 330.0, 4600.0, 350.0),
            by(-4850.0, 330.0, 2600.0, 200.0),
            by(-4700.0, 330.0, 1300.0, 200.0),
            by(-4250.0, 340.0, -500.0, 250.0),
            by(-3850.0, 350.0, -2600.0, 300.0),
            by(-2900.0, 370.0, -4900.0, 300.0),
            by(-1500.0, 390.0, -7100.0, 300.0),
            by(100.0, 400.0, -9900.0, 300.0),
            by(1000.0, 420.0, -12_200.0, 300.0),
            by(1700.0, 430.0, -13_700.0, 400.0),
            by(3300.0, 420.0, -12_900.0, 400.0),
            by(3700.0, 400.0, -10_600.0, 400.0),
            by(3200.0, 390.0, -7600.0, 400.0),
            by(2600.0, 380.0, -5200.0, 350.0),
            by(1150.0, 370.0, -3300.0, 300.0),
            by(380.0, 360.0, -1500.0, 300.0),
            by(150.0, 350.0, 600.0, 300.0),
            by(-450.0, 340.0, 2200.0, 300.0),
            by(-1800.0, 330.0, 3000.0, 300.0),
            by(-3000.0, 320.0, 4300.0, 350.0),
            by(-4800.0, 320.0, 6000.0, 500.0),
        ],
    ),
    // --- Karlsruhe ---
    // Up the Murg from Rastatt into the Black Forest, round the Merkur and down to Baden-Baden.
    Task {
        times: [405.0, 445.0, 520.0],
        ..task(
            "murg-run",
            Kind::Run,
            K | H | W,
            (-6300.0, 130.0, 6900.0, 142.0),
            &[
                by(-5450.0, 110.0, 7950.0, 250.0),
                by(-3500.0, 120.0, 10_300.0, 250.0),
                by(-1500.0, 150.0, 11_700.0, 250.0),
                by(1000.0, 170.0, 13_000.0, 250.0),
                by(2700.0, 200.0, 14_700.0, 250.0),
                by(3500.0, 230.0, 16_600.0, 250.0),
                by(3900.0, 300.0, 18_100.0, 250.0),
                by(2300.0, 480.0, 19_400.0, 300.0),
                by(400.0, 520.0, 19_700.0, 300.0),
                by(-1500.0, 400.0, 19_200.0, 300.0),
                by(-3150.0, 260.0, 18_800.0, 250.0),
            ],
        )
    },
    task(
        "land-fkb",
        Kind::Landing,
        K,
        (-12_150.0, 180.0, 12_780.0, 211.7),
        &[land(-14_250.0, 5.0, 16_180.0, 2200.0, 211.7)],
    ),
    // Grass, 1000 m.
    task(
        "land-baldenau",
        Kind::Landing,
        K,
        (-7300.0, 165.0, 8018.0, 52.7),
        &[land(-4894.0, 2.0, 6181.0, 550.0, 52.7)],
    ),
    task(
        "land-rhine",
        Kind::Landing,
        H,
        (-3600.0, 170.0, -4300.0, 55.0),
        &[land(300.0, 0.0, -7300.0, 700.0, -1.0)],
    ),
    task(
        "land-goldkanal",
        Kind::Landing,
        H,
        (-9200.0, 180.0, 3830.0, 33.0),
        &[land(-7300.0, 0.0, 900.0, 600.0, -1.0)],
    ),
    // Beside the old tower.
    task(
        "land-turmberg",
        Kind::Landing,
        W,
        (12_600.0, 260.0, -8300.0, 105.0),
        &[land(15_070.0, 146.0, -7400.0, 45.0, -1.0)],
    ),
    // Samples for the laboratory.
    task(
        "parcel-clinic",
        Kind::Errand,
        W,
        (9500.0, 190.0, -4700.0, 335.0),
        &[land(6936.0, 16.0, -9814.0, 25.0, -1.0)],
    ),
    // From the spa gardens up to where the paragliders start.
    task(
        "parcel-merkur",
        Kind::Errand,
        W,
        (-3900.0, 330.0, 18_700.0, 90.0),
        &[land(-30.0, 546.0, 18_330.0, 60.0, -1.0)],
    ),
    task(
        "parcel-rheinstetten",
        Kind::Errand,
        K | W,
        (9200.0, 240.0, -2600.0, 235.0),
        &[
            by(6600.0, 170.0, -1500.0, 400.0),
            land(4558.0, 4.0, -5240.0, 600.0, 344.5),
        ],
    ),
    task(
        "photo-palace",
        Kind::Errand,
        K | H | W,
        (9000.0, 330.0, -14_600.0, 180.0),
        &[step(What::Look, 9080.0, 330.0, -11_400.0, 900.0, 180.0)],
    ),
    task(
        "karlsruhe-tour",
        Kind::Tour,
        K | H | W,
        (-1800.0, 330.0, -5700.0, 45.0),
        &[
            by(700.0, 330.0, -8000.0, 350.0),
            by(1750.0, 330.0, -11_000.0, 350.0),
            by(3200.0, 340.0, -12_800.0, 400.0),
            by(6200.0, 340.0, -12_900.0, 400.0),
            by(8900.0, 330.0, -11_800.0, 400.0),
            by(9150.0, 320.0, -9900.0, 300.0),
            by(9400.0, 330.0, -8200.0, 350.0),
            by(11_500.0, 350.0, -7300.0, 400.0),
            by(14_300.0, 380.0, -8000.0, 400.0),
            by(16_000.0, 420.0, -6600.0, 400.0),
            by(14_600.0, 440.0, -4300.0, 400.0),
            by(11_800.0, 430.0, -2200.0, 400.0),
            by(9600.0, 400.0, -700.0, 400.0),
            by(6400.0, 360.0, 100.0, 400.0),
            by(3300.0, 340.0, -1400.0, 400.0),
            by(400.0, 330.0, -2600.0, 400.0),
            by(-2300.0, 330.0, -4300.0, 400.0),
            by(-900.0, 330.0, -6500.0, 400.0),
        ],
    ),
];

/// How a landing went.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Landing {
    /// Shares: gentle, place, speed, straightness.
    pub marks: [f32; 4],
    /// Has touched and not stood still yet.
    pub open: bool,
    /// It stands since this tick.
    pub done: bool,
    /// It has stood since it was last in the air.
    landed: bool,
    /// Seconds in the air, seconds of standing still.
    air: f32,
    still: f32,
}

/// The first task of Karlsruhe; those before it are New York's.
const KARLSRUHE: usize = 13;

/// A task, if it is one of the place.
pub fn find(place: Place, index: usize) -> Option<&'static Task> {
    let there = (index >= KARLSRUHE) == (place == Place::Karlsruhe);
    TASKS.get(index).filter(|_| there)
}

/// Nearest runway: metres from its middle line, metres from its nearer end, its direction.
fn runway(place: Place, pos: Vec3) -> (f32, f32, f32) {
    let mut best = (f32::MAX, 0.0, 0.0);
    for &(a, b) in place.runways() {
        let (dx, dz) = (b.0 - a.0, b.1 - a.1);
        let long = sqrt(dx * dx + dz * dz);
        let (dx, dz) = (dx / long, dz / long);
        let (x, z) = (pos.x - a.0, pos.z - a.1);
        let along = x * dx + z * dz;
        let off = (x * -dz + z * dx).abs();
        if along > -50.0 && along < long + 50.0 && off < best.0 {
            best = (off, along.min(long - along), atan2(dx, -dz));
        }
    }
    best
}

impl Landing {
    /// One tick. `target` is where the task wants it.
    pub fn step(&mut self, city: &City, body: &Body, aircraft: u8, target: Option<&Step>) {
        self.done = false;
        let feel = &body.feel;
        let speed = sqrt(body.vel.x * body.vel.x + body.vel.z * body.vel.z);
        if !feel.carried {
            self.air += DT;
            self.still = 0.0;
            // Off again before it stood: that was none.
            self.open &= self.air < 4.0;
            self.landed &= self.air < 2.0;
            return;
        }
        if feel.touchdown > 0.0 {
            let gentle = 1.0 - ((feel.touchdown - 0.8) / 3.2).clamp(0.0, 1.0);
            if self.open {
                // It bounced.
                self.marks[0] = self.marks[0].min(gentle);
            } else if self.air > 2.0 {
                self.open = true;
                self.marks = Self::judge(city, body, aircraft, target, speed);
                self.marks[0] = gentle;
            }
        }
        self.air = 0.0;
        let calm = if feel.on_water { 4.5 } else { 0.7 };
        self.still = if speed < calm { self.still + DT } else { 0.0 };
        if self.open && self.still > 1.0 {
            (self.open, self.done, self.landed) = (false, true, true);
        }
    }

    fn judge(
        city: &City,
        body: &Body,
        aircraft: u8,
        target: Option<&Step>,
        speed: f32,
    ) -> [f32; 4] {
        let pos = body.pos;
        let (_, bank, heading) = body.attitude();
        let track = if speed > 2.0 {
            wrap(atan2(body.vel.x, -body.vel.z) - heading).abs()
        } else {
            0.0
        };
        let (off, inside, way) = runway(city.place, pos);
        let on_runway = off < 30.0 && city.cover_at(pos.x, pos.z) == RUNWAY;
        let place = if on_runway {
            1.0 - 0.5 * (off / 30.0) - 0.5 * ((inside - 600.0) / 900.0).clamp(0.0, 1.0)
        } else if let Some(step) = target {
            let away = pos.with_y(0.0).distance(step.at.with_y(0.0));
            1.0 - ((away / step.radius - 0.25) / 0.75).clamp(0.0, 1.0)
        } else {
            0.6
        };
        let mut askew = track + bank.abs() * 0.5;
        if on_runway {
            let off = wrap(heading - way).abs();
            askew = askew.max(off.min(core::f32::consts::PI - off));
        }
        let fast = if aircraft == WASP {
            speed / 5.0
        } else {
            let kind = if aircraft == HERON {
                &wing::HERON
            } else {
                &wing::KITE
            };
            ((body.air().0 / wing::stall_speed(body, kind) - 1.35).abs() - 0.15) / 0.6
        };
        [
            0.0,
            place,
            1.0 - fast.clamp(0.0, 1.0),
            1.0 - ((askew - 0.03) / 0.3).clamp(0.0, 1.0),
        ]
    }

    pub fn mean(&self) -> f32 {
        self.marks.iter().sum::<f32>() / 4.0
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum State {
    #[default]
    None,
    Running,
    Done,
    Failed,
}

/// The task that runs.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Run {
    pub index: u8,
    pub state: State,
    pub step: u8,
    pub medal: u8,
    /// Seconds since it began, and that the step or the end lasts.
    pub time: f32,
    pub hold: f32,
}
/// Seconds that the page sees how it ended.
const SHOWN: f32 = 6.0;
/// Seconds inside for `What::Within`.
const STAY: f32 = 5.0;

impl Run {
    pub fn begin(index: u32) -> Self {
        Self {
            index: index as u8,
            state: State::Running,
            ..Self::default()
        }
    }
    pub fn task(&self) -> Option<&'static Task> {
        (self.state != State::None).then(|| &TASKS[usize::from(self.index)])
    }
    /// The step that is to do; the last one once all is done.
    pub fn target(&self) -> Option<&'static Step> {
        let steps = self.task()?.steps;
        steps.get(usize::from(self.step).min(steps.len() - 1))
    }
    pub fn next(&self) -> Option<&'static Step> {
        let steps = self.task()?.steps;
        steps.get((usize::from(self.step) + 1).min(steps.len() - 1))
    }
    /// Share of a step that takes time.
    pub fn share(&self) -> f32 {
        match self.target() {
            Some(step) if step.what == What::Within => (self.hold / STAY).min(1.0),
            _ => 0.0,
        }
    }

    /// One tick; `old` is where the aircraft was, `ended` that it has just hit something.
    pub fn step(
        &mut self,
        old: Vec3,
        body: &Body,
        landing: &Landing,
        picture: bool,
        ended: bool,
        hour: f32,
    ) {
        let (Some(task), Some(step)) = (self.task(), self.target()) else {
            return;
        };
        if self.state != State::Running {
            self.hold += DT;
            if self.hold > SHOWN {
                self.state = State::None;
            }
            return;
        }
        self.time += DT;
        if ended && matches!(task.kind, Kind::Run | Kind::Landing) {
            (self.state, self.hold) = (State::Failed, 0.0);
            return;
        }
        let pos = body.pos;
        let flat = (pos - step.at).with_y(0.0);
        let inside = flat.length() < step.radius;
        let done = match step.what {
            What::Through => {
                let h = step.heading.to_radians();
                let way = Vec3::new(sin(h), 0.0, -cos(h));
                let before = (old - step.at).dot(way);
                let after = (pos - step.at).dot(way);
                before * after <= 0.0
                    && before != after
                    && inside
                    && pos.y < step.at.y + 20.0
                    && old.distance(pos) < 5.0
            }
            // One may also roll there.
            What::Land => inside && landing.landed && landing.still > 1.0,
            What::Look => {
                let (.., heading) = body.attitude();
                let off = wrap(heading - step.heading.to_radians()).abs();
                inside && picture && off < 0.7 && (15.5..21.5).contains(&hour)
            }
            What::Within => {
                self.hold = if inside { self.hold + DT } else { 0.0 };
                self.hold >= STAY
            }
            What::Follow => inside,
        };
        if !done {
            return;
        }
        self.step += 1;
        self.hold = 0.0;
        if usize::from(self.step) < task.steps.len() {
            return;
        }
        self.state = State::Done;
        self.medal = match (task.kind, step.what) {
            (Kind::Run, _) => task.times.iter().filter(|t| self.time <= **t).count() as u8,
            (Kind::Tour, _) => 0,
            (_, What::Land) => {
                let mean = landing.mean();
                [0.5, 0.7, 0.88].iter().filter(|m| mean >= **m).count() as u8
            }
            _ => 3,
        };
    }
}
