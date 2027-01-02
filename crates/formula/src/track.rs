//! The circuits: roads from `tracks/*.bin`, and what the rules need to know about them.

use crate::draw::{CELLS, POSTS};
use netplay::glam::Vec3;
use racing::contact::Block;
use racing::line::Line;
use racing::{FORMULA, Ribbon};
use std::sync::OnceLock;

/// Metres between two places on the grid, and of each from the middle of the road.
pub const GRID: (f32, f32) = (8.0, 2.9);

/// The pit lane, on the right of the road, or on the left with negative `d`. `s` and `d` as everywhere; it may go over the start line.
#[derive(Clone, Copy, Debug)]
pub struct PitLane {
    /// Where it leaves the road, and where it is back on it.
    pub entry: f32,
    pub exit: f32,
    /// The speed limit holds from here to there, m/s.
    pub slow: [f32; 2],
    pub limit: f32,
    /// The wall between road and lane: from, to, and its middle; half as thick.
    pub wall: [f32; 2],
    pub wall_d: f32,
    /// The middle of the lane, of the boxes, and the doors behind them.
    pub lane_d: f32,
    pub box_d: f32,
    pub doors_d: f32,
    /// The first of ten boxes, and metres to the next.
    pub first: f32,
    pub step: f32,
}
pub const WALL_HALF: f32 = 0.3;

/// What one says about a circuit. The game uses its own name, never the circuit's.
pub struct Facts {
    pub name: &'static str,
    pub country: &'static str,
    /// Where the second and the third sector begin, m from the start line.
    pub sectors: [f32; 2],
    /// Where the gap to the car ahead is taken for the extra power.
    pub detection: f32,
    /// Of the grid's first place from the start line, and its side: -1 left, 1 right.
    pub pole: (f32, f32),
    pub pit: PitLane,
    /// Where the marshals stand. A flag holds from its post to the next one.
    pub posts: [f32; POSTS],
    /// Density of the air at this height as a share of that at the sea.
    pub air: f32,
    file: &'static [u8],
}

