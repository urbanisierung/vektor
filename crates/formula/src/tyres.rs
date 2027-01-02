//! The five kinds of tyres: how they hold, wear and warm up.

use racing::maths::smooth;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Compound {
    Soft = 0,
    #[default]
    Medium = 1,
    Hard = 2,
    /// For a damp road, and for a wet one.
    Inter = 3,
    Rain = 4,
}

pub const COMPOUNDS: [Compound; 5] = [
    Compound::Soft,
    Compound::Medium,
    Compound::Hard,
    Compound::Inter,
    Compound::Rain,
];

struct Kind {
    /// Friction as new on a dry road, as a share of the soft one.
    grip: f32,
    /// Wear per metre as a share of the medium one.
    wear: f32,
    /// Where it holds best, degrees.
    ideal: f32,
    /// Friction as a share of `grip` at 0, 0.25, 0.5, 0.75 and 1 of water.
    water: [f32; 5],
}

const KINDS: [Kind; 5] = [
    Kind {
        grip: 1.0,
        wear: 1.45,
        ideal: 95.0,
        water: [1.0, 0.72, 0.52, 0.40, 0.32],
    },
    Kind {
        grip: 0.986,
        wear: 1.0,
        ideal: 100.0,
        water: [1.0, 0.71, 0.50, 0.38, 0.30],
    },
    Kind {
        grip: 0.974,
        wear: 0.64,
        ideal: 105.0,
        water: [1.0, 0.70, 0.48, 0.36, 0.28],
    },
    Kind {
        grip: 0.93,
        wear: 0.8,
        ideal: 80.0,
        water: [0.97, 0.95, 0.90, 0.74, 0.55],
    },
    Kind {
        grip: 0.92,
        wear: 0.7,
        ideal: 70.0,
        water: [0.90, 0.89, 0.87, 0.84, 0.79],
    },
];

impl Compound {
    pub fn from_raw(raw: u8) -> Option<Self> {
        COMPOUNDS.get(usize::from(raw)).copied()
    }
    fn kind(self) -> &'static Kind {
        &KINDS[self as usize]
    }
    pub fn dry(self) -> bool {
        (self as u8) < Self::Inter as u8
    }
    pub fn ideal(self) -> f32 {
        self.kind().ideal
    }
    /// Wear per metre; on a dry road the tyres for rain fall apart.
    pub fn wears(self, water: f32) -> f32 {
        let dry = 1.0 - smooth(0.05, 0.25, water);
        self.kind().wear * if self.dry() { 1.0 } else { 1.0 + 2.5 * dry }
    }
    /// Friction as a share of a new soft tyre on a dry road, `heat` between skin and core.
    pub fn grip(self, wear: f32, heat: f32, water: f32) -> f32 {
        let k = self.kind();
        let x = water.clamp(0.0, 1.0) * 4.0;
        let i = (x as usize).min(3);
        let wet = k.water[i] + (k.water[i + 1] - k.water[i]) * (x - i as f32);
        let off = ((heat - k.ideal) / 45.0).clamp(-1.4, 1.4);
        k.grip * wet * worn(wear) * (1.0 - 0.075 * off * off)
    }
}

/// Of a tyre: strong at first, then slowly less, then suddenly.
pub fn worn(wear: f32) -> f32 {
    1.0 - 0.055 * wear - 0.095 * smooth(0.7, 1.0, wear)
}

/// J that warm the tread by a degree, and what lies under it: about 3 and 7 kg of rubber (guess).
const SKIN: f32 = 5_000.0;
const CORE: f32 = 12_000.0;

/// One tick of a tyre's heat, degrees. `rubbed`: W of its sliding that stay in it, `kneaded`: W of its rolling; `v` the
/// speed of the air.
pub fn warm(
    skin: &mut f32,
    core: &mut f32,
    rubbed: f32,
    kneaded: f32,
    v: f32,
    water: f32,
    road: f32,
) {
    let between = 420.0 * (*skin - *core);
    // The air cools, the road, too, and water more.
    let out = (16.0 + 1.3 * v) * (1.0 + 1.2 * water) * (*skin - (0.6 * road + 8.0));
    *skin = (*skin + (rubbed - between - out) * netplay::DT / SKIN).clamp(10.0, 240.0);
    *core = (*core + (kneaded + between - 18.0 * (*core - 30.0)) * netplay::DT / CORE)
        .clamp(10.0, 180.0);
}

/// Bar over the air around, of a tyre with this share of its air left.
pub fn pressure(air: f32, core: f32) -> f32 {
    (air * (2.5 * (core + 273.0) / 368.0 - 1.0)).max(0.0)
}

/// How carbon brakes bite at a temperature: weak below 300 degrees, fading above 1000 (from memory).
pub fn bite(disc: f32) -> f32 {
    racing::maths::table(
        &[
            (50.0, 0.72),
            (300.0, 0.94),
            (450.0, 1.0),
            (900.0, 1.0),
            (1150.0, 0.82),
        ],
        disc,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_kind_has_its_weather() {
        let best = |water: f32| {
            let mut all = COMPOUNDS;
            let of = |c: &Compound| c.grip(0.0, c.ideal(), water);
            all.sort_by(|a, b| of(b).total_cmp(&of(a)));
            all[0]
        };
        assert_eq!(best(0.0), Compound::Soft);
        assert_eq!(best(0.25), Compound::Inter);
        assert_eq!(best(0.9), Compound::Rain);
    }

    #[test]
    fn heat_and_wear_cost_grip() {
        for c in COMPOUNDS {
            let new = c.grip(0.0, c.ideal(), 0.0);
            assert!(new > c.grip(0.0, c.ideal() - 40.0, 0.0));
            assert!(new > c.grip(0.0, c.ideal() + 40.0, 0.0));
            assert!(c.grip(0.5, c.ideal(), 0.0) > c.grip(1.0, c.ideal(), 0.0) + 0.1);
        }
    }
}
