use football::rules::Phase; use football::{World,count}; use football::brain::sight; use netplay::{Game,Input,MAX_SEATS,Turn};
fn main(){ let mut h=[0u32;8]; let mut rng=[0u32;8]; let mut shots=0; let mut n=0; let mut runs=0u64; let mut ticks=0u64; let mut cut=0u64; let mut lead=0f64;
 for seed in 1..=12u32{ let setup=World::level(); let mut w=World::new(seed,3); w.join(&setup,0); let mut team=9; let mut best=0f32; let mut near=99f32;
  for tick in 1.. { w.step(&setup,&Turn::new(tick,&[Input::default();MAX_SEATS])); if w.phase==Phase::FullTime{break;}
   let t=if w.minds.teams[0].has{0}else{1};
   if t!=team { if team<2 {n+=1; h[((best*20.0) as usize).min(7)]+=1; rng[((near/6.0) as usize).min(7)]+=1;} team=t; best=0.0; near=99.0; }
   if w.phase==Phase::Play { ticks+=1; runs+=w.minds.men.iter().enumerate().filter(|(i,m)|i/11==t&&m.task==football::brain::Task::Run).count() as u64;
     let s=w.attacks(t); let line=w.offside_line(t); lead+=(line as f64); if w.minds.men.iter().enumerate().any(|(i,_)| i/11==t && w.players[i].pos.x*s>line-1.0){cut+=1;}
     if let Some(o)=w.owner{ if o as usize/11==t { let p=sight::flat(w.ball.pos); best=best.max(sight::chance(&w,t,p)); near=near.min(sight::flat(sight::goal_of(&w,t)-p).length()); } } }
  } shots+=w.counts[0][count::SHOTS]+w.counts[1][count::SHOTS]; }
 println!("possessions {n}, shots {shots}, best chance by .05: {h:?}, nearest by 6 m {rng:?}; runs at once {:.2}, line {:.1}",runs as f32/ticks as f32,lead/ticks as f64);
}
