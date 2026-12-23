//! Prints the hash of a match of bots after so many ticks. packages/heist-wasm compares its own.

fn main() {
    let ticks = std::env::args().nth(1).and_then(|n| n.parse().ok());
    let hash = netplay::host::soak_hash::<heist::Heist>(ticks.unwrap_or(3600));
    println!("{hash}");
}
