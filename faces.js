/* Dialed In: the player characters. mood: calm, think, lock, shock, joy, sad */
window.DialedFaces=(()=>{
"use strict";
const INK="#15121c",TAU=Math.PI*2;
/* so they don't all blink together */
const seed=c=>parseInt(c.slice(1),16)%39/10;
function draw(x,px,py,r,color,mood="calm",look=0,sq=0){
 x.save();x.translate(px,py);x.scale(1+sq,1-sq);x.lineCap='round';x.lineJoin='round';
 x.fillStyle=color;x.strokeStyle=INK;x.lineWidth=Math.max(2.5,r*.13);x.beginPath();x.arc(0,0,r,0,TAU);x.fill();x.stroke();
 const ex=r*.36,ey=-r*.14,lx=look*r*.13,blink=(performance.now()/1000+seed(color))%3.9<.13;
 if(mood==='joy'||mood==='lock'||blink){x.lineWidth=r*.15;for(const s of[-1,1]){x.beginPath();if(mood==='joy')x.arc(s*ex,ey+r*.1,r*.19,Math.PI,0);else{x.moveTo(s*ex-r*.17,ey);x.lineTo(s*ex+r*.17,ey)}x.stroke()}}
 else{const er=mood==='shock'?r*.31:r*.25;for(const s of[-1,1]){x.fillStyle='#fff';x.beginPath();x.arc(s*ex,ey,er,0,TAU);x.fill();x.fillStyle=INK;x.beginPath();x.arc(s*ex+lx,ey+(mood==='sad'?r*.09:mood==='think'?-r*.07:0),mood==='shock'?r*.09:r*.14,0,TAU);x.fill()}}
 x.fillStyle=INK;x.lineWidth=r*.13;x.beginPath();if(mood==='joy'){x.arc(0,r*.2,r*.42,0,Math.PI);x.closePath();x.fill();x.fillStyle='#ff6f7d';x.beginPath();x.ellipse(0,r*.47,r*.2,r*.11,0,0,TAU);x.fill()}
 else if(mood==='shock'){x.ellipse(0,r*.46,r*.15,r*.22,0,0,TAU);x.fill()}else if(mood==='sad'){x.arc(0,r*.68,r*.27,Math.PI*1.15,Math.PI*1.85);x.stroke()}
 else if(mood==='think'){x.moveTo(-r*.16,r*.42);x.lineTo(r*.2,r*.36);x.stroke()}else{x.arc(0,r*.2,r*.3,Math.PI*.2,Math.PI*.8);x.stroke()}
 x.restore();
}
/* Lights out: only the eyes show. */
function eyes(x,px,py,r,color,look=0){
 for(const s of[-1,1]){x.fillStyle='#fff';x.beginPath();x.arc(px+s*r*.36,py-r*.14,r*.3,0,TAU);x.fill();x.fillStyle=INK;x.beginPath();x.arc(px+s*r*.36+look*r*.12,py-r*.14,r*.11,0,TAU);x.fill()}
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
/* A face in the page. animate() keeps every one of them alive. */
const html=(color,mood,size)=>`<canvas class="f" aria-hidden="true" data-c="${esc(color)}" data-m="${mood}" width="${size*2+12}" height="${size*2+12}" style="width:${size+6}px;height:${size+6}px"></canvas>`;
function animate(beat,still){
  document.querySelectorAll("canvas.f").forEach((c,i)=>{
    const g=c.getContext("2d"),r=(c.width-12)/2*.9;g.clearRect(0,0,c.width,c.height);
    draw(g,c.width/2,c.height/2,r,c.dataset.c,c.dataset.m,Math.sin(beat*.4+i)*.8,still?0:Math.sin((beat+i*.5)*Math.PI)*.045);
  });
}
return{draw,eyes,html,animate,esc,INK};
})();
