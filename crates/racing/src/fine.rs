//! A car in detail, for sheets that have a `Fine`: tyres that take a way to build their force, hubs between springs and
//! tyres, a floor that pulls by its height, an engine with a mass behind a clutch, a differential, a battery that brakes.
//! Everything else of a car is `car.rs`, which a sheet without it drives as ever.
//!
//! Books named below: Pacejka, "Tire and Vehicle Dynamics" (slip, relaxation, trail); Milliken, "Race Car Vehicle
//! Dynamics" (load transfer, anti-dive, ride); Perantoni and Limebeer 2014, on optimal control of a single-seater with variable
//! parameters: friction 1.8 at 2000 N and 1.45 at 6000 N across, peaks at 0.11 and 9 to 8 degrees, the curve
//! sin(Q atan(S rho)) for both directions together.

use crate::car::{AIR, Car, Control, GRAVITY, H, RPM, SUBSTEPS, Weather};
use crate::maths::{atan, sin, smooth, sqrt, table};
use crate::ribbon::{Ribbon, Surface};
use crate::sheet::Sheet;
use netplay::glam::{Vec2, Vec3};

#[derive(Clone, Copy, Debug)]
pub struct Fine {
    /// A wheel with hub and brake, kg; the spring and the damper that its tyre is, N/m and N s/m.
    pub hub_mass: f32,
    pub tyre_spring: f32,
    pub tyre_damper: f32,
    /// Floor over the ground at rest, front and rear axle, m.
    pub ride: [f32; 2],
    /// Top of the wheels inwards, rad.
    pub camber: [f32; 2],
    /// Metres that a tyre rolls until most of its force is there, along and across.
    pub relax: [f32; 2],
    /// Q of the curve along and across, and S = tan(pi / 2 Q), which puts its top at 1.
    pub shape: [f32; 2],
    pub steep: [f32; 2],
    /// Behind the steering axis, m: the tyre's own trail without slip, and that of the suspension.
    pub trail: [f32; 2],
    /// Nm of both front wheels that count as 1 in `More::align`.
    pub align: f32,
    /// Height where forces across go through the arms instead of the springs, m.
    pub roll_centre: [f32; 2],
    /// Share of a force along that the arms turn into load: front under brakes, rear.
    pub anti: [f32; 2],
    /// Share of an axle's downforce that the floor makes; the height at which it pulls most; that at which the sheet's
    /// `lift` holds, m.
    pub floor: [f32; 2],
    pub best: [f32; 2],
    pub usual: [f32; 2],
    /// Of the downforce lost and drag won per rad^2 that the air comes from the side.
    pub yaw: [f32; 2],
    /// What a wing set to 1 adds: front downforce, rear downforce, drag of either.
    pub wings: [f32; 4],
    /// kg m^2 of everything that turns with the crank.
    pub crank: f32,
    /// Nm of the clutch as it slips at the start with all the throttle, while shifting up, and down.
    pub clutch: [f32; 3],
    /// Share of the torque without the turbo, seconds that it takes to come and to go.
    pub turbo: [f32; 3],
    /// Differential: Nm always, and the share of the axle's torque on the throttle and off it that it can hold back.
    pub diff: [f32; 3],
    /// kg per J at the crank, and kg/s at idle.
    pub fuel: [f32; 2],
    /// What line and drivers know of the grip: a share of the smaller `Tyre::mu`, and what of it is lost per weight of
    /// downforce. Measured, see tests/facts.rs.
    pub holds: [f32; 2],
    /// kg that a car has where nobody says otherwise: enough for three laps.
    pub tank: f32,
    /// The store drives only from this speed on, m/s, and by this share above it.
    pub push_from: f32,
    pub push: &'static [(f32, f32)],
    /// What the front discs, larger than the rear ones, take beyond their share of the pressure, which is what the driver sets.
    pub discs: f32,
    /// Of `Sheet::harvest` without the brake pedal, and how empty the store must be (a share) until the engine fills it
    /// on a straight.
    pub coast: f32,
    pub fill: f32,
}

/// How a car is set up. 0 is the middle for all but `front`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Setup {
    /// Share of the brakes at the front.
    pub front: f32,
    /// Differential off and on the throttle.
    pub entry: f32,
    pub exit: f32,
    pub wings: [f32; 2],
    pub height: f32,
    pub springs: f32,
}

