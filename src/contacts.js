// World-space support intervals. A contact fixes both the ankle and the toe,
// including yaw and pitch. Targets are evaluated before any secondary bones.
const xyz=(p,limit=1000000)=>Array.isArray(p)&&p.length===3&&p.every(n=>validNumber(n,-limit,limit));
function cameraDelta(x,y,camera,clip,scale=1){
  const a=camera.tilt*DEG;
  return yaw3([(camera.flip?-x:x)/scale,-y*Math.cos(a)/scale,y*Math.sin(a)/scale],-(camera.yaw+(clip.yaw||0))*DEG);
}
function legChains(project){
  const result={};
  for(const s of sides){
    result['foot'+s]=['hip'+s,'knee'+s,'ankle'+s,'toe'+s];
    if(project?.rig?.type==='fox')result['palm'+s]=['shoulder'+s,'elbow'+s,'hand'+s,'tip'+s];
  }
  return result;
}
function newContact(p,leg,start,end,project){
  const [a,b,c,d]=legChains(project)[leg];
  const ray=unit(sub(p[c],p[a])),mid=sub(p[b],p[a]);
  const guide=sub(mid,mul(ray,dot(mid,ray)));
  const pole=unit(guide,[0,0,leg.startsWith('palm')?-1:1]);
  return {start,end,point:p[c].slice(),foot:sub(p[d],p[c]),pole,link:false,lift:4};
}
function rangeAt(row,frame){
  return row?.find(k=>k.start<=frame&&frame<=k.end);
}
function contactAt(row,frame){
  if(!row?.length)return;
  let prev;
  for(const k of row){
    if(frame>=k.start&&frame<=k.end)return k;
    if(frame<k.start){
      if(!prev?.link)return;
      const t=(frame-prev.end)/(k.start-prev.end),u=smooth(t);
      const point=lerp3(prev.point,k.point,u);
      point[1]+=Math.sin(t*Math.PI)*prev.lift;
      const foot=mul(unit(lerp3(prev.foot,k.foot,u),unit(prev.foot)),mix(len(prev.foot),len(k.foot),u));
      return {point,foot,pole:unit(lerp3(prev.pole,k.pole,u),prev.pole),swing:true};
    }
    prev=k;
  }
}
function putContact(ik,id,entry){
  // Replacing a subrange preserves the unaffected parts of existing locks.
  const row=[];
  for(const k of ik[id]||[]){
    if(k.end<entry.start||k.start>entry.end)row.push(k);
    else{
      if(k.start<entry.start)row.push({...k,end:entry.start-1,link:false});
      if(k.end>entry.end)row.push({...k,start:entry.end+1});
    }
  }
  row.push(entry);ik[id]=row.sort((a,b)=>a.start-b.start);
}
function remapContacts(ik,oldFrames,newFrames,reverse=false){
  const map=n=>Math.round((reverse?oldFrames-1-n:n)*(newFrames-1)/(oldFrames-1));
  const result={};
  for(const [id,row] of Object.entries(ik)){
    row.forEach((k,i)=>{
      const item={...k,start:map(reverse?k.end:k.start),end:map(reverse?k.start:k.end)};
      if(reverse){item.link=row[i-1]?.link||false;item.lift=row[i-1]?.lift??4}
      putContact(result,id,item);
    });
  }
  return result;
}
function validateContacts(clip,project){
  if(clip.ik==null)return;
  const why='Khoảng ghim chân bị trùng hoặc vị trí chân không hợp lệ.';
  checkOk(typeof clip.ik==='object'&&!Array.isArray(clip.ik),why);
  for(const [id,row] of Object.entries(clip.ik)){
    checkOk(Object.hasOwn(legChains(project),id)&&Array.isArray(row)&&row.length<=clip.frames,why);
    let end=-1;
    for(const k of row){
      checkOk(k&&Number.isInteger(k.start)&&Number.isInteger(k.end)&&k.start>end&&k.end>=k.start&&k.end<clip.frames&&
        xyz(k.point)&&xyz(k.foot,10000)&&xyz(k.pole,1.001)&&Math.abs(len(k.pole)-1)<.002&&
        typeof k.link==='boolean'&&validNumber(k.lift,0,80),why);
      end=k.end;
    }
  }
}
function solveContacts(p,clip,frame,project){
  const chains=legChains(project),constraints=[];
  for(const [id,row] of Object.entries(clip.ik)){
    const target=contactAt(row,frame);if(!target)continue;
    const [a,b,c,d]=chains[id],u=len(sub(p[b],p[a])),v=len(sub(p[c],p[b]));
    if(u<1e-6||v<1e-6)continue;
    constraints.push({a,b,c,d,u,v,...target});
  }
  if(!constraints.length)return;
  // Move the body only as far as necessary to reach the planted feet.
  // Alternating projections keep both segments rigid even for an impossible
  // stance. Retain the position with the lowest worst residual for feedback.
  const correction=(k,shift)=>{
    const ray=sub(k.point,add(p[k.a],shift)),d=len(ray);
    const wanted=clamp(d,Math.abs(k.u-k.v)+1e-6,k.u+k.v-1e-6);
    return mul(unit(ray,[0,-1,0]),d-wanted);
  };
  let shift=[0,0,0],best=shift,error=Infinity;
  for(let i=0;i<64;i++){
    const diffs=constraints.map(k=>correction(k,shift));
    const worst=Math.max(...diffs.map(len));
    if(worst<error){best=shift;error=worst}
    if(worst<1e-7)break;
    const sum=diffs.reduce(add,[0,0,0]);
    if(len(sum)<1e-8)break;
    shift=add(shift,mul(sum,1/diffs.filter(d=>len(d)>0).length));
  }
  if(len(best)>0)for(const key of Object.keys(p))p[key]=add(p[key],best);
  for(const {a,b,c,d,u,v,point,foot,pole} of constraints){
    const line=sub(point,p[a]),dir=unit(line,[0,-1,0]);
    const dist=clamp(len(line),Math.abs(u-v)+1e-7,u+v-1e-7);
    const along=(u*u+dist*dist-v*v)/(2*dist);
    const perp=unit(sub(pole,mul(dir,dot(dir,pole))),unit(cross(dir,Math.abs(dir[0])<.8?[1,0,0]:[0,0,1])));
    const reach=add(p[a],mul(dir,dist));
    p[b]=add(p[a],add(mul(dir,along),mul(perp,Math.sqrt(Math.max(0,u*u-along*along)))));
    const extra=c.startsWith('hand')?'blade'+c.at(-1):null;
    if(extra)p[extra]=add(p[extra],sub(reach,p[c]));
    p[c]=reach;p[d]=add(reach,foot);
  }
}
function contactErrors(p,clip,frame,project){
  const result={};
  for(const [id,chain] of Object.entries(legChains(project))){
    const k=contactAt(clip.ik?.[id],frame);
    if(k)result[id]=len(sub(p[chain[2]],k.point));
  }
  return result;
}
function detectStance(project,clip,id){
  // Find low, flat sections. Do not treat a planted foot moving backwards
  // during an in-place walk as a stationary target until the artist applies it.
  const [,,a,b]=legChains(project)[id],rows=[];
  const poses=Array.from({length:clip.frames},(_,f)=>basePoseAt(clip,f,project));
  const scale=Math.max(.25,len(sub(poses[0][a],poses[0][b]))/6);
  // Contact can move from the heel to the toes within a single sample.
  // Sparse clips need a wider band around the local ground estimate.
  const y=poses.map(p=>Math.min(p[a][1],p[b][1]+.25*scale)),ground=Math.min(...y);
  const band=clamp(20/clip.frames,1.35,2.2)*scale;
  const low=poses.map((p,i)=>y[i]-ground<=band&&p[b][1]-p[a][1]>-2.6*scale);
  for(let i=0;i<low.length;){
    if(!low[i]){i++;continue}
    const start=i;
    while(i<low.length&&low[i])i++;
    if(i-start>=2)rows.push(newContact(poses[Math.floor((start+i-1)/2)],id,start,i-1,project));
  }
  return rows;
}
