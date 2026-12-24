use football::rules::Phase; use football::World; use netplay::{Game,Input,MAX_SEATS,Turn};
fn main(){ let a:Vec<u32>=std::env::args().skip(1).map(|a|a.parse().unwrap()).collect(); let setup=World::level(); let mut w=World::new(a[0],6); w.join(&setup,0);
 for tick in 1..a[2]*60 { w.step(&setup,&Turn::new(tick,&[Input::default();MAX_SEATS])); if tick<a[1]*60||w.phase!=Phase::Play||tick%12!=0{continue;}
  if let Some(o)=w.owner{let i=o as usize; let p=&w.players[i]; let c=w.minds.men[i].choice; let r=w.nearest(1-i/11,p.pos); println!("{:.1} {i} side {} act {:?} p {:.1},{:.1} v {:.1},{:.1} go {:.1},{:.1} sp {} ball {:.1},{:.1} rival {:.1} {:?} had {}",tick as f32/60.0,w.attacks(i/11),p.act,p.pos.x,p.pos.z,p.vel.x,p.vel.z,c.go.x,c.go.z,c.sprint,w.ball.pos.x-p.pos.x,w.ball.pos.z-p.pos.z,(w.players[r].pos-p.pos).length(),c.make,w.minds.men[i].had);}
 }}
