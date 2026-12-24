use football::rules::Phase; use football::World; use netplay::{Game,Input,MAX_SEATS,Turn};
fn main(){ let a:Vec<u32>=std::env::args().skip(1).map(|a|a.parse().unwrap()).collect(); let setup=World::level(); let mut w=World::new(a[0],6); w.join(&setup,0); let mut ol=99; let mut oo=None; let mut act=[football::body::Act::Move;22];
 for tick in 1..a[2]*60 { w.step(&setup,&Turn::new(tick,&[Input::default();MAX_SEATS])); if tick<a[1]*60||w.phase!=Phase::Play{for i in 0..22{act[i]=w.players[i].act;}continue;}
  let n=|i:usize|format!("{}{}",if i<11{"H"}else{"a"},i%11);
  for i in 0..22 { let p=&w.players[i]; if p.act!=act[i] { act[i]=p.act; use football::body::Act::*; if matches!(p.act,Pass|Loft|Shoot|Head|Tackle|Slide|Stumble|Fall|Dive|Catch|Trick) { let c=w.minds.men[i].choice; 
     println!("{:6.2} {} {:?} at {:.0},{:.0} pressed {:.1} meet in {} {:?} sure {:.2} kind {} first {}",tick as f32/60.0,n(i),p.act,p.pos.x,p.pos.z,p.pressed,p.meet.tick,c.make,c.dbg[0],c.dbg[1],c.dbg[3]); } } }
  if w.owner!=oo||w.last!=ol { oo=w.owner; ol=w.last; println!("{:6.2}    owner {} last {} ball {:.0},{:.0} v {:.0}",tick as f32/60.0,oo.map_or("-".into(),|o|n(o as usize)),n(ol as usize),w.ball.pos.x,w.ball.pos.z,w.ball.vel.length()); }
 }}
