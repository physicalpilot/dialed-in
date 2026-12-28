/* Dialed In: the picture. The whole screen is the dial. It only draws what it is told,
   and knows nothing about rules or rooms. */
window.DialedStage=(()=>{
"use strict";
const{draw:drawFace,eyes:drawEyes,animate:animateFaces,INK}=window.DialedFaces;
const TAU=Math.PI*2,FONT="Bricolage, system-ui, sans-serif";
const PALETTES=[["#ffcf33","#ff8ab8"],["#62e6bb","#b3a4ff"],["#74d0ff","#ffa45c"],["#ff9d8a","#a5e65a"],["#ffb3e6","#5fdce6"],["#ffe066","#8fb4ff"]];
const GLOOM=["#8d9bb8","#7484a6"];                    // what losing looks like
const ZONE_GAP=.231;                               // .11 s, in step with the notes in open.mp3
const BASE=166;                                    // height of the strip under the dial
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
const cv=document.getElementById("stage"),x=cv.getContext("2d"),phone=document.getElementById("phone");
let W=390,H=780,CY=628,RAD=185;

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,easeOut=t=>1-(1-clamp(t))**3;
const pop=t=>{t=clamp(t);const c=1.9;return 1+(c+1)*(t-1)**3+c*(t-1)**2};
const angle=v=>-Math.PI*(1-v/100),at=(v,r)=>{const a=angle(v);return[W/2+Math.cos(a)*r,CY+Math.sin(a)*r]};

/* mode: "idle" (needle sways), "dial" (a round), "plain" (one colour, for the scores),
   "win" (turning sun rays) or "lose" (rain, and the needle flops over) */
const S={mode:"idle",pal:PALETTES[0],from:null,wipe:1,aim:50,v:50,speed:0,target:null,peek:0,peekTo:0,dark:0,darkTo:0,spot:50,spotTo:50,beam:0,out:false,open:0,punch:0,freeze:0,rings:[],zaps:[],opening:false,shake:0,flash:0,hit:0,hitZone:0,people:[],bits:[]};

function resize(){
  const b=phone.getBoundingClientRect(),r=Math.min(2.5,devicePixelRatio||1);if(!b.width)return;
  const safe=parseFloat(getComputedStyle(document.getElementById("safe")).height)||0;
  W=b.width;H=b.height;cv.width=W*r;cv.height=H*r;x.setTransform(r,0,0,r,0,0);
  CY=H-BASE-safe;RAD=Math.max(90,Math.min(W*.475,CY-270));phone.style.setProperty("--rad",RAD+"px");
}

/* ---------- parts ---------- */
function slice(a,b,r,color){x.fillStyle=color;x.beginPath();x.moveTo(W/2,CY);x.arc(W/2,CY,r,angle(clamp(a,0,100)),angle(clamp(b,0,100)));x.fill()}
function halves(pal){x.fillStyle=pal[1];x.fillRect(0,0,W,H);slice(0,S.v,1600,pal[0])}
function background(){
  if(S.wipe>=1||!S.from)return halves(S.pal);
  halves(S.from);x.save();x.beginPath();x.arc(W/2,CY,easeOut(S.wipe)*1100,0,TAU);x.clip();halves(S.pal);x.restore();
}
function drawTarget(k){
  if(k<=0||S.target===null)return;const t=S.target,r=1500*easeOut(k);
  const zone=n=>pop((k-ZONE_GAP*(n-2))/.5);        // the 2s open first, then the 3s, then the 4
  for(const[n,half,c]of[[2,13.5,"rgba(255,255,255,.4)"],[3,8.5,"rgba(255,255,255,.6)"],[4,3.5,"#fff"]]){const w=half*zone(n);if(w>0)slice(t-w,t+w,r,c)}
  x.fillStyle=INK;x.textAlign="center";x.textBaseline="middle";
  for(const[d,n]of[[0,4],[-6,3],[6,3],[-11,2],[11,2]]){
    const v=t+d;if(v<2||v>98)continue;
    const[a,b]=at(v,Math.min(RAD*1.12,(W/2-14)/Math.max(.01,Math.abs(Math.cos(angle(v))))));   // stay on screen
    const s=zone(n)*(1+.5*(n===S.hitZone?S.hit:0));if(s<=.02)continue;
    x.font=`800 ${Math.max(1,(n===4?30:21)*s)}px ${FONT}`;x.fillText(n,a,b);
  }
}
/* Before the reveal: everything goes dark except a hunting spotlight, then the dark opens from the target. */
function drawDark(){
  if(S.dark<=.01)return;
  const centre=S.opening?S.target:S.spot,half=S.opening?mix(3,102,easeOut(S.open*1.15)):S.out?0:5+S.beam*5;
  if(half>=101){S.dark=S.darkTo=0;return}                     // fully open
  x.save();x.globalAlpha=S.out?1:S.dark*.93;x.fillStyle=INK;x.beginPath();x.rect(0,0,W,H);
  if(S.darkTo&&half>0){x.moveTo(W/2,CY);x.arc(W/2,CY,1600,angle(centre-half),angle(centre+half));x.closePath()}
  x.fill("evenodd");x.restore();
}
function ticks(){
  if(S.out)return;
  x.strokeStyle=S.dark>.5?"#fff":INK;x.lineCap="round";
  for(let i=0;i<=40;i++){
    const near=Math.max(0,1-Math.abs(i*2.5-S.v)/8),[a,b]=at(i*2.5,RAD),[c,d]=at(i*2.5,RAD-(i%4?6:12)-near*12);
    x.globalAlpha=.25+near*.75;x.lineWidth=i%4?2:3.5;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke();
  }
  x.globalAlpha=1;
}
function needle(a,b,width,color){x.strokeStyle=color;x.lineWidth=width;x.lineCap="round";x.beginPath();x.moveTo(W/2,CY);x.lineTo(a,b);x.stroke()}
function person(p,beat){
  const crowd=S.people.length>5,r=(p.me?25:crowd?15:19)*(1+(p.points===4?.25*clamp(p.shown):0)),lanes=crowd?[.74,.6,.46,.32]:[.7,.52,.36];
  const reach=RAD*(p.me?.88:lanes[p.lane%lanes.length])*pop(p.out),[a,b]=at(p.v,reach),y=b-Math.sin(clamp(p.hop)*Math.PI)*22;
  const look=clamp((S.dark>.4?S.spot-p.v:p.to-p.v)/20,-1,1);p.spot=[a,y,r];
  if(S.out)return drawEyes(x,a,y,r,p.color,look);
  const lit=S.dark>.4&&Math.abs(S.spot-p.v)<6,shiver=lit&&!still?Math.sin(performance.now()/18+p.lane)*2.2:0,w=clamp(p.wilt),side=a>W/2?1:-1,fx=clamp(a+side*w*r*.7,r+5,W-r-5)+shiver,fy=mix(y,Math.min(CY-r*.6,y+r*1.5),w);
  const[c,d]=at(p.v,reach*(1-.12*w)),stalk=(width,color)=>{x.strokeStyle=color;x.lineWidth=width;x.lineCap="round";x.beginPath();x.moveTo(W/2,CY);if(w<.02)x.lineTo(a,b);else x.quadraticCurveTo(c,d-r*.5*w,fx,fy);x.stroke()};
  if(p.me)stalk(11,INK);else{stalk(crowd?7:9,INK);stalk(crowd?3.5:5,p.color)}
  const lean=still?0:clamp(p.me?S.speed/900:0,-.5,.5)+side*w*.45,sway=still?0:Math.sin((beat+p.lane*.5)*Math.PI)*.045*(p.mood==="lock"?.3:1);
  x.save();x.translate(fx,fy);x.rotate(lean);drawFace(x,0,0,r,p.color,p.mood,look,clamp(sway+p.sq,-.35,.35));x.restore();p.spot=[fx,fy,r];
}
/* Picks the side of a face where its label covers the fewest other faces, once, so it never jumps about. */
function tagSpot(p,w,r){
  const[a,b]=p.spot,side=r+w/2+3;
  const cost=([dx,dy])=>{const tx=a+dx,ty=b+dy;let c=Math.max(0,w/2+4-tx,tx+w/2+4-W)*3;for(const o of S.people)if(o.spot){const[u,v,q]=o.spot;c+=Math.max(0,w/2+q-Math.abs(tx-u))*Math.max(0,13+q-Math.abs(ty-v))}return c};
  return[[a>W/2?side:-side,-r*.75],[a>W/2?-side:side,-r*.75],[0,-r-17],[a>W/2?side:-side,r*.5],[0,r+17]].reduce((x,y)=>cost(y)<cost(x)?y:x);
}
function tag(p){
  if(p.points===undefined||!p.spot)return;
  if(S.people.length>5&&!p.me&&p.points!==4)return;     // in a crowd the faces say enough
  const[a,b,r]=p.spot,s=pop(p.shown),text=(S.people.length>4||p.me?"":p.name.slice(0,9)+" ")+(p.points?"+"+p.points:"0");
  x.font=`800 ${Math.max(1,(S.people.length>5?15:17)*s)}px ${FONT}`;
  const w=x.measureText(text).width+16*s,h=25*s;
  if(!p.tagAt)p.tagAt=tagSpot(p,(text.length*10+18),r);
  const tx=clamp(a+p.tagAt[0],w/2+4,W-w/2-4),ty=b+p.tagAt[1];
  x.fillStyle=p.points?INK:"#fff";x.beginPath();x.roundRect(tx-w/2,ty-h/2,w,h,h/2);x.fill();
  x.fillStyle=p.points?"#fff":INK;x.textAlign="center";x.textBaseline="middle";x.fillText(text,tx,ty+1);
}
/* A ring that runs out from the hub, and a beam down the line of a guess as it scores. */
function rings(dt){
  S.rings=S.rings.filter(r=>r.age<1);
  for(const r of S.rings){r.age+=dt*1.9;const k=clamp(r.age);x.globalAlpha=(1-k)*.8;x.strokeStyle=r.color;x.lineWidth=r.width*(1-k)+1;x.beginPath();x.arc(W/2,CY,28+easeOut(k)*r.reach,Math.PI,0);x.stroke()}
  x.globalAlpha=1;
}
function zaps(dt){
  S.zaps=S.zaps.filter(z=>z.age<1);
  for(const z of S.zaps){z.age+=dt*2.6;const k=clamp(z.age);x.globalAlpha=(1-k)*.85;slice(z.v-2.4*(1-k),z.v+2.4*(1-k),1500,z.color)}
  x.globalAlpha=1;
}
function rays(beat){
  x.fillStyle="#ffcf33";x.fillRect(-20,-20,W+40,H+40);x.fillStyle="#ffe58a";
  const cy=H*.27,turn=still?0:beat*.09;
  for(let i=0;i<12;i++){const a=turn+i*TAU/12;x.beginPath();x.moveTo(W/2,cy);x.arc(W/2,cy,1600,a,a+TAU/24);x.fill()}
}
function rain(dt){
  if(!still&&S.bits.length<70)for(let i=0;i<2;i++)S.bits.push({drop:true,x:Math.random()*W,y:-20,vx:0,vy:420+Math.random()*260,age:0,size:9+Math.random()*9});
}
function confetti(dt){
  S.bits=S.bits.filter(b=>b.y<H+40&&b.age<4);
  for(const b of S.bits){
    b.age+=dt;
    if(b.drop){b.y+=b.vy*dt;x.fillStyle="#ffffff66";x.beginPath();x.roundRect(b.x,b.y,3,b.size,2);x.fill();continue}
    b.vy+=900*dt;b.vx*=.99;b.x+=b.vx*dt;b.y+=b.vy*dt;b.turn+=b.spin*dt;
    x.save();x.translate(b.x,b.y);x.rotate(b.turn);x.fillStyle=b.color;x.beginPath();x.moveTo(0,0);x.arc(0,0,b.size,-.45,.45);x.fill();x.restore();
  }
}

/* ---------- movement ---------- */
function move(dt,beat){
  if(S.mode==="lose")S.aim=97;else if(S.mode!=="dial")S.aim=50+Math.sin(beat*Math.PI/2)*(still?0:26);
  for(let i=0;i<4;i++){S.speed+=((S.aim-S.v)*900-S.speed*44)*dt/4;S.v+=S.speed*dt/4}   // a spring, so the dial has weight
  S.wipe=Math.min(1,S.wipe+dt*2.1);S.peek+=clamp(S.peekTo-S.peek,-dt*5,dt*2.6);S.dark+=clamp(S.darkTo-S.dark,-dt*6,dt*3.2);
  S.spot+=(S.spotTo-S.spot)*(1-Math.exp(-dt*22));S.beam*=Math.exp(-dt*9);S.hit*=Math.exp(-dt*6);S.punch*=Math.exp(-dt*7);
  if(S.opening)S.open=Math.min(1,S.open+dt*2.1);S.shake*=Math.exp(-dt*9);S.flash=Math.max(0,S.flash-dt*2.6);
  for(const p of S.people){
    p.out=Math.min(1,p.out+dt*2.2);p.hop=Math.min(1,p.hop+dt*2.6);if(p.points!==undefined)p.shown=Math.min(1,p.shown+dt*3.5);
    for(let i=0;i<4;i++){p.sqv+=(-p.sq*520-p.sqv*15)*dt/4;p.sq+=p.sqv*dt/4}                       // squash and stretch
    if(p.hop>=1&&p.air){p.air=false;p.sqv+=4}else if(p.hop<1)p.air=true;
    p.wilt+=((p.points===0?1:0)-p.wilt)*(1-Math.exp(-dt*7));
    if(p.me)p.v=S.v;else p.v+=(p.to-p.v)*(1-Math.exp(-dt*9));
  }
}
let last=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.04,(now-last)/1000),beat=window.DialedSound.beat();last=now;
  if(S.freeze>0)S.freeze-=dt;else move(dt,beat);                // holding still for a moment makes a hit feel heavy
  x.save();if(!still&&S.shake>.3)x.translate((Math.random()-.5)*S.shake,(Math.random()-.5)*S.shake);
  if(!still&&S.punch>.004){const z=1+S.punch*.09;x.translate(W/2,CY);x.scale(z,z);x.translate(-W/2,-CY)}
  if(S.mode==="win")rays(beat);
  else if(S.mode==="plain"){x.fillStyle=S.pal[0];x.fillRect(-20,-20,W+40,H+40)}
  else{
    background();drawTarget(Math.max(S.peek,S.open));zaps(dt);drawDark();
    x.fillStyle=S.dark>.5&&!S.opening?INK:S.pal[1];x.fillRect(-20,CY,W+40,H);ticks();rings(dt);
    if(S.mode!=="dial")needle(...at(S.v,RAD*.88),11,INK);else[...S.people].sort((a,b)=>a.me-b.me).forEach(p=>person(p,beat));
    x.fillStyle=INK;x.beginPath();x.arc(W/2,CY,28,Math.PI,0);x.fill();
    if(S.mode==="dial")S.people.forEach(tag);
  }
  if(S.mode==="lose")rain(dt);
  confetti(dt);x.restore();
  if(S.flash>0){x.globalAlpha=S.flash;x.fillStyle="#fff";x.fillRect(0,0,W,H);x.globalAlpha=1}
  animateFaces(beat,still);
}

