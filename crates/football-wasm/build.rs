//! A new match builds `World` by value several times over, more than Wasm's default stack of 1 MiB holds:
//! the page then dies as it starts. `packages/football-wasm/src/index.test.ts` catches it.
fn main() {
    println!("cargo:rustc-link-arg=-zstack-size=2097152");
}
