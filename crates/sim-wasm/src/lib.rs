//! C-ABI exports over `sim::predict::Client`. No wasm-bindgen: the exports are numbers and
//! pointers, so the module has no glue and no imports. Layout constants are mirrored in
//! packages/sim-wasm/src/index.ts, which checks them against `layout()` at load.

use core::cell::RefCell;
use sim::{
    MAX_CARS, WHEELS,
    bot::Skill,
    input::{BTN_HANDBRAKE, Input},
    level::MAX_BOXES,
    mode::{ARREST_TICKS, EXITS, Match, Mode},
    predict::Client,
    protocol::MAX_PACKET,
    world::MAX_EVENTS,
};

const ABI_VERSION: u32 = 4;
/// Matrices per car: body, then FL, FR, RL, RR.
const PARTS: usize = 1 + WHEELS;
const TELEMETRY: usize = 16;
const BOX: usize = 12;
const EVENT: usize = 9;
/// Frames can span several ticks; keep a few ticks of events.
const EVENT_CAP: usize = MAX_EVENTS * 4;
const MATCH: usize = 4 + MAX_CARS + 4 + MAX_CARS;

static LAYOUT: [u32; 9] = [
    ABI_VERSION,
    MAX_CARS as u32,
    PARTS as u32,
    TELEMETRY as u32,
    BOX as u32,
    EVENT as u32,
    EVENT_CAP as u32,
    MATCH as u32,
    MAX_PACKET as u32,
];

struct State {
    client: Client,
    input: Input,
    transforms: [f32; MAX_CARS * PARTS * 16],
    telemetry: [f32; MAX_CARS * TELEMETRY],
    boxes: [f32; MAX_BOXES * BOX],
    events: [f32; EVENT_CAP * EVENT],
    event_len: usize,
    game: [u32; MATCH],
    rx: [u8; MAX_PACKET],
    tx: [u8; MAX_PACKET],
}

thread_local! {
    // Boxed once and never moved, so the pointers handed out stay valid.
    static STATE: RefCell<Box<State>> = RefCell::new(Box::new(State::new()));
}

fn with<T>(f: impl FnOnce(&mut State) -> T) -> T {
    STATE.with_borrow_mut(|s| f(s))
}

impl State {
    fn new() -> Self {
        let client = Client::new();
        let mut boxes = [0.0; MAX_BOXES * BOX];
        for (out, b) in boxes
            .as_chunks_mut::<BOX>()
            .0
            .iter_mut()
            .zip(client.world.level.boxes())
        {
            out[..3].copy_from_slice(&b.center.to_array());
            out[3..6].copy_from_slice(&b.half.to_array());
            out[6..10].copy_from_slice(&b.rot.to_array());
            out[10] = b.kind as u32 as f32;
            out[11] = b.deck as f32;
        }
        Self {
            client,
            input: Input::default(),
            transforms: [0.0; MAX_CARS * PARTS * 16],
            telemetry: [0.0; MAX_CARS * TELEMETRY],
            boxes,
            events: [0.0; EVENT_CAP * EVENT],
            event_len: 0,
            game: [0; MATCH],
            rx: [0; MAX_PACKET],
            tx: [0; MAX_PACKET],
        }
    }

    fn step(&mut self) {
        self.client.step(self.input);
        for e in self.client.events() {
            let Some(out) = self
                .events
                .as_chunks_mut::<EVENT>()
                .0
                .get_mut(self.event_len)
            else {
                break;
            };
            out[0] = e.kind as u32 as f32;
            out[1] = e.car as f32;
            out[2..5].copy_from_slice(&e.pos.to_array());
            out[5..8].copy_from_slice(&e.normal.to_array());
            out[8] = e.strength;
            self.event_len += 1;
        }
    }