/// What such a car has beyond the others.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct More {
    pub setup: Setup,
    /// kg. Part of the car's mass.
    pub fuel: f32,
    /// Around it, set by the rules: wind in m/s (x, z), how uneven the road is (1 as usual), share of the downforce that
    /// the car ahead takes from front and rear.
    pub wind: Vec2,
    pub rough: f32,
    pub wake: [f32; 2],
    /// Of the brakes by their heat, of the floor by damage, and where a bent arm pulls, -1..1. Set by the rules, too.
    pub bite: [f32; 2],
    pub under: f32,
    pub bent: f32,
    /// rad/s of the crank, 0..1 of the turbo and of the slipping clutch.
    pub crank: f32,
    pub turbo: f32,
    pub clutch: f32,
    /// 0..1 in the brake lines: what the discs feel of the foot.
    pub pressure: f32,
    /// Floor over the ground front and rear, m, and N with which the plank stands on it.
    pub ride: [f32; 2],
    pub plank: f32,
    /// Of the front tyres on the steering, -1..1, positive right.
    pub align: f32,
    /// m/s of the air against it.
    pub headwind: f32,
    /// rad/s that it turns more than it should: what the stability help works on.
    pub excess: f32,
}

impl More {
    pub const DEFAULT: Self = Self {
        setup: Setup {
            front: 0.575,
            entry: 0.0,
            exit: 0.0,
            wings: [0.0; 2],
            height: 0.0,
            springs: 0.0,
        },
        fuel: 0.0,
        wind: Vec2::ZERO,
        rough: 1.0,
        wake: [0.0; 2],
        bite: [1.0; 2],
        under: 1.0,
        bent: 0.0,
        crank: 0.0,
        turbo: 0.0,
        clutch: 0.0,
        pressure: 0.0,
        ride: [0.03; 2],
        plank: 0.0,
        align: 0.0,
        headwind: 0.0,
        excess: 0.0,
    };
}

/// -1..1 by place, smooth, `long` metres from one value to the next.
fn noise(s: f32, d: f32, long: f32, salt: u32) -> f32 {
    let (x, y) = (s / long, d / long + 64.0);
    let (i, j) = (x.max(0.0) as u32, y.max(0.0) as u32);
    let (u, v) = (x - i as f32, y - j as f32);
    let at = |i: u32, j: u32| {
        let mut h = (i.wrapping_mul(0x9e37_79b9) ^ j.wrapping_mul(0x85eb_ca6b)).wrapping_add(salt);
        h = (h ^ h >> 15).wrapping_mul(0x2c1b_3c6d);
        (h ^ h >> 13) as u16 as f32 / 32_768.0 - 1.0
    };
    let (u, v) = (u * u * (3.0 - 2.0 * u), v * v * (3.0 - 2.0 * v));
    let low = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    let high = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    low + (high - low) * v
}

/// Metres between two teeth of a kerb, and their height.
const TOOTH: (f32, f32) = (0.6, 0.006);

/// Height of the ground over the smooth road: bumps of a few millimetres, a circuit's are about a third of those of a
/// good motorway (ISO 8608, class A; the third is a guess), and the teeth of kerbs. `speed`: what passes too fast for the
/// steps of the computation is left out.
pub fn bump(surface: Surface, s: f32, d: f32, rough: f32, speed: f32) -> f32 {
    let more = match surface {
        Surface::Grass => 5.0,
        Surface::Gravel => 7.0,
        _ => rough,
    };
    let road = 0.0045 * noise(s, d, 11.0, 1) + 0.0014 * noise(s, d, 2.9, 2);
    let teeth = if surface == Surface::Kerb {
        let t = s / TOOTH.0;
        let t = t - (t as i32) as f32;
        let seen = 1.0 - smooth(0.3, 0.7, speed * H / TOOTH.0);
        TOOTH.1 * (1.0 - (2.0 * t - 1.0).abs()) * seen
    } else {
        0.0
    };
    road * more + teeth
}

impl Fine {
    /// Of an axle's downforce at a height of the floor, 1 at the usual one: it grows as the floor comes down, until the
    /// air no longer fits through.
    pub fn ground(&self, axle: usize, height: f32) -> f32 {
        let pull = |h: f32| {
            let x = (h / self.best[axle]).clamp(0.0, 6.0);
            2.0 * x / (1.0 + x * x)
        };
        let share = self.floor[axle];
        1.0 - share + share * pull(height) / pull(self.usual[axle])
    }
    /// Force along or across as a share of the friction, and that share per slip: both at the combined slip `rho`, 1 at
    /// the peak.
    fn curve(&self, way: usize, rho: f32) -> f32 {
        let (q, s) = (self.shape[way], self.steep[way]);
        if rho < 0.02 {
            q * s
        } else {
            sin(q * atan(s * rho)) / rho
        }
    }
}

/// What a wheel meets in this step.
#[derive(Clone, Copy, Default)]
struct Meets {
    grounded: bool,
    /// From the centre of mass.
    r: Vec3,
    normal: Vec3,
    /// Of the wheel's bottom at rest over the ground.
    gap: f32,
    /// Ahead and to the right of the wheel on the ground, and its speed that way.
    fwd: Vec3,
    side: Vec3,
    long: f32,
    lat: f32,
    /// Force across and along, and how the latter grows with the wheel's speed (N per rad/s).
    fy: f32,
    fx: f32,
    gain: f32,
    grip: f32,
    resist: f32,
    /// Nm of the brake, the battery's part of it, and the trail of the tyre, m.
    brake: f32,
    electric: f32,
    trail: f32,
}

