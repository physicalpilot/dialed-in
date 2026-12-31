/* Dialed In: the screens. game.js works out what is happening and calls render(view);
   this file shows it and passes taps back through `act`. */
window.DialedScreens=(()=>{
"use strict";
const Sound=window.DialedSound,Stage=window.DialedStage,{html:face,esc}=window.DialedFaces;
const $=id=>document.getElementById(id),phone=$("phone"),ui=$("ui"),menu=$("menu"),slider=$("slider");
let act=null,view=null,run=0;                     // run: goes up when the screen changes, which stops old animations

const wait=ms=>{const mine=run;return new Promise(ok=>setTimeout(()=>{if(mine===run)ok()},ms))};
const words=t=>esc(t).split(/\s+/).map((w,i)=>`<b style="animation-delay:${Math.min(i*.12,1.2)}s">${w}</b>`).join(" ");
const size=t=>t.length<=26?"":t.length<=48?" mid":t.length<=110?" long":" xlong";
const poles=(v,cls="")=>`<div class="poles ${cls}"><span style="--c:var(--left)">${esc(v.card[0])}</span><span style="--c:var(--right)">${esc(v.card[1])}</span></div>`;
const by=(p,text)=>`<div class="by">${face(p.color,"calm",30)}<span>${esc(text)}</span></div>`;
const who=id=>view.people.find(p=>p.id===id)||{id,name:"Someone",color:"#cfd4e6",score:0};
const list=n=>n.length<2?n.join(""):n.slice(0,-1).join(", ")+" and "+n[n.length-1];
const ordinal=n=>n+(n%100>10&&n%100<14?"th":{1:"st",2:"nd",3:"rd"}[n%10]||"th");
const CROWN=`<svg class="crown" viewBox="0 0 60 40" aria-hidden="true"><path d="M5 35 3 9l14 11L30 4l13 16L57 9l-2 26z" fill="#ff5d4a" stroke="#15121c" stroke-width="4" stroke-linejoin="round"/><circle cx="30" cy="26" r="4" fill="#fff"/></svg>`;
const crowned=(id,px)=>`<span class="crowned">${CROWN}${face(who(id).color,"joy",px)}</span>`;
function jump(e){e.classList.remove("jump");void e.offsetWidth;e.classList.add("jump")}
const q=s=>ui.querySelector(s);
function setText(s,t){const e=q(s);if(e&&e.textContent!==t)e.textContent=t}
function button(text,on,{disabled=false,quiet=false}={}){const b=q(".cta");if(!b)return;b.textContent=text;b.disabled=disabled;b.classList.toggle("quiet",quiet);b.onclick=on}
function reactions(on){phone.classList.toggle("reacts",on)}

/* The clue giver swapped their card: put the new words up on everyone else's screen. */
function swapCard(v){
  const old=q(".poles");if(!old)return;
  old.outerHTML=poles(v,"swapped");Sound.play("shuffle");
  if(v.cluer!==v.me)window.DialedScreens.toast(`${who(v.cluer).name} swapped the card`);
}

const startsGame=before=>!!before&&(before.kind==="lobby"||before.kind==="over");

/* ---------- one entry per screen: build() makes it, update() keeps it current ---------- */
const SCREENS={
lobby:{
  build(v){
    Stage.idle();Sound.mood("lobby");reactions(true);
    ui.innerHTML=`<h1 class="logo">${words("Dialed In")}</h1><div class="room"><span>Room</span><strong>${esc(v.code)}</strong><button id="inviteBtn">Invite</button></div><p class="note" role="status"></p><div class="crew"></div><div class="bar"><button class="cta" data-sound="lock"></button></div>`;
    $("inviteBtn").onclick=act.invite;
    q(".crew").onclick=e=>{const c=e.target.closest(".crew div");if(!c)return;const f=c.querySelector(".f");jump(f);Sound.note("join",[...c.parentNode.children].indexOf(c))};   // poke them, they jump
  },
  update(v){
    const crew=q(".crew"),key=v.people.map(p=>p.id+p.name+p.color).join();
    if(crew.dataset.key!==key){const seen=(crew.dataset.key||"");crew.dataset.key=key;crew.classList.toggle("many",v.people.length>5);crew.innerHTML=v.people.map(p=>`<div class="${seen.includes(p.id)?"":"new"}">${face(p.color,"calm",v.people.length>5?42:54)}<em>${p.me?"You":esc(p.name)}</em></div>`).join("")}
    setText(".note",v.people.length<2?"Invite a friend to start.":v.lead?`${v.people.length} players in. Start when everyone's here.`:"");
    if(v.people.length===2)setText(".note",`Just you two: ${v.duelGuesses} guesses each, highest score wins.`);
    if(v.lead)button("Start",act.start,{disabled:v.people.length<2});else button(`Waiting for ${v.leadName} to start`,null,{disabled:true});
  }
},
wait:{
  build(v,before){
    Stage.round(v.tint);Sound.play(startsGame(before)?"start":"whoosh");Sound.mood("think");reactions(true);
    ui.innerHTML=`<div class="turn">${face(who(v.cluer).color,"think",110)}<h2>${esc(who(v.cluer).name)} is thinking of a clue</h2><span class="timer"></span></div>${poles(v)}`;
  }
},
write:{
  build(v,before){
    Stage.round(v.tint,v.target);Sound.play(startsGame(before)?"start":"clue");Sound.mood("think");reactions(false);
    ui.innerHTML=`<div class="say write"><div class="by"><span>Your turn</span><span class="timer"></span></div><h2 class="clue long">${words("Point them to the white wedge")}</h2>${poles(v,"top")}<textarea id="clueIn" rows="1" maxlength="500" placeholder="Your clue" aria-label="Your clue" enterkeyhint="send"></textarea></div><div class="bar"><button class="alt" id="shuffle" data-sound="none"></button><button class="cta" data-sound="lock">Send clue</button></div>`;
    const t=$("clueIn"),send=()=>{if(t.value.trim())act.sendClue(t.value.trim())};
    t.oninput=()=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight+6,130)+"px";t.style.overflowY=t.scrollHeight>124?"auto":"hidden";q(".cta").disabled=!t.value.trim()};
    t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(t.value.trim())Sound.play("lock");send()}};
    q(".cta").onclick=send;q(".cta").disabled=true;$("shuffle").onclick=()=>{Sound.play("shuffle");act.shuffle()};
  },
  update(v){const b=$("shuffle");b.textContent=v.shuffle==="used"?"Card swapped":v.shuffle==="asked"?"Swapping":"New card";b.disabled=v.shuffle!=="free"}
},
watch:{
  build(v){
    Stage.round(v.tint,v.target);reactions(true);
    ui.innerHTML=`<div class="say">${by(who(v.cluer),"You said")}<h2 class="clue${size(v.clue)}">${words(v.clue)}</h2><p class="count" role="status"></p></div>${poles(v)}<div class="bar"><button class="cta"></button></div>`;
  },
  update(v){Stage.people(v.guesses);setText(".count",v.total?`${v.locked} of ${v.total} locked in`:"Waiting for someone to guess");if(v.canReveal)button("Reveal now",act.revealNow,{disabled:!v.total});else button("Watch them sweat",null,{disabled:true})}
},
guess:{
  build(v){
    Stage.round(v.tint);Stage.aim(v.mine.v);Sound.play("clue");Sound.buzz(20);Sound.mood("think");
    ui.innerHTML=`<div class="say">${by(who(v.cluer),who(v.cluer).name+" says")}<h2 class="clue${size(v.clue)}">${words(v.clue)}</h2><p class="count" role="status"></p></div>${poles(v)}<div class="bar"><button class="cta" data-sound="none"></button></div>`;
    slider.value=v.mine.v;
  },
  update(v){
    Stage.people(v.guesses);Stage.aim(v.mine.v);reactions(v.mine.locked);slider.disabled=v.mine.locked;if(document.activeElement!==slider)slider.value=v.mine.v;
    setText(".count",v.mine.locked||v.locked?`${v.locked} of ${v.total} locked in`:"Turn the dial");
    if(v.mine.locked)button("Change my guess",()=>{Sound.play("unlock");act.lock(false)},{quiet:true});
    else button("Lock in",()=>{Sound.play("lock");Sound.buzz(25);Stage.shake(9);Stage.punch(.6);Stage.ring("#fff");act.lock(true)});
  }
},
gone:{
  build(v){Stage.round(v.tint);Sound.mood("lobby");reactions(true);ui.innerHTML=`<div class="turn">${face(who(v.cluer).color,"sad",110)}<h2>${esc(who(v.cluer).name)} left during their turn</h2></div><div class="bar"><button class="cta"></button></div>`},
  update(v){button(v.asked?"Skipping":"Skip their turn",act.skip,{disabled:v.asked})}
},
reveal:{
  build(v,before){
    const watched=before&&before.round===v.round;             // a reload lands straight on the result
    if(!watched)Stage.round(v.tint);
    Stage.people(v.rows.filter(r=>r.v!==null).map(r=>({id:r.id,name:who(r.id).name,color:who(r.id).color,v:r.v,me:r.id===v.me,locked:true})));
    const mine=v.rows.find(r=>r.id===v.me);if(mine&&mine.v!==null)Stage.aim(mine.v);
    ui.innerHTML=`<div class="say">${by(who(v.cluer),(v.cluer===v.me?"You":who(v.cluer).name)+" said")}<h2 class="clue still${size(v.clue)}">${esc(v.clue||"(no clue)")}</h2></div>${poles(v)}<div class="bar"><button class="cta" disabled></button></div>`;
    reactions(false);if(watched)suspense(v);else showResult(v,true);
  },
  update(v){if(q(".lanes"))scoresButton(v)}
},
over:{
  build(v){
    reactions(true);Sound.mood("hush");
    const won=v.winners.includes(v.me),played=v.people.some(p=>p.me&&p.here);
    if(won||!played)winScreen(v,won);else loseScreen(v);
    q(".cta").dataset.sound="lock";
  },
  update(v){button(v.asked?"Starting":v.winners.includes(v.me)?"Play again":"I want a rematch",act.again,{disabled:v.asked})}
}};

