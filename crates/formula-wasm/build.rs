//! A new session builds `World` by value several times over, more than Wasm's default stack of 1 MiB holds:
//! the module would stop with "memory access out of bounds".
fn main() {
    println!("cargo:rustc-link-arg=-zstack-size=2097152");
}