impl Car {
    pub(crate) fn fine(
        &mut self,
        sheet: &Sheet,
        fine: &Fine,
        road: &Ribbon,
        c: &Control,
        weather: &Weather,
    ) {
        let (up, nose) = (self.up(), self.forward());
        let ahead = self.vel.dot(nose);
        self.vel.y -= GRAVITY * H;

        // Wheels over the ground.
        let mut all = [Meets::default(); 4];
        for (i, m) in all.iter_mut().enumerate() {
            let axle = i / 2;
            let side = if i.is_multiple_of(2) { -1.0 } else { 1.0 };
            let z = [-sheet.axle[0], sheet.axle[1]][axle];
            let hub = self.rot * Vec3::new(side * sheet.track[axle], sheet.hub, z);
            let below = hub - up * sheet.wheel_radius;
            let spot = road.locate(self.pos + below, self.seg);
            let level = up.dot(spot.normal);
            let w = &mut self.wheels[i];
            w.turned += w.spin * H / core::f32::consts::TAU;
            w.turned -= (w.turned as i32) as f32;
            // A flat spot: once a turn the wheel comes down a few millimetres.
            let dip = 0.004 * w.flat * (1.0 - ((w.turned.abs() - 0.5).abs() / 0.07).min(1.0));
            let high = spot.y + bump(spot.surface, spot.s, spot.d, self.more.rough, ahead);
            m.gap = (self.pos.y + below.y - high) * spot.normal.y / level.max(0.2) + dip;
            m.r = below - up * m.gap.clamp(-0.1, 0.1);
            m.normal = spot.normal;
            m.grounded = level > 0.3;
            w.surface = spot.surface;
        }

        if up.y < 0.85 {
            self.body(sheet, road);
        }
        self.springs(sheet, fine, &mut all);
        self.air(sheet, fine, weather, &all);
        let torque = self.engine(sheet, fine, c, ahead);
        self.brakes(sheet, fine, c, ahead, &mut all);
        for (i, m) in all.iter_mut().enumerate() {
            if m.grounded {
                self.tyre(sheet, fine, weather, i, m);
            }
        }
        self.spin_up(sheet, fine, c, torque, &mut all);

        // And all of it onto the car.
        let mut align = 0.0;
        for (i, m) in all.iter().enumerate() {
            let w = &mut self.wheels[i];
            if !m.grounded {
                (w.slip, w.along, w.across, w.force) = (0.0, 0.0, 0.0, [0.0; 2]);
                continue;
            }
            let halt = 0.25 * sheet.mass * m.long.abs() / H;
            let fx = m.fx - m.resist.min(halt) * m.long.signum();
            let radius = sheet.wheel_radius;
            w.work += ((m.fx * (w.spin * radius - m.long)).abs() + (m.fy * m.lat).abs()) * H;
            w.along = w.lag[0] / sheet.tyre.peak[0];
            w.across = w.lag[1] / sheet.tyre.peak[1];
            w.slip = sqrt(w.along * w.along + w.across * w.across);
            w.force = [m.fx, m.fy];
            if i < 2 {
                align -= m.fy * (m.trail + fine.trail[1]);
            }
            let back = m.r - m.fwd * m.trail;
            self.push(sheet, back, (m.fwd * fx + m.side * m.fy) * H);
        }
        let pull = align / fine.align + 0.25 * self.more.bent * smooth(5.0, 40.0, ahead);
        self.more.align += (pull.clamp(-1.0, 1.0) - self.more.align) * 0.5;

        self.more.excess = 0.0;
        if self.help.balance && ahead > 8.0 {
            let air = 0.5 * AIR * sheet.lift[0] * ahead * ahead / sheet.mass;
            let most =
                0.95 * sheet.tyre.mu[1] * self.wheels[2].grip * (GRAVITY + 0.85 * air) / ahead;
            let turn = self.spin.dot(up);
            self.more.excess = turn - turn.clamp(-most, most);
        }
    }

