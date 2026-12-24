//! The browser module of Wayleave. The page writes into `inbox` and reads what `out` points to; both move, so it asks for the
//! addresses after every call.
use std::cell::RefCell;
use wayleave::draw::{self, STATS};
use wayleave::{City, Command, DAY};

struct Host {
    city: City,
    stats: [f32; STATS],
    inbox: Vec<u32>,
    out: Vec<u32>,
}
thread_local! {
    static HOST: RefCell<Option<Host>> = const { RefCell::new(None) };
}
/// Empty land in April, as free play begins.
fn spring(map: u32) -> City {
    let mut city = City::new(map);
    city.state.tick = 90 * DAY;
    city
}
fn with<T>(f: impl FnOnce(&mut Host) -> T) -> T {
    HOST.with_borrow_mut(|host| {
        f(host.get_or_insert_with(|| Host {
            city: spring(1),
            stats: [0.0; STATS],
            inbox: Vec::new(),
            out: Vec::new(),
        }))
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn abi() -> u32 {
    draw::ABI
}
/// A new city on a map.
#[unsafe(no_mangle)]
pub extern "C" fn found(map: u32) {
    with(|h| h.city.become_other(spring(map)));
}
#[unsafe(no_mangle)]
pub extern "C" fn step() {
    with(|h| h.city.step());
}
/// The numbers of `draw::stats`, up to date.
#[unsafe(no_mangle)]
pub extern "C" fn stats() -> *const f32 {
    with(|h| {
        draw::stats(&h.city, &mut h.stats);
        h.stats.as_ptr()
    })
}
/// Room for `words` words from the page.
#[unsafe(no_mangle)]
pub extern "C" fn inbox(words: usize) -> *mut u32 {
    with(|h| {
        h.inbox.clear();
        h.inbox.resize(words, 0);
        h.inbox.as_mut_ptr()
    })
}
/// Does what the inbox says: 0, or a `Fault`.
#[unsafe(no_mangle)]
pub extern "C" fn act() -> u32 {
    with(|h| match Command::from_words(&h.inbox) {
        Some(command) => h.city.act(&command).err().map_or(0, |fault| fault as u32),
        None => wayleave::Fault::Unknown as u32,
    })
}
/// The same without doing it, see `draw::preview`.
#[unsafe(no_mangle)]
pub extern "C" fn preview() -> u32 {
    with(|h| match Command::from_words(&h.inbox) {
        Some(command) => draw::preview(&h.city, &command, &mut h.out),
        None => wayleave::Fault::Unknown as u32,
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn query(kind: u32, a: u32) {
    with(|h| draw::query(&h.city, kind, a, &mut h.out));
}
#[unsafe(no_mangle)]
pub extern "C" fn out() -> *const u32 {
    with(|h| h.out.as_ptr())
}
/// In words.
#[unsafe(no_mangle)]
pub extern "C" fn out_len() -> usize {
    with(|h| h.out.len())
}
#[unsafe(no_mangle)]
pub extern "C" fn heights() -> *const f32 {
    with(|h| h.city.land.heights.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn cover() -> *const u8 {
    with(|h| h.city.land.cover.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn versions() -> *const u32 {
    with(|h| h.city.versions.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn height(x: f32, z: f32) -> f32 {
    with(|h| h.city.land.height(x, z))
}
/// Leaves the city in `out`: its bytes, then padding; returns how many bytes.
#[unsafe(no_mangle)]
pub extern "C" fn save() -> usize {
    with(|h| {
        let bytes = h.city.save();
        h.out = bytes
            .chunks(4)
            .map(|c| c.iter().rev().fold(0, |word, &b| word << 8 | u32::from(b)))
            .collect();
        bytes.len()
    })
}
/// The other way, from the inbox: 1 when it was a city.
#[unsafe(no_mangle)]
pub extern "C" fn load(bytes: usize) -> u32 {
    with(|h| {
        let all: Vec<u8> = h
            .inbox
            .iter()
            .flat_map(|w| w.to_le_bytes())
            .take(bytes)
            .collect();
        City::load(&all)
            .map(|city| h.city.become_other(city))
            .is_some()
            .into()
    })
}
/// For the test that browser and tests compute the same bits.
#[unsafe(no_mangle)]
pub extern "C" fn hash() -> u32 {
    with(|h| h.city.hash())
}
