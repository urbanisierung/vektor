//! Where wardens stand. Each camp has a field it goes round; once broken they come back after a turn of the light or a
//! rest, when Tam is far enough. The places add their own camps and set the arenas: `Built::camps`, `Built::arenas`.

use super::{Foe, Kind, bells::Arena};
use crate::{
    Valley,
    land::{Land, WALKABLE},
    maths::{hash, sin_cos},
};
use alloc::vec::Vec;
use core::f32::consts::TAU;
use netplay::glam::Vec3;

/// At most so many camps, of at most eight wardens.
pub const MOST: usize = 64;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Camp {
    pub x: f32,
    pub z: f32,
    /// How far from the middle their round goes.
    pub round: f32,
    pub kinds: &'static [Kind],
}

use Kind::{CrowScarer, Lampbearer, Mower, Picker, Roller};

const fn camp(x: f32, z: f32, round: f32, kinds: &'static [Kind]) -> Camp {
    Camp { x, z, round, kinds }
}

/// In the open country. None within 130 m of Haverley.
const CAMPS: [Camp; 31] = [
    // On the road from home to the Needle: one alone first, then two.
    camp(-235.0, 265.0, 14.0, &[Mower]),
    camp(-130.0, 150.0, 18.0, &[Mower, Picker]),
    camp(-60.0, -90.0, 16.0, &[Roller]),
    camp(110.0, 70.0, 16.0, &[Lampbearer, Mower]),
    // The lake and the wood.
    camp(-330.0, 40.0, 14.0, &[Mower]),
    camp(-760.0, 40.0, 14.0, &[Mower, Picker]),
    camp(-500.0, -90.0, 16.0, &[Picker, Picker]),
    camp(-600.0, -260.0, 18.0, &[Picker, Mower]),
    camp(-470.0, -400.0, 16.0, &[Picker, Lampbearer]),
    camp(-640.0, -560.0, 16.0, &[Picker, Picker]),
    camp(-360.0, -480.0, 18.0, &[Mower, Mower]),
    // Up to the Stair and the tarn.
    camp(-150.0, -500.0, 16.0, &[Roller]),
    camp(30.0, -250.0, 18.0, &[Mower, Picker, CrowScarer]),
    camp(50.0, -590.0, 14.0, &[CrowScarer, Mower]),
    camp(170.0, -640.0, 14.0, &[Roller, Picker]),
    camp(325.0, -590.0, 8.0, &[Mower, Mower]),
    // The Quarter: shade, and who carries a light through it.
    camp(250.0, -60.0, 20.0, &[Lampbearer]),
    camp(395.0, -150.0, 16.0, &[Lampbearer]),
    camp(465.0, -85.0, 16.0, &[Lampbearer]),
    camp(505.0, -40.0, 12.0, &[Roller]),
    // The meadows, the canyon and the Burn.
    camp(200.0, 330.0, 22.0, &[Mower, Mower, Mower]),
    camp(320.0, 120.0, 18.0, &[Roller, Mower]),
    camp(534.0, 150.0, 8.0, &[CrowScarer, Picker]),
    camp(660.0, 310.0, 16.0, &[Mower, Mower, CrowScarer]),
    camp(560.0, 470.0, 16.0, &[Roller, Picker]),
    camp(420.0, 560.0, 16.0, &[Picker, Picker]),
    // Down to the sea.
    camp(300.0, 650.0, 16.0, &[Mower, CrowScarer]),
    camp(200.0, 690.0, 12.0, &[Mower, Roller]),
    camp(290.0, 880.0, 16.0, &[Picker, Picker]),
    camp(-20.0, 640.0, 16.0, &[Mower, Picker]),
    camp(-180.0, 600.0, 18.0, &[Mower, CrowScarer]),
];

/// The camps of the table, each moved to the nearest ground that one can stand on: the land may still change.
pub fn country(land: &Land) -> Vec<Camp> {
    let good = |c: &Camp| {
        let near = [(0.0, 0.0), (5.0, 0.0), (-5.0, 0.0), (0.0, 5.0), (0.0, -5.0)];
        near.iter().all(|(x, z)| stands(land, c.x + x, c.z + z))
    };
    let moved = |c: &Camp| {
        let round = (0..200).map(|i| {
            let i = i as f32;
            let (sin, cos) = sin_cos(i * 2.4);
            let far = 3.2 * crate::maths::sqrt(i);
            Camp {
                x: c.x + sin * far,
                z: c.z + cos * far,
                ..*c
            }
        });
        round.into_iter().find(good).unwrap_or(*c)
    };
    CAMPS.iter().map(moved).collect()
}

/// Until its place sets it, each stands on level ground beside the place.
pub fn arenas(land: &Land) -> [Option<Arena>; 6] {
    let at = |x: f32, z: f32| {
        Some(Arena {
            at: Vec3::new(x, land.height(x, z), z),
            yaw: 0.0,
            radius: 16.0,
            posts: [
                Some((x + 6.0, z + 6.0)),
                Some((x - 6.0, z + 6.0)),
                Some((x + 6.0, z - 6.0)),
                Some((x - 6.0, z - 6.0)),
            ],
        })
    };
    [
        at(0.0, 80.0),
        at(-560.0, -455.0),
        at(-388.0, 168.0),
        at(82.0, -700.0),
        at(172.0, 768.0),
        at(645.0, 390.0),
    ]
}

/// Whether one can stand and walk there.
pub fn stands(land: &Land, x: f32, z: f32) -> bool {
    land.normal(x, z).y > WALKABLE + 0.08 && land.water(x, z).is_none()
}

/// A place within the round, the same every time for the same numbers.
fn spot(valley: &Valley, camp: &Camp, slot: u8, leg: u8) -> Vec3 {
    let land = &valley.land;
    let (mut x, mut z) = (camp.x, camp.z);
    for salt in 0..6 {
        let luck = |n: u32| hash(i32::from(slot) * 31 + i32::from(leg), salt, 90 + n);
        let (sin, cos) = sin_cos(luck(0) * TAU);
        let far = camp.round * (0.35 + 0.65 * luck(1));
        let (a, b) = (camp.x + sin * far, camp.z + cos * far);
        if stands(land, a, b) {
            (x, z) = (a, b);
            break;
        }
    }
    Vec3::new(x, land.height(x, z), z)
}

/// Where warden `slot` of a camp goes next; `home` for one without a camp.
pub(super) fn corner(valley: &Valley, foe: &Foe) -> Vec3 {
    match valley.camps.get(usize::from(foe.camp)) {
        Some(camp) => spot(valley, camp, foe.slot, foe.leg),
        None => {
            let (sin, cos) = sin_cos(f32::from(foe.leg) * 2.2);
            foe.home + Vec3::new(sin, 0.0, cos) * 5.0
        }
    }
}

pub(super) fn foe(valley: &Valley, c: usize, slot: usize, kind: Kind) -> Foe {
    let camp = &valley.camps[c];
    let mut at = spot(valley, camp, slot as u8, 0);
    if kind == Kind::CrowScarer {
        // On top of whatever is there: roofs are where crows sit.
        let over = at + Vec3::Y * 30.0;
        if let Some(roof) = valley
            .field
            .shapes()
            .ray(over, Vec3::NEG_Y, 30.0, |_| false)
        {
            at = roof.point;
        }
    }
    Foe {
        camp: c as u8,
        slot: slot as u8,
        ..Foe::new(kind, at, hash(c as i32, slot as i32, 95) * TAU - TAU / 2.0)
    }
}
