//! The wire format. Little-endian, first byte is the packet type, one packet per datagram or
//! WebSocket binary message. This is the only codec: TypeScript moves opaque bytes.
//!
//! | type | name     | body |
//! |------|----------|------|
//! | 0x01 | Hello    | version u16, name [u8; 16] (UTF-8, zero padded) |
//! | 0x02 | Inputs   | tick u32 (of the newest), ack u32 (newest snapshot tick), n u8, n x input u32, newest first |
//! | 0x03 | Ping     | stamp u32 |
//! | 0x81 | Welcome  | version u16, slot u8, tick u32 |
//! | 0x82 | Snapshot | tick u32, input_tick u32, match, mask u8, one car per set bit |
//! | 0x83 | Pong     | stamp u32, tick u32 |
//! | 0x84 | Reject   | reason u8 |
//! | 0x85 | Names    | mask u8, one name [u8; 16] per set bit (as in Hello, cleaned by the server) |
//!
//! match: mode u8, phase u8, marked u8, out u8, away u8, exit u8, ticks_left u32, scores 8 x u16,
//! arrest 8 x u8.
//! car: pos, rot xyzw, vel, ang_vel, steer, rpm, boost (16 x f32), gear i8, still u8, input u32,
//! 4 x (length f32, spin_vel f32). Full floats: a rewind starts from the server's exact bits.

use crate::{
    MAX_CARS, WHEELS,
    car::{Car, Wheel},
    input::Input,
    mode::{EXITS, Match, Mode, Phase},
};
use glam::{Quat, Vec3};

pub const VERSION: u16 = 4;
/// Fits a WebTransport datagram.
pub const MAX_PACKET: usize = 1200;
/// Inputs repeated per packet, so losing a few in a row costs nothing.
pub const MAX_INPUTS: usize = 8;
pub const CAR_BYTES: usize = 16 * 4 + 1 + 1 + 4 + WHEELS * 8;
pub const SNAPSHOT_MAX: usize = 1 + 4 + 4 + 34 + 1 + MAX_CARS * CAR_BYTES;
const _: () = assert!(SNAPSHOT_MAX <= MAX_PACKET);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Reject {
    Version = 0,
    Full = 1,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Snapshot {
    pub tick: u32,
    /// Newest input tick of the receiving player that this state includes.
    pub input_tick: u32,
    pub game: Match,
    pub cars: [Car; MAX_CARS],
    /// Last input of each car, for extrapolating the others.
    pub inputs: [Input; MAX_CARS],
}

#[derive(Clone, Copy, Debug, PartialEq)]
#[allow(clippy::large_enum_variant)] // lives on the stack for one call; no_std has no Box
pub enum Packet {
    Hello {
        version: u16,
        name: [u8; 16],
    },
    Inputs {
        tick: u32,
        ack: u32,
        len: u8,
        inputs: [Input; MAX_INPUTS],
    },
    Ping {
        stamp: u32,
    },
    Welcome {
        version: u16,
        slot: u8,
        tick: u32,
    },
    Snapshot(Snapshot),
    Pong {
        stamp: u32,
        tick: u32,
    },
    Reject(Reject),
    /// Names by slot; zero for slots not in `mask`.
    Names {
        mask: u8,
        names: [[u8; 16]; MAX_CARS],
    },
}

struct Writer<'a> {
    buf: &'a mut [u8],
    at: usize,
}

impl Writer<'_> {
    fn bytes(&mut self, b: &[u8]) {
        self.buf[self.at..self.at + b.len()].copy_from_slice(b);
        self.at += b.len();
    }
    fn u8(&mut self, v: u8) {
        self.bytes(&[v]);
    }
    fn u16(&mut self, v: u16) {
        self.bytes(&v.to_le_bytes());
    }
    fn u32(&mut self, v: u32) {
        self.bytes(&v.to_le_bytes());
    }
    fn f32s(&mut self, v: &[f32]) {
        for f in v {
            self.bytes(&f.to_le_bytes());
        }
    }
}

struct Reader<'a>(&'a [u8]);

impl Reader<'_> {
    fn take<const N: usize>(&mut self) -> Option<[u8; N]> {
        let (head, rest) = self.0.split_first_chunk::<N>()?;
        self.0 = rest;
        Some(*head)
    }
    fn u8(&mut self) -> Option<u8> {
        self.take::<1>().map(|b| b[0])
    }
    fn u16(&mut self) -> Option<u16> {
        self.take().map(u16::from_le_bytes)
    }
    fn u32(&mut self) -> Option<u32> {
        self.take().map(u32::from_le_bytes)
    }
    /// Rejects NaN, infinity and numbers no car reaches: they would poison the sim.
    fn f32(&mut self) -> Option<f32> {
        self.take()
            .map(f32::from_le_bytes)
            .filter(|f| f.abs() < 1e5)
    }
    fn vec3(&mut self) -> Option<Vec3> {
        Some(Vec3::new(self.f32()?, self.f32()?, self.f32()?))
    }
}

