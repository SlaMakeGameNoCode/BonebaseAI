// All poses are measured in reference pixels. X = character left, Y up, Z forward.
const TAU=Math.PI*2, DEG=Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t), mod=(v,n)=>((v%n)+n)%n;
const len=a=>Math.hypot(...a), sub=(a,b)=>a.map((n,i)=>n-b[i]), add=(a,b)=>a.map((n,i)=>n+b[i]);
const mul=(a,k)=>a.map(n=>n*k), unit=(a,d=[0,1,0])=>len(a)>.00001?mul(a,1/len(a)):d;
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0), lerp3=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const yaw3=([x,y,z],r)=>[x*Math.cos(r)+z*Math.sin(r),y,z*Math.cos(r)-x*Math.sin(r)];
const sides=['R','L'];
const JOINTS=['hips','chest','neck','head','top',...sides.flatMap(s=>['shoulder','elbow','hand','tip','hip','knee','ankle','toe'].map(n=>n+s))];
const LINK=[['hips','chest'],['chest','neck'],['neck','head'],['head','top'],
  ...sides.flatMap(s=>[['chest','shoulder'+s],['shoulder'+s,'elbow'+s],['elbow'+s,'hand'+s],['hand'+s,'tip'+s],['hips','hip'+s],['hip'+s,'knee'+s],['knee'+s,'ankle'+s],['ankle'+s,'toe'+s]])];
const labelSide=s=>s==='R'?'phải':'trái';
const BONES={head:['Đầu','neck','top',17],chest:['Thân','hips','neck',17],belt:['Hông','hips','chest',12],
  scarf:['Khăn','neck','tail',20]};
