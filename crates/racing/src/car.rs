//! How a car moves: a rigid body on four springs, tyres that slip, an engine with gears, wings, an
//! energy store. A tick is `begin`, then `SUBSTEPS` times `forces` and the contacts and `carry`.

use crate::fine::More;
use crate::maths::{atan2, sqrt, table};
use crate::ribbon::{Ribbon, Surface};
use crate::sheet::Sheet;
use netplay::DT;
use netplay::glam::{Mat3, Quat, Vec2, Vec3};

pub const GRAVITY: f32 = 9.81;
pub const SUBSTEPS: u32 = 6;
pub const H: f32 = DT / SUBSTEPS as f32;
/// kg/m^3 at 20 degrees near the sea.
pub const AIR: f32 = 1.2;

/// What a driver does in one tick, person or computer.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Control {
    /// -1..1, positive right; throttle and brake 0..1.
    pub steer: f32,
    pub throttle: f32,
    pub brake: f32,
    pub handbrake: bool,
    /// Spend the store.
    pub push: bool,
    /// Wings open. Braking closes them.
    pub open: bool,
    /// Change gear by hand; with `Car::manual` only.
    pub up: bool,
    pub down: bool,
    pub reverse: bool,
}

/// What the car does by itself for its driver.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Help {
    /// Traction control, brakes that do not lock, damped turning.
    pub traction: bool,
    pub brakes: bool,
    pub balance: bool,
    /// The front wheels turn no further than their tyres can use at this speed. Off: as far as the rack goes.
    pub rack: bool,
}
pub const ALL_HELP: Help = Help {
    traction: true,
    brakes: true,
    balance: true,
    rack: true,
};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Weather {
    /// 0 dry .. 1 standing water.
    pub wet: f32,
    /// Density of the air as a share of `AIR`.
    pub thin: f32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Wheel {
    /// rad/s, forward positive.
    pub spin: f32,
    /// Hub above its place at rest in the car, m; positive pressed in.
    pub press: f32,
    /// N.
    pub load: f32,
    /// 1 at the peak of the grip.
    pub slip: f32,
    /// The two parts of it: along (negative: it turns too slowly, -1/peak when locked) and across (positive to the right).
    pub along: f32,
    pub across: f32,
    pub surface: Surface,
    pub grounded: bool,
    /// The rules of a game set it: wear, temperature, a puncture. 1 as new.
    pub grip: f32,
    /// From here on for cars with a `Fine` only. Slip along and across as the tyre feels it, N along and across.
    pub lag: [f32; 2],
    pub force: [f32; 2],
    /// Of the hub along the road's normal, m/s: by itself, and against the body.
    pub hub: f32,
    pub jolt: f32,
    /// J of this tick: rubbed off on the road, and taken by the brake disc.
    pub work: f32,
    pub braked: f32,
    /// Share of a turn.
    pub turned: f32,
    /// Flat spot 0..1, and air 1 full .. 0 none. The rules set both.
    pub flat: f32,
    pub air: f32,
}

/// Where a wheel meets the ground: from the centre of mass, and m/s into it.
#[derive(Clone, Copy)]
struct Touch {
    r: Vec3,
    normal: Vec3,
    into: f32,
}

/// Order of wheels: front left, front right, rear left, rear right.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Car {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// About the world's axes.
    pub spin: Vec3,
    pub wheels: [Wheel; 4],
    /// Of the front wheels, rad, positive right.
    pub steer: f32,
    /// -1 back, 1..=8.
    pub gear: i8,
    /// Ticks until the drive is back.
    pub shift: u8,
    pub manual: bool,
    pub help: Help,
    pub rpm: f32,
    /// 0 closed .. 1 open.
    pub wings: f32,
    /// J left in the store, and W that go out (positive) or in.
    pub store: f32,
    pub flow: f32,
    /// How deep in another car's slipstream, 0..1. The race sets it.
    pub draft: f32,
    /// A share of its grip from the air and of its power: damage. 1 whole.
    pub aero: f32,
    pub power: f32,
    /// Along the road, m, and to its right.
    pub s: f32,
    pub d: f32,
    pub seg: u16,
    /// Hardest blow of this tick, m/s, and where it was.
    pub hit: f32,
    pub hit_at: Vec3,
    pub more: More,
}