/* ---------- the end ---------- */
const table=v=>`<ol class="final${v.people.length>5?" crowd":""}">${[...v.people].sort((a,b)=>b.score-a.score).map(p=>`<li><i style="background:${p.color}"></i>${p.me?"You":esc(p.name)} <b>${p.score}</b></li>`).join("")}</ol><div class="bar"><button class="cta"></button></div>`;
/* Sun rays, a crown that drops on, and confetti that keeps coming. */
async function winScreen(v,mine){
  const names=v.winners.map(w=>w===v.me?"You":who(w).name),many=v.winners.length>1,party=v.people.map(p=>p.color).concat("#fff","#ff8ab8");
  Stage.win();Stage.shake(24);Stage.burst(200,party);Sound.play("win");Sound.buzz([60,40,60,40,300]);
  ui.innerHTML=`<div class="winner">${v.winners.slice(0,4).map(w=>crowned(w,many?84:170)).join("")}<h2>${words(`${list(names)} ${mine||many?"win":"wins"}!`)}</h2><p>${many?"A tie at the top":mine?"Most dialed in of all":"Bow down"}</p></div>${table(v)}`;
  wait(700).then(()=>Sound.play("crown"));
  for(let i=0;i<4;i++){await wait(1300);Stage.burst(80,party);Sound.buzz(20)}
  Sound.mood("party");
}
/* The colour drains, it rains, the needle flops over, and the winner gets to gloat. */
function loseScreen(v){
  const me=v.people.find(p=>p.me),place=1+v.people.filter(p=>p.score>me.score).length,last=v.people.length>2&&!v.people.some(p=>p.score<me.score),short=Math.max(...v.people.map(p=>p.score))-me.score;
  const names=v.winners.map(w=>who(w).name);
  phone.classList.add("gloom");Stage.lose();Sound.play("lose");Sound.buzz([200,80,400]);
  ui.innerHTML=`<div class="loser">${face(me.color,"sad",150)}<h2>${words(last?"Dead last":"You lose")}</h2><p>${v.people.length>2&&!last?ordinal(place)+" place, ":""}${short} ${short===1?"point":"points"} short</p><div class="gloat">${v.winners.slice(0,3).map(w=>crowned(w,40)).join("")}<span>${esc(list(names))} ${names.length>1?"win":"wins"}</span></div></div>${table(v)}`;
  wait(5200).then(()=>Sound.mood("think"));
}