for(const s of sides) {
  const side=labelSide(s);
  for(const [id,name,a,b,d] of [['upper','Bắp tay','shoulder','elbow',10],['lower','Cẳng tay','elbow','hand',10],
    ['palm','Bàn tay','hand','tip',4],['thigh','Đùi','hip','knee',13],['leg','Cẳng chân','knee','ankle',12],
    ['foot','Bàn chân','ankle','toe',6],['weapon','Vũ khí','hand','blade',22]]) {
    BONES[id+s]=[name+' '+side,a+s,b+s,d];
  }
}
const clipDefaults=()=>[
  ['idle','Đứng',24,12],['walk','Đi bộ',16,12],['run','Chạy',12,16],['slash','Chém',16,18],['jump','Nhảy',18,16]
].map(([id,name,frames,fps])=>({id,name,frames,fps,kind:id,start:0,end:1}));
function keys(u,keys){
  for(let j=1;j<keys.length;j++) if(u<=keys[j][0]){
    const [t,...a]=keys[j-1], [t2,...b]=keys[j]; return lerp3(a,b,smooth(clamp((u-t)/(t2-t),0,1)));
  }
  return keys.at(-1).slice(1);
}
// Equal contact travel during stance. Solve limbs in 3D with a pole to avoid knee flips.
function hinge(root,end,a,b,pole) {
  const delta=sub(end,root),dir=unit(delta,[0,-1,0]),d=clamp(len(delta),Math.abs(a-b)+.01,a+b-.005);
  const along=(a*a+d*d-b*b)/(2*d),radius=Math.sqrt(Math.max(0,a*a-along*along));
  const side=unit(sub(pole,mul(dir,dot(dir,pole))),unit(cross(dir,[1,0,0])));
  return [add(root,add(mul(dir,along),mul(side,radius))),add(root,mul(dir,d))];
}
function stride(u,run){
  const contact=run?.34:.59, reach=run?9.6:7.6;
  if(u<contact) return [reach*(1-2*u/contact),3,0];
  const t=(u-contact)/(1-contact);
  return keys(t,run?[[0,-9.6,3,0],[.23,-18,13,1.08],[.49,-7,15,1.23],[.76,10.7,10,.32],[1,9.6,3,0]]:
    [[0,-7,3,0],[.25,-8,5,.63],[.5,0,7,.4],[.82,6,4,-.1],[1,7,3,0]]);
}
function builtin(kind,t) {
  const p={}, run=kind==='run',walk=kind==='walk', step=run||walk, attack=kind==='slash',jump=kind==='jump';
  const w=t*TAU, phase=Math.cos(w), wave=Math.sin(w);
  const [h,lean,twist]=attack?keys(t,[[0,24,.10,0],[.31,21,-.12,.72],[.50,20,.42,-.73],[.64,20,.38,-.65],[1,24,.10,0]]):
    jump?keys(t,[[0,26,0,0],[.14,18,.6,0],[.27,30,.15,.16],[.48,39,.27,.14],[.67,34,.35,-.1],[.82,19,.60,0],[1,26,0,0]]):
    step?[run?26-2.0*Math.cos(2*w-1.7):25.9-1.0*Math.cos(w*2-.1),run?.36+.03*wave:.10+.025*wave,(run?.3:.24)*phase]:
    [26+.4*wave,.04+.02*phase,.12+.05*wave];
  const thrust=attack?keys(t,[[0,0],[.29,-3],[.52,4],[.72,3],[1,0]])[0]:0;
  p.hips=[step?.75*wave:.28*wave,h,thrust];
  const up=[0,Math.cos(lean),Math.sin(lean)];
  p.chest=add(p.hips,mul(up,12)); p.neck=add(p.hips,mul(up,17));
  p.head=add(p.neck,[0,7.4,1.1+lean*1.7]);p.top=add(p.neck,[0,16.8,1.8+lean*3]);
  for(const s of sides){
    const sign=s==='R'?-1:1,v=mod(t+(s==='R'?0:.5),1);
    const hip=p['hip'+s]=add(p.hips,yaw3([3.9*sign,0,0],-.24*twist));
    const shoulder=p['shoulder'+s]=add(p.chest,add(mul(up,2),yaw3([7*sign,0,0],-twist)));
    let foot=[6.2*sign,3,sign*4.3],footPitch=0;
    if(step){const [z,y,a]=stride(v,run); foot=[4*sign,y,z];footPitch=a}
    if(attack)foot=[5*sign,3,-sign*9];
    if(jump){
      const air=Math.max(0,Math.sin(clamp((t-.16)/.65,0,1)*Math.PI));
      foot=[5*sign,Math.max(3,h-24)+air*(sign>0?6:3),sign*(2-13*air)];
      footPitch=air*(sign>0?1.1:.3);
    }
    const [knee,ankle]=hinge(hip,foot,13,12,[.17*sign,0,1]);
    p['knee'+s]=knee; p['ankle'+s]=ankle; p['toe'+s]=add(ankle,[.6*sign,-6*Math.sin(footPitch),6*Math.cos(footPitch)]);
    let arm=[3.5*sign,-16,5-sign*4.5+.6*wave], pole=[.43*sign,-.1,-1], bladeAngle=.45+.055*wave;
    if(step){
      const swing=-Math.cos(v*TAU-.26);
      arm=[sign*(run?1:2.4),run?-8+6*swing:-15.7+2.6*swing,(run?13.6:10)*swing+(run?4.1:2.3)];
      pole=[.24*sign,-.85,-1]; bladeAngle=run?3.36+.16*swing:3.65+.15*swing;
    }
    if(attack) {
      if(s==='R'){
        arm=keys(t,[[0,-3,-12,9],[.21,-6,3,-8],[.33,-1,12,-5],[.42,1,10,14],[.50,3,-3,19.5],[.62,6,-8,15],[.8,1,-11,11],[1,-3,-12,9]]);
        pole=[-1,-.2,-.65]; bladeAngle=keys(t,[[0,.8],[.28,2.35],[.37,2.2],[.46,.74],[.56,-.56],[.70,-.39],[1,.8]])[0];
      }else arm=keys(t,[[0,2,-14,-4],[.3,1,-4,16],[.51,5,-5,-15],[.7,5,-10,-8],[1,2,-14,-4]]);
    }
    if(jump){
      arm=keys(t,[[0,sign*3,-16,5],[.18,sign*4,-8,-14],[.36,sign*6,10,10],[.58,sign*9,4,7],[.84,sign*5,-7,-11],[1,sign*3,-16,5]]);
      bladeAngle=2.92-.2*wave;
    }
    const [elbow,hand]=hinge(shoulder,add(shoulder,arm),10,10,pole);
    p['elbow'+s]=elbow;p['hand'+s]=hand;p['tip'+s]=add(hand,mul(unit(sub(hand,elbow)),4));
    if(s==='R')p['blade'+s]=add(hand,mul([-.07,Math.sin(bladeAngle),Math.cos(bladeAngle)],22));
  }
  return extras(p,t,kind);
}
function extras(p,t,kind){
  for(const s of sides){
    if(!p['blade'+s]){
      const d=unit(sub(p['hand'+s],p['elbow'+s]));
      p['blade'+s]=add(p['hand'+s],mul(unit([.2*d[0],d[2],-d[1]],[0,0,1]),22));
    }
  }
  const wind=kind==='run'?4:kind==='slash'?2:0;
  p.tail=add(p.neck,[1.2+Math.cos(t*TAU)*2,-5+wind+Math.sin(t*TAU*2-.3)*2,-19-wind]);
  return p;
}
function poseAt(clip,frame,rig){
  if(rig.rig||rig.springs||clip.ik)return extendedPose(clip,frame,rig);
  return basePoseAt(clip,frame,rig);
}
function basePoseAt(clip,frame,rig){
  // Reverse the discrete frame sequence with the same index as keys and contacts.
  // A looping clip omits the duplicate end pose, so 1 - t is one frame late.
  const n=clip.frames,i=clip.reverse?n-1-frame:frame;
  const t=mix(clip.start,clip.end,i/(clip.kind==='import'&&!clip.cyclic?Math.max(n-1,1):n));
  let p;
  if(clip.kind==='import'){
    const samples=clip.samples,x=clamp(t,0,1)*(samples.length-1),i=Math.floor(x),j=Math.min(i+1,samples.length-1),l=x-i;
    p={};
    JOINTS.forEach((key,k)=>{p[key]=[0,1,2].map(axis=>mix(samples[i][3*k+axis],samples[j][3*k+axis],l))});
    // Interpolating points follows chords. Normalize segment directions before
    // rebuilding from the parent so a fast swing cannot shorten its bones.
    const raw={...p};
    const restore=(from,to,n)=>{
      const diff=sub(raw[to],raw[from]);
      p[to]=add(p[from],mul(unit(diff,[0,-1,0]),n));
    };
    restore('hips','chest',12);restore('hips','neck',17);
    restore('neck','head',7.5);restore('neck','top',17);
    for(const side of sides){
      for(const [a,b,d] of [['shoulder','elbow',10],['elbow','hand',10],['hand','tip',4],
          ['hip','knee',13],['knee','ankle',12],['ankle','toe',6]])restore(a+side,b+side,d);
    }
    if(clip.stationary!==false) {
      const drift=[p.hips[0],0,p.hips[2]];
      for(const k in p)p[k]=sub(p[k],drift);
    }
    extras(p,t,clip.kind);
  } else if(clip.kind==='pose')p={...clip.fixedPose};
  else if(rig.rig?.type==='fox')return foxWithEdits(clip,t,frame,rig);
  else p=builtin(clip.kind,t);
  let cfg=rig.shape;
  if(cfg&&clip.kind==='pose'&&clip.fixedShape){
    cfg=Object.fromEntries(Object.entries(cfg).map(([key,value])=>[key,value/clip.fixedShape[key]]));
  }
  if(cfg){
    const shift=mul(p.hips,cfg.legs-1);
    for(const key of ['hips','chest','neck','head','top','tail'])p[key]=add(p[key],shift);
    for(const s of sides){
      for(const key of ['hip','knee','ankle','toe'])p[key+s]=mul(p[key+s],cfg.legs);
      const sho=p['shoulder'+s],anchor=add(p.chest,mul(sub(add(sho,shift),p.chest),cfg.shoulders));
      for(const key of ['hand','tip','elbow','blade'])p[key+s]=add(anchor,mul(sub(p[key+s],sho),cfg.arms));
      p['shoulder'+s]=anchor;
    }
    const rise=mul(sub(p.neck,p.hips),cfg.torso-1);
    for(const key of ['chest','neck','head','top','tail',...sides.flatMap(s=>['shoulder','elbow','hand','tip','blade'].map(k=>k+s))])
      p[key]=add(p[key],rise);
  }
  if(clip.tracks)applyTracks(p,clip,frame,rig);
  if(clip.edits) {
    const mods=clip.edits[frame];
    if(mods)for(const [key,delta] of Object.entries(mods))if(p[key])p[key]=add(p[key],delta);
  }
  return p;
}
function projectPose(p,yaw,tilt){
  const out={},r=yaw*DEG, a=tilt*DEG;
  for(const key in p) {
    const [x,y,z]=yaw3(p[key],r);
    out[key]=[x,-y*Math.cos(a)+z*Math.sin(a),z*Math.cos(a)+y*Math.sin(a)];
  }
  return out;
}
