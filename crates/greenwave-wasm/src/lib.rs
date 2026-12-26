//! The browser module of Green Wave: `netplay::export!` and commands.
netplay::export!(greenwave::World);

/// Called by the loader before it takes any address: everything large is here once, so that the memory does not grow later.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    with(|_| ());
    drop(std::hint::black_box(vec![1_u8; 1 << 20]));
}
/// See `Command::from_raw`. Unknown ones do nothing.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, a: f32, b: f32) {
    if let Some(command) = greenwave::command::Command::from_raw(kind, [a, b]) {
        with(|s| s.client.game.command(&s.client.level, command));
    }
}