/* ---------- the reveal ---------- */
/* Milliseconds into roll.mp3. Its notes land on these, so change them together. */
const STOPS=[120,760,1240,1600,1860],LIGHTS_OUT=2060,HIT=2420;
/* Where the light looks: other people's guesses, a few empty places, and your own guess last. */
function stops(v){
  const mine=v.rows.find(r=>r.id===v.me&&r.v!==null),need=STOPS.length-(mine?1:0),empty=[12,86,34,68,14,82],out=[],far=(a,b)=>Math.abs(a-b)>=9;
  for(const p of[...v.rows.filter(r=>r.v!==null&&r!==mine).map(r=>r.v),...empty,...empty]){
    if(out.length===need)break;
    if(out.length&&!far(p,out[out.length-1]))continue;
    if(mine&&out.length===need-1&&!far(p,mine.v))continue;
    out.push(p);
  }
  return mine?[...out,mine.v]:out;
}
/* The quick one starts near the end of roll.mp3: two stops, lights out, hit. */
async function suspense(v){
  const first=v.full?0:3,skip=v.full?0:STOPS[first]-40;
  await wait(v.full?450:200);
  Stage.blackout();Stage.mood("shock");phone.classList.add("dark");Sound.mood("hush");Sound.play("roll",{from:skip/1000});
  const began=performance.now()-skip,at=ms=>wait(Math.max(0,began+ms-performance.now())),places=stops(v);
  for(let i=first;i<STOPS.length;i++){await at(STOPS[i]);Stage.spotlight(places[i]);Sound.buzz(10+i*7)}
  await at(LIGHTS_OUT);Stage.lightsOut();phone.classList.add("out");
  await at(HIT);phone.classList.remove("dark","out");Stage.reveal(v.target);Sound.play("open");Sound.buzz([30,80,30,80,90]);
  await wait(v.full?1100:600);
  const order=v.rows.filter(r=>r.v!==null).sort((a,b)=>Math.abs(b.v-v.target)-Math.abs(a.v-v.target)),gap=v.full?Math.min(620,3000/order.length):Math.min(280,1200/order.length);
  for(const r of order){Stage.score(r.id,r.points);Sound.land(r.points);Sound.buzz(12);await wait(gap)}
  showResult(v,false);
}
function verdict(v){
  if(v.duel&&v.cluer===v.me){const r=v.rows[0];return[r?r.points:0,!r||r.v===null?"No guess":{4:"Bullseye!",3:"So close!",2:"Not bad",0:"Way off"}[r.points],!!r&&r.points===4]}
  if(v.cluer===v.me)return[v.cluerPoints,v.cluerPoints>=3?"They get you!":v.cluerPoints===2?"Close enough":v.cluerPoints?"A bit lost":"Nobody got it",v.cluerPoints>=3];
  const m=v.rows.find(r=>r.id===v.me);
  if(!m)return[null,"You're in next round",false];
  if(m.v===null)return[0,"No guess",false];
  return[m.points,{4:"Bullseye!",3:"So close!",2:"Not bad",0:"Way off"}[m.points],m.points===4];
}
function showResult(v,instantly){
  const[points,text,big]=verdict(v),rival=v.duel&&v.cluer===v.me&&v.rows[0]?who(v.rows[0].id).name:null;
  if(instantly){Stage.reveal(v.target,true);v.rows.forEach(r=>Stage.score(r.id,r.points,true))}
  else{phone.classList.toggle("flop",points===0&&!rival);Sound.play(big?"bull":points?"good":"miss");if(big){Stage.flash();Stage.burst(160);Stage.shake(16);Sound.buzz([40,40,40,40,120])}}
  q(".say").innerHTML=`<div class="by">${face(who(v.cluer).color,"calm",30)}<span class="said">${esc((v.cluer===v.me?"You":who(v.cluer).name)+" said "+(v.clue||"nothing"))}</span></div><h2 class="clue result">${words(text)}</h2>${points===null?"":`<span class="plus" role="status">${rival?esc(rival)+" gets":"You get"} ${points} ${points===1?"point":"points"}</span>`}`;
  Sound.mood("party");reactions(true);button("See the scores",()=>race(v));
}
function scoresButton(v){button(v.asked?"Next round is coming":v.finished?"See who won":"Next round",act.next,{disabled:v.asked})}
/* Everyone's score climbs one point at a time. */
async function race(v){
  run++;phone.classList.remove("flop");Stage.plain();Sound.play("whoosh");reactions(true);
  const gain=id=>id===v.cluer?v.cluerPoints:(v.rows.find(r=>r.id===id)||{points:0}).points,people=v.people.map(p=>({...p,gain:gain(p.id),from:p.score-gain(p.id)}));
  ui.innerHTML=`<h2 class="race">${v.duel?`Round ${v.duel.round} of ${v.duel.rounds}`:`First to ${v.goal}`}</h2><div class="lanes${people.length>5?" many":""}">${people.map(p=>`<div class="lane${p.here?"":" away"}"><em>${p.me?"You":esc(p.name)}${p.here?"":" (away)"}</em><div class="track"><i style="background:${p.color}"></i>${face(p.color,"calm",people.length>5?28:42)}${CROWN}<b></b></div></div>`).join("")}</div><div class="bar"><button class="cta" disabled></button></div>`;
  const lanes=[...ui.querySelectorAll(".lane")],put=(i,s)=>{lanes[i].style.setProperty("--k",Math.min(1,s/v.goal));lanes[i].querySelector("b").textContent=s};
  /* The crown hops to whoever is ahead. */
  const lead=now=>{const top=Math.max(...now);lanes.forEach((l,i)=>l.classList.toggle("lead",top>0&&now[i]===top))};
  people.forEach((p,i)=>put(i,p.from));lead(people.map(p=>p.from));scoresButton(view);await wait(550);
  for(let step=1;step<=4&&people.some(p=>p.gain>=step);step++){
    people.forEach((p,i)=>{if(p.gain<step)return;put(i,p.from+step);const f=lanes[i].querySelector(".f");f.dataset.m="joy";jump(f);jump(lanes[i].querySelector("b"))});
    lead(people.map(p=>p.from+Math.min(step,p.gain)));
    Sound.play("hop",{rate:[1,1.189,1.335,1.498][step-1]});Sound.buzz(8);await wait(300);
  }
}