    /// Turned over by a blow: its corners scrape along the ground instead of falling through it.
    fn body(&mut self, sheet: &Sheet, road: &Ribbon) {
        for i in 0..8_u32 {
            let of = |bit: u32, half: f32| if i >> bit & 1 == 0 { -half } else { half };
            let (x, y, z) = (
                of(0, sheet.half.x),
                of(1, sheet.half.y),
                of(2, sheet.half.z),
            );
            let r = self.rot * Vec3::new(x, y, z);
            let spot = road.locate(self.pos + r, self.seg);
            let deep = (spot.y - self.pos.y - r.y) * spot.normal.y;
            if deep <= 0.0 {
                continue;
            }
            let v = self.speed_at(r);
            let into = -v.dot(spot.normal);
            let meets = 1.0 / self.yields(sheet, r, spot.normal);
            // Out again within a fifth of a second, and no faster: no trampoline.
            let push = ((into + (5.0 * deep).min(2.0)) * meets * 0.5).max(0.0);
            let along = v + spot.normal * into;
            let speed = along.length();
            let rub = (0.5 * push).min(0.25 * meets * speed);
            self.push(
                sheet,
                r,
                spot.normal * push - along.normalize_or_zero() * rub,
            );
        }
    }

    /// Hubs between springs and tyres. Implicit in the hub's speed: it is light and both springs are hard.
    fn springs(&mut self, sheet: &Sheet, fine: &Fine, all: &mut [Meets; 4]) {
        let hard = 1.0 + 0.3 * self.more.setup.springs;
        let pressed = self.wheels.map(|w| w.press);
        let mut pushes = [0.0; 4];
        for (i, m) in all.iter_mut().enumerate() {
            let axle = i / 2;
            let side = if i.is_multiple_of(2) { -1.0 } else { 1.0 };
            let w = self.wheels[i];
            let rest = sheet.rest(axle);
            let body = self.speed_at(m.r).dot(m.normal);
            // Forces that go through the arms (Milliken, ch. 17): across by the roll centre, along by anti-dive.
            let arms = -side * w.force[1] * fine.roll_centre[axle] / sheet.track[axle]
                + w.force[0] * [-fine.anti[0], fine.anti[1]][axle];
            let spring = sheet.spring[axle] * hard;
            let lean = (pressed[i] - pressed[i ^ 1]) * sheet.anti_roll[axle];
            let end = 0.75 * sheet.travel;
            // The rubber at the end of the way gives a part of what it took, and the damper is hard there: no trampoline.
            let beyond = (w.press - end).max(0.0) + (w.press + end).min(0.0);
            let back = w.press * w.jolt < 0.0;
            let stop = 6.0 * spring * beyond * if back { 0.2 } else { 1.0 };
            let damper = sheet.damper[axle] * (1.0 + (200.0 * beyond.abs()).min(2.0));
            let own = spring * (w.press - H * body) - damper * body + lean + stop + arms;
            let tyre = fine.tyre_spring * (0.3 + 0.7 * w.air);
            let free = tyre * (H * body - m.gap - w.press) + rest;
            // Pressed far beyond its usual the tyre stands on its shoulders, and those swallow the blow (guess).
            let deep = ((-m.gap - w.press) / 0.02).clamp(0.0, 1.0);
            let rubber = fine.tyre_damper * (1.0 + 12.0 * deep);
            let heavy = fine.hub_mass / H;
            let most = heavy + damper + H * spring;
            let mut hub = (heavy * w.hub + free - rest - own) / (most + rubber + H * tyre);
            let mut load = free - (H * tyre + rubber) * hub;
            if load <= 0.0 || !m.grounded {
                (load, m.grounded) = (0.0, false);
                hub = (heavy * w.hub - rest - own) / most;
            }
            let mut press = w.press + H * (hub - body);
            if press.abs() > sheet.travel {
                press = press.clamp(-sheet.travel, sheet.travel);
                hub = body;
            }
            let w = &mut self.wheels[i];
            (w.hub, w.press, w.load, w.grounded) = (hub, press, load, m.grounded);
            w.jolt = hub - body;
            // What the spring gives the body: never a pull longer than the hub is heavy.
            pushes[i] = (rest + own + (damper + H * spring) * hub).max(-2_000.0);
        }
        for (m, push) in all.iter().zip(pushes) {
            self.push(sheet, m.r, m.normal * (push * H));
        }
    }

