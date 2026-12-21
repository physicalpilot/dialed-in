/* Dialed In: game logic and screens. The network side lives in backend.js. */
(function(){
"use strict";
// The deck lives in cards.js (about 340 cards in many categories). This short list is only a fallback.
const CARDS=(window.DIALED_CARDS&&window.DIALED_CARDS.length)?window.DIALED_CARDS:[
["Boring snack","Exciting snack"],["Cheap date","Fancy date"],["Easy to draw","Hard to draw"],["Mild","Spicy"],
["Useless superpower","Amazing superpower"],["Calm job","Stressful job"],["Smells bad","Smells great"],["Tiny","Huge"],
["Old-school","Futuristic"],["Quiet","Loud"],["Forgettable movie","Unforgettable movie"],["Bad gift","Perfect gift"],
["Weak excuse","Solid excuse"],["Soft","Rough"],["Safe hobby","Risky hobby"],["Lazy Sunday","Busy Sunday"],
["Cringe","Cool"],["Overpriced","Bargain"],["Breakfast food","Dinner food"],["Clean","Filthy"],
["Bad first-date spot","Great first-date spot"],["Short-lived trend","Here to stay"],["Normal pet","Weird pet"],["Kid thing","Grown-up thing"],
["Villain energy","Hero energy"],["Easy exam","Brutal exam"],["Sounds fake","Sounds real"],["Simple tech","Complicated tech"],
["Rainy day activity","Sunny day activity"],["Lame party trick","Amazing party trick"],["Slow animal","Fast animal"],["Healthy","Junk"],
["Underdog","Favourite"],["Bad road trip snack","Great road trip snack"],["Chill song","Hype song"],["Hard to cook","Easy to cook"],
["Low effort","High effort"],["Useless app","Can't live without it"],["Boring city","Wild city"],["Light","Heavy"],
["Bad tattoo idea","Great tattoo idea"],["Weird smell","Normal smell"],["Overrated","Underrated"],["Rookie mistake","Pro move"],
["Cozy","Uncomfortable"],["Ugly building","Beautiful building"],["Normal flex","Unhinged flex"],["Sounds tasty","Sounds gross"],
["Rare","Everywhere"],["Easy to lie about","Hard to lie about"],["Fair price","Rip-off"],["Bad karaoke song","Great karaoke song"],
["Starter car","Dream car"],["Safe to touch","Do not touch"],["Background character","Main character"],["Bad advice","Good advice"],
["Hard to pronounce","Easy to pronounce"],["Short","Long"],["Wet","Dry"],["Dull colour","Loud colour"]
];
const HUES=["#ff4f2e","#2ec4b6","#7b5cff","#ff9f1c","#e83f8b","#1f8fff","#3a9d3a","#b5651d","#5c6b7a","#d4a017"];
const GOAL=15, LS="dialedin.v2", SS="dialedin.room", LETTERS="ABCDEFGHJKLMNPQRSTUVWXYZ";
// How long the clue giver waits before the "Reveal now" button shows up.
// The round still reveals on its own as soon as every guesser locks in.
const REVEAL_AFTER_SECONDS=60;
// How long the clue giver has to give a clue. At zero everyone hears a buzzer,
// but the clue giver can still send it.
const CLUE_SECONDS=60;
const SHUFFLES_PER_TURN=1; // reshuffles the clue giver gets per turn
const clueSecs=()=>typeof window.DialedInClueSeconds==="number"?window.DialedInClueSeconds:CLUE_SECONDS;
const now=()=>B&&B.serverNow?B.serverNow():Date.now();
// Live dials: each phone sends its dial position at most this often while turning it.
const GUESS_SEND_MS=125;
const revealAfterMs=()=>typeof window.DialedInRevealMs==="number"?window.DialedInRevealMs:REVEAL_AFTER_SECONDS*1000;
const $=id=>document.getElementById(id);
const rid=()=>Math.random().toString(36).slice(2,10);
const clamp=(v,a=0,b=100)=>{v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):50};
const pts=d=>d<=3?4:d<=8?3:d<=13?2:0;

let store={};
/* Saved data:
   - localStorage (kept between visits): your name, colour, the last room you were in (for the Rejoin button).
   - sessionStorage (this tab only): the room you're in right now, so a reload puts you back,
     but a new tab or a visit later starts on the home screen. */
try{store=JSON.parse(localStorage.getItem(LS))||{}}catch(e){}
delete store.code;
try{store.code=sessionStorage.getItem(SS)||null}catch(e){store.code=null}
function save(){
  const keep={...store};delete keep.code;
  try{localStorage.setItem(LS,JSON.stringify(keep))}catch(e){}
  try{if(store.code)sessionStorage.setItem(SS,store.code);else sessionStorage.removeItem(SS)}catch(e){}
}

let B=null;              // backend (Firebase), set by start()
let R=null;              // joined room handle
let roomState={peers:{},game:null};
let myPr={};             // my own presence, kept locally so it shows before the echo

/* ---------- people ---------- */
function players(){
  const m=new Map();
  const peers=roomState.peers||{};
  for(const uid of Object.keys(peers)){
    const me=uid===store.pid;
    const pr=me?myPr:(peers[uid]||{});
    const p=pr.p;
    if(!p)continue;
    m.set(uid,{pid:uid,name:String(p.name||"Player").slice(0,16),hue:HUES[(Number(p.hue)|0)%HUES.length],t:Number(p.t)||0,pr,me});
  }
  if(R&&!m.has(store.pid)&&myPr.p)m.set(store.pid,{pid:store.pid,name:myPr.p.name,hue:HUES[(myPr.p.hue|0)%HUES.length],t:myPr.p.t,pr:myPr,me:true});
  return [...m.values()].sort((a,b)=>(a.t-b.t)||(a.pid<b.pid?-1:1));
}
const byPid=pid=>players().find(p=>p.pid===pid);
function leader(){return players()[0]}

/* Firebase drops empty objects, empty arrays and null fields, so put them back. */
function normal(g){
  if(!g||typeof g!=="object"||!g.gid)return null;
  const n={...g};
  n.scores={...(g.scores||{})};n.names={...(g.names||{})};n.hues={...(g.hues||{})};
  n.order=Array.isArray(g.order)?[...g.order]:Object.values(g.order||{});
  n.deck=Array.isArray(g.deck)?[...g.deck]:Object.values(g.deck||{});
  if(!n.deck.length)n.deck=[...CARDS.keys()];
  n.round=Number(g.round)||1;n.di=Number(g.di)||0;n.card=Number(g.card)||0;
  n.applied=g.applied||null;n.shuffles=Number(g.shuffles)||0;n.clueStart=Number(g.clueStart)||0;
  if(g.results&&typeof g.results==="object"){
    const rows=Array.isArray(g.results.rows)?g.results.rows:Object.values(g.results.rows||{});
    n.results={...g.results,clue:g.results.clue||"",cs:Number(g.results.cs)||0,rows:rows.map(r=>({pid:r.pid,v:(r.v===undefined||r.v===null)?null:Number(r.v),s:Number(r.s)||0}))};
  }else n.results=null;
  return n;
}
function game(){return normal(roomState.game)}
function nameOf(g,pid){const p=byPid(pid);return p?p.name:((g&&g.names&&g.names[pid])||"Someone")}
function hueOf(g,pid){const p=byPid(pid);return p?p.hue:HUES[((g&&g.hues&&g.hues[pid])|0)%HUES.length]}

function setPr(patch){
  if("game" in patch){
    const g=patch.game;delete patch.game;
    roomState={...roomState,game:g};
    if(R)R.setGame(g).catch(()=>{});
  }
  if(Object.keys(patch).length){
    for(const k in patch){if(patch[k]===null)delete myPr[k];else myPr[k]=patch[k]}
    if(R)R.presence(patch).catch(()=>{});
  }
  queue();
}

/* ---------- host logic (the earliest player in the room runs it) ---------- */
function shuffled(n){const a=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
function newGame(){
  const ps=players();
  const g={gid:rid(),rid:rid(),phase:"play",round:1,order:ps.map(p=>p.pid),scores:{},names:{},hues:{},deck:shuffled(CARDS.length),di:0,results:null,applied:null};
  ps.forEach(p=>{g.scores[p.pid]=0;g.names[p.pid]=p.name;g.hues[p.pid]=HUES.indexOf(p.hue)});
  g.cluer=g.order[0];g.card=g.deck[0];g.clueStart=now();
  setPr({game:g});
}
function advance(g){
  const n={...g,scores:{...g.scores}};
  const present=new Set(players().map(p=>p.pid));
  let i=n.order.indexOf(n.cluer),next=null;
  for(let k=1;k<=n.order.length;k++){const c=n.order[(i+k)%n.order.length];if(present.has(c)){next=c;break}}
  n.cluer=next||store.pid;n.round=g.round+1;n.di=(g.di+1)%n.deck.length;n.card=n.deck[n.di];n.rid=rid();n.results=null;n.shuffles=0;n.clueStart=now();
  setPr({game:n});
}
function leaderTick(){
  const L=leader();if(!L||!L.me||!R)return;
  const g=game();
  if(!g)return;
  if(g.phase==="play"){
    let changed=false;const n={...g,order:[...g.order],scores:{...g.scores},names:{...g.names},hues:{...g.hues}};
    for(const p of players()){
      if(!(p.pid in n.scores)){n.scores[p.pid]=0;n.order.push(p.pid);changed=true}
      if(n.names[p.pid]!==p.name){n.names[p.pid]=p.name;changed=true}
      const h=HUES.indexOf(p.hue);if(n.hues[p.pid]!==h){n.hues[p.pid]=h;changed=true}
    }
    const cl=byPid(n.cluer);
    // The clue giver asked for a different card (only before they've given a clue).
    const sh=cl&&cl.pr.shuffle;
    if(sh&&sh.rid===n.rid&&Number(sh.n)>n.shuffles&&n.shuffles<SHUFFLES_PER_TURN&&!(cl.pr.clue&&cl.pr.clue.rid===n.rid)&&n.applied!==n.rid){
      n.shuffles=n.shuffles+1;n.di=(n.di+1)%n.deck.length;n.card=n.deck[n.di];changed=true;
    }
    if(n.applied!==n.rid&&cl&&cl.pr.reveal&&cl.pr.reveal.rid===n.rid){
      const target=clamp(cl.pr.reveal.target);
      const clue=cl.pr.clue&&cl.pr.clue.rid===n.rid?String(cl.pr.clue.text||""):"";
      const rows=[];
      for(const p of players()){
        if(p.pid===n.cluer)continue;
        const gs=p.pr.guess;
        if(gs&&gs.rid===n.rid){const v=Math.round(clamp(gs.v));const s=pts(Math.abs(v-target));rows.push({pid:p.pid,v,s});n.scores[p.pid]=(n.scores[p.pid]||0)+s}
        else rows.push({pid:p.pid,v:null,s:0});
      }
      const cs=rows.length?Math.round(rows.reduce((a,r)=>a+r.s,0)/rows.length):0;
      n.scores[n.cluer]=(n.scores[n.cluer]||0)+cs;
      n.results={rid:n.rid,target,clue,rows,cs};n.applied=n.rid;changed=true;
    }
    if(changed){setPr({game:n});return}
    const done=n.applied===n.rid;
    const wantNext=players().some(p=>p.pr.next===n.rid);
    const wantSkip=players().some(p=>p.pr.skip===n.rid);
    if(done&&wantNext){
      const top=Math.max(...Object.values(n.scores));
      if(top>=GOAL)setPr({game:{...n,phase:"over"}});else advance(n);
    }else if(!done&&wantSkip&&!byPid(n.cluer))advance(n);
  }else if(g.phase==="over"){
    if(players().some(p=>p.pr.again===g.gid))newGame();
  }
}

/* ---------- my role ---------- */
function mineFor(g){
  if(!store.mine||store.mine.rid!==g.rid){
    store.mine={rid:g.rid,target:4+Math.floor(Math.random()*93),v:50,locked:false,clue:null};save();
  }
  return store.mine;
}
function cluerTick(g){
  if(!g||g.phase!=="play"||g.cluer!==store.pid||g.applied===g.rid)return;
  const m=mineFor(g);
  if(!m.clue)return;
  if(!(myPr.clue&&myPr.clue.rid===g.rid))setPr({clue:{rid:g.rid,text:m.clue}});
  const gs=players().filter(p=>p.pid!==store.pid);
  const locked=gs.filter(p=>p.pr.guess&&p.pr.guess.rid===g.rid&&p.pr.guess.locked);
  if(m.revealed||(gs.length&&locked.length===gs.length))reveal(g);
}
function reveal(g){const m=mineFor(g);m.revealed=true;save();if(!(myPr.reveal&&myPr.reveal.rid===g.rid))setPr({reveal:{rid:g.rid,target:m.target}})}
function reassert(){
  const m=store.mine;if(!m)return;
  const p={};
  if(m.clue)p.clue={rid:m.rid,text:m.clue};
  if(m.revealed)p.reveal={rid:m.rid,target:m.target};
  if(m.touched)p.guess={rid:m.rid,v:m.v,locked:!!m.locked};
  if(Object.keys(p).length)setPr(p);
}

/* ---------- dial drawing ---------- */
const CX=110,CY=112,RR=100;
const pt=(v,r=RR)=>{const a=Math.PI-(clamp(v)/100)*Math.PI;return [CX+r*Math.cos(a),CY-r*Math.sin(a)]};
const f=n=>n.toFixed(2);
function wedge(v1,v2,color){v1=clamp(v1);v2=clamp(v2);if(v2<=v1)return"";const[a,b]=pt(v1),[c,d]=pt(v2);return`<path d="M${CX} ${CY}L${f(a)} ${f(b)}A${RR} ${RR} 0 0 1 ${f(c)} ${f(d)}Z" fill="${color}"/>`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function drawDial({target=null,needles=[],live=false}){
  let s=`<defs><linearGradient id="sp" x1="0" x2="1"><stop offset="0" stop-color="var(--cool)" stop-opacity=".45"/><stop offset=".5" stop-color="var(--gold)" stop-opacity=".12"/><stop offset="1" stop-color="var(--hot)" stop-opacity=".45"/></linearGradient><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  s+=`<path d="M${CX-RR} ${CY}A${RR} ${RR} 0 0 1 ${CX+RR} ${CY}Z" fill="var(--dialface)" stroke="var(--gold)" stroke-width="4" filter="url(#glow)"/>`;
  s+=`<path d="M${CX-RR+3} ${CY}A${RR-3} ${RR-3} 0 0 1 ${CX+RR-3} ${CY}Z" fill="url(#sp)"/>`;
  if(target!==null){
    s+=wedge(target-13.5,target+13.5,"var(--cool)")+wedge(target-8.5,target+8.5,"var(--warm)")+wedge(target-3.5,target+3.5,"var(--hot)");
    const[a,b]=pt(target,RR-12);s+=`<text x="${f(a)}" y="${f(b+4)}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="11" fill="#fff">4</text>`;
  }
  for(let i=0;i<=20;i++){const[a,b]=pt(i*5,RR-3),[c,d]=pt(i*5,RR-(i%5?8:13));s+=`<line x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}" stroke="var(--cream)" stroke-opacity="${i%5?.55:.9}" stroke-width="${i%5?1.2:2.2}"/>`}
  for(const n of needles){
    const[a,b]=pt(n.v,RR-16);
    if(n.faded)s+=`<g opacity=".7">`;
    s+=`<line x1="${CX}" y1="${CY}" x2="${f(a)}" y2="${f(b)}" stroke="${n.color}" stroke-width="${n.me?5:3.5}" stroke-linecap="round" filter="url(#glow)"/>`;
    s+=`<circle cx="${f(a)}" cy="${f(b)}" r="9" fill="${n.color}" stroke="var(--cream)" stroke-width="2"/><text x="${f(a)}" y="${f(b+3.6)}" text-anchor="middle" font-family="Nunito Sans,sans-serif" font-weight="800" font-size="10" fill="#fff">${esc(n.label)}</text>`;
    if(n.faded)s+=`</g>`;
  }
  s+=`<circle cx="${CX}" cy="${CY}" r="10" fill="var(--gold)" stroke="var(--stage)" stroke-width="3"/>`;
  const svg=$("dial");svg.innerHTML=s;svg.classList.toggle("live",live);
}
const initial=n=>esc((n||"?").trim().charAt(0).toUpperCase()||"?");

/* ---------- scoreboard ---------- */
function renderBoard(g,ps){
  const list=g?Object.keys(g.scores).map(pid=>({pid,score:Number(g.scores[pid])||0})):ps.map(p=>({pid:p.pid,score:null}));
  ps.forEach(p=>{if(!list.some(x=>x.pid===p.pid))list.push({pid:p.pid,score:g?0:null})});
  list.sort((a,b)=>(b.score||0)-(a.score||0)||(nameOf(g,a.pid)<nameOf(g,b.pid)?-1:1));
  const rows=list.map((x,i)=>{
    const here=ps.some(p=>p.pid===x.pid);
    const cl=g&&g.phase==="play"&&g.cluer===x.pid;
    const lead=g&&x.score>0&&x.score===list[0].score;
    const pct=x.score===null?0:Math.min(100,Math.round(x.score/GOAL*100));
    return `<li class="${here?"":"away "}${x.pid===store.pid?"you ":""}${cl?"cl ":""}${lead?"lead":""}" data-pid="${esc(x.pid)}">`+
      `<span class="dot" style="background:${hueOf(g,x.pid)}">${initial(nameOf(g,x.pid))}</span>`+
      `<span class="nm">${esc(nameOf(g,x.pid))}${x.pid===store.pid?" <i>you</i>":""}${cl?` <b class="tag">clue</b>`:""}${here?"":` <b class="tag off">away</b>`}</span>`+
      (x.score===null?"":`<span class="bar"><span style="width:${pct}%;background:${hueOf(g,x.pid)}"></span></span><span class="pts">${x.score}</span>`)+
      `</li>`;
  });
  $("boardHead").innerHTML=g?`<span>Scoreboard</span><span>First to ${GOAL}</span>`:`<span>Contestants</span><span>${ps.length} here</span>`;
  const ul=$("boardList");ul.innerHTML=rows.join("");ul.classList.toggle("two",list.length>5);
}

/* ---------- screens ---------- */
let revealTimer=null;
let rq=false;
function queue(){if(rq)return;rq=true;Promise.resolve().then(()=>{rq=false;tick()})}
function tick(){leaderTick();const g=game();cluerTick(g);render(g)}
function show(v){for(const id of["vJoin","vPlay","vOff"])$(id).classList.toggle("hidden",id!==v)}
function btn(id,text,on){const b=$(id);b.classList.toggle("hidden",!text);if(text){b.textContent=text;b.onclick=on;b.disabled=false}return b}
function inviteLink(){return location.origin+location.pathname+"#"+String(store.code||"").toLowerCase()}
async function invite(){
  const url=inviteLink(),text=`Join my Dialed In room: ${store.code}`;
  try{if(navigator.share){await navigator.share({title:"Dialed In",text,url});return}}catch(e){if(e&&e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(url);$("status").textContent="Invite link copied."}catch(e){$("status").textContent=url}
}
/* ---------- sound effects ---------- */
const sfx=k=>{if(window.DialedMusic)window.DialedMusic.sfx(k)};
// Every button makes a sound. Read the label before the click handler changes it.
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("button");if(!b||b.disabled||b.id==="muteBtn")return;
  const label=b.textContent.trim();
  if(b.classList.contains("emo")||b.id==="settingsBtn"||b.closest("#settingsPanel"))return;  // these have their own sounds
  const byId={create:"start",rejoin:"start",join:"join",sendClue:"send",invite:"invite",leaveSmall:"leave",shuffle:"shuffle"}[b.id];
  const byLabel=label==="Lock in"?"lock":label==="Change my guess"?"unlock":label==="Reveal now"?"reveal":
    /^(Next round|See final scores|Skip )/.test(label)?"next":/^(Start game|Play again)$/.test(label)?"start":label==="Leave room"?"leave":null;
  sfx(byId||byLabel||"click");
},true);
// Others joining and locking in.
let heardRoom=null,heardPids=new Set(),heardLocks=new Set(),heardClue=null;
const lockKeys=(g,ps)=>new Set(g&&g.phase==="play"?ps.filter(p=>p.pid!==store.pid&&p.pr.guess&&p.pr.guess.rid===g.rid&&p.pr.guess.locked).map(p=>p.pid+":"+g.rid):[]);
const clueKey=(g,ps)=>{if(!g||g.phase!=="play")return null;const c=ps.find(p=>p.pid===g.cluer);return c&&c.pr.clue&&c.pr.clue.rid===g.rid?g.rid:null};
function roomSounds(g,ps){
  if(!R){heardRoom=null;return}
  const pids=new Set(ps.map(p=>p.pid));
  if(heardRoom!==store.code){                         // no sounds for people already here
    if(!Object.keys(roomState.peers||{}).length)return;  // wait until the room has loaded
    heardRoom=store.code;heardPids=pids;heardLocks=lockKeys(g,ps);heardClue=clueKey(g,ps);return;
  }
  for(const pid of pids)if(!heardPids.has(pid)&&pid!==store.pid){sfx("playerJoin");break}
  heardPids=pids;
  if(g&&g.phase==="play"){
    const locked=lockKeys(g,ps);
    for(const k of locked)if(!heardLocks.has(k)){sfx("otherLock");break}
    heardLocks=locked;
    const ck=clueKey(g,ps);                            // the clue just came in
    if(ck&&ck!==heardClue&&g.cluer!==store.pid)sfx("clueIn");
    heardClue=ck;
  }
  reactions(ps);
}

/* ---------- clue timer ---------- */
let timerLoop=null,buzzedRid=null;
function timerTick(){
  const el=$("clueTimer");const g=game();
  const ps=R?players():[];
  const show=R&&g&&g.phase==="play"&&g.clueStart&&!(g.results&&g.results.rid===g.rid)&&!clueKey(g,ps)&&ps.some(p=>p.pid===g.cluer);
  el.classList.toggle("hidden",!show);
  if(!show)return;
  const total=clueSecs()*1000,left=total-(now()-g.clueStart);
  const fill=el.querySelector(".bar span");
  fill.style.width=Math.max(0,Math.min(100,left/total*100))+"%";
  el.classList.toggle("low",left>0&&left<=10000);
  el.classList.toggle("up",left<=0);
  const secs=Math.max(0,Math.ceil(left/1000));
  $("clueTimerText").textContent=left>0?`${Math.floor(secs/60)}:${String(secs%60).padStart(2,"0")}`:"Time's up";
  if(left<=0&&buzzedRid!==g.rid){
    buzzedRid=g.rid;
    if(left>-3000)sfx("buzzer");                       // don't buzz for a time-out that happened before you got here
    if(g.cluer===store.pid)$("status").textContent="Time's up! You can still send your clue.";
  }
}
function startTimer(){if(!timerLoop)timerLoop=setInterval(timerTick,200)}
function stopTimer(){clearInterval(timerLoop);timerLoop=null;$("clueTimer").classList.add("hidden")}

/* ---------- emoji reactions ---------- */
const EMOJIS=["😂","🔥","😮","👏","💀","🎯","💩","🐐","BOO"];
const REACT_SOUNDS={"💩":"poop","🐐":"goat","BOO":"boo"};   // these play a sound on every phone
const REACT_SEND_MS=300, REACT_MAX_PER_SEND=8, MAX_FLOATS=40;
let reactPending=[],reactTimer=null,reactN=0,lastPop=0;
const seenReact={};
function floatEmoji(e){
  const layer=$("floats");if(!layer||layer.childElementCount>=MAX_FLOATS)return;
  const s=document.createElement("span");s.className="float"+(e==="BOO"?" boo":"");s.textContent=e;
  s.style.left=(8+Math.random()*84)+"%";s.style.setProperty("--drift",(Math.random()*60-30)+"px");
  s.style.animationDuration=(1.6+Math.random()*0.8)+"s";
  layer.appendChild(s);setTimeout(()=>s.remove(),2600);
}
function sendReacts(){
  reactTimer=null;if(!R||!reactPending.length)return;
  const batch=reactPending.splice(0,REACT_MAX_PER_SEND);
  reactN=Math.max(reactN+1,Date.now());R.presence({react:{n:reactN,e:batch.join(" ")}}).catch(()=>{});
  if(reactPending.length)reactTimer=setTimeout(sendReacts,REACT_SEND_MS);
}
function react(e){
  if(!EMOJIS.includes(e))return;
  floatEmoji(e);
  const M=window.DialedMusic;
  if(REACT_SOUNDS[e]&&M&&M.reactSound)M.reactSound(REACT_SOUNDS[e]);
  else{const t=Date.now();if(t-lastPop>90){lastPop=t;sfx("pop")}}
  if(reactPending.length<24)reactPending.push(e);   // a burst beyond this is just for show on your own phone
  if(!reactTimer)reactTimer=setTimeout(sendReacts,REACT_SEND_MS);
}
function reactions(ps){
  for(const p of ps){
    if(p.me)continue;const r=p.pr.react;const n=r?Number(r.n)||0:0;
    if(!(p.pid in seenReact)){seenReact[p.pid]=n;continue}   // don't replay old ones
    if(n>seenReact[p.pid]){
      seenReact[p.pid]=n;
      const list=String(r.e||"").split(" ").filter(x=>EMOJIS.includes(x)).slice(0,REACT_MAX_PER_SEND);
      list.forEach((e,i)=>setTimeout(()=>floatEmoji(e),i*90));
      // one sound per kind per batch; the sound player also rate-limits across players
      const M=window.DialedMusic;
      [...new Set(list.filter(e=>REACT_SOUNDS[e]))].forEach((e,i)=>setTimeout(()=>M&&M.reactSound&&M.reactSound(REACT_SOUNDS[e]),i*240));
    }
  }
}
$("emojiBar").innerHTML=EMOJIS.map(e=>`<button type="button" class="emo${e==="BOO"?" boo":""}" aria-label="${e==="BOO"?"Boo":"React "+e}">${e}</button>`).join("");
$("emojiBar").addEventListener("click",e=>{const b=e.target.closest(".emo");if(b)react(b.textContent)});

/* ---------- music ---------- */
let stungRid=null,stungWin=null;
function music(g){
  const M=window.DialedMusic;if(!M)return;
  if(!g||!R){M.setMood("lobby");return}
  const revealed=g.results&&g.results.rid===g.rid;
  M.setMood(g.phase==="play"&&!revealed?"guess":"lobby");
  if(g.phase==="over"){
    if(stungWin!==g.gid){stungWin=g.gid;M.sting("win")}
    return;
  }
  if(revealed&&stungRid!==g.rid){
    stungRid=g.rid;
    const r=g.results;let kind=null;
    if(g.cluer===store.pid)kind=r.cs>=3?"bullseye":r.cs>=2?"good":"miss";
    else{const mine=r.rows.find(x=>x.pid===store.pid);if(mine)kind=mine.s===4?"bullseye":mine.s?"good":"miss"}
    if(kind)M.sting(kind);
  }
}
/* ---------- sound settings ---------- */
if(window.DialedMusic&&window.DialedMusic.supported){
  const M=window.DialedMusic,panel=$("settingsPanel");
  const sync=()=>{const v=M.getVolumes();$("volMusic").value=Math.round(v.music*100);$("volSfx").value=Math.round(v.sfx*100);$("muteAll").checked=M.isMuted();
    $("volMusicVal").textContent=$("volMusic").value+"%";$("volSfxVal").textContent=$("volSfx").value+"%"};
  $("settingsBtn").addEventListener("click",()=>{sync();panel.classList.toggle("hidden")});
  $("settingsDone").addEventListener("click",()=>panel.classList.add("hidden"));
  $("volMusic").addEventListener("input",e=>{M.setVolume("music",e.target.value/100);sync()});
  let lastPreview=0;
  $("volSfx").addEventListener("input",e=>{M.setVolume("sfx",e.target.value/100);sync();const n=Date.now();if(n-lastPreview>150){lastPreview=n;M.sfx("click")}});
  $("muteAll").addEventListener("change",e=>{if(e.target.checked!==M.isMuted())M.toggle();sync()});
  M.onChange(sync);
}else{$("settingsBtn").classList.add("hidden")}
if(window.DialedMusic){
  const mb=$("muteBtn");
  window.DialedMusic.onChange(m=>{mb.classList.toggle("off",m);mb.setAttribute("aria-pressed",String(m));mb.setAttribute("aria-label",m?"Music off":"Music on")});
  mb.addEventListener("click",()=>window.DialedMusic.toggle());
  if(!window.DialedMusic.supported)mb.classList.add("hidden");
}else $("muteBtn").classList.add("hidden");

function render(g){
  music(g);
  $("emojiBar").classList.toggle("hidden",!(store.code&&R));
  if(!store.code||!R){roomSounds(g,[]);return}
  roomSounds(g,players());
  show("vPlay");
  $("codeTag").textContent=store.code;$("codeTag").classList.remove("hidden");
  const ps=players();
  renderBoard(g,ps);
  const hide=id=>$(id).classList.add("hidden");
  ["clueShow","clueBox","results","slider","invite","cardCat"].forEach(hide);btn("primary");btn("secondary");
  btn("leaveSmall",g&&g.phase==="play"?"Leave room":"",leave);
  const L=leader();const iLead=L&&L.me;
  if(!g||(g.phase!=="play"&&g.phase!=="over")){
    $("card").children[0].textContent="Waiting room";$("card").children[1].textContent=`${ps.length} here`;
    drawDial({needles:ps.map((p,i)=>({v:ps.length>1?10+80*i/(ps.length-1):50,color:p.hue,label:initial(p.name),me:p.me}))});
    if(iLead){$("status").textContent=ps.length<2?`Share code ${store.code} so friends can join.`:`Everyone in? Start when ready.`;btn("primary","Start game",newGame).disabled=ps.length<2}
    else $("status").textContent=`Waiting for ${L?L.name:"the host"} to start.`;
    btn("invite","Send invite link",invite);
    btn("secondary","Leave room",leave);
    return;
  }
  if(g.phase==="over"){
    if(store.lastRoom){store.lastRoom=null;save()}  // a finished game isn't offered for rejoining
    const top=Math.max(...Object.values(g.scores));const win=Object.keys(g.scores).filter(p=>g.scores[p]===top).map(p=>nameOf(g,p));
    $("card").children[0].textContent="Game over";$("card").children[1].textContent=`${top} points`;
    drawDial({needles:[]});
    $("status").textContent=`${win.join(" and ")} ${win.length>1?"win":"wins"}!`;
    const asked=myPr.again===g.gid;
    btn("primary",asked?"Waiting for everyone…":"Play again",()=>setPr({again:g.gid})).disabled=asked;
    btn("secondary","Leave room",leave);
    return;
  }
  const card=CARDS[(g.card|0)%CARDS.length];
  $("card").children[0].textContent=card[0];$("card").children[1].textContent=card[1];
  $("cardCat").textContent=card[2]||"";$("cardCat").classList.toggle("hidden",!card[2]);
  const cl=byPid(g.cluer);const cname=nameOf(g,g.cluer);
  const amCluer=g.cluer===store.pid;
  const clue=cl&&cl.pr.clue&&cl.pr.clue.rid===g.rid?String(cl.pr.clue.text||""):null;
  const guessers=ps.filter(p=>p.pid!==g.cluer);
  const lockedN=guessers.filter(p=>p.pr.guess&&p.pr.guess.rid===g.rid&&p.pr.guess.locked).length;

  // Everyone else's dial, live: moving ones a little faded, locked ones solid.
  const others=guessers.filter(p=>p.pid!==store.pid&&p.pr.guess&&p.pr.guess.rid===g.rid)
    .map(p=>({v:clamp(p.pr.guess.v),color:p.hue,label:initial(p.name),me:false,faded:!p.pr.guess.locked}));
  if(g.results&&g.results.rid===g.rid){
    const r=g.results;
    $("clueShow").classList.remove("hidden");$("clueBy").textContent=`${cname}'s clue`;$("clueText").textContent=r.clue||"(no clue)";clueSize(r.clue);
    drawDial({target:r.target,needles:r.rows.filter(x=>x.v!==null).map(x=>({v:x.v,color:hueOf(g,x.pid),label:initial(nameOf(g,x.pid)),me:x.pid===store.pid}))});
    const lis=r.rows.map(x=>`<li><span class="dot" style="background:${hueOf(g,x.pid)}">${initial(nameOf(g,x.pid))}</span><span class="who">${esc(nameOf(g,x.pid))}${x.v===null?" (no guess)":""}</span><span class="p">+${x.s}</span></li>`);
    lis.push(`<li><span class="dot" style="background:${hueOf(g,g.cluer)}">${initial(cname)}</span><span class="who">${esc(cname)}, clue giver</span><span class="p">+${r.cs}</span></li>`);
    $("results").innerHTML=lis.join("");$("results").classList.remove("hidden");
    const mine=r.rows.find(x=>x.pid===store.pid);
    $("status").textContent=amCluer?(r.cs>=3?"Great clue.":r.cs>=2?"Not bad.":"Tough one."):!mine?"You're in from the next round.":mine.s===4?"Bullseye!":mine.s?`+${mine.s} for you.`:"Missed this one.";
    const asked=myPr.next===g.rid;
    const top=Math.max(...Object.values(g.scores));
    btn("primary",asked?"Waiting for host…":top>=GOAL?"See final scores":"Next round",()=>setPr({next:g.rid})).disabled=asked;
    return;
  }
  if(!cl){
    drawDial({});
    $("status").textContent=`${cname} left during their turn.`;
    const asked=myPr.skip===g.rid;
    btn("primary",asked?"Skipping…":`Skip ${cname}'s turn`,()=>setPr({skip:g.rid})).disabled=asked;
    return;
  }
  if(amCluer){
    const m=mineFor(g);
    drawDial({target:m.target,needles:m.clue?others:[]});
    if(!m.clue){
      $("clueBox").classList.remove("hidden");
      const late=g.clueStart&&now()-g.clueStart>=clueSecs()*1000;
      const used=(Number(g.shuffles)||0)>=SHUFFLES_PER_TURN;
      const asked=!used&&myPr.shuffle&&myPr.shuffle.rid===g.rid&&Number(myPr.shuffle.n)>(Number(g.shuffles)||0);
      $("status").textContent=late?"Time's up! You can still send your clue.":used?"Only you can see the target. Give a clue that points to it.":"Only you can see the target. Give a clue that points to it, or reshuffle once for a new card.";
      const sb=$("shuffle");sb.textContent=used?"Reshuffle used":asked?"Reshuffling…":"Reshuffle";sb.disabled=used||asked;
      sb.onclick=()=>{if((Number(g.shuffles)||0)>=SHUFFLES_PER_TURN)return;const k=myPr.shuffle&&myPr.shuffle.rid===g.rid?Number(myPr.shuffle.n)||0:0;setPr({shuffle:{rid:g.rid,n:Math.max(k,Number(g.shuffles)||0)+1}})};
    }else{
      $("clueShow").classList.remove("hidden");$("clueBy").textContent="Your clue";$("clueText").textContent=m.clue;clueSize(m.clue);
      if(!m.clueAt){m.clueAt=Date.now();save()}
      const left=revealAfterMs()-(Date.now()-m.clueAt);
      $("status").textContent=guessers.length?`${lockedN} of ${guessers.length} locked in. It reveals when everyone locks in.`:"Waiting for someone to guess.";
      if(left<=0)btn("primary","Reveal now",()=>reveal(g)).disabled=!guessers.length;
      else{clearTimeout(revealTimer);revealTimer=setTimeout(queue,Math.min(left+50,2147483647))}
    }
    return;
  }
  const m=mineFor(g);
  if(!clue){
    drawDial({});
    $("status").textContent=`${cname} is thinking of a clue…`;
    return;
  }
  $("clueShow").classList.remove("hidden");$("clueBy").textContent=`${cname}'s clue`;$("clueText").textContent=clue;clueSize(clue);
  const meP=byPid(store.pid);
  drawDial({needles:[...others,{v:m.v,color:meP?meP.hue:"var(--hot)",label:initial(store.name),me:true}],live:!m.locked});
  const sl=$("slider");sl.classList.remove("hidden");if(document.activeElement!==sl)sl.value=m.v;sl.disabled=!!m.locked;
  $("status").textContent=m.locked?`Locked in. ${lockedN} of ${guessers.length} ready.`:"Turn the dial, then lock in.";
  if(m.locked)btn("secondary","Change my guess",()=>lockGuess(g,m,false));
  else btn("primary","Lock in",()=>lockGuess(g,m,true));
}

/* ---------- input ---------- */
let guessTimer=null,lastGuessAt=0,lastGuessSent="";
// A soft tick each time the needle passes a notch (every 5), at most ~12 a second.
let lastTickAt=0;
function dialTick(a,b){
  if(Math.floor(a/5)===Math.floor(b/5))return;
  const now=Date.now();if(now-lastTickAt<80)return;
  lastTickAt=now;sfx("tick");
}
function sendGuessNow(){
  guessTimer=null;
  const gs=myPr.guess;if(!R||!gs)return;
  const key=JSON.stringify(gs);if(key===lastGuessSent)return;   // only send changes
  lastGuessSent=key;lastGuessAt=Date.now();
  R.presence({guess:gs}).catch(()=>{});
}
function setGuess(v){
  const g=game();if(!g||g.cluer===store.pid)return;const m=mineFor(g);if(m.locked)return;
  const prev=m.v;m.v=Math.round(clamp(v));m.touched=true;save();
  dialTick(prev,m.v);
  myPr.guess={rid:g.rid,v:m.v,locked:false};queue();   // my own dial moves at once
  if(guessTimer)return;                                // a send is already scheduled
  const wait=GUESS_SEND_MS-(Date.now()-lastGuessAt);
  if(wait<=0)sendGuessNow();else guessTimer=setTimeout(sendGuessNow,wait);
}
function lockGuess(g,m,locked){
  clearTimeout(guessTimer);guessTimer=null;
  m.locked=locked;if(locked)m.touched=true;save();
  const gs={rid:g.rid,v:m.v,locked};lastGuessSent=JSON.stringify(gs);lastGuessAt=Date.now();
  setPr({guess:gs});
}
function fromPointer(e){
  const svg=$("dial");const b=svg.getBoundingClientRect();if(!b.width)return;
  const x=(e.clientX-b.left)*220/b.width,y=(e.clientY-b.top)*124/b.height;
  let a=Math.atan2(CY-y,x-CX);if(a<0)a=x<CX?Math.PI:0;
  setGuess((Math.PI-a)/Math.PI*100);
}
let dragging=false;
$("dial").addEventListener("pointerdown",e=>{if(!$("dial").classList.contains("live"))return;dragging=true;try{$("dial").setPointerCapture(e.pointerId)}catch(_){}fromPointer(e)});
$("dial").addEventListener("pointermove",e=>{if(dragging)fromPointer(e)});
for(const ev of["pointerup","pointercancel"])$("dial").addEventListener(ev,()=>{dragging=false});
$("slider").addEventListener("input",e=>setGuess(e.target.value));
$("sendClue").addEventListener("click",()=>{
  const g=game();const t=$("clueIn").value.trim();if(!g||!t)return;
  const m=mineFor(g);m.clue=t;m.clueAt=Date.now();save();$("clueIn").value="";growClue();
  setPr({clue:{rid:g.rid,text:t}});
});
// The clue box grows with the text; Enter sends, Shift+Enter adds a line.
function growClue(){const t=$("clueIn");t.style.height="auto";t.style.height=Math.min(t.scrollHeight+4,220)+"px"}
$("clueIn").addEventListener("input",growClue);
$("clueIn").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("sendClue").click()}});
// Long clues get smaller type so they still fit.
function clueSize(text){const n=String(text||"").length;$("clueShow").classList.toggle("long",n>40&&n<=120);$("clueShow").classList.toggle("xlong",n>120)}