/// Encodes into `buf` (at least MAX_PACKET bytes) and returns the length.
pub fn encode(packet: &Packet, buf: &mut [u8]) -> usize {
    let mut w = Writer { buf, at: 0 };
    match packet {
        Packet::Hello { version, name } => {
            w.u8(0x01);
            w.u16(*version);
            w.bytes(name);
        }
        Packet::Inputs {
            tick,
            ack,
            len,
            inputs,
        } => {
            let len = (*len).min(MAX_INPUTS as u8);
            w.u8(0x02);
            w.u32(*tick);
            w.u32(*ack);
            w.u8(len);
            for input in &inputs[..usize::from(len)] {
                w.u32(input.to_bits());
            }
        }
        Packet::Ping { stamp } => {
            w.u8(0x03);
            w.u32(*stamp);
        }
        Packet::Welcome {
            version,
            slot,
            tick,
        } => {
            w.u8(0x81);
            w.u16(*version);
            w.u8(*slot);
            w.u32(*tick);
        }
        Packet::Snapshot(s) => {
            w.u8(0x82);
            w.u32(s.tick);
            w.u32(s.input_tick);
            w.u8(s.game.mode as u8);
            w.u8(s.game.phase as u8);
            w.u8(s.game.marked);
            w.u8(s.game.out);
            w.u8(s.game.away);
            w.u8(s.game.exit);
            w.u32(s.game.ticks_left);
            for score in s.game.scores {
                w.u16(score);
            }
            w.bytes(&s.game.arrest);
            let mask = (0..MAX_CARS).fold(0, |m, i| m | (u8::from(s.cars[i].active) << i));
            w.u8(mask);
            for (car, input) in s.cars.iter().zip(&s.inputs).filter(|(c, _)| c.active) {
                w.f32s(&car.pos.to_array());
                w.f32s(&car.rot.to_array());
                w.f32s(&car.vel.to_array());
                w.f32s(&car.ang_vel.to_array());
                w.f32s(&[car.steer, car.rpm, car.boost]);
                w.u8(car.gear as u8);
                w.u8(car.still);
                w.u32(input.to_bits());
                for wheel in &car.wheels {
                    w.f32s(&[wheel.length, wheel.spin_vel]);
                }
            }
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
        Packet::Names { mask, names } => {
            w.u8(0x85);
            w.u8(*mask);
            for (_, name) in (0..).zip(names).filter(|(i, _)| mask & (1 << i) != 0) {
                w.bytes(name);
            }
        }
    }
    w.at
}

/// Decodes untrusted bytes. `None` for anything malformed, truncated or with trailing bytes.
pub fn decode(bytes: &[u8]) -> Option<Packet> {
    let mut r = Reader(bytes);
    let packet = match r.u8()? {
        0x01 => Packet::Hello {
            version: r.u16()?,
            name: r.take()?,
        },
        0x02 => {
            let (tick, ack, len) = (r.u32()?, r.u32()?, r.u8()?);
            let mut inputs = [Input::default(); MAX_INPUTS];
            for slot in inputs.get_mut(..usize::from(len))? {
                *slot = Input::from_bits(r.u32()?);
            }
            Packet::Inputs {
                tick,
                ack,
                len,
                inputs,
            }
        }
        0x03 => Packet::Ping { stamp: r.u32()? },
        0x81 => Packet::Welcome {
            version: r.u16()?,
            slot: r.u8().filter(|s| usize::from(*s) < MAX_CARS)?,
            tick: r.u32()?,
        },
        0x82 => {
            let mut s = Snapshot {
                tick: r.u32()?,
                input_tick: r.u32()?,
                game: Match {
                    mode: Mode::from_u8(r.u8()?)?,
                    phase: Phase::from_u8(r.u8()?)?,
                    marked: r.u8()?,
                    out: r.u8()?,
                    away: r.u8()?,
                    exit: r.u8().filter(|e| usize::from(*e) <= EXITS.len())?,
                    ticks_left: r.u32()?,
                    scores: [0; MAX_CARS],
                    ..Match::default()
                },
                cars: [Car::default(); MAX_CARS],
                inputs: [Input::default(); MAX_CARS],
            };
            for score in &mut s.game.scores {
                *score = r.u16()?;
            }
            s.game.arrest = r.take()?;
            let mask = r.u8()?;
            for i in (0..MAX_CARS).filter(|i| mask & (1 << i) != 0) {
                let car = &mut s.cars[i];
                car.active = true;
                car.pos = r.vec3()?;
                car.rot = Some(Quat::from_xyzw(r.f32()?, r.f32()?, r.f32()?, r.f32()?))
                    .filter(|q| (0.5..2.0).contains(&q.length_squared()))?;
                car.vel = r.vec3()?;
                car.ang_vel = r.vec3()?;
                car.steer = r.f32()?;
                car.rpm = r.f32()?;
                car.boost = r.f32()?;
                car.gear = r.u8()? as i8;
                car.still = r.u8()?;
                s.inputs[i] = Input::from_bits(r.u32()?);
                for wheel in &mut car.wheels {
                    *wheel = Wheel {
                        length: r.f32()?,
                        spin_vel: r.f32()?,
                        ..Wheel::default()
                    };
                }
            }
            Packet::Snapshot(s)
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
            let mut names = [[0; 16]; MAX_CARS];
            for i in (0..MAX_CARS).filter(|i| mask & (1 << i) != 0) {
                names[i] = r.take()?;
            }
            Packet::Names { mask, names }
        }
        _ => return None,
    };
    r.0.is_empty().then_some(packet)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn full_snapshot() -> Packet {
        let mut cars = [Car::default(); MAX_CARS];
        for (i, car) in cars.iter_mut().enumerate() {
            *car = Car::at(Vec3::splat(i as f32), 0.1 * i as f32);
            car.gear = -1;
            car.still = 42;
        }
        Packet::Snapshot(Snapshot {
            tick: 77,
            input_tick: 70,
            game: Match {
                mode: Mode::Escape,
                phase: Phase::Playing,
                marked: 0b101,
                out: 0b10,
                away: 2,
                exit: 3,
                arrest: [8, 7, 6, 5, 4, 3, 2, 1],
                ticks_left: 9000,
                scores: [1, 2, 3, 4, 5, 6, 7, 8],
                ..Match::default()
            },
            cars,
            inputs: [Input::from_bits(0x0102_0304); MAX_CARS],
        })
    }

    #[test]
    fn every_packet_round_trips_and_rejects_truncation() {
        let mut inputs = [Input::default(); MAX_INPUTS];
        inputs[0].throttle = 9;
        let packets = [
            Packet::Hello {
                version: VERSION,
                name: *b"adam\0\0\0\0\0\0\0\0\0\0\0\0",
            },
            Packet::Inputs {
                tick: 5,
                ack: 4,
                len: 3,
                inputs,
            },
            Packet::Ping { stamp: 1 },
            Packet::Welcome {
                version: VERSION,
                slot: 7,
                tick: 3,
            },
            full_snapshot(),
            Packet::Pong { stamp: 1, tick: 2 },
            Packet::Reject(Reject::Full),
            Packet::Names {
                mask: 0b1000_0101,
                names: core::array::from_fn(|i| [u8::from([0, 2, 7].contains(&i)) * b'a'; 16]),
            },
        ];
        let mut buf = [0; MAX_PACKET];
        for packet in packets {
            let n = encode(&packet, &mut buf);
            assert_eq!(decode(&buf[..n]), Some(packet));
            for cut in 0..n {
                assert_eq!(decode(&buf[..cut]), None);
            }
            assert_eq!(decode(&buf[..n + 1]), None);
        }
    }

    #[test]
    fn full_snapshot_fits_the_declared_size() {
        assert_eq!(encode(&full_snapshot(), &mut [0; MAX_PACKET]), SNAPSHOT_MAX);
    }

    #[test]
    fn hostile_values_are_rejected() {
        let mut buf = [0; MAX_PACKET];
        let n = encode(&full_snapshot(), &mut buf);
        buf[44..48].copy_from_slice(&f32::NAN.to_le_bytes());
        assert_eq!(decode(&buf[..n]), None);
        // Finite, but squaring it is not.
        buf[44..48].copy_from_slice(&1e30f32.to_le_bytes());
        assert_eq!(decode(&buf[..n]), None);
        assert_eq!(decode(&[0x02, 0, 0, 0, 0, 0, 0, 0, 0, 9]), None);
        assert_eq!(decode(&[0x81, 1, 0, 8, 0, 0, 0, 0]), None);
    }
}
