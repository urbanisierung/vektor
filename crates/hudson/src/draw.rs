//! What the page sees. packages/hudson-wasm/src/index.ts has the same offsets: change both, raise ABI.

use crate::{World, city::City};
use netplay::solid::Solid;
use netplay::{Host, Input, View};

pub const FLOATS: usize = 32;
pub const WORDS: usize = 8;

impl Host for World {
    const ABI: u32 = 501;
    const FLOATS: usize = FLOATS;
    const WORDS: usize = WORDS;

    fn solids(_: &City) -> &[Solid] {
        &[]
    }

    fn draw(
        view: &View<'_, Self>,
        city: &City,
        input: Input,
        floats: &mut [f32],
        words: &mut [u32],
    ) {
        let (a, b, alpha) = view.of(0);
        // Put back somewhere else: cut.
        let a = if a.ended != b.ended || a.start != b.start {
            b
        } else {
            a
        };
        let (p, q) = (&a.plane, &b.plane);
        let pos = p.pos.lerp(q.pos, alpha);
        floats[..3].copy_from_slice(&pos.to_array());
        floats[3..7].copy_from_slice(&p.rot.slerp(q.rot, alpha.min(1.0)).to_array());
        floats[7..10].copy_from_slice(&p.vel.lerp(q.vel, alpha).to_array());
        floats[10..13].copy_from_slice(&p.spin.lerp(q.spin, alpha).to_array());
        let (speed, attack, slip) = q.air();
        let (pitch, bank, heading) = q.attitude();
        floats[13..19].copy_from_slice(&[speed, attack, slip, pitch, bank, heading]);
        floats[19] = pos.y - city.ground(pos.x, pos.z);
        floats[20] = q.power;
        floats[21] = q.flaps;
        let stick = Self::stick(input, b.flaps);
        floats[22..25].copy_from_slice(&[stick.roll, stick.pitch, stick.rudder]);
        // Turns per second of the propeller: 700 to 2600 a minute.
        floats[25] = 11.7 + 31.6 * q.power;
        words[0] = u32::from(b.ended);
        words[1] = b.since;
        words[2] = b.start;
        words[3] = b.tick;
        // The only aircraft so far: the light one.
        words[4] = 0;
    }
}
