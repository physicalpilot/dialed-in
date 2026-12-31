/* Dialed In: plays the recordings in audio/. See CREDITS.md for where each one comes from.
   Music dips and goes muffled by game moment. Effects are pitched to fit its key (A minor).
   Phones only allow sound after a touch, so nothing is heard until the first tap or key. */
window.DialedSound=(()=>{
"use strict";
const V="?v=13",KEY="dialedin.music",VKEY="dialedin.audio";
const VARIANTS={tick:4,goat:3,fart:3};
const ONE=["tap","whoosh","other","clue","land","lock","roll","open","bull","good","miss","hop","win","join","leave","shuffle","start","note","dud","crown","lose","unlock","pop","buzzer","hurry","boo"];
const LOOP_START=.5,LOOP_LENGTH=81.70213,BEAT=60/94;           // the music file has half a second of overlap at each end
//            volume, low-pass Hz, seconds to get there
const MOODS={lobby:[.9,18000,.5],think:[.42,900,.35],hush:[0,400,.12],party:[.8,18000,.25]};
const PITCH_BY_POINTS={2:1,3:1.189,4:1.498};
const SCALE=[0,3,5,7,10,12,15,17,19,22,24];                       // semitones, a scale where every note fits the music
const names=["music",...ONE,...Object.entries(VARIANTS).flatMap(([n,c])=>[...Array(c).keys()].map(i=>n+i))];

let ac=null,fxBus,musicBus,filter,moodGain,started=0,mood="lobby",lastTick=0,turn=0;
const buffers={},lastPlayed={},listeners=[];
let muted=false,vol={music:.7,sfx:.8};
try{muted=localStorage.getItem(KEY)==="off";const v=JSON.parse(localStorage.getItem(VKEY)||"null");for(const k of["music","sfx"])if(v&&typeof v[k]==="number")vol[k]=Math.min(1,Math.max(0,v[k]))}catch(e){console.warn("Sound settings could not be read",e)}
const remember=()=>{try{localStorage.setItem(KEY,muted?"off":"on");localStorage.setItem(VKEY,JSON.stringify(vol))}catch(e){console.warn("Sound settings could not be saved",e)}};

const files=Object.fromEntries(names.map(n=>[n,fetch(`audio/${n}.mp3${V}`).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).catch(e=>{console.error(`Sound ${n} did not load`,e);return null})]));

function levels(){
  if(!ac)return;const t=ac.currentTime;
  fxBus.gain.setTargetAtTime(muted?0:vol.sfx/.8,t,.02);musicBus.gain.setTargetAtTime(muted?0:vol.music/.7,t,.02);
}
function applyMood(){
  if(!ac)return;const[g,f,s]=MOODS[mood],t=ac.currentTime;
  moodGain.gain.setTargetAtTime(g,t,s);filter.frequency.setTargetAtTime(f,t,s);
}
function wake(){
  if(ac){if(ac.state!=="running"&&!document.hidden)ac.resume().catch(e=>console.warn("Sound could not resume",e));return}
  ac=new(window.AudioContext||window.webkitAudioContext)();ac.resume();
  const out=ac.createDynamicsCompressor();out.threshold.value=-5;out.ratio.value=8;out.attack.value=.002;out.release.value=.12;out.connect(ac.destination);
  fxBus=ac.createGain();musicBus=ac.createGain();moodGain=ac.createGain();filter=ac.createBiquadFilter();filter.type="lowpass";filter.frequency.value=18000;
  fxBus.gain.value=musicBus.gain.value=0;moodGain.gain.value=0;fxBus.connect(out);moodGain.connect(filter).connect(musicBus).connect(out);levels();
  for(const n of names)files[n].then(async data=>{if(!data)return;try{buffers[n]=await new Promise((ok,no)=>ac.decodeAudioData(data,ok,no))}catch(e){console.error(`Sound ${n} could not be decoded`,e);return}if(n==="music")startMusic()});
}
function startMusic(){
  const s=ac.createBufferSource();s.buffer=buffers.music;s.loop=true;s.loopStart=LOOP_START;s.loopEnd=LOOP_START+LOOP_LENGTH;s.connect(moodGain);s.start(0,LOOP_START);started=ac.currentTime;applyMood();
}
function play(name,{rate=1,volume=1,gap=0,from=0}={}){
  if(!ac||ac.state!=="running"||muted||!vol.sfx)return;
  const n=VARIANTS[name]?name+(turn=(turn+1+(Math.random()*(VARIANTS[name]-1)|0))%VARIANTS[name]):name;
  if(!names.includes(n))throw new Error(`There is no sound called ${name}`);
  if(!buffers[n])return;                                       // still downloading
  const t=ac.currentTime;if(t-(lastPlayed[name]??-9)<gap)return;lastPlayed[name]=t;
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buffers[n];s.playbackRate.value=rate;g.gain.value=volume;s.connect(g).connect(fxBus);s.start(0,from);                  // from: seconds to skip at the start
}
for(const ev of["pointerdown","pointerup","touchend","keydown","click"])addEventListener(ev,wake,{capture:true,passive:true});
document.addEventListener("visibilitychange",()=>{if(!ac)return;if(document.hidden)ac.suspend();else wake()});

return{
  play,
  mood(m){if(!MOODS[m])throw new Error(`There is no music mood called ${m}`);if(m===mood)return;mood=m;applyMood()},
  tick(v){const n=performance.now();if(n-lastTick<45)return;lastTick=n;play("tick",{rate:.88+v/100*.3+Math.random()*.04,volume:.8+Math.random()*.4})},
  /* step 0, 1, 2... climbs the scale */
  note(name,step,volume=1){play(name,{rate:2**((SCALE[Math.max(0,step)%SCALE.length]-5)/12),volume})},
  land:pts=>pts?play("land",{rate:PITCH_BY_POINTS[pts]}):play("dud",{rate:.94+Math.random()*.12}),
  buzz(ms){if(navigator.vibrate)navigator.vibrate(ms)},
  beat:()=>(started?ac.currentTime-started:performance.now()/1000)/BEAT,   // so faces bob in time
  volumes:()=>({...vol}),isMuted:()=>muted,
  setVolume(k,v){vol[k]=Math.min(1,Math.max(0,v));remember();levels()},
  setMuted(m){muted=m;remember();levels();listeners.forEach(f=>f(m))},
  onMute:f=>listeners.push(f)
};
})();