    /// Downforce by wings and floor, drag, and the plank on the ground.
    fn air(&mut self, sheet: &Sheet, fine: &Fine, weather: &Weather, all: &[Meets; 4]) {
        let (up, right, nose) = (self.up(), self.right(), self.forward());
        let setup = self.more.setup;
        let air = self.vel - Vec3::new(self.more.wind.x, 0.0, self.more.wind.y);
        let (ahead, aside) = (air.dot(nose), air.dot(right));
        let b = (aside / ahead.abs().max(8.0)).clamp(-1.0, 1.0);
        let q = 0.5 * AIR * weather.thin * ahead.max(0.0) * ahead.max(0.0);
        let area = |a: [f32; 2]| a[0] + (a[1] - a[0]) * self.wings;
        let [front_wing, rear_wing, front_drag, rear_drag] = fine.wings;
        let hurt = 1.0 - self.more.under;
        let drag = q
            * area(sheet.drag)
            * (1.0 - sheet.draft[0] * self.draft)
            * (1.0 + fine.yaw[1] * b * b + 0.05 * hurt + 0.05 * (1.0 - self.aero))
            * (1.0 + front_drag * setup.wings[0] + rear_drag * setup.wings[1]);
        let down = q * area(sheet.lift) * up.y.max(0.0) / (1.0 + fine.yaw[0] * b * b);
        // The front wing feeds the floor behind it: broken, it costs more in front than behind (shares: guess).
        let broken = 1.0 - self.aero;
        let share = [
            sheet.balance * (1.0 + front_wing * setup.wings[0]) * (1.0 - 0.8 * broken),
            (1.0 - sheet.balance) * (1.0 + rear_wing * setup.wings[1]) * (1.0 - 0.5 * broken),
        ];
        let mut plank = 0.0_f32;
        for axle in 0..2 {
            let (a, b) = (all[axle * 2].gap, all[axle * 2 + 1].gap);
            let ride = fine.ride[axle] + 0.005 * setup.height + 0.5 * (a + b);
            self.more.ride[axle] = ride.max(0.0);
            let at = nose * [sheet.axle[0], -sheet.axle[1]][axle];
            let floor = 1.0 - 0.45 * fine.floor[axle] * hurt;
            let push =
                down * share[axle] * fine.ground(axle, ride) * floor * (1.0 - self.more.wake[axle]);
            self.push(sheet, at, -up * (push * H));
            if ride < 0.003 {
                // The plank: wood on asphalt.
                let low = at - up * (sheet.wheel_radius - sheet.hub);
                let into = -self.speed_at(low).dot(up);
                let stand = (9.0e5 * (0.003 - ride).min(0.05) + 25_000.0 * into).max(0.0);
                let way = self.vel.normalize_or_zero();
                self.push(sheet, low, (up - way * 0.3) * (stand * H));
                plank = plank.max(stand);
            }
        }
        self.more.plank = plank.max(self.more.plank);
        self.more.headwind = ahead * sqrt(1.0 - sheet.draft[0] * self.draft);
        let most = self.mass(sheet) * ahead.abs() / H;
        self.vel -= nose * (drag.min(most) / self.mass(sheet) * H);
        self.vel -= right * (q * 1.2 * b / self.mass(sheet) * H);
    }