impl Car {
    pub const DEFAULT: Self = Self {
        pos: Vec3::ZERO,
        rot: Quat::IDENTITY,
        vel: Vec3::ZERO,
        spin: Vec3::ZERO,
        wheels: [Wheel {
            spin: 0.0,
            press: 0.0,
            load: 0.0,
            slip: 0.0,
            along: 0.0,
            across: 0.0,
            surface: Surface::Asphalt,
            grounded: true,
            grip: 1.0,
            lag: [0.0; 2],
            force: [0.0; 2],
            hub: 0.0,
            jolt: 0.0,
            work: 0.0,
            braked: 0.0,
            turned: 0.0,
            flat: 0.0,
            air: 1.0,
        }; 4],
        steer: 0.0,
        gear: 1,
        shift: 0,
        manual: false,
        help: ALL_HELP,
        rpm: 0.0,
        wings: 0.0,
        store: 0.0,
        flow: 0.0,
        draft: 0.0,
        aero: 1.0,
        power: 1.0,
        s: 0.0,
        d: 0.0,
        seg: 0,
        hit: 0.0,
        hit_at: Vec3::ZERO,
        more: More::DEFAULT,
    };

    /// Standing on the road at `s`, `d` metres to the right of its line, looking ahead.
    pub fn place(sheet: &Sheet, road: &Ribbon, s: f32, d: f32) -> Self {
        let (ground, spot) = road.at(s, d);
        let ahead = road.heading(usize::from(spot.seg), spot.t);
        let up = spot.normal;
        let forward = Vec3::new(ahead.x, 0.0, ahead.y);
        let forward = (forward - up * forward.dot(up)).normalize();
        let right = forward.cross(up);
        let mut more = More::DEFAULT;
        if let Some(fine) = &sheet.fine {
            (more.fuel, more.crank) = (fine.tank, sheet.idle_rpm / RPM);
        }
        Self {
            more,
            pos: ground + up * (sheet.wheel_radius - sheet.hub),
            rot: Quat::from_mat3(&Mat3::from_cols(right, up, -forward)).normalize(),
            store: sheet.store,
            rpm: sheet.idle_rpm,
            s: spot.s,
            d,
            seg: spot.seg,
            ..Self::DEFAULT
        }
    }

    pub fn forward(&self) -> Vec3 {
        self.rot * Vec3::NEG_Z
    }
    pub fn right(&self) -> Vec3 {
        self.rot * Vec3::X
    }
    pub fn up(&self) -> Vec3 {
        self.rot * Vec3::Y
    }
    /// m/s ahead.
    pub fn speed(&self) -> f32 {
        self.vel.dot(self.forward())
    }
    /// Angle between where it looks and where it goes, positive when it slides to the right.
    pub fn slide(&self) -> f32 {
        let ahead = self.speed();
        if self.vel.length_squared() < 4.0 {
            0.0
        } else {
            atan2(self.vel.dot(self.right()), ahead)
        }
    }

    /// Changes the turning for a moment of force about the world's axes.
    fn turn(&self, sheet: &Sheet, moment: Vec3) -> Vec3 {
        let own = self.rot.inverse() * moment;
        self.rot * (own / sheet.inertia)
    }
    /// With its fuel, kg.
    pub fn mass(&self, sheet: &Sheet) -> f32 {
        sheet.mass + self.more.fuel
    }
    /// 1 / kg that a push along `n` at `r` from the centre meets.
    pub fn yields(&self, sheet: &Sheet, r: Vec3, n: Vec3) -> f32 {
        let arm = r.cross(n);
        1.0 / self.mass(sheet) + arm.dot(self.turn(sheet, arm))
    }
    pub fn push(&mut self, sheet: &Sheet, r: Vec3, impulse: Vec3) {
        self.vel += impulse / self.mass(sheet);
        self.spin += self.turn(sheet, r.cross(impulse));
    }
    /// A blow of `into` m/s at `r` from the centre.
    pub(crate) fn struck(&mut self, into: f32, r: Vec3) {
        if into > self.hit {
            (self.hit, self.hit_at) = (into, self.pos + r);
        }
    }
    pub fn speed_at(&self, r: Vec3) -> Vec3 {
        self.vel + self.spin.cross(r)
    }