/* ---------- joining ---------- */
function cleanName(){return $("name").value.trim().slice(0,16)}
function joinErr(t){const e=$("joinErr");e.textContent=t||"";e.classList.toggle("hidden",!t)}
let busy=false;
function setBusy(on){busy=on;$("create").disabled=on;$("join").disabled=on}
async function create(){
  if(busy)return;const name=cleanName();
  if(!name){joinErr("Add your name first.");$("name").focus();return}
  setBusy(true);joinErr("");
  try{
    B.cleanup().catch(()=>{});
    let code="";
    for(let tries=0;tries<8;tries++){
      code="";for(let i=0;i<4;i++)code+=LETTERS[Math.random()*LETTERS.length|0];
      if(!(await B.roomExists(code)))break;
    }
    await enter(code);
  }catch(e){joinErr("Couldn't reach the game server. Check your connection and try again.")}
  finally{setBusy(false)}
}
async function joinExisting(){
  if(busy)return;const code=$("joinCode").value.trim().toUpperCase();
  if(!cleanName()){joinErr("Add your name first.");$("name").focus();return}
  if(!/^[A-Z]{4}$/.test(code)){joinErr("Room codes are 4 letters.");return}
  setBusy(true);joinErr("");
  try{
    if(!(await B.roomExists(code))){joinErr(`No room called ${code}. Check the code with the host.`);return}
    await enter(code);
  }catch(e){joinErr("Couldn't reach the game server. Check your connection and try again.")}
  finally{setBusy(false)}
}
async function enter(code){
  store.name=cleanName();
  store.t=store.t||{};if(store.code!==code||!store.t[code])store.t[code]=Date.now();
  store.code=code;store.lastRoom=code;save();
  if(location.hash!=="#"+code.toLowerCase())try{history.replaceState(null,"","#"+code.toLowerCase())}catch(e){}
  await connect();
}
async function connect(){
  show("vOff");$("offTitle").textContent="Connecting…";$("offText").textContent="Finding the other players.";
  const hueIdx=(typeof store.hue==="number")?store.hue:(store.hue=Math.floor(Math.random()*HUES.length));save();
  myPr={p:{name:store.name,hue:hueIdx,t:store.t[store.code]}};
  roomState={peers:{},game:null};
  try{
    R=await B.join(store.code,myPr,st=>{roomState=st;queue()},()=>{R=null;lost()});
  }catch(e){R=null;lost();return}
  reassert();
  startTimer();
  queue();
}
function lost(){
  stopTimer();
  show("vOff");$("emojiBar").classList.add("hidden");
  $("offTitle").textContent="Lost the connection";
  $("offText").textContent="Check your internet, then open the invite link again.";
  store.code=null;save();
  addBack();
}
function addBack(){
  if($("vOff").querySelector("button"))return;
  const b=document.createElement("button");b.className="alt";b.textContent="Back";b.onclick=()=>{b.remove();show("vJoin")};
  $("vOff").querySelector(".panel").appendChild(b);
}
async function leave(){
  stopTimer();
  clearTimeout(revealTimer);revealTimer=null;clearTimeout(guessTimer);guessTimer=null;lastGuessSent="";
  clearTimeout(reactTimer);reactTimer=null;reactPending=[];for(const k in seenReact)delete seenReact[k];
  const r=R;R=null;roomState={peers:{},game:null};myPr={};store.code=null;store.mine=null;store.lastRoom=null;save();
  try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
  $("codeTag").classList.add("hidden");$("emojiBar").classList.add("hidden");$("settingsPanel").classList.add("hidden");show("vJoin");
  if(r)try{await r.leave()}catch(e){}
}
$("create").addEventListener("click",create);
$("join").addEventListener("click",joinExisting);
$("joinCode").addEventListener("keydown",e=>{if(e.key==="Enter")$("join").click()});

