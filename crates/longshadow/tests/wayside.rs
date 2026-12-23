//! What people built along the paths.

use longshadow::{
    Solid,
    land::Land,
    map,
    places::{self, WILD, wayside},
};
use netplay::glam::{Vec2, Vec3, Vec3Swizzles};
use std::sync::LazyLock;

static LAND: LazyLock<Land> = LazyLock::new(Land::new);
static WILDS: LazyLock<Vec<Solid>> = LazyLock::new(|| {
    let land = &*LAND;
    let start = std::time::Instant::now();
    let built = places::build(land);
    println!("places::build {:?}", start.elapsed());
    built
        .solids
        .into_iter()
        .filter(|s| s.room == WILD)
        .collect()
});

fn is(s: &Solid, x: f32, y: f32) -> bool {
    (s.half.x - x).abs() < 1e-6 && (y == 0.0 || (s.half.y - y).abs() < 1e-6)
}
fn wall(s: &Solid) -> bool {
    is(s, 0.275, 0.0)
}
fn gate_post(s: &Solid) -> bool {
    is(s, 0.2, 0.8)
}
fn fence_post(s: &Solid) -> bool {
    is(s, 0.06, 0.62)
}
fn rail(s: &Solid) -> bool {
    is(s, 0.04, 0.04)
}
fn sign_post(s: &Solid) -> bool {
    is(s, 0.07, 1.45)
}
fn arm(s: &Solid) -> bool {
    is(s, 0.55, 0.09)
}
fn cairn_stone(s: &Solid) -> bool {
    ![wall, gate_post, fence_post, rail, sign_post, arm]
        .iter()
        .any(|f| f(s))
}

/// Of the bottom face over the ground.
fn foot(s: &Solid) -> f32 {
    let b = s.center - s.rot * Vec3::Y * s.half.y;
    b.y - LAND.height(b.x, b.z)
}

fn on_ground(s: &Solid) -> bool {
    (-0.6..=0.15).contains(&foot(s))
}

#[test]
fn everything_stands_on_the_ground() {
    for s in WILDS.iter().filter(|s| !rail(s) && !arm(s)) {
        // A stone of a cairn may rest on one that stands.
        let rests = cairn_stone(s)
            && WILDS.iter().any(|b| {
                cairn_stone(b) && on_ground(b) && b.center.xz().distance(s.center.xz()) < 0.3
            });
        assert!(on_ground(s) || rests, "{} over the ground: {s:?}", foot(s));
    }
}

#[test]
fn walls_follow_the_ground_at_both_ends() {
    for s in WILDS.iter().filter(|s| wall(s)) {
        for end in [-1.0, 1.0] {
            let top = s.center + s.rot * Vec3::new(0.0, s.half.y, end * (s.half.z - 0.05));
            let high = top.y - LAND.height(top.x, top.z);
            assert!((0.2..1.45).contains(&high), "{high} high: {s:?}");
        }
    }
}

#[test]
fn nothing_is_on_a_way_in_the_water_or_on_a_place() {
    for s in WILDS.iter() {
        let at = s.center.xz();
        // An arm reaches out over the way, high above it.
        if !arm(s) {
            for p in LAND.ways.iter().flatten() {
                assert!(p.distance(at) > 2.0, "on a way: {s:?}");
            }
        }
        assert!(LAND.water(at.x, at.y).is_none(), "in water: {s:?}");
        for p in map::PLACES {
            assert!(
                Vec2::new(p.x, p.z).distance(at) > p.flat,
                "on {}: {s:?}",
                p.name
            );
        }
    }
}

#[test]
fn there_are_not_too_many_and_every_kind() {
    let count = |f: fn(&Solid) -> bool| WILDS.iter().filter(|s| f(s)).count();
    let all = [
        ("walls", count(wall), 250),
        ("gate posts", count(gate_post), 8),
        ("fence posts", count(fence_post), 30),
        ("rails", count(rail), 50),
        ("cairn stones", count(cairn_stone), 30),
        ("sign posts", count(sign_post), 6),
        ("arms", count(arm), 18),
    ];
    println!("{} wayside solids: {all:?}", WILDS.len());
    assert!(WILDS.len() <= 860, "{}", WILDS.len());
    for (name, n, least) in all {
        assert!(n >= least, "{name}: {n}");
    }
}

#[test]
fn signs_point_along_the_ways() {
    let signs = wayside::signs(&LAND);
    assert!(signs.len() >= 6, "{} signs", signs.len());
    for sign in &signs {
        assert!(sign.to.len() >= 3, "{:?}", sign.at);
        for (place, dir) in &sign.to {
            assert!(usize::from(*place) < map::PLACES.len());
            assert!((dir.length() - 1.0).abs() < 0.01);
            let ahead = sign.at.xz() + *dir * 14.0;
            let off = LAND
                .ways
                .iter()
                .flatten()
                .fold(f32::MAX, |m, p| m.min(p.distance(ahead)));
            assert!(off < 7.0, "arm at {:?} is {off} m off", sign.at);
        }
    }
}
