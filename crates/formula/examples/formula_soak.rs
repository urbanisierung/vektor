//! Prints the hash of a race after so many ticks. packages/formula-wasm compares its own.

fn main() {
    let ticks = std::env::args().nth(1).and_then(|n| n.parse().ok());
    let hash = netplay::host::soak_hash::<formula::World>(ticks.unwrap_or(3600));
    println!("{hash}");
}