    /// Crank, clutch, turbo and battery: Nm at the axle, and what of the crank hangs on it (kg m^2 there).
    fn engine(&mut self, sheet: &Sheet, fine: &Fine, c: &Control, ahead: f32) -> (f32, f32) {
        let reverse = self.gear < 0;
        let way = if reverse { -1.0 } else { 1.0 };
        let ratio = if reverse {
            sheet.reverse
        } else {
            sheet.gears[(self.gear.max(1) - 1) as usize]
        };
        let idle = sheet.idle_rpm / RPM;
        let mean = 0.5 * (self.wheels[2].spin + self.wheels[3].spin) * way;
        let gearbox = mean * ratio;
        let more = &mut self.more;
        more.crank = more.crank.max(idle);
        let rpm = more.crank * RPM;
        // The turbo follows the exhaust: with foot and revs, and late.
        let breath = c.throttle * smooth(2_500.0, 8_500.0, rpm);
        let time = fine.turbo[if breath > more.turbo { 1 } else { 2 }];
        more.turbo += (breath - more.turbo) * (H / time).min(1.0);
        let pulls = fine.turbo[0] + (1.0 - fine.turbo[0]) * more.turbo.max(0.0);
        let dry = if more.fuel > 0.0 { 1.0 } else { 0.0 };
        let cut = self.shift > 0 && more.crank > gearbox;
        let foot = if cut { 0.0 } else { c.throttle } * dry;
        let drive = table(sheet.torque, rpm) * pulls.min(1.0) * foot * self.power;
        let drag = sheet.engine_brake * (1.0 - foot) * rpm / sheet.up_rpm;
        let burnt = (drive * more.crank * fine.fuel[0] + fine.fuel[1]) * H;
        more.fuel = (more.fuel - burnt).max(0.0);

        let behind = more.crank - gearbox;
        // Once closed the clutch stays so, until the next gear or until the engine would die.
        let closed = more.clutch == 0.0 && self.shift == 0;
        let tied = (closed || behind.abs() < 2.0) && gearbox > 0.9 * idle;
        let (mut torque, mut inertia) = (0.0, 0.0);
        if tied {
            more.clutch = 0.0;
            torque = (drive * sheet.efficiency - drag) * ratio;
            inertia = fine.crank * ratio * ratio;
            more.crank = gearbox.max(idle);
        } else if gearbox < 0.9 * idle && foot < 0.02 {
            // The clutch is out.
            more.clutch = 1.0;
            more.crank += (idle - more.crank) * (4.0 * H);
        } else {
            // It slips: at the start gently, in a shift hard.
            let starts =
                gearbox < 0.9 * sheet.launch_rpm / RPM && behind > 0.0 && self.gear.abs() == 1;
            let most = if starts {
                fine.clutch[0] * foot * (0.4 + 0.6 * pulls) * self.power
            } else if behind > 0.0 {
                fine.clutch[1]
            } else {
                fine.clutch[2]
            };
            let holds = most * behind.signum();
            // Down a gear: the engine is blipped up to its new speed.
            let blip = if behind < 0.0 { 450.0 } else { 0.0 };
            let next = more.crank + (drive - drag + blip - holds) / fine.crank * H;
            let most_revs = (sheet.launch_rpm / RPM).max(gearbox);
            let next = if starts { next.min(most_revs) } else { next };
            let over = (next - gearbox) * behind <= 0.0;
            more.crank = if over { gearbox.max(idle) } else { next };
            more.clutch = if over {
                0.0
            } else {
                (behind.abs() / (0.5 * sheet.up_rpm / RPM)).clamp(0.01, 1.0)
            };
            torque = holds * ratio;
        }
        self.rpm = self.more.crank * RPM;

        // The battery drives the same axle.
        let wheel = (mean * sheet.wheel_radius).max(8.0);
        let mut watts = 0.0;
        if c.push
            && self.store > 0.0
            && c.throttle > 0.5
            && self.shift == 0
            && ahead > fine.push_from
        {
            watts = (sheet.push * table(fine.push, ahead) * self.power).min(self.store / H);
            // A share of it stays in the wires.
            self.store -= watts / 0.95 * H;
        } else if c.throttle > 0.9
            && !c.push
            && ahead > 72.0
            && self.store < fine.fill * sheet.store
        {
            // Nearly empty: the engine fills it at the end of the straights, and the car is slower for it.
            watts = -sheet.charge;
            self.store -= watts * 0.95 * H;
        } else if (0.02..0.9).contains(&c.throttle) && ahead > 12.0 && self.store < sheet.store {
            // On part throttle the engine gives more than the driver asks for, and the battery takes it: fuel for charge.
            let spare = sheet.charge * (0.95 - c.throttle).min(0.6);
            self.store = (self.store + spare * 0.95 * H).min(sheet.store);
            self.more.fuel = (self.more.fuel - spare * fine.fuel[0] * H).max(0.0);
            self.flow -= spare / SUBSTEPS as f32;
        }
        self.store = self.store.clamp(0.0, sheet.store);
        self.flow += watts / SUBSTEPS as f32;
        torque += watts.min(watts * sheet.efficiency) / wheel * sheet.wheel_radius;
        if self.help.balance {
            torque *= 1.0 - (self.more.excess.abs() * 2.0).min(1.0);
        }
        (torque * way, inertia)
    }

    /// Nm for every wheel, and the battery's part of the rear ones: it brakes first, the discs do the rest.
    fn brakes(
        &mut self,
        sheet: &Sheet,
        fine: &Fine,
        c: &Control,
        ahead: f32,
        all: &mut [Meets; 4],
    ) {
        let both = sheet.brake[0] + sheet.brake[1];
        let front = (self.more.setup.front + fine.discs).min(0.95);
        // The foot needs a moment to build the pressure up, and the calipers one to let go (times: guess).
        let time = if c.brake > self.more.pressure {
            0.05
        } else {
            0.03
        };
        self.more.pressure += (c.brake - self.more.pressure) * (H / time);
        let pressed = self.more.pressure;
        let mut takes = 0.0;
        if c.throttle < 0.02 && ahead > 12.0 && self.store < sheet.store && self.gear > 0 {
            let mean = 0.5 * (self.wheels[2].spin + self.wheels[3].spin).max(20.0);
            let most = (sheet.harvest / (2.0 * mean)).min(1_400.0);
            // No more than the foot asks of this axle, beyond the little that it takes without the pedal.
            takes = most.min(fine.coast * most + pressed * both * (1.0 - front));
        }
        // Brake by wire: what battery and engine hold back already is a part of what the foot asks of the rear, not more on top.
        let geared = if self.gear > 0 && self.more.clutch == 0.0 {
            let ratio = sheet.gears[(self.gear - 1) as usize];
            0.5 * sheet.engine_brake * (1.0 - c.throttle) * self.rpm / sheet.up_rpm * ratio
        } else {
            0.0
        };
        for (i, m) in all.iter_mut().enumerate() {
            let axle = i / 2;
            let asked = pressed * both * [front, 1.0 - front][axle];
            if axle == 1 {
                m.electric = takes;
                m.brake = (asked - takes - geared).max(0.0) * self.more.bite[1] + takes;
            } else {
                m.brake = asked * self.more.bite[0];
            }
            if c.handbrake && axle == 1 {
                m.brake = 1e5;
            }
        }
        // Help against a spin: one brake, on the outer front wheel, as road cars do it.
        let save = self.more.excess;
        all[if save > 0.0 { 1 } else { 0 }].brake += (save.abs() * 20_000.0).min(4_000.0);
    }

