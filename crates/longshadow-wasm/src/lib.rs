//! The browser module of Longshadow: `netplay::export!`, and what an open world needs besides.
netplay::export!(longshadow::World);

use longshadow::Command;
use netplay::{Game, Reader, Writer, glam::Vec3, wire::MAX_STATE};

thread_local! {
    static TABLE: RefCell<[u32; 12]> = const { RefCell::new([0; 12]) };
    static PARTS: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
    static PLANTS: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
    static HELD: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
    static STREAMS: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
}

/// Called by the loader before it takes any address, because this may grow the memory.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    fill();
}

/// Addresses and sizes of what never changes, `LAND` in packages/longshadow-wasm: samples a side, metres between them
/// in millimetres, heights, cover, plants, their number, held things, their number,
/// points of the streams, their number, parts, their number.
#[unsafe(no_mangle)]
pub extern "C" fn valley() -> *const u32 {
    TABLE.with_borrow(|t| t.as_ptr())
}

fn fill() {
    with(|s| {
        let valley = &s.client.level;
        PLANTS.with_borrow_mut(|out| {
            *out = valley
                .plants
                .list
                .iter()
                .flat_map(|p| {
                    [
                        p.kind as u8 as f32,
                        p.pos.x,
                        p.pos.y,
                        p.pos.z,
                        p.yaw,
                        p.scale,
                    ]
                })
                .collect();
        });
        HELD.with_borrow_mut(|out| {
            *out = valley
                .held
                .iter()
                .flat_map(|h| {
                    [
                        h.kind as u8 as f32,
                        h.at.x,
                        h.at.y,
                        h.at.z,
                        h.yaw,
                        h.size.x,
                        h.size.y,
                        h.size.z,
                        h.look.into(),
                    ]
                })
                .collect();
        });
        STREAMS.with_borrow_mut(|out| {
            // The lake has its own water.
            let mut first = true;
            for (b, part) in valley.land.banks.iter().zip(&valley.streams.of) {
                if *part == longshadow::land::line::NONE {
                    first = true;
                    continue;
                }
                let begins = u8::from(first || b.first).into();
                out.extend([
                    b.at.x,
                    b.at.y,
                    b.level,
                    b.half,
                    b.depth,
                    begins,
                    f32::from(*part),
                ]);
                first = false;
            }
        });
        PARTS.with_borrow_mut(|out| {
            *out = valley
                .parts
                .iter()
                .flat_map(|p| {
                    let (at, size) = (p.at, p.size);
                    [
                        p.kind.into(),
                        p.place.into(),
                        at.x,
                        at.y,
                        at.z,
                        p.yaw,
                        size.x,
                        size.y,
                        size.z,
                        p.style as f32,
                    ]
                })
                .collect();
        });
        TABLE.with_borrow_mut(|t| {
            t[0] = longshadow::land::SIDE as u32;
            t[1] = (longshadow::land::SPACING * 1000.0) as u32;
            t[2] = valley.land.heights.as_ptr() as u32;
            t[3] = valley.land.cover.as_ptr() as u32;
            t[4] = PLANTS.with_borrow(|p| p.as_ptr() as u32);
            t[5] = valley.plants.list.len() as u32;
            t[6] = HELD.with_borrow(|h| h.as_ptr() as u32);
            t[7] = valley.held.len() as u32;
            t[8] = STREAMS.with_borrow(|s| s.as_ptr() as u32);
            t[9] = STREAMS.with_borrow(|s| s.len() as u32 / 7);
            t[10] = PARTS.with_borrow(|p| p.as_ptr() as u32);
            t[11] = valley.parts.len() as u32;
        })
    })
}

/// See `Command::from_raw`. Unknown ones do nothing.
#[unsafe(no_mangle)]
pub extern "C" fn command(kind: u32, value: u32) {
    if let Some(command) = Command::from_raw(kind, value) {
        with(|s| s.client.game.command(&s.client.level, command));
    }
}

/// How far a ray gets, for cameras and pictures.
#[unsafe(no_mangle)]
#[allow(clippy::too_many_arguments)]
pub extern "C" fn ray(x: f32, y: f32, z: f32, dx: f32, dy: f32, dz: f32, max: f32) -> f32 {
    with(|s| {
        let (from, dir) = (Vec3::new(x, y, z), Vec3::new(dx, dy, dz));
        s.client.level.ray(Some(&s.client.game), from, dir, max)
    })
}

/// Whether the sun reaches a point now, by the rule of the game, also where it does not count (`map::quarter`).
/// For tests of the picture.
#[unsafe(no_mangle)]
pub extern "C" fn sunlit(x: f32, y: f32, z: f32) -> u32 {
    with(|s| {
        let (valley, light) = (&s.client.level, s.client.game.light);
        let mut sun = longshadow::light::Lights::default();
        sun.struck = true;
        u32::from(light.lit(valley, Vec3::new(x, y, z), &sun))
    })
}

/// Writes the save to `tx()` and returns its length.
#[unsafe(no_mangle)]
pub extern "C" fn save() -> usize {
    with(|s| {
        let mut w = Writer::new(&mut s.tx[..MAX_STATE]);
        s.client.game.write(None, &mut w);
        w.finish().unwrap_or(0)
    })
}

/// Takes a save from `rx()`. 0: it is broken or from another version, and nothing changed.
#[unsafe(no_mangle)]
pub extern "C" fn restore(len: usize) -> u32 {
    with(|s| {
        let read =
            s.rx.get(..len)
                .and_then(|b| longshadow::World::read(None, &mut Reader(b)));
        let Some(world) = read else { return 0 };
        s.client.game = world;
        1
    })
}

/// What a plain fighter would press now against warden `i`, as the two words of `set_input`, the first one low. For the
/// script that plays the whole game; the page never asks.
#[unsafe(no_mangle)]
pub extern "C" fn fight(i: u32, tick: u32) -> u64 {
    with(|s| {
        let (valley, world) = (&s.client.level, &s.client.game);
        let i = (i as usize).min(longshadow::foes::MAX_FOES - 1);
        let input = longshadow::foes::bot::fight(world, valley, i, 1.0, tick);
        let low = u32::from(input.x as u8)
            | u32::from(input.y as u8) << 8
            | u32::from(input.buttons) << 16;
        u64::from(low) | u64::from(input.yaw) << 32
    })
}
