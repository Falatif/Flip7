const http=require('http'),fs=require('fs'),{randomInt,randomUUID}=require('crypto');
const FILE=process.env.DATA||'rooms.json';
let rooms={};try{rooms=JSON.parse(fs.readFileSync(FILE))}catch{}
const streams=new Map();
const fail=m=>{throw Error(m)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
function deck(){const d=[0];for(let n=1;n<=12;n++)for(let i=0;i<n;i++)d.push(n);
 d.push('+2','+4','+6','+8','+10','x2');for(const c of 'FTS')d.push(c,c,c);return shuffle(d)}
const player=name=>({id:randomUUID().slice(0,8),token:randomUUID(),name:String(name||'').trim().slice(0,16)||fail('اكتب اسمك'),total:0,online:false,cards:[],status:'active'});
const get=(r,id)=>r.players.find(p=>p.id===id);
const active=r=>r.players.filter(p=>p.status==='active');
const nums=p=>p.cards.filter(c=>typeof c==='number');
function score(p){if(p.status==='bust')return 0;const n=nums(p);
 let s=n.reduce((a,b)=>a+b,0)*(p.cards.includes('x2')?2:1);
 for(const c of p.cards)if(c[0]==='+')s+=+c;return s+(n.length===7?15:0)}
const log=(r,m)=>{r.log=[m,...r.log].slice(0,5)};
function draw(r){if(!r.deck.length){r.deck=shuffle(r.discard);r.discard=[]}return r.deck.pop()}
function startRound(r){for(const p of r.players){r.discard.push(...p.cards);p.cards=[];p.acts=[];p.status='active'}
 r.phase='play';r.round++;r.choose=null;r.dealer=(r.dealer+1)%r.players.length;r.turn=r.dealer;
 r.tasks=r.players.map((_,i)=>({k:'draw',p:r.players[(r.dealer+1+i)%r.players.length].id}))}
function endRound(r){r.tasks=[];r.choose=null;for(const p of r.players){p.last=score(p);p.total+=p.last}
 const top=Math.max(...r.players.map(p=>p.total)),w=r.players.filter(p=>p.total===top);
 r.phase=top>=200&&w.length===1?'over':'round';if(r.phase==='over')r.winner=w[0].id}
function take(r,p,c){
 if(typeof c==='number'){
  if(nums(p).includes(c)){const i=p.cards.indexOf('S');
   if(i>=0){p.cards.splice(i,1);r.discard.push('S',c);log(r,`${p.name}: الفرصة الثانية أنقذته من تكرار ${c}`)}
   else{p.cards.push(c);p.status='bust';log(r,`${p.name} كرر ${c} وخسر الجولة`)}}
  else{p.cards.push(c);if(nums(p).length===7){log(r,`${p.name} حقق Flip 7!`);endRound(r)}}
 }else if(c==='S'&&p.cards.includes('S'))r.tasks.unshift({k:'act',p:p.id,c});
 else p.cards.push(c)}
function apply(r,c,from,t){
 if(c==='S'){t.cards.push('S');return}
 r.discard.push(c);log(r,`${from.name} استخدم ${c==='F'?'التجميد':'اقلب ثلاثاً'} على ${t.name}`);
 (t.acts||=[]).push(c);r.fx.push({p:t.id,c});if(c==='F')t.status='frozen';else r.tasks.unshift({k:'three',p:t.id,left:3,held:[]})}
function run(r){while(r.phase==='play'&&!r.choose){
 const t=r.tasks.shift();
 if(!t){if(!active(r).length)return endRound(r);
  do r.turn=(r.turn+1)%r.players.length;while(r.players[r.turn].status!=='active');return}
 const p=get(r,t.p);
 if(p.status!=='active'){r.discard.push(...(t.held||[]),...(t.c?[t.c]:[]));continue}
 if(t.k==='act'){
  const to=active(r).filter(x=>t.c!=='S'||!x.cards.includes('S'));
  if(!to.length)r.discard.push(t.c);else if(to.length===1)apply(r,t.c,p,to[0]);
  else r.choose={p:p.id,c:t.c,targets:to.map(x=>x.id)}
 }else if(t.k==='three'&&!t.left)r.tasks.unshift(...t.held.map(c=>({k:'act',p:p.id,c})));
 else{const c=draw(r);r.fx.push({p:p.id,c});log(r,`${p.name} سحب بطاقة`);r.last=c;
  if(t.k==='draw'){if(c==='F'||c==='T')r.tasks.unshift({k:'act',p:p.id,c});else take(r,p,c)}
  else{t.left--;r.tasks.unshift(t);if(c==='F'||c==='T')t.held.push(c);else take(r,p,c);
   if(p.status==='bust'){r.discard.push(...t.held);t.held=[]}}}
}}
function remove(r,id){const i=r.players.findIndex(p=>p.id===id),p=r.players[i];
 r.discard.push(...p.cards);const c=r.choose;
 if(c){c.targets=c.targets.filter(x=>x!==id);if(c.p===id||!c.targets.length){r.discard.push(c.c);r.choose=null}}
 r.tasks=r.tasks.filter(t=>{if(t.p!==id)return true;r.discard.push(...(t.held||[]),...(t.c?[t.c]:[]));return false});
 r.players.splice(i,1);if(r.turn>=i)r.turn--;if(r.dealer>=i)r.dealer--;log(r,`خرج ${p.name}`);
 if(r.players.length<2){r.phase='over';r.winner=r.players[0].id;r.tasks=[]}}
function command(r,me,b){
 const host=r.host===me.id;r.fx=[];
 if(b.cmd==='timer'){if(!host||![0,30,60,90].includes(b.sec))fail('غير مسموح');r.limit=b.sec;r.since=Date.now();return}
 if(b.cmd==='start'){if(!host||r.phase!=='lobby')fail('المضيف فقط يبدأ');if(r.players.length<3)fail('يلزم 3 لاعبين');
  r.deck=deck();r.dealer=randomInt(r.players.length);startRound(r)}
 else if(b.cmd==='kick'){if(!host||r.phase!=='lobby'||b.target===me.id)fail('غير مسموح');r.players=r.players.filter(p=>p.id!==b.target)}
 else if(b.cmd==='next'){if(!host||!['round','over'].includes(r.phase))fail('غير مسموح');
  if(r.phase==='over'){r.phase='lobby';r.round=0;r.winner=null;r.deck=[];r.discard=[];r.tasks=[];r.choose=null;r.log=[];
   for(const p of r.players){p.total=0;p.cards=[];p.acts=[];p.status='active'}}
  else{if(r.players.length<2)fail('يلزم لاعبان');startRound(r)}}
 else if(b.cmd==='remove'||b.cmd==='leave'){const id=b.cmd==='leave'?me.id:b.target;
  if(b.cmd==='remove'&&(!host||id===me.id||!get(r,id)))fail('غير مسموح');
  if(r.host===id)r.host=(r.players.find(p=>p.id!==id&&p.online)||r.players.find(p=>p.id!==id)||me).id;
  if(r.phase==='lobby'){r.players=r.players.filter(p=>p.id!==id);if(!r.players.length)delete rooms[r.code];r.move++;return}
  const waiting=!r.choose&&!r.tasks.length,was=r.players[r.turn]?.id===id;remove(r,id);
  if(r.phase!=='play'||(waiting&&!was)){r.move++;return}}
 else{if(r.phase!=='play'||b.move!==r.move)fail('تغيّرت حالة اللعبة');
  const actor=get(r,r.choose?r.choose.p:r.players[r.turn].id);
  if(b.cmd==='skip'){if(!host||actor.online)fail('اللاعب متصل');
   if(r.choose){const{c,targets}=r.choose;r.choose=null;apply(r,c,actor,get(r,targets.includes(actor.id)?actor.id:targets[0]))}else actor.status='stay'}
  else{if(actor!==me)fail('ليس دورك');
   if(b.cmd==='target'){if(!r.choose?.targets.includes(b.target))fail('هدف غير صالح');const{c}=r.choose;r.choose=null;apply(r,c,me,get(r,b.target))}
   else if(r.choose)fail('اختر لاعباً أولاً');
   else if(b.cmd==='hit')r.tasks.push({k:'draw',p:me.id});
   else if(b.cmd==='stay'){me.status='stay';log(r,`${me.name} احتفظ بنقاطه`)}
   else fail('أمر غير معروف')}}
 run(r);r.move++;r.since=Date.now()}
function view(r,me){return{code:r.code,phase:r.phase,round:r.round,move:r.move,host:r.host,me:me.id,log:r.log,last:r.last,
 left:r.deck.length,fx:r.fx,limit:r.limit||0,wait:Math.max(0,(r.limit||0)-(Date.now()-r.since)/1000),choose:r.choose,winner:r.winner,turn:r.players[r.turn]?.id,
 players:r.players.map(({token,...p})=>({...p,score:score(p)}))}}
function sync(r){r.seen=Date.now();for(const[res,s]of streams)if(s.r===r){
 if(r.players.includes(s.p))res.write(`data: ${JSON.stringify(view(r,s.p))}\n\n`);else{res.write('event: kicked\ndata: 1\n\n');res.end()}}
 fs.writeFile(FILE,JSON.stringify(rooms),()=>{})}
const newRoom=name=>{const p=player(name),code=(()=>{let c;do c=String(randomInt(10000,100000));while(rooms[c]);return c})();
 return[rooms[code]={code,host:p.id,players:[p],phase:'lobby',round:0,move:0,dealer:0,turn:0,deck:[],discard:[],tasks:[],log:[],seen:Date.now()},p]};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/events'){const r=rooms[u.searchParams.get('room')],p=r?.players.find(p=>p.token===u.searchParams.get('token'));
  if(!p){res.writeHead(403);return res.end()}
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache','x-accel-buffering':'no'});
  streams.set(res,{r,p});p.online=true;sync(r);
  req.on('close',()=>{streams.delete(res);p.online=[...streams.values()].some(s=>s.p===p);
   if(!p.online&&r.host===p.id)r.host=(r.players.find(x=>x.online)||p).id;sync(r)});return}
 if(req.method==='POST'){let d='';req.on('data',c=>{d+=c;if(d.length>2000)req.destroy()});req.on('end',()=>{
  try{const b=JSON.parse(d);let r=rooms[b.room],p;
   if(b.cmd==='create')[r,p]=newRoom(b.name);
   else{if(!r)fail('الغرفة غير موجودة');
    if(b.cmd==='join'){if(r.phase!=='lobby')fail('بدأت اللعبة');if(r.players.length>=12)fail('الغرفة ممتلئة');r.players.push(p=player(b.name))}
    else command(r,r.players.find(x=>x.token===b.token)||fail('غير مصرح'),b)}
   sync(r);res.end(JSON.stringify(p?{room:r.code,token:p.token}:{}))
  }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e.message}))}});return}
 res.writeHead(200,{'content-type':'text/html;charset=utf-8'});res.end(fs.readFileSync(__dirname+'/index.html'))});
module.exports={newRoom,player,command,rooms};
if(require.main===module){server.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
 setInterval(()=>{for(const k in rooms)if(Date.now()-rooms[k].seen>6*36e5&&![...streams.values()].some(s=>s.r===rooms[k]))delete rooms[k]},6e5)}