    fn view(&mut self, alpha: f32) {
        for slot in 0..MAX_CARS {
            let car = self.client.view(slot, alpha);
            let mats = &mut self.transforms[slot * PARTS * 16..][..PARTS * 16];
            let t = &mut self.telemetry[slot * TELEMETRY..][..TELEMETRY];
            if !car.active {
                // Zero scale: degenerate triangles, nothing drawn.
                mats.fill(0.0);
                t.fill(0.0);
                continue;
            }
            mats[..16].copy_from_slice(&car.body_matrix().to_cols_array());
            for (w, out) in mats[16..].as_chunks_mut::<16>().0.iter_mut().enumerate() {
                out.copy_from_slice(&car.wheel_matrix(w).to_cols_array());
            }
            let along = car.vel.dot(car.forward());
            let across = car.vel.dot(car.right());
            let input = self.client.inputs[slot];
            t[0] = 1.0;
            t[1] = along;
            t[2] = car.rpm;
            t[3] = f32::from(car.gear);
            t[4] = if along.abs() > 2.0 {
                (across / along.abs()).atan()
            } else {
                0.0
            };
            t[5] = car.steer;
            t[6] = input.throttle_f();
            t[7] = input.brake_f();
            t[8] = f32::from(u8::from(input.pressed(BTN_HANDBRAKE)));
            t[9] = car.boost;
            for (out, w) in t[10..14].iter_mut().zip(&car.wheels) {
                *out = w.slip;
            }
            t[14] = car
                .wheels
                .iter()
                .enumerate()
                .fold(0, |m, (i, w)| m | (u8::from(w.grounded) << i))
                .into();
            t[15] = 0.0;
        }
        let g = &self.client.game;
        self.game[..4].copy_from_slice(&[
            g.phase as u32,
            g.ticks_left,
            u32::from(g.marked),
            u32::from(self.client.online),
        ]);
        for (out, s) in self.game[4..].iter_mut().zip(g.scores) {
            *out = u32::from(s);
        }
        let rest = &mut self.game[4 + MAX_CARS..];
        rest[..4].copy_from_slice(&[
            g.mode as u32,
            u32::from(g.out),
            u32::from(g.exit),
            u32::from(g.away),
        ]);
        for (out, a) in rest[4..].iter_mut().zip(g.arrest) {
            *out = u32::from(a) * 100 / u32::from(ARREST_TICKS);
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn layout() -> *const u32 {
    LAYOUT.as_ptr()
}
/// Input for the following `step` calls, packed as `sim::input::Input`.
#[unsafe(no_mangle)]
pub extern "C" fn set_input(bits: u32) {
    with(|s| s.input = Input::from_bits(bits));
}
#[unsafe(no_mangle)]
pub extern "C" fn step() {
    with(State::step);
}
/// Refreshes transforms, telemetry and match for drawing.
#[unsafe(no_mangle)]
pub extern "C" fn view(alpha: f32) {
    with(|s| s.view(alpha));
}
#[unsafe(no_mangle)]
pub extern "C" fn local_slot() -> u32 {
    with(|s| s.client.slot as u32)
}
#[unsafe(no_mangle)]
pub extern "C" fn transforms() -> *const f32 {
    with(|s| s.transforms.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn telemetry() -> *const f32 {
    with(|s| s.telemetry.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn boxes() -> *const f32 {
    with(|s| s.boxes.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn box_count() -> usize {
    with(|s| s.client.world.level.boxes().len())
}
#[unsafe(no_mangle)]
pub extern "C" fn events() -> *const f32 {
    with(|s| s.events.as_ptr())
}
/// Number of events since the last call; read them before the next `step`.
#[unsafe(no_mangle)]
pub extern "C" fn take_events() -> usize {
    with(|s| core::mem::take(&mut s.event_len))
}
#[unsafe(no_mangle)]
pub extern "C" fn game() -> *const u32 {
    with(|s| s.game.as_ptr())
}
/// The mode to play offline, `sim::mode::Mode`; unknown values change nothing. Starts over when it
/// changes; online it applies after the disconnect.
#[unsafe(no_mangle)]
pub extern "C" fn set_mode(mode: u32) {
    let Some(mode) = u8::try_from(mode).ok().and_then(Mode::from_u8) else {
        return;
    };
    with(|s| {
        let c = &mut s.client;
        if mode != c.mode {
            c.mode = mode;
            if !c.online {
                c.game = Match::new(mode);
            }
        }
    });
}
/// Three exits: x, y, z of the middle of each zone, on the floor.
#[unsafe(no_mangle)]
pub extern "C" fn exits() -> *const f32 {
    EXITS.as_ptr().cast()
}
#[unsafe(no_mangle)]
pub extern "C" fn rx() -> *mut u8 {
    with(|s| s.rx.as_mut_ptr())
}
/// Handles the packet of `len` bytes that the host copied to `rx()`.
#[unsafe(no_mangle)]
pub extern "C" fn receive(len: usize) {
    with(|s| {
        if let Some(packet) = s.rx.get(..len) {
            s.client.receive(packet);
        }
    });
}
/// Takes the player name from the first 16 bytes of `rx()`, UTF-8 and zero padded.
#[unsafe(no_mangle)]
pub extern "C" fn set_name() {
    with(|s| {
        let State { client, rx, .. } = s;
        client.name.copy_from_slice(&rx[..16]);
    });
}
/// MAX_CARS names of 16 bytes, UTF-8 and zero padded.
#[unsafe(no_mangle)]
pub extern "C" fn names() -> *const u8 {
    with(|s| s.client.names.as_ptr().cast())
}
/// Rises when `names()` changes.
#[unsafe(no_mangle)]
pub extern "C" fn names_revision() -> u32 {
    with(|s| s.client.names_revision)
}
#[unsafe(no_mangle)]
pub extern "C" fn tx() -> *const u8 {
    with(|s| s.tx.as_ptr())
}
/// Writes the next outgoing packet to `tx()` and returns its length, 0 when there is none.
#[unsafe(no_mangle)]
pub extern "C" fn transmit() -> usize {
    with(|s| {
        let State { client, tx, .. } = s;
        client.transmit(tx)
    })
}
/// Factor for the host's frame time.
#[unsafe(no_mangle)]
pub extern "C" fn time_scale() -> f32 {
    with(|s| s.client.time_scale())
}
#[unsafe(no_mangle)]
pub extern "C" fn disconnect() {
    with(|s| s.client.disconnect());
}
/// See `Client::set_opponents`; `skill` is `sim::bot::Skill`.
#[unsafe(no_mangle)]
pub extern "C" fn set_opponents(count: usize, skill: u32, seed: u32) {
    with(|s| {
        s.client
            .set_opponents(count, Skill::from_u8(skill.min(2) as u8), seed);
    });
}
/// Computer drivers in the match.
#[unsafe(no_mangle)]
pub extern "C" fn opponents() -> usize {
    with(|s| s.client.opponents())
}
/// 0 when the server did not reject us, else `sim::protocol::Reject` + 1.
#[unsafe(no_mangle)]
pub extern "C" fn rejected() -> u32 {
    with(|s| s.client.rejected.map_or(0, |r| r as u32 + 1))
}
/// For the test that server and browser compute the same bits. Touches no state.
#[unsafe(no_mangle)]
pub extern "C" fn soak_hash(ticks: u32) -> u32 {
    sim::world::soak_hash(ticks)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sim::{
        car::Car,
        glam::Vec3,
        protocol::{Packet, Snapshot, VERSION, encode},
    };

    #[test]
    fn telemetry_shows_the_pedals_of_other_cars() {
        let mut s = State::new();
        let receive = |s: &mut State, packet: Packet| {
            let mut buf = [0; MAX_PACKET];
            let n = encode(&packet, &mut buf);
            s.client.receive(&buf[..n]);
        };
        let mut cars = [Car::default(); MAX_CARS];
        cars[0] = Car::at(Vec3::ZERO, 0.0);
        cars[3] = Car::at(Vec3::X * 8.0, 0.0);
        let mut inputs = [Input::default(); MAX_CARS];
        inputs[3] = Input {
            brake: 255,
            buttons: BTN_HANDBRAKE,
            ..Input::default()
        };
        let (version, slot, tick) = (VERSION, 0, 100);
        receive(
            &mut s,
            Packet::Welcome {
                version,
                slot,
                tick,
            },
        );
        receive(&mut s, Packet::Pong { stamp: 0, tick });
        receive(
            &mut s,
            Packet::Snapshot(Snapshot {
                tick,
                input_tick: tick,
                game: Match::default(),
                cars,
                inputs,
            }),
        );
        s.step();
        s.view(1.0);
        let pedals = |slot: usize| s.telemetry[slot * TELEMETRY..][6..9].to_vec();
        assert_eq!(pedals(3), [0.0, 1.0, 1.0]);
        assert_eq!(pedals(0), [0.0, 0.0, 0.0]);
    }
}
