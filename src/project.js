const $=id=>document.getElementById(id);
const $$=(selector,node=document)=>Array.from(node.querySelectorAll(selector));
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const escapeHTML=v=>String(v).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const fmt=n=>Number(n.toFixed(2));
const slug=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'').toLowerCase()||'khop';
const DEFAULT_SHAPE={arms:1,legs:1,torso:1,shoulders:1};
function newProject(theme='ember'){
  if(theme==='fox')return foxProject();
  const project={name:'Lữ khách',size:96,theme,shape:{...DEFAULT_SHAPE},parts:kit(theme),clips:clipDefaults(),
    active:'run',camera:{yaw:55,tilt:0,scale:1,x:0,y:0,flip:false}};
  project.camera=fitAll(project,project.clips);
  return project;
}
let S;
const V={frame:0,selected:'head',tab:'part',play:true,loop:true,bones:false,grid:false,onion:false,zoom:1,panX:0,panY:0,prev:0,carry:0,
  background:0,hover:null,dirty:false,scrubbing:false,drag:null,dropped:null,lastTime:0,editPose:false,mini:true};
const current=()=>S.clips.find(c=>c.id===S.active)||S.clips[0];
const selected=()=>S.parts.find(p=>p.id===V.selected)||S.parts[0];
const undoStack=[],redoStack=[];
function snapshot(){
  return {s:{...S,camera:{...S.camera},shape:{...S.shape},rig:structuredClone(S.rig),springs:structuredClone(S.springs),clips:S.clips.map(c=>({...c,ik:structuredClone(c.ik),fixedExtras:structuredClone(c.fixedExtras),edits:c.edits?structuredClone(c.edits):undefined,tracks:c.tracks?structuredClone(c.tracks):undefined})),
    parts:structuredClone(S.parts)},selected:V.selected,frame:V.frame};
}
function markDirty(yes=true){
  V.dirty=yes;$('dirty').textContent=yes?'•':'';
  document.title=(yes?'• ':'')+S.name+' — Khớp 2D';
}
function syncHistory(){
  document.querySelector('[data-do="undo"]').disabled=!undoStack.length;
  document.querySelector('[data-do="redo"]').disabled=!redoStack.length;
}
function collectImages(){
  const used=new Set([S,...undoStack.map(s=>s.s),...redoStack.map(s=>s.s)].flatMap(pr=>pr.parts.flatMap(p=>imagesOf(p).map(v=>v.asset))));
  for(const id of ART.keys())if(id.startsWith('image-')&&!used.has(id))ART.delete(id);
}
function checkpoint(state=snapshot()){
  undoStack.push(state); if(undoStack.length>55)undoStack.shift();
  redoStack.length=0;markDirty();syncHistory();
}
function change(fn,mode='all'){
  const before=snapshot();
  fn();checkpoint(before);
  if(mode==='all')refresh();else invalidate();
}
function travel(back){
  const source=back?undoStack:redoStack,other=back?redoStack:undoStack;
  if(!source.length)return;
  other.push(snapshot());const {s,selected,frame}=source.pop();
  S=s;V.selected=selected;V.frame=frame;V.hover=null;V.drag=null;V.editPose=false;
  markDirty();refresh();
}
function download(blob,filename){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const canvasBlob=can=>new Promise((resolve,reject)=>can.toBlob(x=>x?resolve(x):reject(new Error('Không tạo được ảnh PNG. Hãy giảm kích thước xuất.')),'image/png'));
function saveProject(){
  const assets=Object.create(null);
  checkImageLimits(S.parts);
  for(const p of S.parts.flatMap(imagesOf))if(p.asset?.startsWith('image-')&&!assets[p.asset])assets[p.asset]=ART.get(p.asset).canvas.toDataURL('image/png');
  const version=hasStudioData(S)?4:S.clips.some(c=>c.ik&&Object.keys(c.ik).length)?3:S.clips.some(c=>c.kind==='pose'||c.tracks)?2:1;
  const json=JSON.stringify({format:'Khop2D',version,project:S,assets});
  download(new Blob([json],{type:'application/json'}),slug(S.name)+'.khop');
  markDirty(false);toast('Đã tạo tệp dự án .khop gồm hình và chuyển động.');
}
function safeId(s){return typeof s==='string'&&/^[a-zA-Z0-9_-]{1,110}$/.test(s)}
function checkValues(obj,props,min,max){
  props.forEach(k=>checkOk(validNumber(obj[k],min,max),'Giá trị không hợp lệ trong dự án.'));
}
function validateParts(parts,validImage,project){
  const map=boneMap(project);
  checkOk(Array.isArray(parts)&&parts.length&&parts.length<=100,'Mỗi bộ hình cần có 1 đến 100 vị trí gắn.');
  const ids=new Set();
  for(const p of parts){
    checkOk(p&&safeId(p.id)&&!ids.has(p.id)&&Object.hasOwn(map,p.bone)&&['span','rigid','upright'].includes(p.mode),'Bộ phận hoặc khớp không hợp lệ.');
    ids.add(p.id);
    checkValues(p,['ax','ay','bx','by','dx','dy'],-10000,10000);
    checkValues(p,['rotate'],-360,360);checkValues(p,['scale'],.025,10);checkValues(p,['z'],-250,250);checkValues(p,['opacity'],0,1);
    checkOk(typeof p.hidden==='boolean'&&typeof p.mirror==='boolean');
    checkOk(p.asset===null||typeof p.asset==='string'&&validImage(p.asset,p),'Thiếu ảnh hoặc tên ảnh không hợp lệ.');
    if(p.views!=null){
      checkOk(p.asset&&typeof p.views==='object'&&!Array.isArray(p.views),'Cần ảnh trước khi thêm góc nhìn.');
      for(const [key,v] of Object.entries(p.views)){
        checkOk(['side','back'].includes(key)&&v&&typeof v.asset==='string'&&validImage(v.asset,p,key),'Thiếu ảnh theo hướng.');
        checkValues(v,['ax','ay','bx','by'],-10000,10000);
        p.views[key]=imageRecord(v);
      }
    }
    p.name=plainLabel(p.name);
  }
}
function validateProject(saved){
  checkOk(saved?.format==='Khop2D'&&[1,2,3,4].includes(saved?.version),'Tệp không đúng định dạng dự án Khớp 2D.');
  const pr=saved.project;
  checkOk(pr&&Number.isInteger(pr.size)&&pr.size>=16&&pr.size<=512);
  pr.name=plainLabel(pr.name,'Nhân vật');
  const check=checkValues;
  check(pr.camera,['yaw'],-180,180);check(pr.camera,['tilt'],-75,75);check(pr.camera,['scale'],.01,8);check(pr.camera,['x','y'],-100000,100000);
  check(pr.shape,Object.keys(DEFAULT_SHAPE),.2,3);
  checkOk(Object.hasOwn(OUTFITS,pr.theme));
  validateRig(pr.rig);validateSprings(pr);
  checkOk(pr.theme!=='fox'||isBeast(pr),'Cần bộ xương bốn chân cho mẫu Cáo đồng.');
  checkOk(Array.isArray(pr.clips)&&pr.clips.length&&pr.clips.length<=70);
  checkOk(new Set(pr.clips.map(p=>p.id)).size===pr.clips.length);
  validateParts(pr.parts,id=>id.startsWith('image-')?safeId(id)&&Object.hasOwn(saved.assets,id):ART.has(id),pr);
  for(const c of pr.clips){
    checkOk(safeId(c.id)&&['walk','run','idle','jump','slash','import','pose'].includes(c.kind));
    c.name=plainLabel(c.name);
    check(c,['fps'],1,60);check(c,['frames'],2,240);check(c,['start','end'],0,1);
    checkOk(c.end>c.start&&Number.isInteger(c.frames)&&Number.isInteger(c.fps));
    if(c.yaw!=null)check(c,['yaw'],-360,360);
    validateTracks(c,pr);validateContacts(c,pr);
    if(c.kind==='import')checkOk(!isBeast(pr)&&Array.isArray(c.samples)&&c.samples.length>=2&&c.samples.length<=800&&c.samples.every(a=>Array.isArray(a)&&a.length===JOINTS.length*3&&a.every(x=>validNumber(x,-1e6,1e6))));
    if(c.edits)for(const [i,mods] of Object.entries(c.edits)){
      checkOk(/^\d+$/.test(i)&&Number(i)<c.frames);
      for(const [k,v] of Object.entries(mods))
        checkOk([...JOINTS,'tail','bladeL','bladeR'].includes(k)&&Array.isArray(v)&&v.length===3&&v.every(n=>validNumber(n,-5000,5000)));
    }
  }
  checkOk(pr.clips.some(c=>c.id===pr.active));
  return pr;
}
async function decodeImage(blob){
  checkOk(blob.size<=16000000,'Ảnh quá lớn. Mỗi mảnh cần nhỏ hơn 16 MB.');
  const bmp=await createImageBitmap(blob);
  try{
    checkOk(bmp.width>0&&bmp.width<=4096&&bmp.height>0&&bmp.height<=4096&&bmp.width*bmp.height<=4194304,'Mỗi mảnh tối đa 4 triệu điểm ảnh và 4096 px mỗi cạnh.');
    const c=newCanvas(bmp.width,bmp.height);c.getContext('2d',{willReadFrequently:true}).drawImage(bmp,0,0);
    return makeArt('image-'+uid(),c);
  }finally{bmp.close()}
}
async function loadProject(file){
  checkOk(file.size<100000000,'Tệp dự án vượt quá 100 MB.');
  const pack=JSON.parse(await file.text()),next=validateProject(pack);
  let total=0;const map=new Map();
  for(const p of next.parts.flatMap(imagesOf))if(p.asset?.startsWith('image-')){
    if(!map.has(p.asset)){
      const url=pack.assets[p.asset];
      checkOk(typeof url==='string'&&url.startsWith('data:image/png;base64,'));
      const img=await decodeImage(new Blob([decode64(url)],{type:'image/png'}));
      total+=img.w*img.h;checkOk(total<=24000000,'Dự án vượt quá 24 triệu điểm ảnh nguồn.');
      map.set(p.asset,img.id);
    }
    p.asset=map.get(p.asset);
  }
  checkImageLimits(next.parts);checkpoint();S=next;V.selected=next.parts[0].id;V.frame=0;V.tab='part';V.editPose=false;V.bones=!S.parts.some(p=>p.asset);
  V.play=true;$('partSearch').value='';resetZoom();markDirty(false);refresh();toast('Đã mở '+S.name+'. Ctrl + Z để quay về dự án trước.');
}
const nameHints={
  head:['head','dau','hood','helmet','mu','helm','face'],scarf:['scarf','cloak','khan','khanchoang','cape'],
  chest:['body','spine','chest','torso','than','nguc','ao'],belt:['hips','pelvis','belt','dai','dailung','hong'],
  upper:['arm','upperarm','baptay'],lower:['lowerarm','forearm','cangtay'],palm:['hand','glove','bantay'],
  thigh:['upleg','thigh','dui','upperleg'],leg:['leg','shin','calf','lowerleg','cangchan'],
  foot:['foot','boots','boot','banchan','giay'],weapon:['weapon','sword','axe','vukhi','kiem','bua']
};
function guessPart(file){
  const key=slug(file.name.replace(/\.[^.]+$/,'')).replace(/_/g,'');
  for(const p of S.parts)if([slug(p.name),slug(p.id)].map(n=>n.replace(/_/g,'')).includes(key))return p.id;
  for(const p of S.parts){
    const bone=p.bone,side=bone.endsWith('R')?['r','right','phai']:bone.endsWith('L')?['l','left','trai']:[''];
    const synonyms=nameHints[bone.replace(/[LR]$/,'')]||[];
    if(synonyms.some(n=>side.some(s=>key===n+s||key===s+n)))return p.id;
  }
  if(nameHints.weapon.includes(key))return S.parts.find(p=>p.bone==='weaponR')?.id||'';
  return '';
}
async function replacePart(file,id){
  const p=S.parts.find(p=>p.id===id);if(!p)return;
  const image=await decodeImage(file);
  change(()=>{replaceShown(p,image); V.selected=p.id;V.tab='part';V.editPose=false});
  toast('Đã thay '+p.name.toLowerCase()+' trên cả '+S.clips.length+' động tác.');
}
function setFrames(c,value){
  const n=clamp(Math.round(value||c.frames),2,240);
  if(c.ik)c.ik=remapContacts(c.ik,c.frames,n);
  if(c.tracks)c.tracks=resizeTracks(c.tracks,c.frames,n);
  if(c.edits){
    const adjusted={};
    for(const [k,mods] of Object.entries(c.edits)){
      const key=Math.round(k*(n-1)/(c.frames-1));adjusted[key]={...adjusted[key],...mods};
    }
    c.edits=adjusted;
  }
  if(c===current())V.frame=Math.round(V.frame*(n-1)/(c.frames-1));
  c.frames=n;
}
