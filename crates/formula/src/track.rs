//! The circuits: roads from `tracks/*.bin`, and what the rules need to know about them.

use racing::line::Line;
use racing::{FORMULA, Ribbon};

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
    /// Density of the air at this height as a share of that at the sea.
    pub air: f32,
    file: &'static [u8],
}

pub const FACTS: [Facts; 1] = [Facts {
    name: "Styria",
    country: "Austria",
    sectors: [1160.0, 2900.0],
    detection: 3700.0,
    pole: (9.0, -1.0),
    air: 0.93,
    file: include_bytes!("../tracks/spielberg.bin"),
}];

pub struct Track {
    pub facts: &'static Facts,
    pub road: Ribbon,
    pub line: Line,
}

impl Track {
    pub fn load(index: usize) -> Self {
        let facts = &FACTS[index];
        let road = Ribbon::read(facts.file).expect("checked by the test below");
        let line = Line::new(&road, &FORMULA, FORMULA.half.x + 0.1);
        Self { facts, road, line }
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
    fn every_circuit_can_be_driven() {
        for i in 0..FACTS.len() {
            let track = Track::load(i);
            let (road, line) = (&track.road, &track.line);
            assert!(road.length() > 4000.0 && road.length() < 7100.0);
            assert!(
                (60.0..110.0).contains(&line.lap_time()),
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
