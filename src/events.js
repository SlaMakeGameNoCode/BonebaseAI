function useClip(id){
  if(!S.clips.some(c=>c.id===id))return;
  S.active=id;V.frame=0;V.carry=0;V.editPose=false;V.hover=null;
  timeline();drawStage();syncVisibleImages();if(V.tab==='rig')inspector();
}
function jumpTo(n){
  setPlay(false);V.frame=mod(n,current().frames);drawStage();
}
function resetPart(){
  const p=selected(),img=ART.get(p.asset);if(!img)return;
  if(viewName(p,S.camera,current())!=='front'){
    const view=viewRecord(p),template=pixelArt[view.asset.split('/')[1]];
    change(()=>Object.assign(view,template?stockView(view.asset):imageRecord(refit(p,view.asset))));return;
  }
  const def=pixelArt[p.asset.split('/')[1]];
  change(()=>{
    if(def){
      const [ax,ay,bx,by]=def;
      Object.assign(p,{ax,ay,bx,by,scale:1,rotate:0,dx:0,dy:0,mirror:false,opacity:1,hidden:false});
    }else Object.assign(p,refit(p,p.asset));
    p.z=0;
  });
}
function doAction(intent){
  const p=selected(),clip=current();
  switch(intent){
    case 'undo':travel(true);break;
    case 'redo':travel(false);break;
    case 'help':helpDialog();break;
    case 'open':$('projectInput').click();break;
    case 'save':saveProject();break;
    case 'export':exportDialog();break;
    case 'add':newPartDialog(false);break;
    case 'outfits':outfitDialog();break;
    case 'batch':$('batchInput').click();break;
    case 'rigEdit':rigDialog();break;
    case 'views':viewsDialog();break;
    case 'springs':springDialog();break;
    case 'import':
      if(isBeast(S)){toast('Tệp chuyển động người cần bộ xương người. Với thú bốn chân, dùng dấu + để đặt mốc riêng.',true);return}
      $('motionInput').click();break;
    case 'replace':$('imageInput').dataset.target=p.id;$('imageInput').click();break;
    case 'stock':stockDialog();break;
    case 'paint':paintDialog();break;
    case 'sheet':sheetDialog();break;
    case 'tracks':tracksDialog();break;
    case 'contacts':tracksDialog(null,true);break;
    case 'makeMotion':newMotionDialog();break;
    case 'visible':change(()=>p.hidden=!p.hidden);break;
    case 'flipPart':change(()=>p.mirror=!p.mirror);break;
    case 'duplicatePart':newPartDialog(true);break;
    case 'clearPart':
      change(()=>{
        if(viewName(p,S.camera,clip)!=='front')setPartImage(p,viewName(p,S.camera,clip),{asset:null});
        else if(Object.hasOwn(BONES,p.id)||S.parts.length===1){p.asset=null;delete p.views}
        else {S.parts=S.parts.filter(item=>item!==p);V.selected='head'}
      });toast('Đã gỡ. Ctrl + Z để khôi phục.');break;
    case 'resetPart':resetPart();break;
    case 'frontPart':case 'backPart':
      change(()=>p.z=intent==='frontPart'?80:-80);break;
    case 'renamePart':
      modal('Đổi tên bộ phận',textField('partNameEdit','Tên',p.name),'Đổi tên',()=>{
        change(()=>p.name=plainLabel($('partNameEdit').value,p.name));
      });$('partNameEdit').select();break;
    case 'bones':case 'grid':case 'onion':
      V[intent]=!V[intent];if(intent==='bones'&&!V.bones&&V.editPose){V.editPose=false;inspector()}syncCamera();drawStage();break;
    case 'mini':V.mini=!V.mini;$('mini').classList.toggle('folded',!V.mini);drawStage();break;
    case 'background':V.background=(V.background+1)%4;$('board').className=['','light','flat','deep'][V.background];drawStage();break;
    case 'mirror':change(()=>S.camera.flip=!S.camera.flip);break;
    case 'zoomIn':case 'zoomOut':zoom(intent==='zoomIn'?1.25:.8);break;
    case 'zoomReset':resetZoom();resizeBoard();break;
    case 'fullscreen':document.body.classList.toggle('theater');resizeBoard();break;
    case 'nextAngle':change(()=>S.camera.yaw=mod(Math.floor(S.camera.yaw/45)*45+225,360)-180);break;
    case 'fit':change(()=>S.camera=fitAll(S,S.clips));toast('Đã căn cả '+S.clips.length+' động tác vào cùng một khung.');break;
    case 'first':jumpTo(0);break;
    case 'prev':jumpTo(V.frame-1);break;
    case 'next':jumpTo(V.frame+1);break;
    case 'play':if(!V.play&&V.frame===clip.frames-1&&!V.loop)V.frame=0;setPlay(!V.play);drawStage();break;
    case 'loop':V.loop=!V.loop;syncPlay();break;
    case 'clipSettings':clipDialog();break;
    case 'cloneClip':
      if(S.clips.length>=70){toast('Dự án đã có 70 động tác.',true);break}
      change(()=>{const item={...structuredClone(clip),id:uid(),name:clip.name+' 2'};S.clips.push(item);S.active=item.id});
      closeModal();break;
    case 'removeClip':
      if(S.clips.length>1)change(()=>{S.clips=S.clips.filter(c=>c!==clip);S.active=S.clips[0].id;V.frame=0});
      closeModal();break;
    case 'partTab':V.tab='part';V.editPose=false;inspector(true);drawStage();break;
    case 'rigTab':V.tab='rig';inspector(true);break;
    case 'shapeReset':change(()=>S.shape={...DEFAULT_SHAPE});break;
    case 'editPose':
      V.editPose=!V.editPose;
      if(V.editPose){V.bones=true;setPlay(false)}
      inspector();drawStage();syncCamera();break;
    case 'resetPose':if(clip.edits?.[V.frame])change(()=>delete clip.edits[V.frame]);break;
    case 'acceptModal':return acceptModal();
    case 'cancelModal':if(!modalBusy)closeModal();break;
  }
}
function zoom(k){
  V.zoom=clamp(V.zoom*k,.4,5);
  if(V.zoom<=1)V.panX=V.panY=0;
  resizeBoard();
}
function guarded(fn){
  return (...args)=>{try{const res=fn(...args);if(res?.catch)res.catch(reportError)}catch(e){reportError(e)}};
}
function xy(canvas,event){
  const b=canvas.getBoundingClientRect();return [event.clientX-b.left,event.clientY-b.top];
}
function inScene(event){
  const b=$('guide').getBoundingClientRect();return [(event.clientX-b.left)*S.size/b.width,(event.clientY-b.top)*S.size/b.height];
}
function pointMove(pose,key,delta){
  const next=structuredClone(pose),match=/^(hand|ankle)(R|L)$/.exec(key);
  if(match){
    const arm=match[1]==='hand',s=match[2],a=(arm?'shoulder':'hip')+s,b=(arm?'elbow':'knee')+s;
    const ext=arm?['tip'+s,'blade'+s]:['toe'+s],target=add(pose[key],delta);
    const dir=unit(sub(pose[key],pose[a]));
    const proj=sub(pose[b],pose[a]),pole=sub(proj,mul(dir,dot(dir,proj)));
    [next[b],next[key]]=hinge(pose[a],target,len(sub(pose[b],pose[a])),len(sub(pose[key],pose[b])),len(pole)>.2?pole:[0,0,arm?-1:1]);
    for(const end of ext)next[end]=add(next[key],sub(pose[end],pose[key]));
  }else{
    const toMove=new Set([key]);
    if(key==='hips')Object.keys(pose).forEach(k=>toMove.add(k));
    else {
      for(const [a,b] of LINK)if(toMove.has(a))toMove.add(b);
      if(key==='neck'||key==='chest')toMove.add('tail');
      for(const s of sides)if(toMove.has('hand'+s))toMove.add('blade'+s);
    }
    for(const k of toMove)next[k]=add(pose[k],delta);
  }
  return next;
}
function poseDrag(drag,dx,dy){
  const x=dx*lastPlan.dir/lastPlan.scale,y=dy/lastPlan.scale,a=S.camera.tilt*DEG,r=(S.camera.yaw+(current().yaw||0))*DEG;
  const delta=yaw3([x,-y*Math.cos(a),y*Math.sin(a)],-r);
  const result=pointMove(drag.startPose,drag.key,delta),mods={};
  for(const k in result){
    if(extended(k))continue;
    const dif=sub(result[k],drag.basePose[k]);
    if(len(dif)>.0001)mods[k]=dif;
  }
  const c=current();c.edits=c.edits||{};c.edits[V.frame]=mods;
}
let activeInput=null;
function startInput(el){
  if(activeInput?.el!==el)activeInput={el,before:snapshot(),changed:false};
}
function commitInput(){
  if(activeInput?.changed){checkpoint(activeInput.before);refreshStrip()}
  activeInput=null;
}
function editorInput(el){
  startInput(el);
  if(el.value===''||!Number.isFinite(+el.value))return;
  const val=clamp(+el.value,+el.min,+el.max);activeInput.changed=true;
  if(el.id==='yaw'){
    S.camera.yaw=val;syncCamera();
  }else{
    const {scope,prop,factor}=el.dataset;
    const obj=scope==='part'?selected():S[scope];
    obj[prop]=val/(+factor||1);
    const pair=el.parentElement.querySelectorAll('input');
    for(const p of pair){if(p!==el)p.value=val;if(p.type==='range')rangeFill(p)}
  }
  invalidate();
}
function dragStart(e,mode,opts={}){
  e.preventDefault();
  V.drag={mode,el:e.target,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false,before:snapshot(),...opts};
  e.target.setPointerCapture(e.pointerId);
}
function boardDown(e){
  if(e.button===1||e.shiftKey){dragStart(e,'pan',{left:V.panX,top:V.panY});return}
  if(e.button!==0)return;
  const [x,y]=inScene(e);
  if(V.editPose){
    const arr=JOINTS.map(k=>[k,Math.hypot(lastPlan.joints[k][0]-x,lastPlan.joints[k][1]-y)]).sort((a,b)=>a[1]-b[1]);
    if(arr[0][1]*$('guide').clientWidth/S.size>18)return;
    dragStart(e,'joint',{key:arr[0][0],startPose:lastPlan.raw,basePose:poseAt({...current(),edits:null},V.frame,S)});
    return;
  }
  const item=partAt(lastPlan,x,y)||((V.bones||!lastPlan.layers.length)&&nearestAnchor(S,lastPlan,x,y));
  if(!item){dragStart(e,'pan',{left:V.panX,top:V.panY});return}
  choosePart(item.id,true);V.hover=null;
  if(!item.asset){doAction('replace');return}
  dragStart(e,'offset',{part:item,dx:item.dx,dy:item.dy});
}
function dragMove(e){
  const d=V.drag;if(!d||e.pointerId!==d.pointer)return;
  const x=e.clientX-d.x,y=e.clientY-d.y,px=S.size/$('guide').clientWidth;
  if(!d.moved&&Math.hypot(x,y)<1.8)return;
  d.moved=true;
  if(d.mode==='pan'){
    V.panX=clamp(d.left+x,-$('board').clientWidth*.75,$('board').clientWidth*.75);
    V.panY=clamp(d.top+y,-$('board').clientHeight*.75,$('board').clientHeight*.75);
    resizeBoard();return;
  }
  if(d.mode==='joint'){poseDrag(d,x*px,y*px)}
  if(d.mode==='offset'){
    d.part.dx=clamp(Math.round((d.dx+x*px/lastPlan.scale)*4)/4,-60,60);
    d.part.dy=clamp(Math.round((d.dy+y*px/lastPlan.scale)*4)/4,-60,60);
    for(const el of $$('[data-prop=dx],[data-prop=dy]')){el.value=d.part[el.dataset.prop];if(el.type==='range')rangeFill(el)}
  }
  if(d.mode==='anchor'){
    const {part,key,transform}=d;
    const [u,v]=xy(d.el,e),art=ART.get(part.asset);
    const nx=fmt(clamp((u-transform.x)/transform.zoom,0,art.w)),ny=fmt(clamp((v-transform.y)/transform.zoom,0,art.h));
    const other=key==='a'?'b':'a';
    if(Math.hypot(part[other+'x']-nx,part[other+'y']-ny)>.35){
      part[key+'x']=nx;part[key+'y']=ny;
    }
    drawAnchor();
  }
  invalidate();
}
function endDrag(e){
  const d=V.drag;
  if(!d||d.pointer!==e.pointerId)return;
  V.drag=null;
  if(d.moved&&d.mode!=='pan'){
    checkpoint(d.before);refreshStrip();drawStage();
  }
}
function onAnchorDown(e){
  if(e.target.id!=='anchor'||e.button!==0)return;
  const p=viewRecord(selected()),tr=anchorTransform;
  if(!p.asset||!tr){doAction('replace');return}
  const [x,y]=xy(e.target,e),u=(x-tr.x)/tr.zoom,v=(y-tr.y)/tr.zoom;
  const key=Math.hypot(u-p.ax,v-p.ay)<Math.hypot(u-p.bx,v-p.by)?'a':'b';
  dragStart(e,'anchor',{part:p,key,transform:tr});
}
function dragTarget(e){
  const entry=e.target.closest('[data-part]');
  if(entry)return entry.dataset.part;
  if(e.target.closest('#partDrop'))return selected().id;
  if(e.target.closest('#board')){
    const [x,y]=inScene(e);return (partAt(lastPlan,x,y)||nearestAnchor(S,lastPlan,x,y))?.id;
  }
  return '';
}
function clearDrop(){
  V.dropped='';$('dropHint').hidden=true;$$('.drop').forEach(el=>el.classList.remove('drop'));if(lastPlan)paintGuides(lastPlan);
}
function dropOver(e){
  if(!e.dataTransfer?.types.includes('Files'))return;
  e.preventDefault();e.dataTransfer.dropEffect='copy';
  if($('modal').open)return;
  const id=dragTarget(e),target=e.target.closest('.partRow,.anchorArea,.dropSlot');
  if(id!==V.dropped||!target?.classList.contains('drop')){
    clearDrop();V.dropped=id;target?.classList.add('drop');
    const p=S.parts.find(p=>p.id===id);
    badge('dropHint',p?'Gắn vào '+p.name:'Thả ảnh, dự án hoặc động tác');$('dropHint').hidden=false;paintGuides(lastPlan);
  }
}
async function dropFiles(e){
  e.preventDefault();const files=[...e.dataTransfer.files],slot=dragTarget(e);clearDrop();
  if(!files.length||$('modal').open)return;
  if(files.some(f=>/\.(glb|gltf|bvh|fbx)$/i.test(f.name)))return importDialog(files);
  if(files.some(f=>/\.zip$/i.test(f.name)||f.name==='parts.json'))return importOutfit(files);
  if(files.length===1&&/\.(khop|json)$/i.test(files[0].name))return loadProject(files[0]);
  const images=files.filter(f=>/\.(png|webp|jpe?g)$/i.test(f.name));
  checkOk(images.length,'Chọn ảnh PNG, WebP, tệp .khop hoặc động tác GLB, glTF, BVH.');
  return images.length===1&&slot?replacePart(images[0],slot):batchDialog(images);
}
function keyPress(e){
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if($('modal').open){
    if(modalKeys){modalKeys(e,key,ctrl);return}
    if($('paintPad')&&ctrl&&['z','y'].includes(key)){e.preventDefault();$(key==='y'||e.shiftKey?'inkRedo':'inkUndo').click();return}
    if(key==='enter'&&e.target.tagName==='INPUT'){e.preventDefault();acceptModal()}return;
  }
  if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&e.target.type!=='range'){
    if(key==='enter'||key==='escape')e.target.blur();
    if(!ctrl||!['o','s','e'].includes(key))return;
  }
  if(e.target.closest('[data-part]')&&key==='enter'){choosePart(e.target.closest('[data-part]').dataset.part);return}
  const intent=ctrl?({z:e.shiftKey?'redo':'undo',y:'redo',o:'open',s:'save',e:'export'}[key]):
    ({' ':'play',arrowleft:'prev',arrowright:'next',b:'sheet',k:'tracks',i:'contacts',r:'rigEdit',x:'bones',o:'onion',g:'grid',f:'fullscreen','?':'help',home:'first','+':'zoomIn','-':'zoomOut'}[key]);
  if(intent&&!e.altKey){e.preventDefault();if(e.target.id==='projectName')e.target.blur();doAction(intent)}
  if(key==='escape'){
    if(V.editPose){V.editPose=false;inspector();drawStage()}
    else if(document.body.classList.contains('theater'))doAction('fullscreen');
    else {resetZoom();resizeBoard()}
  }
}
function mountEvents(){
  window.addEventListener('beforeunload',e=>{if(V.dirty||modalDirty){e.preventDefault();e.returnValue=''}});
  document.addEventListener('click',guarded(e=>{
    const btn=e.target.closest('[data-do]'),row=e.target.closest('.partRow'),chip=e.target.closest('[data-clip]'),cell=e.target.closest('[data-frame]');
    if(row){
      if(btn?.dataset.do==='visible'){
        const p=S.parts.find(p=>p.id===row.dataset.part);change(()=>p.hidden=!p.hidden);return;
      }
      choosePart(row.dataset.part);if(!btn)return;
    }
    if(btn&&!btn.disabled)return doAction(btn.dataset.do);
    if(chip)useClip(chip.dataset.clip);
    if(cell)jumpTo(+cell.dataset.frame);
    if(e.target.closest('#dropMany'))$('batchInput').click();
  }));
  $('parts').addEventListener('dblclick',e=>{if(e.target.closest('.partRow')&&!e.target.closest('button'))doAction('replace')});
  $('parts').addEventListener('pointerover',e=>{if(!V.editPose){V.hover=e.target.closest('[data-part]')?.dataset.part;paintGuides(lastPlan)}});
  $('parts').addEventListener('pointerleave',()=>{V.hover=null;paintGuides(lastPlan)});
  $('partSearch').oninput=listParts;
  $('guide').onpointerdown=boardDown;
  $('guide').ondblclick=e=>{if(!V.editPose){const p=partAt(lastPlan,...inScene(e));if(p){choosePart(p.id,true);doAction('replace')}}};
  $('field').addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.16:1/1.16)},{passive:false});
  $('inspectorBody').addEventListener('pointerdown',onAnchorDown);
  document.addEventListener('pointermove',dragMove);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,endDrag);
  document.addEventListener('input',e=>{if(e.target.dataset.prop||e.target.id==='yaw')editorInput(e.target)});
  document.addEventListener('change',guarded(async e=>{
    const el=e.target,p=selected();
    if(el.dataset.prop||el.id==='yaw'){commitInput();if(el.type==='number'){el.value=el.parentElement.querySelector('input[type=range]').value}return}
    if(el.type==='file'){
      const files=[...el.files];el.value='';if(!files.length)return;
      if(el.id==='imageInput')return replacePart(files[0],el.dataset.target);
      if(el.id==='batchInput')return importOutfit(files);
      if(el.id==='motionInput')return importDialog(files);
      if(el.id==='projectInput')return loadProject(files[0]);
    }
    if(el.id==='projectName'){change(()=>S.name=plainLabel(el.value,S.name));return}
    if(el.id==='bindBone')change(()=>p.bone=el.value);
    if(el.id==='bindMode')change(()=>p.mode=el.value);
    if(el.id==='size')change(()=>S.size=+el.value);
    if(el.id==='frameCount')change(()=>setFrames(current(),+el.value));
    if(el.id==='fps')change(()=>current().fps=clamp(Math.round(+el.value||current().fps),1,60));
  }));
  $('modal').addEventListener('cancel',e=>{
    // File chooser cancellations bubble to the dialog. Keep the user's draft open.
    if(e.target!==e.currentTarget)return;
    e.preventDefault();if(!modalBusy)closeModal();
  });
  document.addEventListener('dragover',dropOver);
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget)clearDrop()});
  document.addEventListener('drop',guarded(dropFiles));
  document.addEventListener('keydown',guarded(keyPress));
  for(const target of [$('clips'),$('strip')])target.addEventListener('wheel',e=>{
    if(target.scrollWidth>target.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();target.scrollLeft+=e.deltaY}
  },{passive:false});
  $('strip').onpointerdown=e=>{
    if(e.button!==0)return;
    V.scrubbing=true;setPlay(false);const cell=e.target.closest('[data-frame]');if(cell)jumpTo(+cell.dataset.frame);
  };
  $('strip').onpointermove=e=>{
    if(V.scrubbing&&e.buttons===1){const cell=e.target.closest('[data-frame]');if(cell)jumpTo(+cell.dataset.frame)}
  };
  window.addEventListener('pointerup',()=>V.scrubbing=false);
  window.addEventListener('blur',()=>{V.scrubbing=false;commitInput()});
  new ResizeObserver(resizeBoard).observe($('field'));
}
initIcons();createArt();S=newProject();mountEvents();refresh();markDirty(false);requestAnimationFrame(tick);
