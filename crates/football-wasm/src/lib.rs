//! The browser module of Floodlight: `netplay::export!`, and the teams on their way in.
netplay::export!(football::World);

/// Where the page writes both teams, `2 * TEAM` floats, before it calls `take_teams`.
#[unsafe(no_mangle)]
pub extern "C" fn teams() -> *mut f32 {
    with(|s| s.client.level.inbox.as_mut_ptr())
}
/// Before `solo`: the next match has them. 0 if some number makes no sense.
#[unsafe(no_mangle)]
pub extern "C" fn take_teams() -> u32 {
    with(|s| u32::from(s.client.level.take_teams()))
}
/// See `World::command`.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, a: u32, b: u32) {
    with(|s| s.client.game.command(kind, a, b));
}
