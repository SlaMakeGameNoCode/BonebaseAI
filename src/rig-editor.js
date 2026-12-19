// Editing a skeleton is transactional. Only Apply changes the active project.
function rigDialog(template=null){
  const work=snapshot().s;
  work.rig??={type:'human',bones:[]};
  let other=template,project=template||work;
  const normalize=()=>{project.rig??={type:'human',bones:[]};project.springs??={}};
  normalize();
  let picked=extensions(project).find(b=>b.id===selected().bone)?.id||extensions(project).at(-1)?.id;
  let pose,plan,drag,changed=false,yaw=project.camera.yaw;
  const which=()=>extensions(project).find(b=>b.id===picked);
  const clip=()=>project.clips.find(c=>c.id===project.active)||project.clips[0];
  const frame=()=>project===work?V.frame:0;
  const preset=(id,title,desc)=>'<button type="button" class="rigPreset" data-add-bone="'+id+'">'+icon('plus',16)+title+'<small>'+desc+'</small></button>';
  const body='<div class="rigLayout"><section class="rigCanvas"><div class="rigTop row"><b id="rigTitle"></b><span class="flex"></span>'+
    toolButton('switchTemplate','Thử bộ xương khác trong bản nháp','layers','Đổi mẫu','secondary')+'</div>'+
    '<div class="rigSurface"><div class="rigCanvasStack"><canvas id="rigImage"></canvas><canvas id="rigOverlay" width="1000" height="1000"></canvas></div></div>'+
    '<div class="row cameraView"><span>Góc thử</span><input type="range" id="rigYaw" min="-180" max="180" aria-label="Góc thử"><b id="rigDegrees"></b></div>'+
    '<small id="rigHelp">Kéo A đến điểm gắn và B đến đầu xương. Góc thử không đổi góc của dự án.</small></section>'+
    '<section class="rigSettings"><h3>Thêm xương con</h3><div class="presets">'+
    preset('empty','Xương mới','Tự gắn ảnh')+preset('hair','Tóc','Theo đầu')+preset('tail','Đuôi','Theo hông')+'</div>'+
    '<div class="row"><h3>Xương bổ sung</h3><span class="flex"></span><small id="boneTotal"></small></div>'+
    '<div id="boneRows"></div><div id="boneParams"></div>'+
    '<div id="rigNotice"></div></section></div>';
  modal('Tạo xương',body,'Áp dụng',()=>{
    validateRig(project.rig);validateSprings(project);
    checkOk(project.parts.every(p=>Object.hasOwn(boneMap(project),p.bone)),'Hãy gắn lại các mảnh còn thiếu xương.');
    const part=project.parts.find(p=>p.bone===(project!==work&&!changed?'head':picked));
    const swap=project!==work;
    if(!extensions(project).length&&!isBeast(project))delete project.rig;
    if(!Object.keys(project.springs).length)delete project.springs;
    if(!changed&&!swap)return;
    change(()=>{
      if(swap)V.frame=0;
      S=project;
      V.selected=part?.id||S.parts[0].id;
      V.tab=part?'part':'rig';V.editPose=false;V.bones=!!part&&!part.asset||project.theme==='empty';V.hover=null;
      $('partSearch').value='';resetZoom();
      if(changed)S.camera=fitAll(S,S.clips);
    });
    if(part)choosePart(part.id,true);
    return swap?'Đã mở mẫu '+project.name+'. Ctrl + Z để quay lại dự án trước.':
      'Đã cập nhật bộ xương. Dùng Mốc xương để đặt chuyển động cho xương mới.';
  },970);
  $('modal').classList.add('rigEditor');
  const cv=$('rigOverlay'),ctx=cv.getContext('2d'),controls=$('boneParams');
  const setDirty=()=>{
    changed=true;modalDirty=true;$('acceptModal').disabled=false;
    $('modalMessage').hidden=true;
  };
  const basePose=()=>{
    const source=clip();
    return {...source,fixedExtras:null,tracks:Object.fromEntries(Object.entries(source.tracks||{}).filter(([id])=>!extended(id)))};
  };
  function redraw(){
    const src=basePose(),cam={...project.camera,yaw,scale:Math.min(1.12,project.camera.scale*.86)};
    const rig={...project,camera:cam,springs:null};
    plan=renderPlan(rig,src,frame());pose=plan.raw;
    previewPixels($('rigImage'),plan);
    const z=cv.width/project.size,pt=key=>[plan.joints[key][0]*z,plan.joints[key][1]*z];
    ctx.clearRect(0,0,cv.width,cv.height);ctx.globalAlpha=.68;
    drawSkeleton(ctx,plan.joints,z,0,0,4,true,rig);ctx.globalAlpha=1;
    const bone=which();
    if(!bone)return;
    const a=pt(boneStart(picked)),b=pt(boneEnd(picked));
    const [,from,to]=plan.bones[bone.parent],pivot=lerp3(pt(from),pt(to),bone.at);
    const line=(p,q,color,w)=>{
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();
    };
    line(pt(from),pt(to),'#ffb775',7);
    ctx.setLineDash([8,8]);line(pivot,a,'#ffe898',4);ctx.setLineDash([]);
    line(a,b,'#101625',14);line(a,b,'#9df7db',7);
    for(const [v,n,color] of [[a,'A','#ffca83'],[b,'B','#83f3d0']]){
      ctx.beginPath();ctx.arc(...v,23,0,TAU);ctx.fillStyle=color;ctx.fill();
      ctx.strokeStyle='#0c1a22';ctx.lineWidth=4;ctx.stroke();
      ctx.fillStyle='#111d28';ctx.font='bold 27px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n,...v);
    }
    badge('boneLengthText',fmt(len(bone.vector))+' px');
  }
  function addBone(kind){
    const bones=extensions(project);
    checkOk(bones.length<64&&project.parts.length<100,'Mỗi dự án có tối đa 64 xương bổ sung và 100 mảnh.');
    const hair=kind==='hair',tail=kind==='tail',id='bone-'+uid(),parent=hair?'head':tail?'belt':picked||'head';
    const name=hair?'Tóc đuôi ngựa':tail?'Đuôi':'Xương '+(bones.length+1);
    const [,from,to]=boneMap(project)[parent];
    const ref=unit(sub(pose[to],pose[from]));
    const vector=hair?[0,-16,-10]:tail?[0,6,-17]:[0,7,-9];
    const b={id,name,parent,reference:ref,at:hair?.77:tail?0:1,offset:hair?[0,0,-6]:[0,0,0],vector};
    const asset=hair?'ember/ponytail':tail?'fox/foxTail':null;
    const pins=asset?pixelArt[asset.split('/')[1]]:[12,3,12,21];
    const item=makePart('extra-'+uid(),id,asset,name,pins,{mode:'rigid',z:hair||tail?-52:8});
    project.parts.push(item);bones.push(b);picked=id;
    if(asset)project.springs[id]=springDefaults();
    setDirty();rebuild();
    $('boneRows').lastElementChild.scrollIntoView({block:'nearest'});
    if(!asset){$('boneName').focus();$('boneName').select()}
  }
  function showParams(){
    const b=which();
    if(!b){controls.innerHTML='<small>Thêm một xương trống để tự vẽ hoặc dùng tóc, đuôi có sẵn. Mỗi xương có một hàng riêng trong Mốc xương.</small>';return}
    const blocked=descendants(extensions(project),picked);
    const options=Object.fromEntries(Object.entries(boneLabels(project)).filter(([id])=>!blocked.has(id)));
    controls.innerHTML=textField('boneName','Tên',b.name)+selectField('boneParent','Xương cha',options,b.parent)+
      '<label class="axis"><span>Nối tại</span><input type="range" id="boneAt" min="0" max="100" value="'+Math.round(b.at*100)+'"><b id="boneAtText"></b></label>'+
      '<label class="axis"><span>Độ dài</span><input type="range" id="boneLength" min="1" max="120" step=".25"><b id="boneLengthText"></b></label>'+
      '<div class="row">'+checkField('boneFlex','Bật lò xo',!!project.springs[picked])+'<span class="flex"></span>'+
      toolButton('removeBone','Giữ ảnh ở xương cha, bỏ các mốc của xương con này','trash','Gỡ xương','danger')+'</div>'+
      '<small id="boneNote"></small>';
    $('boneName').oninput=()=>{
      const old=b.name;b.name=plainLabel($('boneName').value,'Xương con');
      for(const part of project.parts)if(part.bone===picked&&part.name===old)part.name=b.name;
      const btn=$('boneRows').querySelector('.active span');if(btn)btn.textContent=b.name;
      setDirty();
    };
    $('boneParent').onchange=guarded(()=>{
      const v=sub(pose[boneEnd(picked)],pose[boneStart(picked)]);
      b.parent=$('boneParent').value;
      const [,a,z]=boneMap(project)[b.parent];
      b.reference=unit(sub(pose[z],pose[a]));b.at=1;b.offset=[0,0,0];b.vector=v;
      project.rig.bones=orderBones(extensions(project));setDirty();rebuild();
    });
    $('boneAt').oninput=()=>{
      b.at=+$('boneAt').value/100;b.offset=[0,0,0];setDirty();syncRanges();redraw();
    };
    $('boneLength').oninput=()=>{b.vector=mul(unit(b.vector),+$('boneLength').value);setDirty();syncRanges();redraw()};
    $('boneFlex').onchange=()=>{
      if($('boneFlex').checked)project.springs[picked]=springDefaults();else delete project.springs[picked];
      setDirty();renderList();
    };
    $('removeBone').onclick=guarded(()=>{
      const parent=b.parent;
      dropExtension(project,picked);
      picked=extended(parent)?parent:extensions(project).at(-1)?.id;
      setDirty();rebuild();
    });
    const child=extensions(project).some(item=>item.parent===picked);
    $('removeBone').disabled=child;
    badge('boneNote',child?'Đổi xương cha của các nhánh con trước khi gỡ.':'Gỡ xương sẽ bỏ mốc của nó và giữ phần ảnh trên xương cha.');
    syncRanges();
  }
  function syncRanges(){
    const b=which();if(!b)return;
    $('boneLength').max=Math.max(120,Math.ceil(len(b.vector)));
    $('boneLength').value=len(b.vector);
    badge('boneAtText',Math.round(b.at*100)+'%');
    rangeFill($('boneAt'));rangeFill($('boneLength'));
  }

  function renderList(){
    const labels=boneLabels(project),list=$('boneRows'),prev=list.scrollTop;
    list.innerHTML=extensions(project).map(b=>{
      return '<button class="'+(picked===b.id?'active':'')+'" data-bone-item="'+b.id+'">'+
        icon(project.springs[b.id]?'spring':'bones',15)+'<span>'+escapeHTML(b.name)+'</span><small>↳ '+escapeHTML(labels[b.parent])+'</small></button>';
    }).join('')||'<small>Chưa có xương bổ sung.</small>';
    list.scrollTop=prev;
    badge('boneTotal',extensions(project).length+' / 64');
  }
  function rebuild(){
    renderList();showParams();redraw();
    const swap=project!==work;
    $('acceptModal').disabled=!swap&&!changed;
    badge('acceptModal',swap?'Dùng mẫu mới':'Áp dụng');
    badge('rigTitle',isBeast(project)?'Cáo đồng · Bốn chân':'Người · Hai chân');
    $('switchTemplate').innerHTML=icon(swap?'undo':'layers',16)+(swap?'Về bộ ban đầu':isBeast(project)?'Mẫu người':'Mẫu bốn chân');
    $('rigYaw').value=yaw;badge('rigDegrees',Math.round(yaw)+'°');rangeFill($('rigYaw'));
    $('rigNotice').textContent=swap?'Mẫu mới mở một dự án có 5 động tác riêng. Dự án đang chỉnh không bị ghi đè. Ctrl + Z để quay lại.':'Chỉnh vị trí gắn ở tư thế hiện tại. Sau khi áp dụng, đặt mốc hoặc chỉnh lò xo để xương chuyển động.';
  }
  $('rigYaw').oninput=()=>{yaw=+$('rigYaw').value;rangeFill($('rigYaw'));badge('rigDegrees',yaw+'°');redraw()};
  $('switchTemplate').onclick=()=>{
    other??=isBeast(work)?newProject():foxProject();
    project=project===work?other:work;
    normalize();picked=extensions(project).at(-1)?.id;yaw=project.camera.yaw;
    rebuild();
  };
  $('boneRows').onclick=e=>{
    const el=e.target.closest('[data-bone-item]');if(!el)return;
    picked=el.dataset.boneItem;rebuild();
  };
  for(const el of $$('[data-add-bone]'))el.onclick=guarded(()=>addBone(el.dataset.addBone));
  cv.onpointerdown=e=>{
    if(e.button!==0||!which())return;
    const [x,y]=xy(cv,e),z=cv.clientWidth/project.size;
    let best=null,dist=25;
    for(const bone of extensions(project)){
      for(const side of ['a','b']){
        const k=side==='a'?boneStart(bone.id):boneEnd(bone.id);
        const v=plan.joints[k],d=Math.hypot(x-v[0]*z,y-v[1]*z)-(picked===bone.id?3:0);
        if(d<dist){dist=d;best={id:bone.id,side}}
      }
    }
    if(!best)return;
    e.preventDefault();picked=best.id;rebuild();
    const b=which(),[,from,to]=plan.bones[b.parent];
    drag={x,y,side:best.side,pointer:e.pointerId,offset:b.offset.slice(),v:b.vector.slice(),
      direction:unit(sub(pose[to],pose[from])),scale:plan.scale*z};
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const [x,y]=xy(cv,e),b=which();
    const delta=cameraDelta(x-drag.x,y-drag.y,{...project.camera,yaw},clip(),drag.scale);
    const local=rotateBetween(delta,drag.direction,b.reference);
    if(drag.side==='a')b.offset=add(drag.offset,local).map(v=>clamp(v,-200,200));
    else{
      const v=add(drag.v,local);
      if(len(v)<1)return;
      b.vector=len(v)>199?mul(unit(v),199):v;
    }
    setDirty();syncRanges();redraw();
  };
  cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=()=>drag=null;
  rebuild();
}
