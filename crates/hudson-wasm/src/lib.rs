//! The browser module of Hudson: `netplay::export!`, and the city's files on their way in.
netplay::export!(hudson::World);

/// Called by the loader before it takes any address: what tiles need while they are read is here once, so that
/// the memory does not grow later and detach the page's views.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    with(|_| ());
    drop(std::hint::black_box(vec![1_u8; 1 << 20]));
}

/// Where the page writes an unpacked file before it calls `take_land`, `take_tile` or `take_landmarks`.
#[unsafe(no_mangle)]
pub extern "C" fn inbox() -> *mut u8 {
    with(|s| s.client.level.inbox.as_mut_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn inbox_size() -> usize {
    hudson::city::INBOX
}
/// `land.bin` from the inbox, and of which `Place`.
#[unsafe(no_mangle)]
pub extern "C" fn take_land(len: usize, place: u32) -> u32 {
    let place = hudson::place::Place::from_raw(place);
    with(|s| u32::from(s.client.level.take_land(len, place)))
}
#[unsafe(no_mangle)]
pub extern "C" fn take_tile(column: i32, row: i32, len: usize) -> u32 {
    with(|s| u32::from(s.client.level.take_tile(column, row, len)))
}
/// `landmarks.bin` from the inbox.
#[unsafe(no_mangle)]
pub extern "C" fn take_landmarks(len: usize) -> u32 {
    with(|s| u32::from(s.client.level.take_landmarks(len)))
}
/// Height of the ground, and of the roof over it where its tile is here, metres above the sea.
#[unsafe(no_mangle)]
pub extern "C" fn ground(x: f32, z: f32) -> f32 {
    with(|s| s.client.level.ground(x, z))
}
#[unsafe(no_mangle)]
pub extern "C" fn top(x: f32, z: f32) -> f32 {
    with(|s| {
        let city = &s.client.level;
        city.roof(x, z).unwrap_or(f32::MIN).max(city.ground(x, z))
    })
}
/// What covers the ground, as `AREA` in packages/newyork/tool/build.py.
#[unsafe(no_mangle)]
pub extern "C" fn cover(x: f32, z: f32) -> u32 {
    with(|s| u32::from(s.client.level.cover_at(x, z)))
}
/// Where a task of `TASKS` lands: x, y, z, radius, heading in degrees (-1: any); then where it begins: x, y, z, heading. Any place's,
/// also without its land. NaN if it does not end with a landing.
#[unsafe(no_mangle)]
pub extern "C" fn site(index: usize, field: usize) -> f32 {
    hudson::tasks::site(index).map_or(f32::NAN, |s| s.get(field).copied().unwrap_or(f32::NAN))
}
/// See `Command::from_raw`. Unknown ones do nothing.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, a: f32, b: f32, c: f32, d: f32) {
    if let Some(command) = hudson::command::Command::from_raw(kind, [a, b, c, d]) {
        with(|s| s.client.game.command(&s.client.level, command));
    }
}
