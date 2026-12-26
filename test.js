process.env.DATA='/tmp/t.json';const g=require('./server'),assert=require('assert');
for(const n of [3,4,6,12])for(let k=0;k<50;k++){const[r,h]=g.newRoom('a');for(let i=1;i<n;i++)r.players.push(g.player('p'+i));
 g.command(r,h,{cmd:'start'});let s=0;
 while(r.phase!=='over'){assert(++s<20000);
  if(r.phase==='round')g.command(r,h,{cmd:'next'});
  else{const a=r.players.find(p=>p.id===(r.choose?r.choose.p:r.players[r.turn].id));
   g.command(r,a,{move:r.move,...(r.choose?{cmd:'target',target:r.choose.targets[s%r.choose.targets.length]}:{cmd:a.cards.length<4?'hit':'stay'})})}
  const held=r.tasks.reduce((t,x)=>t+(x.held?.length||0)+(x.c?1:0),0)+(r.choose?1:0);
  assert.strictEqual(r.deck.length+r.discard.length+held+r.players.reduce((t,p)=>t+p.cards.length,0),94)}}
console.log('OK: 200 full games, 94 cards conserved')
for(let k=0;k<200;k++){const[r,h]=g.newRoom('a');for(let i=1;i<6;i++)r.players.push(g.player('p'+i));
 g.command(r,h,{cmd:'timer',sec:30});g.command(r,h,{cmd:'start'});
 for(let s=0;s<60&&r.phase==='play';s++){const a=r.players.find(p=>p.id===(r.choose?r.choose.p:r.players[r.turn].id));
  if(a!==h&&s%3===0){r.since=0;g.command(r,h,{cmd:'remove',target:a.id})}
  else g.command(r,a,{move:r.move,...(r.choose?{cmd:'target',target:r.choose.targets[0]}:{cmd:'hit'})})}}
console.log('OK: removal')
for(let k=0;k<300;k++){const[r,h]=g.newRoom('a');for(let i=1;i<6;i++)r.players.push(g.player('p'+i));
 g.command(r,h,{cmd:'start'});
 for(let s=0;s<80&&r.phase==='play';s++){const id=()=>r.choose?r.choose.p:r.players[r.turn].id,a=r.players.find(p=>p.id===id());
  if(s%4===3&&r.players.length>2){const t=r.players[1+k%(r.players.length-1)],before=id();g.command(r,h,{cmd:'remove',target:t.id});
   if(before!==t.id&&r.phase==='play')assert.strictEqual(id(),before)}
  else g.command(r,a,{move:r.move,...(r.choose?{cmd:'target',target:r.choose.targets[0]}:{cmd:'hit'})})}}
console.log('OK: removal keeps turn')
{const[r,h]=g.newRoom('a');const b=g.player('b'),c=g.player('c');r.players.push(b,c);g.command(r,h,{cmd:'start'});
 g.command(r,h,{cmd:'leave'});assert(r.host!==h.id&&r.players.length===2);
 r.phase='over';const x=r.players.find(p=>p.id===r.host);g.command(r,x,{cmd:'next'});
 assert(r.phase==='lobby'&&!r.discard.length&&r.players.every(p=>!p.total&&!p.cards.length));console.log('OK: leave + new game')}