    /// The force of a tyre from what it does to the ground, after Pacejka (ch. 4 for the curve, ch. 7 and 8 for the lag).
    fn tyre(&mut self, sheet: &Sheet, fine: &Fine, weather: &Weather, i: usize, m: &mut Meets) {
        let axle = i / 2;
        let out = if i.is_multiple_of(2) { -1.0 } else { 1.0 };
        let (right, nose) = (self.right(), self.forward());
        let heading = if axle == 0 {
            // A bent arm turns its wheel a little.
            let turn = Vec2::from_angle(self.steer + 0.008 * self.more.bent);
            nose * turn.x + right * turn.y
        } else {
            nose
        };
        m.fwd = (heading - m.normal * heading.dot(m.normal)).normalize_or_zero();
        m.side = m.fwd.cross(m.normal);
        let v = self.speed_at(m.r);
        (m.long, m.lat) = (v.dot(m.fwd), v.dot(m.side));
        let w = &mut self.wheels[i];
        let load = w.load;
        let (friction, soft) = w.surface.feel(weather.wet);
        let radius = sheet.wheel_radius;
        // Slip that a stretch of tyre remembers: L d(a)/dt + |v| a = -v across. At a standstill it is a spring.
        let step = [H / fine.relax[0], H / fine.relax[1]];
        let fresh = step.map(|s| 1.0 / (1.0 + s * m.long.abs()));
        let along = (w.lag[0] + step[0] * (w.spin * radius - m.long)) * fresh[0];
        let across = (w.lag[1] - step[1] * m.lat) * fresh[1];
        w.lag = [along.clamp(-1.5, 1.5), across.clamp(-1.5, 1.5)];
        // Leaning: the top inwards, rolled outwards by the body, into the bend by the caster.
        let rolls = right.dot(m.normal);
        let caster = if axle == 0 { 0.15 * self.steer } else { 0.0 };
        let lean = (-out * fine.camber[axle] - 0.7 * rolls + caster).clamp(-0.15, 0.15);
        let peak = sheet.tyre.peak;
        // Camber thrust as an angle: a tenth of the lean (guess, race tyres are stiff).
        let n = Vec2::new(w.lag[0] / peak[0], (w.lag[1] + 0.1 * lean) / peak[1]);
        let rho = sqrt(n.length_squared());
        let flat = (1.0 - 0.03 * w.flat) * (0.35 + 0.65 * w.air);
        let grip = sheet.tyre.grip(axle, load, sheet.rest(axle)) * friction * w.grip * flat;
        let leans = 1.0 + 0.3 * lean * n.y.clamp(-1.0, 1.0) - 1.5 * lean * lean;
        // Holds a standing car; by the speed over the ground, or it would hold one that slides sideways, too.
        let still = 1.0 - sqrt(m.long * m.long + m.lat * m.lat) / 4.0;
        let soft_spring = still.max(0.0) * 1_200.0;
        let secant = grip * (1.0 - 2.0 * lean * lean) * fine.curve(0, rho) / peak[0];
        m.fx = secant * w.lag[0] + soft_spring * (w.spin * radius - m.long);
        m.fy = grip * leans * fine.curve(1, rho) * n.y - soft_spring * m.lat;
        m.gain = secant * step[0] * radius * fresh[0] + soft_spring * radius;
        m.grip = grip;
        m.fx = m.fx.clamp(-grip, grip);
        m.fy = m.fy.clamp(-1.1 * grip, 1.1 * grip);
        // The force moves from behind the middle of the patch to it as the patch slides (Pacejka, ch. 4).
        let slides = (n.y.abs() / 1.15).min(1.3);
        m.trail = fine.trail[0] * (1.0 - slides).max(-0.08);
        let dig = if w.surface == Surface::Gravel {
            1.0 + self.vel.length_squared() / 600.0
        } else {
            1.0
        };
        m.resist = load * (sheet.rolling * (2.5 - 1.5 * w.air) + soft * dig);
    }

