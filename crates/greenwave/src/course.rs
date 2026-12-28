//! The course: the road of `crates/racing`, and the junctions with their lights. Made by apps/greenwave/tool/course.ts.

use crate::wave::PACE;
use crate::{SEATS_OF_A_RACE, STREET};
use netplay::DT;
use netplay::glam::{Vec2, Vec3};
use racing::Ribbon;
use racing::line::Line;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Junction {
    /// Along the course, m.
    pub s: f32,
    pub pos: Vec3,
    /// Along the crossing street, level.
    pub across: Vec2,
    /// Ticks after the start at which the first green reaches it.
    pub late: u32,
    /// It goes on on both sides, so there is cross traffic.
    pub through: bool,
}

pub struct Course {
    pub road: Ribbon,
    pub line: Line,
    pub junctions: Vec<Junction>,
    /// Where the race ends, m; the start line is at `START`.
    pub finish: f32,
    /// Cross traffic keeps to the left.
    pub left: bool,
}
/// The first of the grid stands here.
pub const START: f32 = 60.0;
/// Room to stop behind the finish.
const RUN_OUT: f32 = 150.0;

struct City {
    file: &'static [u8],
    /// One drives on the left there.
    left: bool,
    /// m/s of the green wave at most: on long straights the ideal line is faster than any driver.
    fastest: f32,
}
/// In the order of `CITIES` in apps/greenwave/src/cities.
const FILES: [City; 10] = [
    City {
        file: include_bytes!("../courses/new-york.bin"),
        left: false,
        fastest: f32::MAX,
    },
    City {
        file: include_bytes!("../courses/san-francisco.bin"),
        left: false,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/paris.bin"),
        left: false,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/london.bin"),
        left: true,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/tokyo.bin"),
        left: true,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/chicago.bin"),
        left: false,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/hong-kong.bin"),
        left: true,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/rome.bin"),
        left: false,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/sydney.bin"),
        left: true,
        fastest: 62.0,
    },
    City {
        file: include_bytes!("../courses/vienna.bin"),
        left: false,
        fastest: 62.0,
    },
];
pub const CITIES: usize = FILES.len();

impl Course {
    /// An unknown city is New York.
    pub fn of(city: usize) -> Self {
        let city = &FILES[if city < CITIES { city } else { 0 }];
        Self {
            left: city.left,
            ..Self::read(city.file, city.fastest).expect("checked by the test below")
        }
    }

    fn read(file: &[u8], fastest: f32) -> Option<Self> {
        let nodes = u32::from_le_bytes(file.get(4..8)?.try_into().ok()?) as usize;
        let (road, rest) = file.split_at_checked(12 + nodes * 76)?;
        let road = Ribbon::read(road)?;
        let (count, rest) = rest.split_at_checked(4)?;
        let count = u32::from_le_bytes(count.try_into().ok()?) as usize;
        let mut junctions: Vec<Junction> = rest
            .as_chunks::<24>()
            .0
            .iter()
            .map(|raw| {
                let mut v = [0.0_f32; 6];
                for (v, raw) in v.iter_mut().zip(raw.as_chunks::<4>().0) {
                    *v = f32::from_le_bytes(*raw);
                }
                Junction {
                    s: v[0],
                    pos: Vec3::new(v[1], v[2], v[3]),
                    across: Vec2::new(libm::sinf(v[4]), libm::cosf(v[4])),
                    late: 0,
                    through: v[5] > 0.5,
                }
            })
            .collect();
        if junctions.len() != count {
            return None;
        }
        let line = Line::new(&road, &STREET, STREET.half.x + 0.25);
        let mut time = vec![0.0_f32; nodes];
        for i in 1..nodes {
            let way = road.nodes[i].pos.distance(road.nodes[i - 1].pos);
            time[i] = time[i - 1] + (line.time[i] - line.time[i - 1]).max(way / fastest);
        }
        let clock = |s: f32| {
            let (seg, t) = road.seek(s);
            time[seg] + (time[(seg + 1).min(nodes - 1)] - time[seg]) * t
        };
        for j in &mut junctions {
            j.late = ((clock(j.s) - clock(START)).max(0.0) * PACE / DT) as u32;
        }
        Some(Self {
            finish: road.length() - RUN_OUT,
            road,
            line,
            junctions,
            left: false,
        })
    }

    /// The first junction at or beyond `s`.
    pub fn after(&self, s: f32) -> usize {
        self.junctions.partition_point(|j| j.s < s)
    }
}

const _: () = assert!(START > 7.0 * SEATS_OF_A_RACE as f32);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_course_can_be_driven_in_about_three_minutes() {
        for city in 0..CITIES {
            println!("city {city}");
            sound(&Course::of(city));
        }
    }

    fn sound(course: &Course) {
        let length = course.road.length();
        assert!((7_000.0..11_000.0).contains(&length), "{length}");
        assert!(course.junctions.len() > 20, "{}", course.junctions.len());
        assert!(course.junctions.windows(2).all(|j| j[1].s - j[0].s >= 60.0));
        // The last entry of `time` is the way back to the start.
        let time = course.line.time[course.road.nodes.len() - 1];
        assert!((130.0..230.0).contains(&time), "{time}");
        for (i, node) in course.road.nodes.iter().enumerate() {
            for e in [node.left, node.right] {
                // The ramps of the bridge are the narrowest: 6.4 m, three cars wide.
                assert!(e.width >= 3.1 && e.wall >= e.width, "{i}: {e:?}");
                assert!(e.wall * course.road.curve[i].abs() < 0.97, "{i}: folds");
            }
        }
    }

    #[test]
    fn a_broken_file_is_refused() {
        assert!(Course::read(&FILES[0].file[..FILES[0].file.len() - 3], 62.0).is_none());
        assert!(Course::read(b"TRK1", 62.0).is_none());
    }
}
