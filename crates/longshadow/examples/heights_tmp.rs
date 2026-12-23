use longshadow::land::Land;
fn main() {
    let a: Vec<f32> = std::env::args()
        .skip(1)
        .map(|v| v.parse().unwrap())
        .collect();
    let l = Land::new();
    print!("      ");
    let (mut x);
    x = a[0];
    while x <= a[1] {
        print!("{:6.0}", x);
        x += a[4];
    }
    println!();
    let mut z = a[2];
    while z <= a[3] {
        print!("{:6.0}", z);
        x = a[0];
        while x <= a[1] {
            let w = if l.water(x, z).is_some() { "~" } else { " " };
            print!("{:5.1}{}", l.height(x, z), w);
            x += a[4];
        }
        println!();
        z += a[4];
    }
}
