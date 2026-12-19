// Solve at fixed substeps in model space. Build one immutable cycle per
// motion so random seeking, playback at different display rates and exports
// see exactly the same endpoints.
const springCache=new WeakMap();
const springDefaults=()=>({speed:45,damping:52,wind:16,loop:true});
function validateSprings(pr){
  if(pr.springs==null)return;
  checkOk(typeof pr.springs==='object'&&!Array.isArray(pr.springs),'Cài đặt lò xo không hợp lệ.');
  for(const [id,cfg] of Object.entries(pr.springs)){
    checkOk(id==='scarf'||extensions(pr).some(b=>b.id===id),'Không có xương cho lò xo này.');
    checkValues(cfg,['speed','damping','wind'],0,100);
    checkOk(typeof cfg.loop==='boolean','Thiếu chế độ lặp của lò xo.');
  }
}
function simulateSpring(poses,a,b,settings,fps){
  const goal=poses.map(p=>p[b]),anchors=poses.map(p=>p[a]),n=goal.length;
  const freq=1.25+settings.speed*.0675,omega=TAU*freq,zeta=.24+settings.damping*.011;
  const count=Math.max(2,Math.ceil(160/fps)),dt=1/(fps*count);
  // Warm up for six decay times, on whole cycles. A one-shot clip instead
  // starts at rest, even when later frames move substantially.
  const rounds=settings.loop?Math.max(1,Math.ceil(7*fps/(omega*zeta*n))):0;
  let x=goal[0].slice(),v=[0,0,0];
  for(let i=-rounds*n;i<n;i++){
    const f=mod(i,n),prev=mod(i-1,n);
    if(i===-rounds*n){if(!rounds)poses[0][b]=goal[0].slice();continue}
    for(let step=1;step<=count;step++){
      const u=step/count,t=(f-1+u)*TAU/n;
      const target=lerp3(goal[prev],goal[f],u);
      const wind=settings.wind/100;
      target[1]+=wind*(Math.sin(t)*2.8+Math.sin(2*t-.2)*1.45);
      target[0]+=wind*2.2*Math.sin(t*2+.8);
      target[2]+=wind*2.6*Math.cos(t);
      // Implicit damped spring. Stable for very low source frame rates.
      for(let j=0;j<3;j++){
        v[j]=(v[j]+dt*omega*omega*(target[j]-x[j]))/(1+2*dt*zeta*omega+dt*dt*omega*omega);
        x[j]+=dt*v[j];
      }
    }
    if(i<0)continue;
    const dir=sub(goal[f],anchors[f]),rest=unit(dir);
    let driven=unit(sub(x,anchors[f]),rest);
    const cos=clamp(dot(rest,driven),-1,1);
    if(cos<.422618){
      const tan=unit(sub(driven,mul(rest,cos)),unit(cross(rest,Math.abs(rest[0])<.8?[1,0,0]:[0,0,1])));
      driven=add(mul(rest,Math.cos(65*DEG)),mul(tan,Math.sin(65*DEG)));
    }
    poses[f][b]=add(anchors[f],mul(driven,len(dir)));
  }
}
function springPose(clip,frame,project){
  const {samples,...params}=clip;
  const signature=JSON.stringify([params,project.rig,project.shape,project.springs]);
  let cache=springCache.get(clip);
  if(!cache||cache.samples!==samples||cache.signature!==signature){
    const poses=Array.from({length:clip.frames},(_,i)=>coreWithPins(clip,i,project));
    const map=boneMap(project);
    const apply=id=>{
      const cfg=project.springs[id];if(!cfg)return;
      const [,a,b]=map[id];simulateSpring(poses,a,b,cfg,clip.fps);
    };
    apply('scarf');
    for(const bone of extensions(project)){
      for(let f=0;f<clip.frames;f++)attachBone(poses[f],bone,map,clip,f);
      apply(bone.id);
    }
    cache={samples,signature,poses};springCache.set(clip,cache);
  }
  return cache.poses[frame];
}
