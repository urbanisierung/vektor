//! The browser module of Green Wave: `netplay::export!` and commands.
netplay::export!(greenwave::World);

/// Called by the loader before it takes any address: everything large is here once, so that the memory does not grow later.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    with(|_| ());
    drop(std::hint::black_box(vec![1_u8; 1 << 20]));
}
/// Which city, see `Course::of`: before `solo`, and never within a race.
#[unsafe(no_mangle)]
pub extern "C" fn city(i: usize) {
    with(|s| s.client.level = greenwave::course::Course::of(i));
}
/// See `Command::from_raw`. Unknown ones do nothing.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, a: f32, b: f32) {
    if let Some(command) = greenwave::command::Command::from_raw(kind, [a, b]) {
        with(|s| s.client.game.command(&s.client.level, command));
    }
}
/// Ticks after the start at which the first green reaches junction `i`: with it the page shows all lights, not only the near ones.
#[unsafe(no_mangle)]
pub extern "C" fn late(i: usize) -> u32 {
    with(|s| s.client.level.junctions.get(i).map_or(0, |j| j.late))
}
