//! What the browser sees of a game, and the exports of its Wasm module.

use crate::{Game, Input, MAX_SEATS, client::Client, wire::MAX_PACKET};
use glam::Vec3;
use solid::{Solid, glam};

/// The states to draw one frame from.
pub struct View<'a, G> {
    pub(crate) own: [&'a G; 2],
    pub(crate) own_alpha: f32,
    pub(crate) others: [&'a G; 2],
    pub(crate) others_alpha: f32,
    /// Our seat.
    pub seat: usize,
    /// Add it to our seat's position.
    pub offset: Vec3,
    pub online: bool,
}

impl<'a, G> View<'a, G> {
    /// Draw `seat` between these two states, `alpha` of the way. Above 1 (at most 2) goes on beyond the
    /// second one, which bridges a lost snapshot. Do not blend a respawn: cut when the two are far apart.
    pub fn of(&self, seat: usize) -> (&'a G, &'a G, f32) {
        if seat == self.seat {
            (self.own[0], self.own[1], self.own_alpha)
        } else {
            self.world()
        }
    }
    /// The shared world (doors, rovers, turrets) and everybody else.
    pub fn world(&self) -> (&'a G, &'a G, f32) {
        (self.others[0], self.others[1], self.others_alpha)
    }
    /// The newest known state, for scores and clocks.
    pub fn newest(&self) -> &'a G {
        self.own[1]
    }
}

/// How a game shows itself to TypeScript. The offsets into `floats` and `words` are the game's own
/// contract with its client; raise ABI with every change to them.
pub trait Host: Game {
    const ABI: u32;
    /// Length of `floats`: poses and other continuous values, refreshed each frame.
    const FLOATS: usize;
    /// Length of `words`: phase, scores, flags, refreshed each frame.
    const WORDS: usize;
    /// The level, drawn as it collides. Its order is the index that `Level` queries return.
    fn solids(level: &Self::Level) -> &[Solid];
    fn draw(
        view: &View<'_, Self>,
        level: &Self::Level,
        inputs: Input,
        floats: &mut [f32],
        words: &mut [u32],
    );
}

/// Version of the exports below; packages/netplay checks it.
pub const HOST_ABI: u32 = 1;
/// center xyz, half xyz, rotation xyzw, kind, room
pub const SOLID_FLOATS: usize = 12;
/// kind, seat, position xyz, direction xyz, strength
pub const CUE_FLOATS: usize = 9;

/// Head of `layout()`: host ABI, game ABI, seats, floats, words, solids, longest packet.
pub fn layout<G: Host>(level: &G::Level) -> [u32; 7] {
    [
        HOST_ABI,
        G::ABI,
        G::SEATS as u32,
        G::FLOATS as u32,
        G::WORDS as u32,
        G::solids(level).len() as u32,
        MAX_PACKET as u32,
    ]
}

pub fn solid_floats(s: &Solid) -> [f32; SOLID_FLOATS] {
    let ([a, b, c], [d, e, f]) = (s.center.to_array(), s.half.to_array());
    let [x, y, z, w] = s.rot.to_array();
    let (kind, room) = (f32::from(s.kind), f32::from(s.room));
    [a, b, c, d, e, f, x, y, z, w, kind, room]
}

pub fn cue_floats(c: &crate::Cue) -> [f32; CUE_FLOATS] {
    let ([a, b, d], [x, y, z]) = (c.pos.to_array(), c.dir.to_array());
    [c.kind as f32, c.seat as f32, a, b, d, x, y, z, c.strength]
}

/// Bits of a client's flags: online, server refused for its version, server full.
pub fn status<G: Game>(client: &Client<G>) -> u32 {
    u32::from(client.online) | client.rejected.map_or(0, |r| 2 << r as u32)
}

/// Runs `ticks` of a full match of bots and hashes the state: a game's test that server and
/// browser compute the same bits. The state is hashed as it is written.
pub fn soak_hash<G: Game>(ticks: u32) -> u32 {
    let level = G::level();
    let mut game = G::new(9, 0);
    (0..G::SEATS).for_each(|seat| game.join(&level, seat));
    let mut bots = G::Bots::default();
    let mut hash = 0x811c_9dc5_u32;
    for tick in 1..=ticks {
        let mut inputs = [Input::default(); MAX_SEATS];
        for (seat, input) in inputs.iter_mut().enumerate().take(G::SEATS) {
            *input = game.drive(&level, &mut bots, seat, 1);
        }
        game.step(&level, &crate::Turn::new(tick, &inputs));
        if tick % 60 == 0 || tick == ticks {
            let mut buf = [0; MAX_PACKET];
            let mut w = crate::Writer::new(&mut buf);
            game.write(None, &mut w);
            let n = w.finish().unwrap_or(0);
            for byte in &buf[..n] {
                hash = (hash ^ u32::from(*byte)).wrapping_mul(0x0100_0193);
            }
        }
    }
    hash
}

