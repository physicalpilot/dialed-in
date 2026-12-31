/* Dialed In: the rules, whose turn it is, and joining rooms.
   backend.js talks to the network. screens.js shows whatever view() below describes. */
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
const HUES=["#ff5d4a","#19b58f","#8d6bff","#ff9d2e","#f04fa0","#4d7cff","#8bc926","#b8743c","#cfd4e6","#22b8e0"];
const GOAL=15, LS="dialedin.v2", SS="dialedin.room", LETTERS="ABCDEFGHJKLMNPQRSTUVWXYZ";
// How long the clue giver waits before the "Reveal now" button shows up.
// The round still reveals on its own as soon as every guesser locks in.
const REVEAL_AFTER_SECONDS=60;
// How long the clue giver has to give a clue. At zero everyone hears a buzzer,
// but the clue giver can still send it.
const CLUE_SECONDS=60;
// Two players: only the guesser scores, both get the same number of guesses, and the highest score wins.
// (With the usual rules the clue giver would get exactly the guesser's points, so every game would tie.)
// scores.duel marks such a game. It is not a player, and it goes away if a third person joins.
const DUEL_ROUNDS=8;
const isDuel=g=>"duel" in g.scores;
const best=g=>Math.max(...Object.keys(g.scores).filter(k=>k!=="duel").map(k=>g.scores[k]));
const isFinished=g=>isDuel(g)?g.round>=DUEL_ROUNDS:best(g)>=GOAL;
const SHUFFLES_PER_TURN=1; // reshuffles the clue giver gets per turn
const clueSecs=()=>typeof window.DialedInClueSeconds==="number"?window.DialedInClueSeconds:CLUE_SECONDS;
const now=()=>B&&B.serverNow?B.serverNow():Date.now();
// Live dials: each phone sends its dial position at most this often while turning it.
const GUESS_SEND_MS=125;
const revealAfterMs=()=>typeof window.DialedInRevealMs==="number"?window.DialedInRevealMs:REVEAL_AFTER_SECONDS*1000;
const UI=window.DialedScreens,Reactions=window.DialedReactions,Sound=window.DialedSound;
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
  const list=[...m.values()].sort((a,b)=>(a.t-b.t)||(a.pid<b.pid?-1:1));
  // Nobody shares a colour: a running game keeps the colours it has, then first come, first served.
  const kept=(roomState.game&&roomState.game.hues)||{},taken=new Set(Object.values(kept).map(h=>HUES[(h|0)%HUES.length]));
  for(const p of list){
    if(p.pid in kept)p.hue=HUES[(kept[p.pid]|0)%HUES.length];
    else if(taken.has(p.hue))p.hue=HUES.find(h=>!taken.has(h))||p.hue;
    taken.add(p.hue);
  }
  return list;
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
  if(ps.length===2)g.scores.duel=0;
  g.cluer=g.order[0];g.card=g.deck[0];g.clueStart=now();
  setPr({game:g});
}
function advance(g){
  const n={...g,scores:{...g.scores}};
  const present=new Set(players().map(p=>p.pid));
  let i=n.order.indexOf(n.cluer),next=null;
  for(let k=1;k<=n.order.length;k++){const c=n.order[(i+k)%n.order.length];if(present.has(c)){next=c;break}}
  n.cluer=next||store.pid;n.round=g.round+(isDuel(g)&&g.applied!==g.rid?0:1);   // a skipped turn doesn't use up a round
  n.di=(g.di+1)%n.deck.length;n.card=n.deck[n.di];n.rid=rid();n.results=null;n.shuffles=0;n.clueStart=now();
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
    if(isDuel(n)&&n.order.length>2){delete n.scores.duel;changed=true}   // a third player: back to the usual rules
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
      const cs=rows.length&&!isDuel(n)?Math.round(rows.reduce((a,r)=>a+r.s,0)/rows.length):0;
      n.scores[n.cluer]=(n.scores[n.cluer]||0)+cs;
      n.results={rid:n.rid,target,clue,rows,cs};n.applied=n.rid;changed=true;
    }
    if(changed){setPr({game:n});return}
    const done=n.applied===n.rid;
    const wantNext=players().some(p=>p.pr.next===n.rid);
    const wantSkip=players().some(p=>p.pr.skip===n.rid);
    if(done&&wantNext){
      if(isFinished(n))setPr({game:{...n,phase:"over"}});else advance(n);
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

/* ---------- what to show ---------- */
let revealTimer=null;
let rq=false;
function queue(){if(rq)return;rq=true;Promise.resolve().then(()=>{rq=false;tick()})}
function tick(){
  leaderTick();const g=game();cluerTick(g);
  if(!store.code||!R)return;
  const ps=players();roomSounds(g,ps);UI.render(view(g,ps));
}
/* Describes the current moment for screens.js. `key` changes when a new screen is needed. */
function view(g,ps){
  const ids=[...new Set([...(g?g.order:[]),...ps.map(p=>p.pid)])];
  const v={code:store.code,me:store.pid,goal:GOAL,people:ids.map(id=>({id,name:nameOf(g,id),color:hueOf(g,id),me:id===store.pid,here:ps.some(p=>p.pid===id),score:g?Number(g.scores[id])||0:0}))};
  if(g&&isDuel(g)){v.duel={round:g.round,rounds:DUEL_ROUNDS};v.goal=DUEL_ROUNDS/2*4}   // the most anyone can get
  const as=(kind,more)=>({...v,kind,key:kind+":"+(g?g.gid+":"+(kind==="over"?"":g.rid):""),...more});
  if(!g){const L=leader();return as("lobby",{duelGuesses:DUEL_ROUNDS/2,lead:!!(L&&L.me),leadName:L?L.name:"the host"})}
  if(g.phase==="over"){
    if(store.lastRoom){store.lastRoom=null;save()}     // a finished game isn't offered for rejoining
    const top=best(g),winners=Object.keys(g.scores).filter(p=>p!=="duel"&&g.scores[p]===top);
    return as("over",{winners,asked:myPr.again===g.gid});
  }
  const cl=byPid(g.cluer),clue=cl&&cl.pr.clue&&cl.pr.clue.rid===g.rid?String(cl.pr.clue.text||""):null;
  const guessers=ps.filter(p=>p.pid!==g.cluer),guessOf=p=>p.pr.guess&&p.pr.guess.rid===g.rid?p.pr.guess:null;
  Object.assign(v,{round:g.rid,cluer:g.cluer,card:CARDS[g.card%CARDS.length],tint:g.round,clue,total:guessers.length,locked:guessers.filter(p=>guessOf(p)&&guessOf(p).locked).length});
  const dials=guessers.filter(p=>p.pid!==store.pid&&guessOf(p)).map(p=>({id:p.pid,name:p.name,color:p.hue,v:clamp(guessOf(p).v),locked:!!guessOf(p).locked}));
  if(g.results&&g.results.rid===g.rid){
    const r=g.results,gained=id=>id===g.cluer?r.cs:(r.rows.find(x=>x.pid===id)||{s:0}).s;
    const before=Object.keys(g.scores).map(id=>g.scores[id]-gained(id));
    // The long reveal is for the first round, and for any round that could end the game.
    const full=g.round===1||(isDuel(g)?g.round>=DUEL_ROUNDS-1:Math.max(...before)+4>=GOAL);
    return as("reveal",{clue:r.clue,target:r.target,cluerPoints:r.cs,rows:r.rows.map(x=>({id:x.pid,v:x.v,points:x.s})),full,finished:isFinished(g),asked:myPr.next===g.rid});
  }
  if(!cl)return as("gone",{asked:myPr.skip===g.rid});
  const m=mineFor(g);
  if(g.cluer===store.pid){
    if(!m.clue){
      const used=g.shuffles>=SHUFFLES_PER_TURN,asked=!used&&myPr.shuffle&&myPr.shuffle.rid===g.rid&&Number(myPr.shuffle.n)>g.shuffles;
      const w=as("write",{target:m.target,shuffle:used?"used":asked?"asked":"free"});w.key+=":"+g.card;return w;   // a new card is a new screen
    }
    if(!m.clueAt){m.clueAt=Date.now();save()}
    const left=revealAfterMs()-(Date.now()-m.clueAt);
    if(left>0){clearTimeout(revealTimer);revealTimer=setTimeout(queue,Math.min(left+50,2147483647))}
    return as("watch",{clue:m.clue,target:m.target,guesses:dials,canReveal:left<=0});
  }
  if(!clue)return as("wait");
  const me=byPid(store.pid);
  return as("guess",{guesses:[...dials,{id:store.pid,name:me.name,color:me.hue,v:m.v,locked:!!m.locked,me:true}],mine:{v:m.v,locked:!!m.locked}});
}
function inviteLink(){return location.origin+location.pathname+"#"+String(store.code||"").toLowerCase()}
async function invite(){
  const url=inviteLink(),text=`Join my Dialed In room: ${store.code}`;
  if(navigator.share){try{await navigator.share({title:"Dialed In",text,url});return}catch(e){if(e&&e.name==="AbortError")return;console.warn("Sharing failed, copying the link instead",e)}}
  try{await navigator.clipboard.writeText(url);UI.toast("Invite link copied")}catch(e){UI.toast(url)}
}

/* ---------- things that happen to other players ---------- */
let heardRoom=null,heardPids=new Set(),heardLocks=new Set();
const lockKeys=(g,ps)=>new Set(g&&g.phase==="play"?ps.filter(p=>p.pid!==store.pid&&p.pr.guess&&p.pr.guess.rid===g.rid&&p.pr.guess.locked).map(p=>p.pid+":"+g.rid):[]);
const clueIn=(g,ps)=>{const c=ps.find(p=>p.pid===g.cluer);return !!(c&&c.pr.clue&&c.pr.clue.rid===g.rid)};
function roomSounds(g,ps){
  const pids=new Set(ps.map(p=>p.pid)),locked=lockKeys(g,ps);
  if(heardRoom!==store.code){                           // no sounds for people already here
    if(!Object.keys(roomState.peers||{}).length)return;  // wait until the room has loaded
    heardRoom=store.code;
  }else{
    if([...pids].some(p=>!heardPids.has(p)&&p!==store.pid))Sound.note("join",pids.size);
    if([...locked].some(k=>!heardLocks.has(k)))Sound.note("other",locked.size);   // each lock-in climbs a step
  }
  heardPids=pids;heardLocks=locked;Reactions.incoming(ps);
}

/* ---------- clue timer ---------- */
let timerLoop=null,buzzedRid=null;
function timerTick(){
  const g=R?game():null,ps=R?players():[];
  if(!g||g.phase!=="play"||!g.clueStart||(g.results&&g.results.rid===g.rid)||clueIn(g,ps)||!ps.some(p=>p.pid===g.cluer))return UI.timer(null);
  const left=clueSecs()*1000-(now()-g.clueStart);
  UI.timer(left);
  if(left<=0&&buzzedRid!==g.rid){
    buzzedRid=g.rid;
    if(left>-3000)Sound.play("buzzer");                // don't buzz for a time-out that happened before you got here
    if(g.cluer===store.pid)UI.toast("Time's up, but you can still send it");
  }
}
function startTimer(){if(!timerLoop)timerLoop=setInterval(timerTick,200)}
function stopTimer(){clearInterval(timerLoop);timerLoop=null}

/* ---------- input ---------- */
let guessTimer=null,lastGuessAt=0,lastGuessSent="";
function sendGuessNow(){
  guessTimer=null;
  const gs=myPr.guess;if(!R||!gs)return;
  const key=JSON.stringify(gs);if(key===lastGuessSent)return;   // only send changes
  lastGuessSent=key;lastGuessAt=Date.now();
  R.presence({guess:gs}).catch(()=>{});
}
function setGuess(v){
  const g=game();if(!g||g.cluer===store.pid)return;const m=mineFor(g);if(m.locked)return;
  m.v=Math.round(clamp(v));m.touched=true;save();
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
function sendClue(text){
  const g=game();if(!g)return;const m=mineFor(g);m.clue=text;m.clueAt=Date.now();save();setPr({clue:{rid:g.rid,text}});
}
function askShuffle(){
  const g=game();if(!g||g.shuffles>=SHUFFLES_PER_TURN)return;
  const k=myPr.shuffle&&myPr.shuffle.rid===g.rid?Number(myPr.shuffle.n)||0:0;setPr({shuffle:{rid:g.rid,n:Math.max(k,g.shuffles)+1}});
}
Reactions.init(r=>{if(R)R.presence({react:r}).catch(e=>console.warn("Reaction not sent",e))});
UI.init({
  start:newGame,invite,leave,sendClue,shuffle:askShuffle,guess:setGuess,
  revealNow:()=>reveal(game()),
  lock:on=>{const g=game();lockGuess(g,mineFor(g),on)},
  next:()=>setPr({next:game().rid}),skip:()=>setPr({skip:game().rid}),again:()=>setPr({again:game().gid})
});

/* ---------- joining ---------- */
function cleanName(){return $("name").value.trim().slice(0,16)}
function joinErr(t){const e=$("joinErr");e.textContent=t||"";e.hidden=!t}
let busy=false;
function setBusy(on){busy=on;$("create").disabled=on;$("join").disabled=on}
async function create(){
  if(busy)return;const name=cleanName();
  if(!name){joinErr("Add your name first.");$("name").focus();return}
  setBusy(true);joinErr("");
  try{
    let code="";
    for(let tries=0;tries<8;tries++){
      code="";for(let i=0;i<4;i++)code+=LETTERS[Math.random()*LETTERS.length|0];
      if(!(await B.roomExists(code)))break;
    }
    await B.clearOld(code);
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
  notice("Connecting","Finding the other players.");
  const hueIdx=(typeof store.hue==="number")?store.hue:(store.hue=Math.floor(Math.random()*HUES.length));save();
  myPr={p:{name:store.name,hue:hueIdx,t:store.t[store.code]}};
  roomState={peers:{},game:null};
  try{
    R=await B.join(store.code,myPr,st=>{roomState=st;queue()},()=>{R=null;lost()});
  }catch(e){R=null;lost();return}
  UI.page("play");
  reassert();
  startTimer();
  holdScreen();
  queue();
}
function notice(title,text,back){$("offTitle").textContent=title;$("offText").textContent=text;$("back").hidden=!back;UI.page("notice")}
function lost(){
  stopTimer();releaseScreen();store.code=null;save();
  notice("Lost the connection","Check your internet, then open the invite link again.",true);
}
$("back").addEventListener("click",()=>UI.page("home"));
$("retry").addEventListener("click",()=>location.reload());
/* Keep the phone awake during a game, where the browser allows it. */
let screenLock=null;
async function holdScreen(){
  if(!navigator.wakeLock||!R||document.hidden)return;
  try{screenLock=await navigator.wakeLock.request("screen")}catch(e){console.info("The phone may dim during the game",e)}
}
function releaseScreen(){if(screenLock){screenLock.release();screenLock=null}}
document.addEventListener("visibilitychange",holdScreen);
async function leave(){
  stopTimer();releaseScreen();
  clearTimeout(revealTimer);revealTimer=null;clearTimeout(guessTimer);guessTimer=null;lastGuessSent="";
  Reactions.reset();heardRoom=null;
  const r=R;R=null;roomState={peers:{},game:null};myPr={};store.code=null;store.mine=null;store.lastRoom=null;save();
  try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
  $("joinCode").value="";$("home").classList.remove("invited");UI.page("home");
  if(r)try{await r.leave()}catch(e){}
}
$("create").addEventListener("click",create);
$("join").addEventListener("click",joinExisting);
$("joinCode").addEventListener("keydown",e=>{if(e.key==="Enter")$("join").click()});
$("name").addEventListener("keydown",e=>{if(e.key==="Enter")$($("home").classList.contains("invited")?"join":"create").click()});

const PROBLEMS={
  config:["Almost ready","The Firebase settings haven't been added yet. Paste them into config.js (the README shows how)."],
  anon:["One setting to turn on","Turn on Anonymous sign-in in Firebase (Authentication, then Sign-in method), then reload."],
  load:["Couldn't load the game","Check your connection and reload. If you opened the file straight from your computer, open it through the website instead."],
  net:["Couldn't reach the game server","Check your connection and try again."],
  busy:["Too many players at once","Lots of phones on this Wi-Fi just joined. Switch to mobile data, or wait a few minutes and try again."],
  blocked:["This browser blocked the game","Open the link in Safari or Chrome instead. If you're already there, turn off any ad blocker or VPN for this page and try again."]
};
let started=false;
function start(backend,problem){
  if(B||(started&&!backend))return;started=true;   // a slow sign-in can still replace the "couldn't load" notice
  if(!backend){
    const [t,x]=PROBLEMS[problem]||PROBLEMS.net;
    notice(t,x);$("retry").hidden=false;return;
  }
  $("retry").hidden=true;B=backend;store.pid=B.uid;save();
  if(store.name)$("name").value=store.name;
  // Same tab reloading mid-game: go straight back in.
  if(store.code&&store.name){connect();return}
  const h=(location.hash||"").slice(1).toUpperCase();
  if(/^[A-Z]{4}$/.test(h)){$("joinCode").value=h;$("home").classList.add("invited")}   // came from an invite link
  UI.page("home");
  offerRejoin();
}
// Fresh visit: offer the last room only if it's still running with you in it.
async function offerRejoin(){
  const code=store.lastRoom;$("rejoin").hidden=true;
  if(!code)return;
  let ok=false;
  try{ok=await B.wasIn(code)}catch(e){return}
  if(R||store.code)return;
  if(!ok){if(store.lastRoom===code){store.lastRoom=null;save()}return}
  const b=$("rejoin");b.textContent=`Rejoin ${code}`;b.hidden=false;
  b.onclick=()=>{if(!cleanName()){joinErr("Add your name first.");$("name").focus();return}b.hidden=true;enter(code)};
}
setTimeout(()=>{if(!started)start(null,"load")},20000);
window.DialedIn={start,_debug:()=>({store,roomState,myPr,players:players(),game:game(),revealTimer})};
})();