    /// Once per tick, before the substeps: gears, steering, wings.
    pub fn begin(&mut self, sheet: &Sheet, control: &Control) -> Control {
        self.hit = 0.0;
        self.flow = 0.0;
        self.more.plank = 0.0;
        for w in &mut self.wheels {
            (w.work, w.braked) = (0.0, 0.0);
        }
        let mut c = *control;
        let ahead = self.speed();
        self.shift = self.shift.saturating_sub(1);

        let count = sheet.gear_count() as i8;
        let rpm_in = |gear: i8| {
            let ratio = if gear < 0 {
                sheet.reverse
            } else {
                sheet.gears[(gear.max(1) - 1) as usize]
            };
            ahead.abs() / sheet.wheel_radius * ratio * RPM
        };
        let mut gear = self.gear;
        if c.reverse && ahead < 1.0 {
            gear = -1;
        } else if gear < 0 && !c.reverse {
            gear = 1;
        } else if gear > 0 && self.manual {
            if c.up && gear < count {
                gear += 1;
            }
            if c.down && gear > 1 && rpm_in(gear - 1) < 1.02 * sheet.up_rpm {
                gear -= 1;
            }
        } else if gear > 0 && self.shift == 0 {
            // By the speed over the road, so that spinning or locked wheels cannot confuse it.
            if rpm_in(gear) > sheet.up_rpm && gear < count {
                gear += 1;
            } else if gear > 1 && rpm_in(gear - 1) < sheet.down_rpm {
                gear -= 1;
            }
        }
        if gear != self.gear {
            self.gear = gear;
            self.shift = sheet.shift_ticks;
        }
        if gear < 0 {
            // The pedals keep their meaning: throttle drives, brake brakes.
            c.push = false;
        }

        // The wheel gives as much angle as the front tyres can use at this speed, and points where the axle goes.
        let v = self.vel.length();
        let hold = sheet.tyre.mu[0] * (GRAVITY + 0.5 * AIR * sheet.lift[0] * v * v / sheet.mass);
        let needed = sheet.wheelbase() * hold / (v * v).max(1.0);
        let limit = if self.help.rack {
            (needed + 1.15 * sheet.tyre.peak[1]).min(sheet.max_steer)
        } else {
            sheet.max_steer
        };
        let mut target = c.steer * limit;
        if self.help.balance && ahead > 8.0 {
            // Into the slide, as far as the rear has left.
            let slide = self.slide();
            let [share, free] = sheet.counter;
            target += share * (slide - slide.clamp(-free, free));
        }
        if self.help.balance && ahead > 8.0 {
            // Never further past the way that the front axle goes than its tyres can use.
            let axle = self.speed_at(self.forward() * sheet.axle[0]);
            let way = atan2(axle.dot(self.right()), axle.dot(self.forward()));
            let share = if sheet.fine.is_some() { 0.9 } else { 1.05 };
            let most = share * sheet.tyre.peak[1];
            // The further the rear has left, the less the front may pull into the bend; at last it steers against.
            let slide = self.slide();
            let [from, over] = sheet.catch;
            let less = most * (1.0 - ((slide.abs() - from) / over).clamp(0.0, 1.6));
            let (left, right) = if slide > 0.0 {
                (less, most)
            } else {
                (most, less)
            };
            target = target.clamp(way - left, way + right);
        }
        let target = target.clamp(-sheet.max_steer, sheet.max_steer);
        let most = sheet.steer_rate * DT;
        self.steer += (target - self.steer).clamp(-most, most);

        let open = c.open && c.brake < 0.05 && ahead > 20.0;
        // A quarter of a second to open, half of that to close.
        self.wings = if open {
            (self.wings + 4.0 * DT).min(1.0)
        } else {
            (self.wings - 8.0 * DT).max(0.0)
        };
        c
    }

