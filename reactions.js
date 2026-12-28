/* Dialed In: emoji reactions. They float up on every phone, and three of them make a noise. */
window.DialedReactions=(()=>{
"use strict";
const EMOJIS=["😂","🔥","😮","👏","💀","🎯","💩","🐐","BOO"],NOISES={"💩":"fart","🐐":"goat","BOO":"boo"};
const SEND_MS=300,MAX_PER_SEND=8,MAX_WAITING=24,MAX_FLOATS=40;
const Sound=window.DialedSound,bar=document.getElementById("emojiBar"),layer=document.getElementById("floats");
let send=null,waiting=[],timer=null,count=0,seen={};

function float(e){
  if(layer.childElementCount>=MAX_FLOATS)return;
  const s=document.createElement("span");s.className="float"+(e==="BOO"?" boo":"");s.textContent=e;
  s.style.left=8+Math.random()*78+"%";s.style.setProperty("--drift",Math.random()*60-30+"px");s.style.animationDuration=1.6+Math.random()*.8+"s";
  layer.appendChild(s);setTimeout(()=>s.remove(),2600);
}
const noise=e=>Sound.play(NOISES[e],{rate:.94+Math.random()*.12,gap:.35});
function flush(){
  timer=null;if(!waiting.length)return;
  count=Math.max(count+1,Date.now());send({n:count,e:waiting.splice(0,MAX_PER_SEND).join(" ")});
  if(waiting.length)timer=setTimeout(flush,SEND_MS);
}
function tap(e){
  float(e);Sound.buzz(8);if(NOISES[e])noise(e);else Sound.play("pop",{rate:.9+Math.random()*.3,gap:.09});
  if(waiting.length<MAX_WAITING)waiting.push(e);        // a burst beyond this only shows on your own phone
  if(!timer)timer=setTimeout(flush,SEND_MS);
}
bar.innerHTML=EMOJIS.map(e=>`<button type="button" data-sound="none" aria-label="${e==="BOO"?"Boo":"React "+e}">${e}</button>`).join("");
bar.addEventListener("click",e=>{const b=e.target.closest("button");if(b)tap(b.textContent)});

return{
  init(sender){send=sender},
  /* players: the room's players, each with their latest reaction in pr.react */
  incoming(players){
    for(const p of players){
      if(p.me)continue;const n=Number(p.pr.react&&p.pr.react.n)||0;
      if(!(p.pid in seen)){seen[p.pid]=n;continue}      // don't replay old ones
      if(n<=seen[p.pid])continue;seen[p.pid]=n;
      const list=String(p.pr.react.e||"").split(" ").filter(e=>EMOJIS.includes(e)).slice(0,MAX_PER_SEND);
      list.forEach((e,i)=>setTimeout(float,i*90,e));[...new Set(list.filter(e=>NOISES[e]))].forEach((e,i)=>setTimeout(noise,i*240,e));
    }
  },
  reset(){clearTimeout(timer);timer=null;waiting=[];seen={}}
};
})();
