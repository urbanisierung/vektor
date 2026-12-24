// The end of the pictures' shader, see pictures.wgsl.
@fragment
fn fs_picture(in: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let color = shade(in, front);
  return vec4f(color.rgb, picture_alpha);
}
