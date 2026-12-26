//! Prints the hash of a match after so many ticks. packages/football-wasm compares its own.

fn main() {
    let ticks = std::env::args().nth(1).and_then(|n| n.parse().ok());
    let hash = netplay::host::soak_hash::<football::World>(ticks.unwrap_or(3600));
    println!("{hash}");
}