    /// Speed of the wheels after this step. Implicit, and the rear ones together: they share crank and differential.
    fn spin_up(
        &mut self,
        sheet: &Sheet,
        fine: &Fine,
        c: &Control,
        (torque, inertia): (f32, f32),
        all: &mut [Meets; 4],
    ) {
        let radius = sheet.wheel_radius;
        let heavy = all.map(|m| sheet.wheel_inertia / H + radius * m.gain);
        let held = self.standing(c);
        let peak = sheet.tyre.peak;
        // Slip that the helps allow: less where the tyre is needed across.
        let room = |across: f32, least: f32| (1.0 - (across / peak[1]).abs()).clamp(least, 1.0);
        let mut next = [0.0; 4];
        for i in 0..2 {
            next[i] = self.wheels[i].spin - radius * all[i].fx / heavy[i];
        }
        let (a, b) = (heavy[2], heavy[3]);
        let e = inertia / (4.0 * H);
        let det = a * b + e * (a + b);
        let solve = |p: f32, q: f32| ((p * (b + e) - e * q) / det, (q * (a + e) - e * p) / det);
        let resist = [-radius * all[2].fx, -radius * all[3].fx];
        let spins = [self.wheels[2].spin, self.wheels[3].spin];
        let mut drive = torque;
        if self.help.traction && c.throttle > 0.0 && !c.handbrake && self.gear > 0 {
            let idle = solve(resist[0], resist[1]);
            let idle = [idle.0, idle.1];
            let mut fits = [0.0; 2];
            for k in 0..2 {
                let (m, w) = (&all[k + 2], &self.wheels[k + 2]);
                let slip = peak[0] * sheet.traction * room(w.lag[1], 0.15);
                // When slow it allows a slip in m/s: in a hairpin the outer wheel has to turn much faster than the inner.
                let most = (m.long + slip * m.long.abs().max(10.0)) / radius;
                let each = 0.5 * [b, a][k] / det;
                fits[k] = (most - spins[k] - idle[k]) / each;
            }
            // The differential drags the inner wheel over the road in a tight bend: there the axle counts, not the worse wheel.
            let worse = fits[0].min(fits[1]);
            let tight = 1.0 - smooth(10.0, 20.0, 0.5 * (all[2].long + all[3].long));
            let fits = worse + tight * (0.5 * (fits[0] + fits[1]) - worse);
            drive = drive.min(fits.max(0.0).max(torque.min(0.0)));
        }
        if torque > drive && self.store < sheet.store {
            // What the tyres cannot use goes into the battery instead of up the chimney.
            let spare = 0.5 * (torque - drive) * (spins[0] + spins[1]);
            let spare = (0.9 * spare).clamp(0.0, sheet.harvest);
            self.store = (self.store + spare * H).min(sheet.store);
            self.flow -= spare / SUBSTEPS as f32;
        }
        let half = 0.5 * drive;
        let moved = solve(half + resist[0], half + resist[1]);
        // The differential holds the two together as far as it can.
        let apart = spins[0] + moved.0 - spins[1] - moved.1;
        let [always, on, off] = fine.diff;
        let holds = always
            + if drive > 0.0 {
                on * (1.0 + 0.6 * self.more.setup.exit) * drive
            } else {
                off * (1.0 + 0.6 * self.more.setup.entry) * (drive.abs() + all[2].electric * 2.0)
            };
        let tie = (apart * det / (a + b + 4.0 * e)).clamp(-holds, holds);
        let moved = solve(half + resist[0] - tie, half + resist[1] + tie);
        (next[2], next[3]) = (spins[0] + moved.0, spins[1] + moved.1);

        for (i, m) in all.iter_mut().enumerate() {
            let axle = i / 2;
            let weight = heavy[i] + if axle == 1 { e } else { 0.0 };
            // A wheel in the air stands at once: an anti-lock system lets go of it.
            let lets_go = self.help.brakes && (!m.grounded || self.wheels[i].load < 200.0);
            let stop = if held {
                f32::MAX
            } else if lets_go {
                0.0
            } else {
                m.brake / weight
            };
            let free = next[i];
            let mut spin = free - free.clamp(-stop, stop);
            if self.help.brakes && c.brake > 0.0 && m.grounded && m.long > 2.0 {
                // Lets go of the brake as far as the slip asks for it, as an anti-lock system does.
                let share = [0.95, 0.75][axle] * room(self.wheels[i].lag[1], 0.25);
                let least = (m.long - peak[0] * share * m.long.max(3.0)) / radius;
                spin = spin.max(least.min(free));
            }
            let used = (free - spin).abs() * weight;
            let w = &mut self.wheels[i];
            w.braked += (used - m.electric).max(0.0) * spin.abs() * H;
            if axle == 1 && m.electric > 0.0 {
                let watts = m.electric.min(used) * spin.abs();
                self.store = (self.store + 0.95 * watts * H).min(sheet.store);
                self.flow -= watts / SUBSTEPS as f32;
            }
            m.fx = (m.fx + m.gain * (spin - w.spin)).clamp(-m.grip, m.grip);
            let gain = H / fine.relax[0] * radius / (1.0 + H / fine.relax[0] * m.long.abs());
            w.lag[0] = (w.lag[0] + gain * (spin - w.spin)).clamp(-1.5, 1.5);
            w.spin = spin;
        }
    }
}
