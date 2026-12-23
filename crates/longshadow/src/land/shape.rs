//! The valley as it was before the rain: where the mountains stand, and how hard they are.

use super::{
    MIN,
    erode::Grid,
    line::{Bank, curve},
};
use crate::{
    map,
    maths::{fbm, floor, hash, mix, ramp},
};
use alloc::vec::Vec;
use netplay::glam::Vec2;

/// x, z, height over the valley, reach.
const PEAKS: [(f32, f32, f32, f32); 17] = [
    // Behind the Stair, and the shoulder it stands on.
    (80.0, -960.0, 330.0, 430.0),
    (50.0, -780.0, 165.0, 250.0),
    (-190.0, -860.0, 270.0, 300.0),
    // Round Corrie Wood.
    (-470.0, -900.0, 310.0, 360.0),
    (-800.0, -800.0, 330.0, 360.0),
    (-930.0, -520.0, 250.0, 300.0),
    (-300.0, -690.0, 170.0, 210.0),
    // Above the tarn, and the spur that hangs over Sallow.
    (420.0, -860.0, 330.0, 330.0),
    (620.0, -660.0, 280.0, 280.0),
    (300.0, -640.0, 150.0, 190.0),
    (520.0, -440.0, 150.0, 210.0),
    // The east.
    (860.0, -880.0, 330.0, 330.0),
    (900.0, -470.0, 290.0, 330.0),
    (960.0, -110.0, 240.0, 280.0),
    (980.0, 180.0, 220.0, 240.0),
    (985.0, 560.0, 190.0, 240.0),
    // Low hills in the west: the held sun must reach the lake.
    (-1000.0, -180.0, 90.0, 260.0),
];

/// What `design` says about a point.
pub struct Design {
    pub h: f32,
    pub lift: f32,
    pub soft: f32,
    pub talus: f32,
}

/// 1 inside the Burn.
pub fn burn(x: f32, z: f32) -> f32 {
    let far = Vec2::new(x, z).distance(Vec2::new(670.0, 390.0));
    if far > 410.0 {
        return 0.0;
    }
    ramp(320.0, 230.0, far + 90.0 * fbm(x / 130.0, z / 130.0, 3, 47))
}

/// 1 on the great steps below the Stair.
pub fn stair(x: f32, z: f32) -> f32 {
    ramp(230.0, 130.0, (x - 45.0).abs()) * ramp(-670.0, -640.0, z) * ramp(-390.0, -440.0, z)
}

/// 1 on the slope that hangs over Sallow.
pub fn slide(x: f32, z: f32) -> f32 {
    if (x - 470.0).abs() > 230.0 || !(-560.0..-150.0).contains(&z) {
        return 0.0;
    }
    let x = x + 60.0 * fbm(x / 70.0, z / 70.0, 3, 197);
    let z = z + 50.0 * fbm(x / 60.0, z / 60.0, 3, 199);
    ramp(125.0, 85.0, (x - 470.0 - 0.15 * (z + 300.0)).abs())
        * ramp(-520.0, -480.0, z)
        * ramp(-180.0, -205.0, z)
}

/// z of the coast.
pub fn coast(x: f32) -> f32 {
    map::COAST + 60.0 * fbm(x / 170.0, 0.0, 4, 71)
}

/// 0 where there is a beach, 1 where chalk cliffs stand.
pub fn chalk(x: f32) -> f32 {
    ramp(-60.0, 60.0, x) * ramp(1000.0, 900.0, x)
}

