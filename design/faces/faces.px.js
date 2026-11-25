// Monochrome OLED artwork. Coordinates are native 128 × 64 pixels.
// Sad and Angry are extracted unchanged; new faces share their side brackets.
pal({ k: '#000000', w: '#ffffff' });
include('originals.px.js');
function stroke(c, points, width=3) {
  for(let i=0;i<points.length-2;i+=2) c.line(points[i],points[i+1],points[i+2],points[i+3],'w',width);
}
function face(name, draw) { sprite(name, {w:128,h:64}, stamp('_frame',0,0), draw); }
function happyEye(c,x) { stroke(c,[x-9,29,x-6,24,x,21,x+6,24,x+9,29],3); }
function heart(c,x,y) {
  c.circ(x-5,y,6,'w'); c.circ(x+5,y,6,'w');
  c.poly([x-11,y,x+12,y,x+9,y+8,x,y+17,x-9,y+8],'w');
}
function openSmile(c,wide=15) {
  c.ellipse(64,41,wide,10,'w'); c.rect(45,29,39,9,'k');
  c.rect(57,43,14,3,'k');
}
face('happy', c=>{ happyEye(c,36); happyEye(c,92); openSmile(c,16); });
face('surprised', c=>{
  c.ellipse(36,26,9,12,'w');c.ellipse(92,26,9,12,'w');
  c.ellipse(64,46,7,9,'w');c.ellipse(64,46,3,5,'k');
  stroke(c,[28,11,36,9,44,11],2);stroke(c,[84,11,92,9,100,11],2);
});
face('love', c=>{
  heart(c,36,22);heart(c,92,22);
  stroke(c,[54,43,58,47,64,49,70,47,74,43],3);
});
face('sleepy', c=>{
  for(const x of [36,92]) {
    c.ellipse(x,29,10,9,'w'); c.rect(x-12,18,24,12,'k');
    c.rect(x-10,27,20,3,'w');
  }
  c.ellipse(64,46,6,8,'w');c.ellipse(64,46,3,5,'k');
});
face('excited', c=>{
  stroke(c,[26,20,40,28,26,36],3);stroke(c,[102,20,88,28,102,36],3);
  c.ellipse(64,40,18,14,'w'); c.rect(44,24,40,12,'k');
  c.ellipse(64,49,9,4,'k');
  stroke(c,[45,8,47,13],2);stroke(c,[83,8,81,13],2);
});
face('confused', c=>{
  c.ellipse(35,29,9,11,'w');c.ellipse(93,31,8,5,'w');
  stroke(c,[25,13,34,9,43,14],3);stroke(c,[85,19,101,19],3);
  stroke(c,[52,47,61,43,68,48,77,44],3);
});
face('thinking', c=>{
  for(const x of [36,92]) {
    c.ellipse(x,29,10,10,'w');c.ellipse(x+4,25,5,6,'k');
  }
  stroke(c,[25,12,33,9,43,11],3);stroke(c,[83,16,101,16],3);
  stroke(c,[59,47,65,45,71,46],3);
});
function asleep(c,phase=0) {
  for(const x of [36,92]) stroke(c,[x-10,29,x-6,33,x,35,x+6,33,x+10,29],3);
  c.ellipse(64,47,3,2,'w');
  c.text(102-phase,12-phase,'Z','w');
  c.text(110-phase,5-phase,'Z','w');
}
face('asleep',c=>asleep(c,0));
face('asleep_1',c=>asleep(c,1));
face('asleep_2',c=>asleep(c,2));
sheet('faces', ['happy','sad','angry','surprised','love','sleepy','excited','confused','thinking','asleep'], {cols:2,pad:8});
