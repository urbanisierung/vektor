//! Prints packages/heist-wasm/src/museum.ts: what the client needs of the building besides its solids.

use heist::level::{
    ANY, Bounds, CHIMNEY, DOORS, HATCH, LASERS, Mount, PANE_COUNT, PORTALS, ROOMS, ROVERS,
    SKYLIGHT, TERMINALS, TURRETS, VENTS, spawn,
};
use netplay::glam::Vec3;

fn xyz(v: Vec3) -> String {
    // shortest decimal that is right to a tenth of a millimetre
    let [x, y, z] = v.to_array().map(|f| (f64::from(f) * 1e4).round() / 1e4);
    format!("[{x}, {y}, {z}]")
}
fn bounds(b: &Bounds) -> String {
    format!("min: {}, max: {}", xyz(b.min), xyz(b.max))
}
fn mount(m: Mount) -> String {
    let yaw = f64::from(m.yaw) * std::f64::consts::TAU / 65536.0;
    format!(
        "{{ pos: {}, yaw: {} }}",
        xyz(m.pos),
        (yaw * 1e4).round() / 1e4
    )
}
fn list(name: &str, doc: &str, ty: &str, rows: impl Iterator<Item = String>) {
    println!("\n/** {doc} */\nexport const {name}: readonly {ty}[] = [");
    rows.for_each(|row| println!("  {row},"));
    println!("];");
}

fn main() {
    println!(
        "// Generated: cargo run -p heist --example museum > packages/heist-wasm/src/museum.ts"
    );
    println!("// Then `vp fmt` in packages/heist-wasm. A test compares the two.\n");
    println!("type Xyz = readonly [number, number, number];");
    println!("export interface Bounds {{ min: Xyz; max: Xyz }}");
    println!(
        "export interface MuseumPortal extends Bounds {{ rooms: readonly [number, number]; door: number | null }}"
    );
    println!("/** Yaw in radians: 0 looks along -z, positive turns left. */");
    println!("export interface Mount {{ pos: Xyz; yaw: number }}");
    println!("\n/** `room` of a solid that is seen from more than one room: always draw it. */");
    println!("export const ANY_ROOM = {ANY};");
    println!(
        "/** Rooms from this one on are air vents; the last one is the shaft above the roof. */"
    );
    println!("export const FIRST_VENT = {VENTS};\nexport const SHAFT = {CHIMNEY};");
    println!(
        "/** The solids start with the doors, then come the panes and cases: bit n of `Match.panes` is solid FIRST_PANE + n. */"
    );
    println!(
        "export const FIRST_PANE = {};\nexport const PANE_COUNT = {PANE_COUNT};",
        DOORS.len()
    );
    println!("/** The door on the roof that opens when enough terminals are decrypted. */");
    println!("export const HATCH = {HATCH};");
    println!(
        "export const SKYLIGHT: Bounds = {{ {} }};",
        bounds(&SKYLIGHT)
    );
    let names = [
        "atrium",
        "west",
        "east",
        "server",
        "vault",
        "corridor",
        "upperWest",
        "upperEast",
        "upperNorthWest",
        "upperNorthEast",
        "mezzanine",
    ];
    println!("export const Room = {{");
    names
        .iter()
        .enumerate()
        .for_each(|(i, n)| println!("  {n}: {i},"));
    println!("}} as const;");
    list(
        "rooms",
        "For `Engine.setRooms`; the index is `room` of a solid.",
        "Bounds",
        ROOMS.iter().map(|r| format!("{{ {} }}", bounds(r))),
    );
    list(
        "portals",
        "For `Engine.setRooms`. `door` is the door that closes it, null for glass and vents.",
        "MuseumPortal",
        PORTALS.iter().map(|p| {
            let door = p.door.map_or("null".into(), |d| d.to_string());
            format!(
                "{{ rooms: [{}, {}], door: {door}, {} }}",
                p.rooms[0],
                p.rooms[1],
                bounds(&p.bounds)
            )
        }),
    );
    list(
        "doors",
        "Closed leaves; two bits each in `Match.doors`.",
        "Bounds",
        DOORS.iter().map(|d| format!("{{ {} }}", bounds(d))),
    );
    list(
        "lasers",
        "Laser grids as thin boxes; bit n of `Match.lasers`.",
        "Bounds",
        LASERS.iter().map(|d| format!("{{ {} }}", bounds(d))),
    );
    list(
        "turrets",
        "Where the turrets hang and look at rest; they turn 160 degrees to each side.",
        "Mount",
        TURRETS.into_iter().map(mount),
    );
    list(
        "rovers",
        "Where the rovers wait.",
        "Mount",
        ROVERS.into_iter().map(mount),
    );
    list(
        "terminals",
        "Centres of the terminals, on their stands.",
        "Xyz",
        TERMINALS.into_iter().map(xyz),
    );
    list(
        "starts",
        "Where the drones start.",
        "Mount",
        (0..4).map(|s| mount(spawn(s))),
    );
}