pub fn design(x: f32, z: f32) -> Design {
    let wx = x + 110.0 * fbm(x / 260.0, z / 260.0, 3, 11);
    let wz = z + 110.0 * fbm(x / 260.0, z / 260.0, 3, 23);
    let mut h = mix(34.0, 84.0, ramp(540.0, -400.0, z)) + 24.0 * fbm(x / 210.0, z / 210.0, 4, 1);
    h += 36.0 * ramp(330.0, 50.0, Vec2::new(x, z).length());
    let warped = Vec2::new(wx, wz);
    let mut sum = 0.0;
    for (px, pz, high, reach) in PEAKS {
        let t = 1.0 - warped.distance(Vec2::new(px, pz)) / reach;
        if t > 0.0 {
            let c = high * t * mix(0.55, 1.0, t);
            sum += c * c * c;
        }
    }
    let mountain = libm::cbrtf(sum);
    h += mountain;
    let alp = ramp(8.0, 70.0, mountain);
    // From the Stair the whole valley lies open.
    let steps = stair(x, z);
    h = mix(h, h.min(230.0 - 0.31 * (z + 650.0)), steps);

    // Over Sallow: a scar, below it what has let go, piled up behind a steep front.
    let slope = slide(x, z);
    if slope > 0.0 {
        let scar = mix(186.0, 224.0, ramp(-446.0, -474.0, z));
        let pile = mix(154.0, scar, ramp(-300.0, -450.0, z));
        let front = mix(72.0, pile, ramp(-196.0, -304.0, z));
        let humps = 13.0 * fbm(x / 34.0, z / 34.0, 3, 53) * ramp(-190.0, -260.0, z);
        h = mix(
            h,
            front + humps - 10.0 * ramp(0.0, 90.0, (x - 470.0).abs()),
            slope,
        );
    }

    // The Burn: a high plain of red earth that the canyon has taken apart.
    let red = burn(x, z);
    h = mix(h, 112.0 + 90.0 * fbm(x / 120.0, z / 120.0, 3, 59), red);

    // Downs before the sea: chalk cliffs in the east, a beach in the west.
    let edge = coast(x);
    let cliffs = chalk(x);
    h += 14.0 * cliffs * ramp(560.0, 780.0, z);
    let beach = edge + mix(-60.0, 0.0, cliffs);
    let steep = mix(130.0, 14.0, cliffs);
    // The bay before Saltreach is flat, with a tide that never turned.
    let bay = ramp(-140.0, -20.0, x) * ramp(480.0, 380.0, x) * ramp(edge + 190.0, edge + 90.0, z);
    let floor = mix(-1.0 - 0.07 * (z - edge).max(0.0), 0.1, bay);
    let sea = ramp(beach - steep, beach + steep, z);
    h = mix(h, floor, sea);

    let hard = 0.5 + fbm(x / 170.0, z / 170.0, 3, 67);
    let dry = 1.0 - sea;
    Design {
        h,
        lift: dry * (1.0 - slope.max(steps)) * (2.4 * alp * ramp(0.0, 240.0, mountain) + 1.2 * red),
        soft: dry * mix(mix(0.003, 0.02, alp), 0.06, red) * (1.0 - 0.85 * slope),
        talus: mix(
            0.42,
            mix(0.95, 1.5, hard) + 0.4 * red,
            alp.max(red).max(slope),
        )
        .max(1.6 * cliffs * ramp(700.0, 800.0, z)),
    }
}

/// The streams as points 2 m apart. Where the way is steep they come down in falls.
pub fn streams() -> Vec<Bank> {
    let mut out = Vec::new();
    for s in &map::STREAMS {
        let knots: Vec<Vec2> = s.knots.iter().map(|k| Vec2::new(k.0, k.1)).collect();
        let mut pool = s.knots[0].2;
        let mut drop = 9.0;
        let mut before = pool;
        let way = curve(&knots, 2.0);
        let count = way.len();
        for (i, &(at, along)) in way.iter().enumerate() {
            let k = (floor(along) as usize).min(s.knots.len() - 2);
            let t = along - k as f32;
            let (a, b) = (s.knots[k].2, s.knots[k + 1].2);
            let smooth = mix(a, b, t);
            let grade = (a - b) / knots[k].distance(knots[k + 1]);
            let fall = ramp(0.1, 0.2, grade);
            if pool - smooth > drop {
                pool = smooth;
                // Now and then a high one.
                let luck = hash(i as i32, k as i32, 73);
                drop = 6.0 + 12.0 * luck;
            }
            // Bends, wider ones where the land is level.
            let next = way[(i + 1).min(count - 1)].0 - way[i.max(1) - 1].0;
            let ends =
                ramp(0.0, 50.0, i as f32) * ramp(count as f32, count as f32 - 50.0, i as f32);
            let bend = fbm(i as f32 / 30.0, at.y / 900.0, 3, 151)
                * mix(s.bends, 0.22 * s.bends, fall)
                * ends;
            let at = at + next.perp().normalize_or_zero() * bend;
            // Its width breathes.
            let wild = fbm(i as f32 / 22.0, k as f32 * 0.01, 3, 97);
            before = before.min(mix(smooth, pool, fall));
            out.push(Bank {
                at,
                level: before,
                half: s.half * (1.0 + 0.7 * wild) * mix(0.55, 1.0, ramp(0.0, 90.0, i as f32)),
                depth: s.depth,
                first: i == 0,
                wet: s.wet,
            });
        }
    }
    for (x, z, reach) in map::FORDS {
        let ford = Vec2::new(x, z);
        let nearest = out.iter().map(|b| b.at).fold(Vec2::MAX, |a, b| {
            if b.distance(ford) < a.distance(ford) {
                b
            } else {
                a
            }
        });
        for b in &mut out {
            let near = ramp(reach, 0.4 * reach, b.at.distance(nearest));
            b.depth = mix(b.depth, 0.35, near);
            b.half *= 1.0 + 0.6 * near;
        }
    }
    out
}

