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
}
/// The first of the grid stands here.
pub const START: f32 = 60.0;
/// Room to stop behind the finish.
const RUN_OUT: f32 = 150.0;

const FILE: &[u8] = include_bytes!("../courses/new-york.bin");

impl Course {
    pub fn new_york() -> Self {
        Self::read(FILE).expect("checked by the test below")
    }

    fn read(file: &[u8]) -> Option<Self> {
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
        let clock = |s: f32| {
            let (seg, t) = road.seek(s);
            line.time[seg] + (line.time[seg + 1] - line.time[seg]) * t
        };
        for j in &mut junctions {
            j.late = ((clock(j.s) - clock(START)).max(0.0) * PACE / DT) as u32;
        }
        Some(Self {
            finish: road.length() - RUN_OUT,
            road,
            line,
            junctions,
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
    fn the_course_can_be_driven_in_about_three_minutes() {
        let course = Course::new_york();
        assert!((9_000.0..11_000.0).contains(&course.road.length()));
        assert!(course.junctions.len() > 40);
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
        assert!(Course::read(&FILE[..FILE.len() - 3]).is_none());
        assert!(Course::read(b"TRK1").is_none());
    }
}
