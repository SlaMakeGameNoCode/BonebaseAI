// A track is a rotation around a joint in a fixed reference view. Apply
// descendants first so the parent carries the whole chain, including props.
// The camera used for display or export can then change independently.
const TRACKS={
  root:['Gốc · Di chuyển','hips','hips',[]],
  belt:['Hông','hips','chest',[]],
  chest:['Thân','hips','neck',['chest','neck','head','top','tail',...sides.flatMap(s=>['shoulder','elbow','hand','tip','blade'].map(k=>k+s))]],
  head:['Đầu','neck','top',['head','top']],
  scarf:['Khăn','neck','tail',['tail']]
};
for(const s of sides){
  for(const [id,children] of [
    ['upper',['elbow','hand','tip','blade']],['lower',['hand','tip','blade']],
    ['palm',['tip','blade']],['weapon',['blade']],
    ['thigh',['knee','ankle','toe']],['leg',['ankle','toe']],['foot',['toe']]
  ])TRACKS[id+s]=[...BONES[id+s].slice(0,3),children.map(k=>k+s)];
}
const TRACK_IDS=Object.keys(TRACKS);
const CURVES={smooth:'Êm dần',linear:'Đều',hold:'Giữ nguyên',jump:'Đổi ngay'};
const neutralKey=(frame,curve='smooth')=>({frame,v:[0,0,0],curve});
function readTrack(keys,frame,frames,loop=false){
  if(!keys?.length)return neutralKey(frame);
  let low=0,high=keys.length;
  while(low<high){
    const mid=(low+high)>>1;
    if(keys[mid].frame<frame)low=mid+1;else high=mid;
  }
  const next=keys[low],prev=keys[low-1];
  if(next?.frame===frame)return {...next,v:next.v.slice()};
  const a=prev||(loop?{...keys.at(-1),frame:keys.at(-1).frame-frames}:neutralKey(0,next.curve));
  const b=next||(loop?{...keys[0],frame:keys[0].frame+frames}:neutralKey(frames-1));
  if(frame===b.frame)return {...b,v:b.v.slice()};
  const t=clamp((frame-a.frame)/(b.frame-a.frame),0,1);
  const u=a.curve==='hold'?0:a.curve==='jump'?(t>0?1:0):a.curve==='linear'?t:smooth(t);
  return {frame,v:lerp3(a.v,b.v,u),curve:a.curve};
}
function putTrackKey(tracks,id,key){
  const row=tracks[id]??(tracks[id]=[]);
  const i=row.findIndex(k=>k.frame>=key.frame);
  if(i<0)row.push(key);else if(row[i].frame===key.frame)row[i]=key;else row.splice(i,0,key);
}
function eraseTrackKey(tracks,id,frame){
  if(!tracks[id])return;
  tracks[id]=tracks[id].filter(k=>k.frame!==frame);
  if(!tracks[id].length)delete tracks[id];
}
function resizeTracks(tracks,oldFrames,newFrames){
  const result={};
  for(const [id,keys] of Object.entries(tracks)){
    for(const k of keys)putTrackKey(result,id,{...k,frame:Math.round(k.frame*(newFrames-1)/(oldFrames-1))});
  }
  return result;
}
function reverseCorrections(c){
  if(c.ik)c.ik=remapContacts(c.ik,c.frames,c.frames,true);
  const last=c.frames-1,opposite=mode=>mode==='hold'?'jump':mode==='jump'?'hold':mode;
  if(c.edits)c.edits=Object.fromEntries(Object.entries(c.edits).map(([f,mods])=>[last-Number(f),mods]));
  for(const [id,row] of Object.entries(c.tracks||{})){
    // Implicit end points need an explicit value when reversing two
    // different curves at the edge of a non-looping motion.
    const keys=row.slice();
    if(!c.wrapTracks){
      if(keys[0].frame>0)keys.unshift(neutralKey(0,keys[0].curve));
      if(keys.at(-1).frame<last)keys.push(neutralKey(last,keys.at(-1).curve));
    }
    c.tracks[id]=keys.map((k,i)=>({...k,frame:last-k.frame,curve:opposite(keys.at(i-1).curve)})).reverse();
  }
}
function trackViewOf(project,clip){
  return {yaw:project.camera.yaw+(clip.yaw||0),tilt:project.camera.tilt,flip:project.camera.flip};
}
function applyTracks(p,clip,frame,project){
  if(!clip.tracks||!Object.keys(clip.tracks).length)return p;
  const {yaw,tilt,flip}=clip.trackView,dir=flip?-1:1;
  const view=projectPose(p,yaw,tilt),nodes=Object.keys(view);
  for(const key of nodes)view[key][0]*=dir;
  const moved=new Set(),map=project?.rig?.type==='fox'?trackMap(project):TRACKS;
  for(let k=TRACK_IDS.length-1;k>=0;k--){
    const id=TRACK_IDS[k],keys=clip.tracks[id];if(!keys?.length)continue;
    const {v}=readTrack(keys,frame,clip.frames,clip.wrapTracks);
    if(!v.some(x=>x!==0))continue;
    if(id==='root'){
      for(const key of nodes){view[key]=add(view[key],v);moved.add(key)}
      continue;
    }
    const [,base,,children]=map[id],pivot=view[base];
    const [turn,tip,twist]=v.map(x=>x*DEG);
    const a=Math.cos(turn),b=Math.sin(turn),c=Math.cos(tip),d=Math.sin(tip),e=Math.cos(twist),f=Math.sin(twist);
    for(const key of id==='belt'?nodes:children){
      if(key===base)continue;
      const [x,y,z]=sub(view[key],pivot);
      const y1=y*c-z*d,z1=y*d+z*c,x2=x*e+z1*f,z2=z1*e-x*f;
      view[key]=add(pivot,[x2*a-y1*b,x2*b+y1*a,z2]);
      moved.add(key);
    }
  }
  const ca=Math.cos(tilt*DEG),sa=Math.sin(tilt*DEG);
  for(const key of moved){
    const [x,y,z]=view[key];
    p[key]=yaw3([x*dir,-y*ca+z*sa,y*sa+z*ca],-yaw*DEG);
  }
  return p;
}
function validateTracks(clip,project){
  const map=project?.rig?trackMap(project):TRACKS;
  const why='Mốc xương trong tệp dự án không hợp lệ.';
  const {tracks,trackView}=clip;
  if(tracks!=null){
    checkOk(tracks&&typeof tracks==='object'&&!Array.isArray(tracks)&&trackView&&
      validNumber(trackView.yaw,-540,540)&&validNumber(trackView.tilt,-75,75)&&typeof trackView.flip==='boolean',why);
    checkOk(clip.wrapTracks==null||typeof clip.wrapTracks==='boolean',why);
    for(const [id,keys] of Object.entries(tracks)){
      checkOk(Object.hasOwn(map,id)&&Array.isArray(keys)&&keys.length>0&&keys.length<=clip.frames,why);
      let last=-1;
      for(const key of keys){
        checkOk(key&&Number.isInteger(key.frame)&&key.frame>last&&key.frame<clip.frames&&
          Object.hasOwn(CURVES,key.curve)&&Array.isArray(key.v)&&key.v.length===3&&key.v.every(n=>validNumber(n,-360,360)),why);
        last=key.frame;
      }
    }
  }
  if(clip.fixedExtras)for(const [id,v] of Object.entries(clip.fixedExtras))
    checkOk(clip.kind==='pose'&&Object.hasOwn(map,id)&&extended(id)&&xyz(v,1.001)&&Math.abs(len(v)-1)<.001,why);
  if(clip.kind==='pose'){
    if(clip.fixedShape!=null)checkOk(['arms','legs','shoulders','torso'].every(key=>validNumber(clip.fixedShape[key],.2,3)),why);
    const names=[...JOINTS,'tail','bladeR','bladeL'];
    checkOk(clip.fixedPose&&Object.keys(clip.fixedPose).length===names.length&&names.every(id=>{
      const v=clip.fixedPose[id];return Array.isArray(v)&&v.length===3&&v.every(n=>validNumber(n,-1e6,1e6));
    }),'Tư thế nền bị thiếu khớp hoặc không hợp lệ.');
  }
}