/* ---------- the clue clock ---------- */
function timer(left){                                 // milliseconds left, or null when there is no clock
  const e=q(".timer");if(!e)return;e.classList.toggle("on",left!==null);if(left===null)return;
  const s=Math.max(0,Math.ceil(left/1000)),text=left>0?`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`:"Time's up";
  if(e.textContent!==text){if(view.kind==="write"&&left>0&&s<=5)Sound.play("hurry");e.textContent=text}
  e.classList.toggle("low",left<=10000);
}

/* ---------- turning the dial ---------- */
let turning=false;const canTurn=()=>view&&view.kind==="guess"&&!view.mine.locked;
function turn(v){v=Math.round(Math.min(100,Math.max(0,v)));if(v===view.mine.v)return;if(Math.floor(v/3)!==Math.floor(view.mine.v/3)){Sound.tick(v);Sound.buzz(4)}
  if(Math.floor(v/10)!==Math.floor(view.mine.v/10))Sound.note("note",Math.floor(v/10));      // the dial plays a scale
  view.mine.v=v;Stage.aim(v);act.guess(v)}
phone.addEventListener("pointerdown",e=>{if(!canTurn()||e.target.closest("button,dialog,.clue"))return;turning=true;phone.setPointerCapture(e.pointerId);const v=Stage.valueAt(e);if(v!==null)turn(v)});
phone.addEventListener("pointermove",e=>{if(!turning||!canTurn())return;const v=Stage.valueAt(e);if(v!==null)turn(v)});
for(const ev of["pointerup","pointercancel"])phone.addEventListener(ev,()=>{turning=false});
slider.addEventListener("input",()=>{if(canTurn())turn(Number(slider.value))});

