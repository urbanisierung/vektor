//! Data sheets: everything that makes one car another one.

use crate::fine::Fine;
use crate::tyre::Tyre;
use netplay::glam::Vec3;

pub const MAX_GEARS: usize = 8;

#[derive(Clone, Copy, Debug)]
pub struct Sheet {
    pub mass: f32,
    /// About the car's own axes: nodding, turning, rolling. kg m^2.
    pub inertia: Vec3,
    /// Half of the body: across, up, along. For contacts and walls.
    pub half: Vec3,
    /// Hub of a wheel from the centre of mass with the spring at rest: half the track, height, ahead (front)
    /// or behind (rear), as positive numbers.
    pub track: [f32; 2],
    pub hub: f32,
    pub axle: [f32; 2],
    pub wheel_radius: f32,
    /// One wheel with its share of the driveline. kg m^2.
    pub wheel_inertia: f32,

    /// N/m, N s/m, N per metre of difference between left and right; front and rear.
    pub spring: [f32; 2],
    pub damper: [f32; 2],
    pub anti_roll: [f32; 2],
    /// How far a wheel moves up and down from rest, m.
    pub travel: f32,
    /// Share of the height below the centre of mass where forces across act; less leans less.
    pub roll_lift: f32,

    /// (rpm, Nm) at the crank. It falls to zero at the end: the limiter.
    pub torque: &'static [(f32, f32)],
    pub idle_rpm: f32,
    pub launch_rpm: f32,
    pub up_rpm: f32,
    pub down_rpm: f32,
    /// Crank turns per wheel turn, the final drive included. 0 where there is no such gear.
    pub gears: [f32; MAX_GEARS],
    pub reverse: f32,
    pub efficiency: f32,
    /// Ticks without drive while it shifts.
    pub shift_ticks: u8,
    /// Nm at the crank with a shut throttle at `up_rpm`.
    pub engine_brake: f32,
    /// Share of the drive that the rear wheels get.
    pub rear_drive: f32,
    /// Share of the speed difference on an axle that the differential removes per substep.
    pub lock: f32,
    /// Nm per wheel at the full pedal, front and rear.
    pub brake: [f32; 2],

    pub tyre: Tyre,
    /// Rolling resistance as a share of the load.
    pub rolling: f32,

    /// Drag and downforce areas, m^2, with closed and open wings. Equal where wings do not move.
    pub drag: [f32; 2],
    pub lift: [f32; 2],
    /// Share of the downforce on the front axle.
    pub balance: f32,
    /// What a full slipstream takes away from drag and downforce.
    pub draft: [f32; 2],

    /// The energy store: J, W at the wheels, W back while braking. 0: none.
    pub store: f32,
    pub push: f32,
    pub harvest: f32,
    /// W that the engine puts in on the throttle while the store is not spent.
    pub charge: f32,
    /// m/s from where the push fades, and where it is gone.
    pub push_fade: [f32; 2],

    /// rad at the front wheels, the limit; rad/s.
    pub max_steer: f32,
    pub steer_rate: f32,
    /// With help the driven wheels slip no more than this share of the peak: less is slower and safer.
    pub traction: f32,
    /// 1/s: damping of turning beyond what the tyres can hold. With help only.
    pub yaw_damping: f32,
    /// With help the front wheels turn into a slide by this share of its angle, past a free angle in rad. A car that
    /// is to drift gets more of both, and rear tyres that keep more grip in a slide (`Tyre::slide`).
    pub counter: [f32; 2],
    /// With help the front wheels pull less into the bend from this angle of slide on, and not at all this much later, rad.
    pub catch: [f32; 2],
    /// Everything else that a car driven at its limit shows. None: the plain car.
    pub fine: Option<Fine>,
}

impl Sheet {
    pub fn gear_count(&self) -> usize {
        self.gears.iter().take_while(|g| **g > 0.0).count()
    }
    pub fn wheelbase(&self) -> f32 {
        self.axle[0] + self.axle[1]
    }
    /// Load of one wheel at rest, front or rear.
    pub fn rest(&self, axle: usize) -> f32 {
        self.mass * crate::car::GRAVITY * 0.5 * self.axle[1 - axle] / self.wheelbase()
    }
}

