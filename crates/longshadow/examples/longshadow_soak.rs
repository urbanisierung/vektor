//! Prints the hash of a walk after so many ticks. packages/longshadow-wasm compares its own.

fn main() {
    let ticks = std::env::args().nth(1).and_then(|n| n.parse().ok());
    let hash = netplay::host::soak_hash::<longshadow::World>(ticks.unwrap_or(3600));
    println!("{hash}");
}