/* ---------- menu ---------- */
function fillMenu(){
  const inRoom=!!view;$("menuRoom").hidden=$("leave").hidden=!inRoom;
  if(inRoom){$("menuCode").textContent=view.code;$("menuScores").innerHTML=view.kind==="lobby"?"":[...view.people].sort((a,b)=>b.score-a.score).map(p=>`<li><i style="background:${p.color}"></i>${esc(p.name)}${p.me?" (you)":""}${p.here?"":" (away)"} <b>${p.score}</b></li>`).join("")}
  const v=Sound.volumes();$("volMusic").value=v.music*100;$("volSfx").value=v.sfx*100;$("muteAll").checked=Sound.isMuted();
}
$("menuBtn").onclick=()=>{fillMenu();menu.showModal()};
menu.addEventListener("click",e=>{if(e.target===menu)menu.close()});
$("menuInvite").onclick=()=>{menu.close();act.invite()};
$("leave").onclick=()=>{menu.close();act.leave()};
$("volMusic").oninput=e=>Sound.setVolume("music",e.target.value/100);
$("volSfx").oninput=e=>{Sound.setVolume("sfx",e.target.value/100);Sound.play("tap",{gap:.15})};
$("muteAll").onchange=e=>Sound.setMuted(e.target.checked);

/* Every button makes a sound: data-sound picks which, "none" means it plays its own. */
document.addEventListener("click",e=>{const b=e.target.closest("button");if(b&&!b.disabled&&b.dataset.sound!=="none"){Sound.play(b.dataset.sound||"tap");Sound.buzz(8)}},true);

let toastTimer;
return{
  init(actions){act=actions;Stage.start();Stage.idle()},
  /* page: "home", "notice" or "play" */
  page(name){
    $("home").hidden=name!=="home";$("notice").hidden=name!=="notice";ui.hidden=name!=="play";
    if(name!=="play"){run++;view=null;ui.innerHTML="";phone.classList.remove("dark","out","flop","gloom");reactions(false);Stage.idle();Sound.mood("lobby")}
  },
  render(next){
    const before=view,fresh=!before||before.key!==next.key;view=next;
    if(fresh){run++;phone.classList.remove("dark","out","flop","gloom");slider.disabled=true;SCREENS[next.kind].build(next,before)}
    else if(next.card&&next.card.join("|")!==before.card.join("|"))swapCard(next);
    if(SCREENS[next.kind].update)SCREENS[next.kind].update(next);
  },
  timer,
  toast(text){const t=$("toast");t.textContent=text;t.classList.add("on");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("on"),2600)}
};
})();