pub const FACTS: [Facts; 15] = [
    Facts {
        name: "Styria",
        country: "Austria",
        sectors: [1160.0, 2900.0],
        detection: 3700.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 4080.0,
            exit: 345.0,
            slow: [4125.0, 60.0],
            limit: 80.0 / 3.6,
            wall: [4126.0, 300.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 4133.0,
            step: 18.0,
        },
        posts: [
            40.0, 330.0, 520.0, 800.0, 1090.0, 1330.0, 1520.0, 1830.0, 2140.0, 2330.0, 2620.0,
            2850.0, 3110.0, 3420.0, 3790.0, 4040.0,
        ],
        air: 0.93,
        file: include_bytes!("../tracks/spielberg.bin"),
    },
    Facts {
        name: "Midlands",
        country: "Great Britain",
        sectors: [1790.0, 3900.0],
        detection: 4800.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5690.0,
            exit: 290.0,
            slow: [5735.0, 137.0],
            limit: 80.0 / 3.6,
            wall: [5754.0, 245.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5743.0,
            step: 18.0,
        },
        posts: [
            60.0, 270.0, 500.0, 780.0, 940.0, 1240.0, 1780.0, 2100.0, 2500.0, 2900.0, 3140.0,
            3470.0, 3840.0, 4140.0, 4820.0, 5350.0,
        ],
        air: 0.98,
        file: include_bytes!("../tracks/silverstone.bin"),
    },
    Facts {
        name: "Lombardy",
        country: "Italy",
        sectors: [1848.0, 3648.0],
        detection: 4768.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5549.0,
            exit: 400.0,
            slow: [5594.0, 62.0],
            limit: 80.0 / 3.6,
            wall: [5613.0, 355.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5602.0,
            step: 18.0,
        },
        posts: [
            68.0, 368.0, 618.0, 828.0, 1068.0, 1468.0, 1828.0, 2028.0, 2228.0, 2468.0, 2588.0,
            2768.0, 3268.0, 3648.0, 4028.0, 4828.0,
        ],
        air: 0.98,
        file: include_bytes!("../tracks/monza.bin"),
    },
    Facts {
        name: "Ise Bay",
        country: "Japan",
        sectors: [2030.0, 4100.0],
        detection: 5080.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5526.0,
            exit: 380.0,
            slow: [5571.0, 42.0],
            limit: 80.0 / 3.6,
            wall: [5590.0, 335.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5579.0,
            step: 18.0,
        },
        posts: [
            100.0, 420.0, 660.0, 840.0, 1100.0, 1270.0, 1460.0, 1800.0, 2030.0, 2200.0, 2640.0,
            2860.0, 3500.0, 3920.0, 4670.0, 5110.0,
        ],
        air: 0.99,
        file: include_bytes!("../tracks/suzuka.bin"),
    },
    Facts {
        name: "Ardennes",
        country: "Belgium",
        sectors: [2300.0, 4790.0],
        detection: 6020.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 6790.0,
            exit: 225.0,
            slow: [6835.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [6854.0, 175.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 6843.0,
            step: 18.0,
        },
        posts: [
            120.0, 280.0, 640.0, 980.0, 1200.0, 1840.0, 2290.0, 2540.0, 2890.0, 3170.0, 3660.0,
            4340.0, 4800.0, 5200.0, 5700.0, 6540.0,
        ],
        air: 0.95,
        file: include_bytes!("../tracks/spa.bin"),
    },
    Facts {
        name: "Paulista",
        country: "Brazil",
        sectors: [1200.0, 2790.0],
        detection: 3921.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 4123.0,
            exit: 225.0,
            slow: [4168.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [4187.0, 175.0],
            wall_d: -12.0,
            lane_d: -17.0,
            box_d: -22.5,
            doors_d: -27.0,
            first: 4176.0,
            step: 18.0,
        },
        posts: [
            60.0, 242.0, 382.0, 850.0, 1090.0, 1326.0, 1482.0, 1943.0, 2239.0, 2359.0, 2567.0,
            2823.0, 3163.0, 3307.0, 3543.0, 3880.0,
        ],
        air: 0.93,
        file: include_bytes!("../tracks/saopaulo.bin"),
    },
    Facts {
        name: "Saint Lawrence",
        country: "Canada",
        sectors: [1230.0, 2660.0],
        detection: 3898.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 4164.0,
            exit: 225.0,
            slow: [4209.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [4228.0, 175.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 4217.0,
            step: 18.0,
        },
        posts: [
            60.0, 238.0, 470.0, 698.0, 969.0, 1221.0, 1600.0, 1985.0, 2320.0, 2648.0, 2784.0,
            3050.0, 3320.0, 3590.0, 3852.0, 4060.0,
        ],
        air: 0.99,
        file: include_bytes!("../tracks/montreal.bin"),
    },
    Facts {
        name: "North Sea",
        country: "Netherlands",
        sectors: [1300.0, 2640.0],
        detection: 3548.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 4178.0,
            exit: 190.0,
            slow: [4223.0, 115.0],
            limit: 80.0 / 3.6,
            wall: [4242.0, 140.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 4243.0,
            step: 15.0,
        },
        posts: [
            60.0, 206.0, 554.0, 698.0, 1000.0, 1310.0, 1526.0, 1730.0, 1934.0, 2140.0, 2354.0,
            2680.0, 3006.0, 3386.0, 3558.0, 3890.0,
        ],
        air: 1.0,
        file: include_bytes!("../tracks/zandvoort.bin"),
    },
    Facts {
        name: "Gulf",
        country: "Bahrain",
        sectors: [1750.0, 3750.0],
        detection: 4642.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5172.0,
            exit: 400.0,
            slow: [5217.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [5236.0, 350.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5225.0,
            step: 18.0,
        },
        posts: [
            60.0, 414.0, 634.0, 920.0, 1202.0, 1549.0, 1673.0, 1917.0, 2277.0, 2680.0, 3077.0,
            3401.0, 3692.0, 4120.0, 4556.0, 4910.0,
        ],
        air: 0.97,
        file: include_bytes!("../tracks/sakhir.bin"),
    },
    Facts {
        name: "Hill Country",
        country: "United States",
        sectors: [1640.0, 3480.0],
        detection: 4976.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5246.0,
            exit: 325.0,
            slow: [5291.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [5310.0, 275.0],
            wall_d: -12.0,
            lane_d: -17.0,
            box_d: -22.5,
            doors_d: -27.0,
            first: 5299.0,
            step: 18.0,
        },
        posts: [
            60.0, 342.0, 574.0, 878.0, 1062.0, 1430.0, 1694.0, 1886.0, 2254.0, 3454.0, 3670.0,
            3842.0, 4146.0, 4358.0, 4686.0, 4986.0,
        ],
        air: 0.96,
        file: include_bytes!("../tracks/austin.bin"),
    },
    Facts {
        name: "Riviera",
        country: "Monaco",
        sectors: [1130.0, 2130.0],
        detection: 3018.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 3089.0,
            exit: 95.0,
            slow: [3134.0, 20.0],
            limit: 80.0 / 3.6,
            wall: [3153.0, 45.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 3154.0,
            step: 15.0,
        },
        posts: [
            60.0, 340.0, 480.0, 622.0, 806.0, 1054.0, 1189.0, 1357.0, 1569.0, 1790.0, 2017.0,
            2296.0, 2448.0, 2612.0, 2816.0, 3020.0,
        ],
        air: 1.0,
        file: include_bytes!("../tracks/monaco.bin"),
    },
    Facts {
        name: "Mojave",
        country: "United States",
        sectors: [2060.0, 4100.0],
        detection: 5956.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 6098.0,
            exit: 175.0,
            slow: [6143.0, 100.0],
            limit: 80.0 / 3.6,
            wall: [6162.0, 125.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 6163.0,
            step: 15.0,
        },
        posts: [
            60.0, 382.0, 910.0, 1442.0, 1698.0, 1906.0, 2102.0, 2562.0, 2854.0, 3090.0, 3580.0,
            4070.0, 4560.0, 5046.0, 5510.0, 5966.0,
        ],
        air: 0.93,
        file: include_bytes!("../tracks/lasvegas.bin"),
    },
    Facts {
        name: "Anahuac",
        country: "Mexico",
        sectors: [1420.0, 2920.0],
        detection: 3918.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 4104.0,
            exit: 300.0,
            slow: [4149.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [4168.0, 250.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 4157.0,
            step: 18.0,
        },
        posts: [
            60.0, 490.0, 710.0, 922.0, 1066.0, 1410.0, 1753.0, 1953.0, 2305.0, 2477.0, 2669.0,
            3000.0, 3341.0, 3525.0, 3692.0, 3950.0,
        ],
        air: 0.78,
        file: include_bytes!("../tracks/mexico.bin"),
    },
    Facts {
        name: "Port Phillip",
        country: "Australia",
        sectors: [1700.0, 3480.0],
        detection: 4659.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5105.0,
            exit: 250.0,
            slow: [5150.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [5169.0, 200.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5158.0,
            step: 18.0,
        },
        posts: [
            60.0, 286.0, 640.0, 1002.0, 1146.0, 1374.0, 1790.0, 2105.0, 2385.0, 2525.0, 3209.0,
            3349.0, 4029.0, 4269.0, 4545.0, 4669.0,
        ],
        air: 1.0,
        file: include_bytes!("../tracks/melbourne.bin"),
    },
    Facts {
        name: "Klang Valley",
        country: "Malaysia",
        sectors: [1760.0, 3760.0],
        detection: 5029.0,
        pole: (9.0, -1.0),
        pit: PitLane {
            entry: 5351.0,
            exit: 400.0,
            slow: [5396.0, 119.0],
            limit: 80.0 / 3.6,
            wall: [5415.0, 350.0],
            wall_d: 12.0,
            lane_d: 17.0,
            box_d: 22.5,
            doors_d: 27.0,
            first: 5404.0,
            step: 18.0,
        },
        posts: [
            60.0, 562.0, 718.0, 974.0, 1514.0, 1794.0, 2074.0, 2506.0, 2790.0, 3083.0, 3206.0,
            3490.0, 3771.0, 3931.0, 4480.0, 5039.0,
        ],
        air: 0.96,
        file: include_bytes!("../tracks/sepang.bin"),
    },
];

/// How uneven the roads are, 1 as most: streets and old ground more (guesses by what one reads about them).
const ROUGH: [f32; FACTS.len()] = [
    1.0, 0.9, 1.0, 1.0, 0.9, 1.4, 1.2, 1.0, 1.0, 1.6, 1.6, 1.2, 1.1, 1.1, 1.2,
];

/// Circuits whose road runs under a roof, and there from where to where.
const ROOFS: [(&str, [f32; 2]); 1] = [("Riviera", [1478.0, 1962.0])];

/// All circuits, each made when it is first asked for: a page drives on one of them.
#[derive(Default)]
pub struct Tracks([OnceLock<Track>; FACTS.len()]);
impl Tracks {
    pub fn get(&self, index: usize) -> Option<&Track> {
        Some(self.0.get(index)?.get_or_init(|| Track::load(index)))
    }
}
impl core::ops::Index<usize> for Tracks {
    type Output = Track;
    fn index(&self, index: usize) -> &Track {
        self.0[index].get_or_init(|| Track::load(index))
    }
}

pub struct Track {
    pub facts: &'static Facts,
    pub road: Ribbon,
    pub line: Line,
    pub pit_wall: Vec<Block>,
}

fn pit_wall(road: &Ribbon, pit: &PitLane) -> Vec<Block> {
    let long = road.wrap(pit.wall[1] - pit.wall[0]);
    let count = (long / 12.0) as usize;
    let half = 0.5 * long / count as f32;
    let piece = |i: usize| {
        let s = road.wrap(pit.wall[0] + (2 * i + 1) as f32 * half);
        let (p, spot) = road.at(s, pit.wall_d);
        Block {
            pos: p + Vec3::Y * 0.5,
            vel: Vec3::ZERO,
            ahead: road.heading(usize::from(spot.seg), spot.t),
            half: Vec3::new(WALL_HALF, 0.6, half),
        }
    };
    (0..count).map(piece).collect()
}

impl Track {
    pub fn load(index: usize) -> Self {
        let facts = &FACTS[index];
        let road = Ribbon::read(facts.file).expect("checked by the test below");
        let line = Line::in_air(&road, &FORMULA, FORMULA.half.x + 0.1, facts.air);
        let pit_wall = pit_wall(&road, &facts.pit);
        Self {
            facts,
            road,
            line,
            pit_wall,
        }
    }
    pub fn rough(&self) -> f32 {
        let at = FACTS.iter().position(|f| f.name == self.facts.name);
        ROUGH[at.unwrap_or(0)]
    }
    /// kg that a lap burns in a race. Measured with `examples/races.rs`.
    pub fn fuel_of_lap(&self) -> f32 {
        2.75e-4 * self.road.length()
    }
    /// Which of `CELLS` pieces of the lap this is.
    pub fn cell(&self, s: f32) -> usize {
        ((s / self.road.length() * CELLS as f32) as usize).min(CELLS - 1)
    }
    /// Whether this piece lies in a gallery all the way, so that no rain falls on it: the same metres as `tunnel` in the page's circuit.
    pub fn roofed(&self, cell: usize) -> bool {
        let long = self.road.length() / CELLS as f32;
        ROOFS.iter().any(|(name, [from, to])| {
            *name == self.facts.name
                && cell as f32 * long >= *from
                && (cell + 1) as f32 * long <= *to
        })
    }
    /// The post whose flags hold here.
    pub fn post(&self, s: f32) -> usize {
        let past = self.facts.posts.iter().take_while(|p| **p <= s).count();
        (past + POSTS - 1) % POSTS
    }
    /// Seconds from the start line to a distance that may be some laps long, at the ideal speed.
    pub fn after(&self, distance: f32) -> f32 {
        let long = self.road.length();
        let laps = (distance / long).floor();
        let (seg, t) = self.road.seek(distance - laps * long);
        let time = &self.line.time;
        laps * self.line.lap_time() + time[seg] + (time[seg + 1] - time[seg]) * t
    }
    /// Seconds that a stop costs, the standing included.
    pub fn pit_loss(&self) -> f32 {
        let pit = &self.facts.pit;
        let slow = self.road.wrap(pit.slow[1] - pit.slow[0]);
        let road = self.after(pit.slow[1] + self.road.length()) - self.after(pit.slow[0]);
        slow / pit.limit - road + 5.5
    }
    /// The node file, for the page.
    pub fn file(&self) -> &'static [u8] {
        self.facts.file
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_gallery_has_a_roof() {
        let roofed = |i: usize| {
            let track = Track::load(i);
            (0..CELLS).filter(|c| track.roofed(*c)).count()
        };
        assert_eq!(FACTS[10].name, "Riviera");
        assert!((7..=9).contains(&roofed(10)), "{}", roofed(10));
        assert_eq!(roofed(0) + roofed(6), 0);
    }

    #[test]
    fn every_circuit_can_be_driven() {
        for i in 0..FACTS.len() {
            let track = Track::load(i);
            let (road, line) = (&track.road, &track.line);
            assert!(road.length() > 3000.0 && road.length() < 7100.0);
            assert!(
                (60.0..100.0).contains(&line.lap_time()),
                "{}",
                line.lap_time()
            );
            for (i, node) in road.nodes.iter().enumerate() {
                for e in [node.left, node.right] {
                    assert!(e.width >= 4.5 && e.wall > e.width + 1.0, "{i}: {e:?}");
                    // The road never folds over itself on the inside of a bend.
                    assert!(e.wall < 80.0, "{i}: {e:?}");
                }
                let inside = if road.curve[i] > 0.0 {
                    node.right
                } else {
                    node.left
                };
                assert!(
                    inside.wall * road.curve[i].abs() < 0.97,
                    "{i} {inside:?} {}",
                    road.curve[i]
                );
            }
        }
    }
}