    /// Speeds after `H` of gravity, air, springs and tyres. The contacts come after it, then `carry`.
    pub fn forces(&mut self, sheet: &Sheet, road: &Ribbon, c: &Control, weather: &Weather) {
        if let Some(fine) = &sheet.fine {
            return self.fine(sheet, fine, road, c, weather);
        }
        let (up, right, nose) = (self.up(), self.right(), self.forward());
        let ahead = self.vel.dot(nose);
        self.vel.y -= GRAVITY * H;

        // Air. Behind another car there is less of it.
        let q = 0.5 * AIR * weather.thin * ahead * ahead;
        let area = |a: [f32; 2]| a[0] + (a[1] - a[0]) * self.wings;
        let drag = q * area(sheet.drag) * (1.0 - sheet.draft[0] * self.draft);
        let down = q * area(sheet.lift) * (1.0 - sheet.draft[1] * self.draft) * self.aero;
        // The ground under the car makes most of it: none when it stands askew or flies.
        let down = down * up.y.max(0.0);
        self.vel -= nose * (drag * ahead.signum() / sheet.mass * H);
        let front = down * sheet.balance;
        let (a, b) = (nose * sheet.axle[0], -nose * sheet.axle[1]);
        self.push(sheet, a, -up * (front * H));
        self.push(sheet, b, -up * ((down - front) * H));

        // Springs. `squeeze` is how far each is pressed in from rest.
        let mut feel = [(1.0, 0.0); 4];
        let mut squeeze = [-sheet.travel; 4];
        let mut touches = [None; 4];
        for i in 0..4 {
            let axle = i / 2;
            let side = if i % 2 == 0 { -1.0 } else { 1.0 };
            let z = [-sheet.axle[0], sheet.axle[1]][axle];
            let hub = self.rot * Vec3::new(side * sheet.track[axle], sheet.hub, z);
            let below = hub - up * sheet.wheel_radius;
            let spot = road.locate(self.pos + below, self.seg);
            let level = up.dot(spot.normal);
            let gap = (self.pos.y + below.y - spot.y) * spot.normal.y / level.max(0.2);
            let wheel = &mut self.wheels[i];
            wheel.press = (-gap).clamp(-sheet.travel, sheet.travel);
            wheel.grounded = gap < sheet.travel && level > 0.3;
            wheel.surface = spot.surface;
            wheel.load = 0.0;
            feel[i] = spot.surface.feel(weather.wet);
            if wheel.grounded {
                // A wheel far below the ground comes out over some steps, not in one jump.
                squeeze[i] = (-gap).min(3.0 * sheet.travel);
                let r = below - up * gap;
                touches[i] = Some(Touch {
                    r,
                    normal: spot.normal,
                    into: -self.speed_at(r).dot(spot.normal),
                });
            }
        }
        for (i, touch) in touches.iter().enumerate() {
            let axle = i / 2;
            let Some(t) = touch else { continue };
            let stop = (squeeze[i] - 0.75 * sheet.travel).max(0.0);
            // The rubber at the end of the way swallows most of what it takes: no trampoline after a jump.
            let stop = if t.into < 0.0 { 0.2 * stop } else { stop };
            let meets = 1.0 / self.yields(sheet, t.r, t.normal);
            // Never more damping than stops the wheel within this step.
            let most = t.into.abs() * meets.min(0.25 * sheet.mass) / H;
            let lean = (squeeze[i] - squeeze[i ^ 1]).clamp(-sheet.travel, sheet.travel);
            let load = sheet.rest(axle)
                + sheet.spring[axle] * (squeeze[i] + 6.0 * stop)
                + (sheet.damper[axle] * t.into).clamp(-most, most)
                + sheet.anti_roll[axle] * lean;
            self.wheels[i].load = load.max(0.0);
        }
        for (i, touch) in touches.iter().enumerate() {
            if let Some(t) = touch {
                self.push(sheet, t.r, t.normal * (self.wheels[i].load * H));
            }
        }

        // Engine and store.
        let reverse = self.gear < 0;
        let way = if reverse { -1.0 } else { 1.0 };
        let ratio = if reverse {
            sheet.reverse
        } else {
            sheet.gears[(self.gear.max(1) - 1) as usize]
        };
        let drive_share = [1.0 - sheet.rear_drive, sheet.rear_drive];
        let turning = |w: &[Wheel; 4]| {
            0.5 * (drive_share[0] * (w[0].spin + w[1].spin)
                + drive_share[1] * (w[2].spin + w[3].spin))
        };
        let driven = turning(&self.wheels) * way;
        let clutch = sheet.idle_rpm + c.throttle * (sheet.launch_rpm - sheet.idle_rpm);
        self.rpm = (driven * ratio * RPM).max(clutch).min(1.03 * sheet.up_rpm);
        let engine = if self.shift > 0 {
            0.0
        } else {
            table(sheet.torque, self.rpm) * c.throttle * self.power * ratio * sheet.efficiency
        };
        let dragging = if c.throttle < 0.02 {
            sheet.engine_brake * ratio * (self.rpm / sheet.up_rpm)
        } else {
            0.0
        };
        // Watts of the store at the wheels, limited by what a wheel can take at low speed.
        let wheel_speed = (driven * sheet.wheel_radius).max(12.0);
        let mut electric = 0.0;
        if sheet.store > 0.0 && c.push && self.store > 0.0 && c.throttle > 0.5 && self.shift == 0 {
            let [from, to] = sheet.push_fade;
            let fade = 1.0 - ((ahead - from) / (to - from)).clamp(0.0, 1.0);
            let watts = (sheet.push * fade * self.power).min(self.store / H);
            self.store -= watts * H;
            self.flow += watts / SUBSTEPS as f32;
            electric = watts / wheel_speed * sheet.wheel_radius;
        }
        if sheet.store > 0.0 && c.throttle < 0.1 && ahead > 12.0 && self.store < sheet.store {
            let watts = sheet.harvest * (0.3 + 4.0 * c.brake).min(1.0);
            self.store = (self.store + watts * H).min(sheet.store);
            self.flow -= watts / SUBSTEPS as f32;
        }
        if electric == 0.0 && c.throttle > 0.5 && ahead > 12.0 && self.store < sheet.store {
            self.store = (self.store + sheet.charge * H).min(sheet.store);
        }
        let torque = (engine + electric) * way;

        // Tyres.
        let rest = [sheet.rest(0), sheet.rest(1)];
        let slide = if ahead > 5.0 { self.slide().abs() } else { 0.0 };
        let mut impulses = [(Vec3::ZERO, Vec3::ZERO); 4];
        for (i, touch) in touches.iter().enumerate() {
            let axle = i / 2;
            let own = 0.5 * drive_share[axle];
            let push = torque * own;
            let locked = c.handbrake && axle == 1;
            let brake = c.brake * sheet.brake[axle] + dragging * own;
            let mut spin = self.wheels[i].spin;
            let Some(t) = touch else {
                spin += push / sheet.wheel_inertia * H;
                let stop = brake / sheet.wheel_inertia * H;
                spin -= spin.clamp(-stop, stop);
                let most = 1.03 * sheet.up_rpm / RPM / ratio;
                self.wheels[i].spin = if locked { 0.0 } else { spin.clamp(-most, most) };
                let w = &mut self.wheels[i];
                (w.slip, w.along, w.across) = (0.0, 0.0, 0.0);
                continue;
            };
            let heading = if axle == 0 {
                let turn = Vec2::from_angle(self.steer);
                nose * turn.x + right * turn.y
            } else {
                nose
            };
            let fwd = (heading - t.normal * heading.dot(t.normal)).normalize_or_zero();
            let side = fwd.cross(t.normal);
            let v = self.vel + self.spin.cross(t.r);
            let (long, lat) = (v.dot(fwd), v.dot(side));
            let by = long.abs().max(crate::tyre::MIN_SPEED);
            let load = self.wheels[i].load;
            let (friction, soft) = feel[i];
            let grip = sheet.tyre.grip(axle, load, rest[axle]) * friction * self.wheels[i].grip;
            let angle = -lat / by;
            let radius = sheet.wheel_radius;
            let ratio_at = |spin: f32| (spin * radius - long) / by;
            let (force, stiff, s) = sheet.tyre.force(ratio_at(spin), angle, grip);
            let fx;
            if locked {
                spin = 0.0;
                fx = sheet.tyre.force(ratio_at(0.0), angle, grip).0.x;
            } else {
                // Implicit in the wheel's speed: a tyre is far stiffer than a wheel is heavy.
                let k = stiff * radius / by;
                let weight = sheet.wheel_inertia / H + radius * k;
                let mut next = spin + (push - radius * force.x) / weight;
                let stop = brake / weight;
                next -= next.clamp(-stop, stop);
                if self.help.brakes && c.brake > 0.0 && long > 2.0 {
                    // Less of the peak along when it is needed across. The rear keeps more.
                    let room = (1.0 - (angle / sheet.tyre.peak[1]).abs()).clamp(0.25, 1.0);
                    let peak = sheet.tyre.peak[0] * [0.98, 0.72][axle] * room;
                    next = next.max(((long - peak * by) / radius).min(spin.max(0.0)));
                }
                if self.help.traction && c.throttle > 0.0 && !c.handbrake {
                    let room = (1.0 - (angle / sheet.tyre.peak[1]).abs()).clamp(0.15, 1.0);
                    // Lets go in a slide that the driver holds on purpose.
                    let free = 4.0 * (slide - 0.18).clamp(0.0, 0.25);
                    let most = (long * way
                        + (sheet.tyre.peak[0] * sheet.traction * room + free) * by)
                        / radius;
                    if next * way > most.max(0.0) {
                        next = most.max(0.0) * way;
                    }
                }
                fx = (force.x + k * (next - spin)).clamp(-grip, grip);
                spin = next;
            }
            self.wheels[i].spin = spin;
            self.wheels[i].slip = s;
            self.wheels[i].along = ratio_at(spin) / sheet.tyre.peak[0];
            self.wheels[i].across = angle / sheet.tyre.peak[1];
            // Rolling, and digging into what is soft. Gravel is thrown up, the more the faster; a slow car gets out.
            let dig = if self.wheels[i].surface == Surface::Gravel {
                1.0 + self.vel.length_squared() / 600.0
            } else {
                1.0
            };
            let resist = load * (sheet.rolling + soft * dig);
            // A tyre may take away its slip within a step, but never turn it round.
            let meets = |r: Vec3, n: Vec3| (1.0 / self.yields(sheet, r, n)).min(0.25 * sheet.mass);
            let most = meets(t.r, fwd) * (long - spin * radius).abs() / H;
            let fx = if self.standing(c) {
                0.0
            } else {
                fx.clamp(-most, most)
            };
            let halt = meets(t.r, fwd) * long.abs() / H;
            let hold = if self.standing(c) { grip } else { resist };
            let fx = fx - (hold.min(halt)) * long.signum();
            let low = t.r - up * (t.r.dot(up) * (1.0 - sheet.roll_lift));
            let most = meets(low, side) * lat.abs() / H;
            // Near standstill the curve is too soft to hold a car on a slope.
            let across = if by <= crate::tyre::MIN_SPEED {
                (-lat.signum() * grip).clamp(-most, most)
            } else {
                force.y.clamp(-most, most)
            };
            impulses[i] = (fwd * (fx * H), side * (across * H));
        }
        for (touch, (long, lat)) in touches.iter().zip(impulses) {
            if let Some(t) = touch {
                self.push(sheet, t.r, long);
                let low = t.r - up * (t.r.dot(up) * (1.0 - sheet.roll_lift));
                self.push(sheet, low, lat);
            }
        }
        // Differentials.
        for (axle, share) in drive_share.into_iter().enumerate() {
            if share > 0.0 && !c.handbrake {
                let (a, b) = (axle * 2, axle * 2 + 1);
                let even = (self.wheels[a].spin - self.wheels[b].spin) * 0.5 * sheet.lock;
                self.wheels[a].spin -= even;
                self.wheels[b].spin += even;
            }
        }

        let grounded = touches.iter().flatten().count();
        if grounded == 0 {
            // In the air it comes level by itself, a little.
            self.spin += (up.cross(Vec3::Y) * 1.5 - self.spin * 0.5) * H;
        } else if self.help.balance && ahead > 8.0 {
            let hold = sheet.tyre.mu[1] * (GRAVITY + down / sheet.mass) * feel[2].0.max(feel[3].0);
            let most = 1.1 * hold / ahead;
            let turn = self.spin.dot(up);
            let excess = turn - turn.clamp(-most, most);
            self.spin -= up * (excess * (sheet.yaw_damping * H).min(1.0));
        }
    }

    pub(crate) fn standing(&self, c: &Control) -> bool {
        c.throttle < 0.02 && self.vel.length_squared() < 0.09
    }

    /// Moves for `H` and finds the place on the road.
    pub fn carry(&mut self, road: &Ribbon) {
        self.vel = self.vel.clamp_length_max(140.0);
        self.spin = self.spin.clamp_length_max(12.0);
        self.pos += self.vel * H;
        let half = self.spin * (0.5 * H);
        let turn = Quat::from_xyzw(half.x, half.y, half.z, 0.0) * self.rot;
        self.rot = Quat::from_xyzw(
            self.rot.x + turn.x,
            self.rot.y + turn.y,
            self.rot.z + turn.z,
            self.rot.w + turn.w,
        );
        self.rot = self.rot / sqrt(self.rot.length_squared());
        let spot = road.locate(self.pos, self.seg);
        (self.s, self.d, self.seg) = (spot.s, spot.d, spot.seg);
    }
}

/// Turns a minute of a rad/s.
pub const RPM: f32 = 60.0 / core::f32::consts::TAU;