/// How far out over the water's edge of a lake: 1 is the shore.
pub fn lake(p: Vec2, middle: Vec2, size: Vec2) -> f32 {
    let d = ((p - middle) / size).length();
    if d > 1.7 {
        return d;
    }
    // Bays and spits, never beyond the ellipse by more than a little.
    d + 0.1 + 0.36 * fbm(p.x / 95.0, p.y / 95.0, 4, 101)
}

/// Inside the water of the lake or the tarn.
pub fn in_lake(p: Vec2) -> bool {
    lake(p, map::LAKE, map::LAKE_SIZE) < 0.98 || lake(p, map::TARN, map::TARN_SIZE) < 0.98
}

/// A grid of the design with everything that keeps its height.
fn grid(n: usize, banks: &[Bank]) -> Grid {
    let cell = -2.0 * MIN / (n - 1) as f32;
    let mut g = Grid::new(n, cell);
    for j in 0..n {
        for i in 0..n {
            let (x, z) = (MIN + i as f32 * cell, MIN + j as f32 * cell);
            let (k, d) = (j * n + i, design(x, z));
            let p = Vec2::new(x, z);
            g.h[k] = d.h;
            g.lift[k] = d.lift;
            g.soft[k] = d.soft;
            g.talus[k] = d.talus;
            for (middle, size, level) in [
                (map::LAKE, map::LAKE_SIZE, map::LAKE_LEVEL),
                (map::TARN, map::TARN_SIZE, map::TARN_LEVEL),
            ] {
                let d = lake(p, middle, size);
                g.low[k] = g.low[k].max(level + 3.0 - 0.5 * (d - 1.35).max(0.0) * size.y);
                if d < 1.05 {
                    g.h[k] = level;
                    g.base[k] = true;
                }
            }
            g.base[k] |= d.h < 0.6 || i == 0 || j == 0 || i == n - 1;
            for place in map::PLACES {
                let far = p.distance(Vec2::new(place.x, place.z));
                let own = ramp(place.flat * 1.9, place.flat, far);
                g.h[k] = mix(g.h[k], place.y, own);
                g.low[k] = g.low[k].max(place.y - 0.45 * (far - place.flat).max(0.0));
                if far < place.flat + 6.0 {
                    (g.lift[k], g.soft[k]) = (0.0, 0.0);
                }
            }
        }
    }
    let reach = 90.0;
    for b in banks.iter().step_by(6) {
        let from = |v: f32| ((v - reach - MIN) / cell).max(0.0) as usize;
        let to = |v: f32| (((v + reach - MIN) / cell) as usize).min(n - 1);
        for j in from(b.at.y)..=to(b.at.y) {
            for i in from(b.at.x)..=to(b.at.x) {
                let p = Vec2::new(MIN + i as f32 * cell, MIN + j as f32 * cell);
                let far = (p.distance(b.at) - 20.0).max(0.0);
                let low = &mut g.low[j * n + i];
                *low = low.max(b.level + 1.0 - 0.4 * far);
            }
        }
    }
    for k in 0..g.h.len() {
        if !g.base[k] {
            g.h[k] = g.h[k].max(g.low[k]);
        }
    }
    for b in banks {
        let index = |v: f32| (floor((v - MIN) / cell + 0.5) as usize).min(n - 1);
        let k = index(b.at.y) * n + index(b.at.x);
        g.h[k] = if g.base[k] {
            g.h[k].min(b.level)
        } else {
            b.level
        };
        g.base[k] = true;
    }
    g
}

/// The heights after the rain, on 513 x 513 samples.
pub fn eroded(banks: &[Bank]) -> Grid {
    let mut coarse = grid(129, banks);
    coarse.erode(52);
    let mut fine = grid(257, banks);
    for k in 0..fine.h.len() {
        if !fine.base[k] {
            let (u, v) = ((k % 257) as f32 * 0.5, (k / 257) as f32 * 0.5);
            fine.h[k] = Grid::sample(&coarse.h, 129, u, v);
        }
    }
    fine.erode(16);
    let mut last = Grid::new(513, 4.0);
    for k in 0..last.h.len() {
        let (u, v) = ((k % 513) as f32 * 0.5, (k / 513) as f32 * 0.5);
        last.h[k] = Grid::sample(&fine.h, 257, u, v);
        last.lift[k] = 0.4 * Grid::linear(&fine.lift, 257, u, v);
        last.soft[k] = Grid::linear(&fine.soft, 257, u, v);
        last.talus[k] = Grid::linear(&fine.talus, 257, u, v);
        let near = (floor(v + 0.5) * 257.0 + floor(u + 0.5)) as usize;
        last.base[k] = fine.base[near];
        last.low[k] = Grid::linear(&fine.low, 257, u, v) - 0.5;
        if last.lift[k] == 0.0 {
            last.soft[k] *= 0.3;
        }
        last.h[k] += 2.5 * last.lift[k] * fbm(u / 6.0, v / 6.0, 2, 41);
    }
    last.erode(3);
    last
}