/* ---------- what the screens can ask for ---------- */
function palette(i){const next=PALETTES[i%PALETTES.length];if(next!==S.pal){S.from=S.pal;S.pal=next;S.wipe=0}phone.style.setProperty("--left",next[0]);phone.style.setProperty("--right",next[1])}
return{
  start(){resize();new ResizeObserver(resize).observe(phone);requestAnimationFrame(frame)},
  idle(){Object.assign(S,{mode:"idle",people:[],peekTo:0,peek:0,open:0,opening:false,darkTo:0,out:false,target:null});palette(0)},
  win(){Object.assign(S,{mode:"win",people:[],open:0,opening:false,peekTo:0,peek:0,bits:[],flash:still?0:1})},
  lose(){Object.assign(S,{mode:"lose",people:[],open:0,opening:false,peekTo:0,peek:0,target:null,bits:[],from:S.pal,pal:GLOOM,wipe:0})},
  plain(){S.mode="plain";S.people=[]},
  /* A fresh round. Pass the target only on the clue giver's phone. */
  round(paletteIndex,target=null){palette(paletteIndex);Object.assign(S,{mode:"dial",people:[],aim:50,target,peekTo:target===null?0:1,open:0,opening:false,dark:0,darkTo:0,out:false,rings:[],zaps:[],bits:[]})},
  aim(v){S.aim=v},
  /* people: [{id,name,color,v,me,locked}] */
  people(list){
    S.people=list.map((n,i)=>{
      const p=S.people.find(q=>q.id===n.id)||{out:0,hop:1,shown:0,v:50,sq:0,sqv:0,wilt:0};
      if(n.locked&&p.mood&&p.mood!=="lock"){p.hop=0;ring(p.color,.7)}
      return Object.assign(p,{id:n.id,name:n.name,color:n.color,me:!!n.me,to:n.v,lane:i,mood:n.locked?"lock":"think"});
    });
  },
  mood(m){S.people.forEach(p=>p.mood=m)},
  blackout(){S.darkTo=1;S.peekTo=0},
  /* Snaps to a place on the dial. Whoever is standing there jumps. */
  spotlight(v){S.spotTo=clamp(v,2,98);S.beam=1;S.punch=.35;S.people.forEach(p=>{if(Math.abs(p.v-S.spotTo)<6)p.sqv+=7})},
  lightsOut(){S.out=true},
  reveal(target,instantly){Object.assign(S,{target,opening:true,out:false,spot:target,spotTo:target});if(instantly){S.open=1;S.dark=S.darkTo=0;return}
    S.shake=26;S.freeze=still?0:.07;S.punch=1;ring("#fff",1.6);ring(INK,1);S.people.forEach(p=>p.sqv-=8)},
  score(id,points,instantly){const p=S.people.find(q=>q.id===id);if(!p)return;Object.assign(p,{points,tagAt:null,shown:instantly?1:0,hop:instantly||!points?1:0,wilt:instantly&&!points?1:0,mood:points===4?"joy":points?"calm":"sad"});if(instantly)return;
    if(points){S.zaps.push({v:p.me?S.v:p.to,color:p.color,age:0});S.hit=1;S.hitZone=points;S.punch=points*.12}else p.sqv+=6;
    if(points===4)burst(26,[p.color,"#fff",INK])},
  burst,ring,shake(n){S.shake=n},punch(n){S.punch=n},flash(){if(!still)S.flash=.8},still,
  /* Where a touch points on the dial, 0 to 100, or null on the hub. */
  valueAt(e){const b=cv.getBoundingClientRect(),dx=e.clientX-b.left-W/2,dy=Math.max(0,CY-(e.clientY-b.top));return Math.hypot(dx,dy)<14?null:(1-Math.atan2(dy,dx)/Math.PI)*100}
};
function ring(color="#fff",size=1){if(!still)S.rings.push({color,reach:RAD*1.5*size,width:16*size,age:0})}
function burst(n,colors=[...S.pal,"#fff",INK]){
  for(let i=0;i<(still?n/5:n);i++){const a=-Math.PI*Math.random(),s=350+Math.random()*750;S.bits.push({x:W/2,y:CY,vx:Math.cos(a)*s*.6,vy:Math.sin(a)*s,turn:Math.random()*TAU,spin:(Math.random()-.5)*12,size:7+Math.random()*13,color:colors[i%colors.length],age:0})}
}
})();
