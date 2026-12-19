// Bones local to a project are ordered parent first. The control points
// remain in model space and follow changes to the camera without rebinding.
const isBeast=project=>project?.rig?.type==='fox';
const extensions=project=>project?.rig?.bones||[];
const boneStart=id=>id+'_base',boneEnd=id=>id+'_end';
const extended=id=>id.startsWith('bone-');
function boneMap(project){
  const base=isBeast(project)?FOX_BONES:BONES;
  if(!extensions(project).length)return base;
  const map={...base};
  for(const b of extensions(project))map[b.id]=[b.name,boneStart(b.id),boneEnd(b.id),len(b.vector)];
  return map;
}
function boneLabels(project){
  return Object.fromEntries(Object.entries(boneMap(project)).map(([id,v])=>[id,v[0]]));
}
function trackMap(project){
  if(!isBeast(project)&&!extensions(project).length)return TRACKS;
  const result={root:TRACKS.root};
  const bones=boneMap(project);
  for(const id of [...TRACK_IDS.slice(1),...extensions(project).map(b=>b.id)]){
    const [name,a,b]=bones[id];
    let children=TRACKS[id]?.[3]||[b];
    if(isBeast(project)&&id==='chest')children=children.filter(k=>k!=='tail');
    result[id]=[name,a,b,children];
  }
  return result;
}
function rigLinks(project){
  return [...(isBeast(project)?[...LINK,['hips','tail']]:LINK),...extensions(project).map(b=>[boneStart(b.id),boneEnd(b.id)])];
}
function validateRig(rig){
  if(rig==null)return;
  const why='Cấu trúc xương không hợp lệ. Xương cha phải có trước xương con.';
  checkOk(['human','fox'].includes(rig.type)&&Array.isArray(rig.bones)&&rig.bones.length<=64,why);
  const seen=new Set(Object.keys(BONES));
  for(const bone of rig.bones){
    checkOk(bone&&safeId(bone.id)&&/^bone-[a-zA-Z0-9-]{1,66}$/.test(bone.id)&&!seen.has(bone.id)&&seen.has(bone.parent),why);
    checkOk(validNumber(bone.at,0,1)&&xyz(bone.offset,200)&&xyz(bone.vector,200)&&len(bone.vector)>=.5&&len(bone.vector)<=200&&
      xyz(bone.reference,1.001)&&Math.abs(len(bone.reference)-1)<.001,why);
    bone.name=plainLabel(bone.name,'Xương con');
    seen.add(bone.id);
  }
}
function rotateBetween(v,from,to){
  // Shortest rotation for an attached point. At 180 degrees the normal
  // is undefined, so choose a deterministic perpendicular axis.
  const c=clamp(dot(from,to),-1,1),axis=cross(from,to);
  if(c<-.999999){
    const n=unit(cross(from,Math.abs(from[0])<.8?[1,0,0]:[0,1,0]));
    return sub(mul(n,2*dot(n,v)),v);
  }
  return add(add(v,cross(axis,v)),mul(cross(axis,cross(axis,v)),1/(1+c)));
}
function rotateExtension(vector,view,angles){
  if(!angles.some(Boolean))return vector;
  const [turn,tip,twist]=angles.map(v=>v*DEG);
  const dir=view.flip?-1:1;
  let [x,y,z]=projectPose({v:vector},view.yaw,view.tilt).v;x*=dir;
  const y1=y*Math.cos(tip)-z*Math.sin(tip),z1=y*Math.sin(tip)+z*Math.cos(tip);
  const [x2,,z2]=yaw3([x,y1,z1],twist);
  const dx=(x2*Math.cos(turn)-y1*Math.sin(turn))*dir,dy=x2*Math.sin(turn)+y1*Math.cos(turn);
  const a=view.tilt*DEG;
  return yaw3([dx,-dy*Math.cos(a)+z2*Math.sin(a),dy*Math.sin(a)+z2*Math.cos(a)],-view.yaw*DEG);
}
function attachBone(p,bone,map,clip,frame){
  const [,from,to]=map[bone.parent],d=unit(sub(p[to],p[from]));
  const local=v=>rotateBetween(v,bone.reference,d);
  const a=add(lerp3(p[from],p[to],bone.at),local(bone.offset));
  const fixed=clip.fixedExtras?.[bone.id];
  let v=local(fixed?mul(fixed,len(bone.vector)):bone.vector);
  const keys=clip.tracks?.[bone.id];
  if(keys?.length)v=rotateExtension(v,clip.trackView,readTrack(keys,frame,clip.frames,clip.wrapTracks).v);
  p[boneStart(bone.id)]=a;
  p[boneEnd(bone.id)]=add(a,v);
}
function coreWithPins(clip,frame,project){
  const p=basePoseAt(clip,frame,project);
  if(clip.ik)solveContacts(p,clip,frame,project);
  return p;
}
function extendedPose(clip,frame,project){
  if(project.springs&&Object.keys(project.springs).length)return springPose(clip,frame,project);
  const p=coreWithPins(clip,frame,project),map=boneMap(project);
  for(const b of extensions(project))attachBone(p,b,map,clip,frame);
  return p;
}
function capturePose(project,source,frame){
  // Capture the driver, not the spring output. A new clip simulates its own inertia.
  const p=coreWithPins(source,frame,project),map=boneMap(project),fixedPose={...p},fixedExtras={};
  for(const b of extensions(project)){
    attachBone(p,b,map,source,frame);
    const [,from,to]=map[b.parent];
    fixedExtras[b.id]=rotateBetween(unit(sub(p[boneEnd(b.id)],p[boneStart(b.id)])),unit(sub(p[to],p[from])),b.reference);
  }
  return {fixedPose,...(extensions(project).length?{fixedExtras}:{})};
}
function dropExtension(project,id){
  const bone=extensions(project).find(b=>b.id===id);
  if(!bone)return;
  checkOk(!extensions(project).some(b=>b.parent===id),'Xương này có xương con. Hãy đổi xương cha của chúng trước.');
  project.rig.bones=extensions(project).filter(b=>b.id!==id);
  if(project.springs)delete project.springs[id];
  for(const c of project.clips){
    if(c.tracks)delete c.tracks[id];
    if(c.fixedExtras)delete c.fixedExtras[id];
  }
  // Removing a bone keeps the artwork, rebound to its parent.
  for(const part of project.parts)if(part.bone===id)part.bone=bone.parent;
}
function orderBones(bones){
  const todo=bones.slice(),sorted=[],seen=new Set(Object.keys(BONES));
  while(todo.length){
    const i=todo.findIndex(b=>seen.has(b.parent));
    checkOk(i!==-1,'Không thể gắn một xương vào chính nó hoặc một xương con của nó.');
    sorted.push(todo.splice(i,1)[0]);seen.add(sorted.at(-1).id);
  }
  return sorted;
}
function descendants(bones,id){
  const result=new Set([id]);
  for(const b of bones)if(result.has(b.parent))result.add(b.id);
  return result;
}
