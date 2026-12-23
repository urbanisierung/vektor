//! The packets around a game's state. Little-endian, first byte is the type, one packet per
//! datagram or WebSocket message. TypeScript only moves the bytes.
//!
//! | type | name     | body |
//! |------|----------|------|
//! | 0x01 | Hello    | version u16, name [u8; 16] (UTF-8, zero padded) |
//! | 0x02 | Inputs   | tick u32 (of the newest), ack u32 (newest snapshot), behind u8 (tick - tick on screen), n u8, n x input, newest first |
//! | 0x03 | Ping     | stamp u32 |
//! | 0x81 | Welcome  | version u16, seat u8, tick u32 |
//! | 0x82 | Snapshot | tick u32, input_tick u32, base u8 (age of the base in ticks, 0 none), `Game::write` |
//! | 0x83 | Pong     | stamp u32, tick u32 |
//! | 0x84 | Reject   | reason u8 |
//! | 0x85 | Names    | mask u8, one name per set bit |
//!
//! A snapshot leaves out what the receiver is known to have, because it acknowledged a snapshot
//! that held it. So a door that opened is repeated until it arrived, and then never again.

use crate::{Input, MAX_SEATS};
use glam::{Quat, Vec3};
use solid::glam;

/// Fits a WebTransport datagram.
pub const MAX_PACKET: usize = 1200;
/// Bytes left for `Game::write`.
pub const MAX_STATE: usize = MAX_PACKET - SNAPSHOT_HEAD;
pub const SNAPSHOT_HEAD: usize = 1 + 4 + 4 + 1;
/// Inputs repeated per packet, so losing a few in a row costs nothing.
pub const MAX_INPUTS: usize = 8;

pub type Name = [u8; 16];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Reject {
    Version = 0,
    Full = 1,
}

/// Every packet but the snapshot, which needs a game to be read.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Packet<'a> {
    Hello {
        version: u16,
        name: Name,
    },
    Inputs {
        tick: u32,
        ack: u32,
        behind: u8,
        len: u8,
        inputs: [Input; MAX_INPUTS],
    },
    Ping {
        stamp: u32,
    },
    Welcome {
        version: u16,
        seat: u8,
        tick: u32,
    },
    Snapshot {
        tick: u32,
        input_tick: u32,
        base: u8,
        state: &'a [u8],
    },
    Pong {
        stamp: u32,
        tick: u32,
    },
    Reject(Reject),
    Names([Name; MAX_SEATS]),
}

/// Writes past the end are dropped and remembered in `full`.
pub struct Writer<'a> {
    buf: &'a mut [u8],
    at: usize,
    full: bool,
}

impl<'a> Writer<'a> {
    pub fn new(buf: &'a mut [u8]) -> Self {
        Self {
            buf,
            at: 0,
            full: false,
        }
    }
    /// The length, or None when something did not fit.
    pub fn finish(self) -> Option<usize> {
        (!self.full).then_some(self.at)
    }
    pub fn bytes(&mut self, b: &[u8]) {
        match self.buf.get_mut(self.at..self.at + b.len()) {
            Some(to) => {
                to.copy_from_slice(b);
                self.at += b.len();
            }
            None => self.full = true,
        }
    }
    pub fn u8(&mut self, v: u8) {
        self.bytes(&[v]);
    }
    pub fn u16(&mut self, v: u16) {
        self.bytes(&v.to_le_bytes());
    }
    pub fn u32(&mut self, v: u32) {
        self.bytes(&v.to_le_bytes());
    }
    pub fn f32(&mut self, v: f32) {
        self.bytes(&v.to_le_bytes());
    }
    pub fn vec3(&mut self, v: Vec3) {
        v.to_array().into_iter().for_each(|f| self.f32(f));
    }
    pub fn quat(&mut self, v: Quat) {
        v.to_array().into_iter().for_each(|f| self.f32(f));
    }
    pub fn input(&mut self, v: Input) {
        let (a, b) = v.to_words();
        self.u32(a);
        self.u32(b);
    }
}

pub struct Reader<'a>(pub &'a [u8]);

impl Reader<'_> {
    pub fn take<const N: usize>(&mut self) -> Option<[u8; N]> {
        let (head, rest) = self.0.split_first_chunk::<N>()?;
        self.0 = rest;
        Some(*head)
    }
    pub fn u8(&mut self) -> Option<u8> {
        self.take::<1>().map(|b| b[0])
    }
    pub fn u16(&mut self) -> Option<u16> {
        self.take().map(u16::from_le_bytes)
    }
    pub fn u32(&mut self) -> Option<u32> {
        self.take().map(u32::from_le_bytes)
    }
    /// Rejects NaN and infinity: they would poison the game.
    pub fn f32(&mut self) -> Option<f32> {
        self.take()
            .map(f32::from_le_bytes)
            .filter(|f| f.is_finite())
    }
    pub fn vec3(&mut self) -> Option<Vec3> {
        Some(Vec3::new(self.f32()?, self.f32()?, self.f32()?))
    }
    pub fn quat(&mut self) -> Option<Quat> {
        Some(Quat::from_xyzw(
            self.f32()?,
            self.f32()?,
            self.f32()?,
            self.f32()?,
        ))
    }
    pub fn input(&mut self) -> Option<Input> {
        Some(Input::from_words(self.u32()?, self.u32()?))
    }
}

