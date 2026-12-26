//! The browser module of the formula game: `netplay::export!`, the road as the page builds it, and commands.
netplay::export!(formula::World);

/// Questions about the road that fit into one call.
pub const ASKED: usize = 4096;

thread_local! {
    static DESK: RefCell<Vec<f32>> = RefCell::new(vec![0.0; ASKED * 8]);
}

/// Called by the loader before it takes any address: everything large is here once, so that the memory does not grow later.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    with(|_| ());
    DESK.with_borrow(|_| ());
    drop(std::hint::black_box(vec![1_u8; 1 << 20]));
}

/// Questions and answers, `ASKED * 8` floats.
#[unsafe(no_mangle)]
pub extern "C" fn desk() -> *mut f32 {
    DESK.with_borrow_mut(|d| d.as_mut_ptr())
}
/// The node file ("TRK1", crates/racing/src/ribbon.rs) of a track.
#[unsafe(no_mangle)]
pub extern "C" fn track_file(track: usize) -> *const u8 {
    with(|s| {
        s.client
            .level
            .get(track)
            .map_or(core::ptr::null(), |t| t.file().as_ptr())
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn track_file_size(track: usize) -> usize {
    with(|s| s.client.level.get(track).map_or(0, |t| t.file().len()))
}
#[unsafe(no_mangle)]
pub extern "C" fn track_length(track: usize) -> f32 {
    with(|s| s.client.level.get(track).map_or(0.0, |t| t.road.length()))
}
/// The desk holds `n` pairs s, d. They are answered from its start: x, y, z of the road there, its normal, the
/// `Surface`, 0.
#[unsafe(no_mangle)]
pub extern "C" fn road(track: usize, n: usize) {
    with(|state| {
        let Some(track) = state.client.level.get(track) else {
            return;
        };
        DESK.with_borrow_mut(|desk| {
            // From the end: an answer is longer than a question.
            for i in (0..n.min(ASKED)).rev() {
                let (s, d) = (desk[i * 2], desk[i * 2 + 1]);
                let (p, spot) = track.road.at(s, d);
                let n = spot.normal;
                let answer = [p.x, p.y, p.z, n.x, n.y, n.z, spot.surface as u8 as f32, 0.0];
                desk[i * 8..i * 8 + 8].copy_from_slice(&answer);
            }
        });
    });
}
/// The desk holds `n` pairs s, 0. Answers in place: metres right of the centre where the ideal line runs, and its speed.
#[unsafe(no_mangle)]
pub extern "C" fn ideal(track: usize, n: usize) {
    with(|state| {
        let Some(track) = state.client.level.get(track) else {
            return;
        };
        DESK.with_borrow_mut(|desk| {
            for pair in desk.as_chunks_mut::<2>().0.iter_mut().take(n.min(ASKED)) {
                let (seg, t) = track.road.seek(pair[0]);
                let i = seg;
                let next = (i + 1) % track.line.d.len();
                pair[0] = track.line.at(seg, t).0;
                pair[1] = track.line.speed[i] + (track.line.speed[next] - track.line.speed[i]) * t;
            }
        });
    });
}
/// See `Command::from_raw`. Unknown ones do nothing.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, a: f32, b: f32, c: f32, d: f32) {
    if let Some(command) = formula::command::Command::from_raw(kind, [a, b, c, d]) {
        with(|s| s.client.game.command(&s.client.level, command));
    }
}