/// The C exports of a game's Wasm module: `netplay::export!(tag::Tag);` in a cdylib crate. Numbers
/// and pointers only, so there is no glue. `packages/netplay` is the other side.
#[macro_export]
macro_rules! export {
    ($game:ty) => {
        use core::cell::RefCell;
        use $crate::host::{CUE_FLOATS, Host, SOLID_FLOATS};

        struct State {
            client: $crate::Client<$game>,
            layout: [u32; 7],
            input: $crate::Input,
            solids: Vec<f32>,
            floats: Vec<f32>,
            words: Vec<u32>,
            cues: Vec<f32>,
            rx: [u8; $crate::wire::MAX_PACKET],
            tx: [u8; $crate::wire::MAX_PACKET],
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
                let client = $crate::Client::<$game>::new();
                let solids = <$game as Host>::solids(&client.level).iter();
                Self {
                    layout: $crate::host::layout::<$game>(&client.level),
                    solids: solids.flat_map($crate::host::solid_floats).collect(),
                    client,
                    input: Default::default(),
                    floats: vec![0.0; <$game as Host>::FLOATS],
                    words: vec![0; <$game as Host>::WORDS],
                    cues: vec![0.0; $crate::MAX_CUES * CUE_FLOATS],
                    rx: [0; $crate::wire::MAX_PACKET],
                    tx: [0; $crate::wire::MAX_PACKET],
                }
            }
        }

        #[unsafe(no_mangle)]
        pub extern "C" fn layout() -> *const u32 {
            with(|s| s.layout.as_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn solids() -> *const f32 {
            with(|s| s.solids.as_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn floats() -> *const f32 {
            with(|s| s.floats.as_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn words() -> *const u32 {
            with(|s| s.words.as_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn cues() -> *const f32 {
            with(|s| s.cues.as_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn rx() -> *mut u8 {
            with(|s| s.rx.as_mut_ptr())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn tx() -> *const u8 {
            with(|s| s.tx.as_ptr())
        }
        /// MAX_SEATS names of 16 bytes, UTF-8 and zero padded.
        #[unsafe(no_mangle)]
        pub extern "C" fn names() -> *const u8 {
            with(|s| s.client.names.as_ptr().cast())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn names_revision() -> u32 {
            with(|s| s.client.names_revision)
        }
        /// The controls for the following steps, as `Input::to_words`.
        #[unsafe(no_mangle)]
        pub extern "C" fn set_input(a: u32, b: u32) {
            with(|s| s.input = $crate::Input::from_words(a, b));
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn step() {
            with(|s| s.client.step(s.input));
        }
        /// Refreshes `floats` and `words`.
        #[unsafe(no_mangle)]
        pub extern "C" fn view(alpha: f32) {
            with(|s| {
                let view = s.client.view(alpha);
                <$game as Host>::draw(&view, &s.client.level, s.input, &mut s.floats, &mut s.words);
            });
        }
        /// Moves the new cues to `cues()` and returns how many there are.
        #[unsafe(no_mangle)]
        pub extern "C" fn take_cues() -> usize {
            with(|s| {
                let State { client, cues, .. } = s;
                let new = client.cues();
                for (out, cue) in cues.chunks_exact_mut(CUE_FLOATS).zip(new) {
                    out.copy_from_slice(&$crate::host::cue_floats(cue));
                }
                let n = new.len();
                client.clear_cues();
                n
            })
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn seat() -> usize {
            with(|s| s.client.seat)
        }
        /// See `host::status`.
        #[unsafe(no_mangle)]
        pub extern "C" fn status() -> u32 {
            with(|s| $crate::host::status(&s.client))
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn time_scale() -> f32 {
            with(|s| s.client.time_scale())
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn solo(bots: usize, skill: u32, seed: u32, options: u32) {
            with(|s| s.client.solo(bots, skill, seed, options));
        }
        /// Takes the player name from the first 16 bytes of `rx()`.
        #[unsafe(no_mangle)]
        pub extern "C" fn set_name() {
            with(|s| s.client.name.copy_from_slice(&s.rx[..16]));
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn receive(len: usize) {
            with(|s| {
                if let Some(packet) = s.rx.get(..len) {
                    s.client.receive(packet);
                }
            });
        }
        /// Writes the next packet to `tx()` and returns its length, 0 when there is none.
        #[unsafe(no_mangle)]
        pub extern "C" fn transmit() -> usize {
            with(|s| {
                let State { client, tx, .. } = s;
                client.transmit(tx)
            })
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn disconnect() {
            with(|s| s.client.disconnect());
        }
        #[unsafe(no_mangle)]
        pub extern "C" fn soak_hash(ticks: u32) -> u32 {
            $crate::host::soak_hash::<$game>(ticks)
        }
    };
}