/// Writes `packet` into `buf` (at least MAX_PACKET bytes) and returns the length, 0 if it is
/// longer than that.
pub fn encode(packet: &Packet<'_>, buf: &mut [u8]) -> usize {
    let mut w = Writer::new(buf);
    match packet {
        Packet::Hello { version, name } => {
            w.u8(0x01);
            w.u16(*version);
            w.bytes(name);
        }
        Packet::Inputs {
            tick,
            ack,
            behind,
            len,
            inputs,
        } => {
            let len = (*len).min(MAX_INPUTS as u8);
            w.u8(0x02);
            w.u32(*tick);
            w.u32(*ack);
            w.u8(*behind);
            w.u8(len);
            for input in &inputs[..usize::from(len)] {
                w.input(*input);
            }
        }
        Packet::Ping { stamp } => {
            w.u8(0x03);
            w.u32(*stamp);
        }
        Packet::Welcome {
            version,
            seat,
            tick,
        } => {
            w.u8(0x81);
            w.u16(*version);
            w.u8(*seat);
            w.u32(*tick);
        }
        Packet::Snapshot {
            tick,
            input_tick,
            base,
            state,
        } => {
            w.u8(0x82);
            w.u32(*tick);
            w.u32(*input_tick);
            w.u8(*base);
            w.bytes(state);
        }
        Packet::Pong { stamp, tick } => {
            w.u8(0x83);
            w.u32(*stamp);
            w.u32(*tick);
        }
        Packet::Reject(reason) => {
            w.u8(0x84);
            w.u8(*reason as u8);
        }
        Packet::Names(names) => {
            w.u8(0x85);
            w.u8((0..MAX_SEATS).fold(0, |m, i| m | (u8::from(names[i] != [0; 16]) << i)));
            for name in names.iter().filter(|n| **n != [0; 16]) {
                w.bytes(name);
            }
        }
    }
    w.finish().unwrap_or(0)
}

/// Decodes untrusted bytes. None for anything malformed, truncated or with trailing bytes. The
/// state in a snapshot is checked by `Game::read`.
pub fn decode(bytes: &[u8]) -> Option<Packet<'_>> {
    let mut r = Reader(bytes);
    let packet = match r.u8()? {
        0x01 => Packet::Hello {
            version: r.u16()?,
            name: r.take()?,
        },
        0x02 => {
            let (tick, ack, behind, len) = (r.u32()?, r.u32()?, r.u8()?, r.u8()?);
            let mut inputs = [Input::default(); MAX_INPUTS];
            for input in inputs.get_mut(..usize::from(len))? {
                *input = r.input()?;
            }
            Packet::Inputs {
                tick,
                ack,
                behind,
                len,
                inputs,
            }
        }
        0x03 => Packet::Ping { stamp: r.u32()? },
        0x81 => Packet::Welcome {
            version: r.u16()?,
            seat: r.u8().filter(|s| usize::from(*s) < MAX_SEATS)?,
            tick: r.u32()?,
        },
        0x82 => {
            let (tick, input_tick, base) = (r.u32()?, r.u32()?, r.u8()?);
            let state = core::mem::take(&mut r.0);
            Packet::Snapshot {
                tick,
                input_tick,
                base,
                state,
            }
        }
        0x83 => Packet::Pong {
            stamp: r.u32()?,
            tick: r.u32()?,
        },
        0x84 => Packet::Reject(match r.u8()? {
            0 => Reject::Version,
            1 => Reject::Full,
            _ => return None,
        }),
        0x85 => {
            let mask = r.u8()?;
            let mut names = [[0; 16]; MAX_SEATS];
            for i in (0..MAX_SEATS).filter(|i| mask & (1 << i) != 0) {
                names[i] = r.take()?;
            }
            Packet::Names(names)
        }
        _ => return None,
    };
    r.0.is_empty().then_some(packet)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_packet_round_trips_and_rejects_truncation() {
        let mut inputs = [Input::default(); MAX_INPUTS];
        inputs[1].yaw = 77;
        let mut names = [[0; 16]; MAX_SEATS];
        names[3][..3].copy_from_slice(b"Ada");
        let packets = [
            Packet::Hello {
                version: 7,
                name: names[3],
            },
            Packet::Inputs {
                tick: 5,
                ack: 4,
                behind: 9,
                len: 2,
                inputs,
            },
            Packet::Ping { stamp: 1 },
            Packet::Welcome {
                version: 1,
                seat: 7,
                tick: 3,
            },
            Packet::Pong { stamp: 1, tick: 2 },
            Packet::Reject(Reject::Full),
            Packet::Names(names),
        ];
        let mut buf = [0; MAX_PACKET];
        for packet in packets {
            let n = encode(&packet, &mut buf);
            assert_eq!(decode(&buf[..n]), Some(packet));
            for cut in 0..n {
                assert_eq!(decode(&buf[..cut]), None, "{packet:?} cut to {cut}");
            }
        }
    }

    #[test]
    fn too_much_state_is_noticed() {
        let state = [1; MAX_STATE + 1];
        let of = |state| Packet::Snapshot {
            tick: 1,
            input_tick: 1,
            base: 0,
            state,
        };
        let mut buf = [0; MAX_PACKET];
        assert_eq!(encode(&of(&state), &mut buf), 0);
        assert_eq!(encode(&of(&state[1..]), &mut buf), MAX_PACKET);
    }
}
