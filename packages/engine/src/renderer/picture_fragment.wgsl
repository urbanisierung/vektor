// The end of the pictures' shader, see pictures.wgsl.
@fragment
fn fs_picture(in: Varying) -> @location(0) vec4f {
  let color = shade(in);
  return vec4f(color.rgb, picture_alpha);
}
