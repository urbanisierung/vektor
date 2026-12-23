//! The Glasswater.

use super::{Built, Deeds, kit::Site};
use crate::{Valley, land::Land};

const PLACE: u8 = 2;

pub fn build(land: &Land, out: &mut Built) {
    let _site = Site {
        land,
        place: PLACE,
        out,
    };
}

pub fn step(_valley: &Valley, _deeds: &mut Deeds<'_>) {}