const PROBLEMS={
  config:["Almost ready","The Firebase settings haven't been added yet. Paste them into config.js (the README shows how)."],
  anon:["One setting to turn on","Turn on Anonymous sign-in in Firebase (Authentication, then Sign-in method), then reload."],
  load:["Couldn't load the game","Check your connection and reload. If you opened the file straight from your computer, open it through the website instead."],
  net:["Couldn't reach the game server","Check your connection and reload."]
};
let started=false;
function start(backend,problem){
  if(started)return;started=true;
  if(!backend){
    const [t,x]=PROBLEMS[problem]||PROBLEMS.net;
    show("vOff");$("offTitle").textContent=t;$("offText").textContent=x;return;
  }
  B=backend;store.pid=B.uid;save();
  if(store.name)$("name").value=store.name;
  // Same tab reloading mid-game: go straight back in.
  if(store.code&&store.name){connect();return}
  const h=(location.hash||"").slice(1).toUpperCase();
  if(/^[A-Z]{4}$/.test(h))$("joinCode").value=h;
  show("vJoin");
  offerRejoin();
}
// Fresh visit: offer the last room only if it's still running with you in it.
async function offerRejoin(){
  const code=store.lastRoom;$("rejoin").classList.add("hidden");
  if(!code)return;
  let ok=false;
  try{ok=await B.wasIn(code)}catch(e){return}
  if(R||store.code)return;
  if(!ok){if(store.lastRoom===code){store.lastRoom=null;save()}return}
  const b=$("rejoin");b.textContent=`Rejoin ${code}`;b.classList.remove("hidden");
  b.onclick=()=>{if(!cleanName()){joinErr("Add your name first.");$("name").focus();return}b.classList.add("hidden");enter(code)};
}
setTimeout(()=>{if(!started)start(null,"load")},20000);
window.DialedIn={start,_debug:()=>({store,roomState,myPr,players:players(),game:game(),revealTimer})};
})();