/// A single-seater by the rules of 2026: 768 kg, wings that open, half its power from a battery.
pub const FORMULA: Sheet = Sheet {
    mass: 768.0,
    inertia: Vec3::new(950.0, 1050.0, 190.0),
    half: Vec3::new(0.93, 0.32, 2.55),
    track: [0.80, 0.77],
    hub: 0.06,
    axle: [1.84, 1.56],
    wheel_radius: 0.355,
    wheel_inertia: 1.3,
    spring: [300_000.0, 190_000.0],
    damper: [9_000.0, 7_500.0],
    anti_roll: [75_000.0, 60_000.0],
    travel: 0.06,
    roll_lift: 0.3,
    torque: &[
        (3_000.0, 240.0),
        (6_000.0, 330.0),
        (9_000.0, 372.0),
        (10_500.0, 364.0),
        (12_000.0, 318.0),
        (12_500.0, 0.0),
    ],
    idle_rpm: 4_000.0,
    launch_rpm: 9_000.0,
    up_rpm: 11_800.0,
    down_rpm: 9_300.0,
    gears: [17.0, 13.2, 10.7, 8.9, 7.5, 6.4, 5.45, 4.65],
    reverse: 17.0,
    efficiency: 0.96,
    shift_ticks: 2,
    engine_brake: 60.0,
    rear_drive: 1.0,
    lock: 0.12,
    brake: [3_900.0, 2_700.0],
    tyre: Tyre {
        peak: [0.09, 0.115],
        mu: [2.34, 2.30],
        falloff: 0.046,
        floor: 0.72,
        slide: 0.80,
    },
    rolling: 0.013,
    drag: [1.24, 0.79],
    lift: [5.4, 3.3],
    balance: 0.47,
    draft: [0.32, 0.14],
    store: 4.0e6,
    push: 350_000.0,
    harvest: 350_000.0,
    charge: 160_000.0,
    push_fade: [80.5, 96.0],
    max_steer: 0.40,
    steer_rate: 3.2,
    traction: 0.60,
    yaw_damping: 3.0,
    counter: [0.9, 0.05],
    catch: [0.07, 0.08],
    fine: Some(Fine {
        hub_mass: 24.0,
        tyre_spring: 290_000.0,
        tyre_damper: 700.0,
        ride: [0.034, 0.066],
        camber: [0.055, 0.028],
        relax: [0.12, 0.30],
        shape: [1.5, 1.45],
        steep: [1.732_050_8, 1.886_203],
        trail: [0.022, 0.011],
        align: 260.0,
        roll_centre: [0.03, 0.06],
        anti: [0.045, 0.035],
        floor: [0.45, 0.60],
        best: [0.012, 0.026],
        usual: [0.022, 0.044],
        yaw: [4.0, 3.0],
        wings: [0.10, 0.07, 0.01, 0.06],
        crank: 0.05,
        clutch: [150.0, 900.0, 200.0],
        turbo: [0.55, 0.28, 0.18],
        diff: [60.0, 0.22, 0.30],
        fuel: [4.6e-8, 0.0008],
        holds: [0.90, 0.075],
        tank: 8.0,
        push_from: 13.9,
        push: &[(80.56, 1.0), (94.44, 0.286), (95.83, 0.0)],
        discs: 0.06,
        coast: 0.15,
        fill: 0.2,
    }),
};

/// A sports car for the road, the measures of Deck 9's.
pub const ROAD: Sheet = Sheet {
    mass: 1_250.0,
    inertia: Vec3::new(1_900.0, 2_100.0, 480.0),
    half: Vec3::new(0.93, 0.5, 2.15),
    track: [0.80, 0.80],
    hub: -0.17,
    axle: [1.25, 1.30],
    wheel_radius: 0.33,
    wheel_inertia: 1.5,
    spring: [44_500.0, 44_500.0],
    damper: [4_200.0, 4_200.0],
    anti_roll: [20_000.0, 11_000.0],
    travel: 0.14,
    roll_lift: 0.6,
    torque: &[
        (900.0, 300.0),
        (2_500.0, 400.0),
        (4_500.0, 460.0),
        (6_000.0, 450.0),
        (7_200.0, 400.0),
        (7_500.0, 0.0),
    ],
    idle_rpm: 900.0,
    launch_rpm: 4_000.0,
    up_rpm: 7_100.0,
    down_rpm: 4_600.0,
    gears: [13.0, 8.6, 6.4, 5.0, 4.05, 3.35, 0.0, 0.0],
    reverse: 12.0,
    efficiency: 0.9,
    shift_ticks: 6,
    engine_brake: 45.0,
    rear_drive: 1.0,
    lock: 0.1,
    brake: [2_300.0, 1_500.0],
    tyre: Tyre {
        peak: [0.10, 0.14],
        mu: [1.05, 1.10],
        falloff: 0.04,
        floor: 0.8,
        slide: 0.88,
    },
    rolling: 0.012,
    drag: [0.72, 0.72],
    lift: [0.25, 0.25],
    balance: 0.4,
    draft: [0.35, 0.0],
    store: 0.0,
    push: 0.0,
    harvest: 0.0,
    charge: 0.0,
    push_fade: [80.0, 90.0],
    max_steer: 0.62,
    steer_rate: 2.5,
    traction: 1.0,
    yaw_damping: 4.0,
    counter: [0.9, 0.05],
    catch: [0.14, 0.14],
    fine: None,
};
