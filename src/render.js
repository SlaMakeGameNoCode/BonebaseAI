// A single rasterizer is shared by the viewport, frame strip, PNG, GIF and Aseprite.
const imageXY=(m,x,y)=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
function localXY(m,x,y){
  const u=x-m.e,v=y-m.f;
  return [(m.d*u-m.c*v)/m.det,(m.a*v-m.b*u)/m.det];
}
function boundsOf(m,w,h) {
  const pts=[[0,0],[0,h],[w,h],[w,0]].map(([x,y])=>imageXY(m,x,y));
  const xs=pts.map(t=>t[0]),ys=pts.map(t=>t[1]);
  return [Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),Math.ceil(Math.max(...xs)),Math.ceil(Math.max(...ys))];
}
function renderOrder(bone,joints,fox=false){
  if(fox&&bone==='bone-plume')return joints.neck[2]>=joints.hips[2]?-38:16;
  if(extended(bone))return 6+clamp((joints[boneEnd(bone)][2]-joints.hips[2])*.2,-3,3);
  const side=bone.at(-1),type=bone.slice(0,-1);
  if(fox){
    const near=joints.neck[2]>=joints.hips[2];
    if(bone==='head')return near?18:-55;
    if(bone==='scarf')return near?-40:14;
    if(!['chest','belt'].includes(bone)){
      const fore=['upper','lower','palm','weapon'].includes(type);
      const z=joints[(fore?'shoulder':'hip')+side][2]-joints[(fore?'shoulder':'hip')+(side==='R'?'L':'R')][2];
      return (z>=0?6:-12)+(fore?1:0)+({upper:0,lower:1,palm:2,thigh:0,leg:1,foot:2,weapon:3})[type];
    }
  }
  let z=({scarf:-50,chest:0,belt:2,head:12})[bone];
  if(z!=null)return z;
  const isArm=['weapon','upper','lower','palm'].includes(type);
  const base=joints[(isArm?'shoulder':'hip')+side][2]-joints[isArm?'chest':'hips'][2];
  if(isArm){
    let limb=joints.handR;
    if(type==='upper')limb=joints['elbow'+side]; else limb=joints['hand'+side];
    const dz=base*.7+(limb[2]-joints.chest[2])*.3;
    const front=dz>=-.15;
    return (front?17:-32)+clamp(dz*.35,-4,4)+({upper:0,lower:2,weapon:3,palm:4})[type];
  }
  const dz=base+.18*(joints['knee'+side][2]-joints.hips[2]);
  return (dz>0?-6:-16)+clamp(dz*.15,-1,1)+({thigh:0,leg:1.5,foot:3})[type];
}
function screenJoints(project,clip,frame,cam=project.camera){
  const raw=poseAt(clip,frame,project);
  const scale=project.size/96*cam.scale,dir=cam.flip?-1:1;
  const joints=projectPose(raw,cam.yaw+(clip.yaw||0),cam.tilt);
  for(const v of Object.values(joints)) {
    v[0]=project.size*.5+(v[0]*dir+cam.x)*scale;
    v[1]=project.size*.83333333+(v[1]+cam.y)*scale;
  }
  return {joints,raw,scale,dir,bones:boneMap(project),fox:isBeast(project)};
}
function transformPart(p,rig,cam,clip,art){
  let [_,aKey,bKey,ref]=rig.bones[p.bone];
  const A=rig.joints[aKey],B=rig.joints[bKey];
  const span=Math.max(.1,Math.hypot(p.bx-p.ax,p.by-p.ay)), src=Math.atan2(p.by-p.ay,p.bx-p.ax);
  const facing=(Math.sin((cam.yaw+(clip.yaw||0))*DEG)<-.001?-1:1)*rig.dir;
  const du=B[0]-A[0],dv=B[1]-A[1], dist=Math.hypot(du,dv);
  let angle=Math.atan2(dv,du);
  if(p.bone.startsWith('foot')||rig.fox&&p.bone.startsWith('palm'))angle=Math.atan2(dv,Math.max(3*rig.scale,Math.abs(du))*facing);
  if(!rig.fox&&p.bone==='scarf'&&Math.abs(du)<5*rig.scale)angle=Math.atan2(dv,-facing*5*rig.scale);
  if(rig.fox&&p.bone==='chest'&&(p.previewView||viewName(p,cam,clip))!=='side'){
    ref=15;angle=facing===1?src:Math.PI-src;
  }
  if(p.mode==='upright')angle=facing===1?src:Math.PI-src;
  angle+=p.rotate*DEG*facing;
  const height=(p.mode==='span'&&!(rig.fox&&p.bone==='chest'&&(p.previewView||viewName(p,cam,clip))!=='side')?clamp(dist,.29*ref*rig.scale,1.85*ref*rig.scale):ref*rig.scale)*p.scale/span;
  const width=ref*rig.scale/span*p.scale*(p.mirror?-1:1)*facing;
  const ux=Math.cos(angle)*height,uy=Math.sin(angle)*height;
  const vx=-Math.sin(angle)*width,vy=Math.cos(angle)*width;
  const cx=Math.cos(src),sy=Math.sin(src);
  const a=ux*cx-vx*sy,b=uy*cx-vy*sy,c=ux*sy+vx*cx,d=uy*sy+vy*cx;
  const centered=rig.fox&&p.bone==='chest'&&(p.previewView||viewName(p,cam,clip))!=='side';
  const e=(centered?(A[0]+B[0])/2:A[0])+p.dx*rig.scale-a*p.ax-c*p.ay,
    f=(centered?(A[1]+B[1])/2+7*rig.scale:A[1])+p.dy*rig.scale-b*p.ax-d*p.ay;
  const m={a,b,c,d,e,f,det:a*d-b*c};
  const box=boundsOf(m,art.w,art.h);
  return {p,m,art,z:renderOrder(p.bone,rig.joints,rig.fox)+p.z,box};
}
function renderPlan(project,clip,frame,cam=project.camera) {
  const rig=screenJoints(project,clip,frame,cam), layers=[];
  for(const p of project.parts) {
    if(!p.asset||p.hidden||p.opacity<=0)continue;
    const image=viewRecord(p,cam,clip),art=ART.get(image.asset);if(!art)continue;
    const layer=transformPart(image===p?p:{...p,...image},rig,cam,clip,art);
    layer.p=p;layers.push(layer);
  }
  layers.sort((a,b)=>a.z-b.z);
  return {...rig,layers,size:project.size};
}
function partAt(plan,x,y){
  for(let i=plan.layers.length-1;i>=0;i--){
    const {p,m,art}=plan.layers[i],[u,v]=localXY(m,x,y);
    if(u>=0&&v>=0&&u<art.w&&v<art.h&&(art.pixels[Math.floor(v)*art.w+Math.floor(u)]>>>24)>32)return p;
  }
}
function nearestAnchor(project,plan,x,y){
  let best,dist=Infinity;
  for(const p of project.parts){
    const b=plan.bones[p.bone],a=plan.joints[b[1]],end=plan.joints[b[2]];
    const dx=end[0]-a[0],dy=end[1]-a[1];
    const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy+.0001),.1,.94);
    const d=Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y)+(p.asset?.8:0);
    if(d<dist){dist=d;best=p}
  }
  return best;
}
function blendPixel(top,bottom,opacity){
  const a=(top>>>24)*opacity/255;
  if(a>=.9999)return top;
  if(a<=0)return bottom;
  const b=(bottom>>>24)/255*(1-a),k=a+b;
  const rgb=shift=>Math.round((((top>>shift)&255)*a+((bottom>>shift)&255)*b)/k);
  return ((Math.round(k*255)<<24)|(rgb(16)<<16)|(rgb(8)<<8)|rgb(0))>>>0;
}
function rasterLayer(layer,size,target,x0=0,y0=0,width=size){
  const {p,m,art,box}=layer;
  const left=Math.max(0,box[0]),right=Math.min(size,box[2]),top=Math.max(0,box[1]),bottom=Math.min(size,box[3]);
  const ia=m.d/m.det,ib=-m.b/m.det,ic=-m.c/m.det,id=m.a/m.det,off=left+.5-m.e;
  for(let y=top;y<bottom;y++){
    const j=y+.5-m.f;
    let u=ia*off+ic*j,v=ib*off+id*j,k=(y-y0)*width+left-x0;
    for(let x=left;x<right;x++,u+=ia,v+=ib,k++){
      if(u>=0&&v>=0&&u<art.w&&v<art.h){
        const col=art.pixels[(v|0)*art.w+(u|0)];
        if(col>>>24)target[k]=blendPixel(col,target[k],p.opacity);
      }
    }
  }
}
function renderImage(plan) {
  const size=plan.size,pixels=new Uint32Array(size*size);
  for(const layer of plan.layers)rasterLayer(layer,size,pixels);
  return new ImageData(new Uint8ClampedArray(pixels.buffer),size,size);
}
function frameCanvas(project,clip,frame,cam){
  const c=newCanvas(project.size,project.size);
  c.getContext('2d').putImageData(renderImage(renderPlan(project,clip,frame,cam)),0,0);return c;
}
function fitAll(project,clips){
  const cam={...project.camera,scale:1,x:0,y:0};
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const clip of clips)for(let i=0;i<clip.frames;i++){
    const plan=renderPlan(project,clip,i,cam);
    for(const layer of plan.layers){
      const {m,art}=layer,[x1,y1,x2,y2]=art.box;
      for(const [x,y] of [[x1,y1],[x1,y2],[x2,y1],[x2,y2]]){
        const [u,v]=imageXY(m,x,y);
        l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
      }
    }
  }
  if(!Number.isFinite(l))return cam;
  const n=project.size,z=clamp(.94*n/Math.max(1,r-l,b-t),.08,4);
  cam.scale=z;cam.x=(n*.5-(l+r)*.5)*96/n;cam.y=(n*5/6-(b+t)*.5)*96/n-(32/z);
  return cam;
}
function isClipped(plan){
  for(const {box,m,art} of plan.layers){
    if(box[0]>=0&&box[1]>=0&&box[2]<=plan.size&&box[3]<=plan.size)continue;
    const [x0,y0,x1,y1]=art.box;
    const w=x1-x0,h=y1-y0;
    const step=Math.max(1,Math.floor(Math.sqrt(w*h/50000)));
    for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){
      if(!(art.pixels[y*art.w+x]>>>24))continue;
      const u=m.a*(x+.5)+m.c*(y+.5)+m.e,v=m.b*(x+.5)+m.d*(y+.5)+m.f;
      if(u<0||u>=plan.size||v<0||v>=plan.size)return true;
    }
  }
  return false;
}
