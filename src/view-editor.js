function viewsDialog(){
  const part=selected(),copy=structuredClone(part),cam={...S.camera},clip=current();
  const project={...S,camera:cam,parts:S.parts.map(p=>p===part?copy:p)};
  const slot=id=>id==='front'?copy:copy.views?.[id];
  const card=([id,label])=>'<section data-view="'+id+'"><button type="button" data-turn="'+id+'">'+
    '<canvas width="100" height="91"></canvas><b>'+label+'</b><small>'+VIEW_ANGLES[id]+'°</small></button>'+
    '<div>'+toolButton('load-'+id,'Chọn ảnh '+label.toLowerCase(),'imagePlus','Nạp ảnh','secondary')+
    (id==='front'?'':toolButton('copy-'+id,'Chép ảnh trước để vẽ lại góc này','copy')+
      toolButton('clear-'+id,'Bỏ ảnh góc này và trở về ảnh thay thế','trash','','danger'))+'</div></section>';
  const hasSample=part.bone==='head';
  modal('Ảnh theo hướng · '+part.name,
    '<div class="viewLayout"><section class="spinPreview"><div class="viewSurface"><canvas id="turnPreview"></canvas></div>'+
    '<div class="row cameraView"><span>Góc nhìn</span><input id="turnAngle" aria-label="Góc nhìn thử" type="range" min="-180" max="180"><b id="turnValue"></b></div>'+
    '<div class="row"><b id="activeView"></b><span class="flex"></span>'+toolButton('rotateView','Tự xoay góc nhìn','orbit','Tự xoay','secondary')+'</div></section>'+
    '<section class="viewSettings"><div class="row"><h3>Ảnh của từng hướng</h3><span class="flex"></span>'+
    (hasSample?toolButton('threeHeads','Nạp bộ ba ảnh đầu mẫu vào bản nháp','layers','Thử 3 ảnh mẫu','tint'):'')+'</div>'+
    '<div class="viewCards">'+Object.entries(VIEW_NAMES).map(card).join('')+'</div>'+
    '<p id="turnRule"></p><small>Bấm ô ảnh để xem hướng đó. Sau khi áp dụng, chỉnh A và B hoặc bấm Vẽ trên góc đang xem. Mỗi ảnh giữ mốc gắn riêng.</small>'+
    '<input id="directionFile" type="file" accept=".png,.jpg,.jpeg,.webp" hidden></section></div>',
    'Áp dụng',()=>{
      checkImageLimits(project.parts);
      change(()=>{
        Object.assign(part,copy);if(!copy.views)delete part.views;
        S.camera.yaw=cam.yaw;V.tab='part';V.editPose=false;
      });
      return 'Đã lưu '+imagesOf(copy).filter(v=>v.asset).length+' hướng cho '+part.name.toLowerCase()+'.';
    },980);
  $('modal').classList.add('viewEditor');
  let frame=V.frame,previous=0,spin=false,spinTime=0,busy=false;
  function preview(){
    const plan=renderPlan(project,clip,frame);
    previewPixels($('turnPreview'),plan);
    const key=viewName(copy,cam,clip);
    $('turnAngle').value=cam.yaw;rangeFill($('turnAngle'));
    badge('turnValue',Math.round(cam.yaw)+'°');
    badge('activeView',copy.asset?'Đang dùng · '+VIEW_NAMES[key]:'Chưa có ảnh');
    for(const el of $$('[data-turn]'))toggleTool(el,el.dataset.turn===key&&!!copy.asset);
  }
  function select(id){
    spin=false;toggleTool($('rotateView'),false);
    cam.yaw=VIEW_ANGLES[id]-(clip.yaw||0);
    if(cam.yaw>180||cam.yaw< -180)cam.yaw=mod(cam.yaw+180,360)-180;
    preview();
  }
  function refreshSlots(){
    for(const id in VIEW_NAMES){
      const data=slot(id),can=dialogCanvas(id);
      if(data?.asset)thumb(ART.get(data.asset),can);
      else{
        const ctx=can.getContext('2d');ctx.clearRect(0,0,can.width,can.height);
        ctx.font='26px Segoe UI';ctx.fillStyle='#92a7c0';ctx.textAlign='center';ctx.fillText('+',50,52);
      }
      const allow=!!copy.asset||id==='front';
      $('load-'+id).disabled=busy||!allow;
      if(id!=='front'){
        $('copy-'+id).disabled=busy||!copy.asset;
        $('clear-'+id).disabled=busy||!data;
      }
    }
    $('acceptModal').disabled=busy||!copy.asset;
    badge('turnRule',copy.views?.side&&copy.views?.back?'Trước dưới 45° · Nghiêng từ 45° đến dưới 135° · Sau từ 135°.':
      copy.views?.side?'Trước dưới 45° · Nghiêng từ 45° đến 180°.':
      copy.views?.back?'Trước dưới 90° · Sau từ 90° đến 180°.':'Một ảnh dùng ở mọi góc. Nạp ảnh trước rồi thêm góc nghiêng hoặc sau.');
    preview();
  }
  function dialogCanvas(id){return document.querySelector('[data-view="'+id+'"] canvas')}
  for(const id of Object.keys(VIEW_NAMES)){
    $('load-'+id).onclick=()=>{$('directionFile').dataset.viewSlot=id;$('directionFile').click()};
    document.querySelector('[data-turn="'+id+'"]').onclick=()=>{
      if(slot(id)?.asset)select(id);else $('load-'+id).click();
    };
    if(id==='front')continue;
    $('copy-'+id).onclick=()=>{
      setPartImage(copy,id,copy);select(id);refreshSlots();modalDirty=true;
    };
    $('clear-'+id).onclick=()=>{setPartImage(copy,id,{asset:null});refreshSlots();modalDirty=true};
  }
  $('directionFile').onchange=guarded(async e=>{
    const file=e.target.files[0],key=e.target.dataset.viewSlot;if(!file||busy)return;
    e.target.value='';busy=true;refreshSlots();
    try{
      const image=await decodeImage(file);
      if(!$('turnPreview')||!e.target.isConnected){collectImages();return}
      const current={...copy,...slot(key)};attachImage(current,image);
      setPartImage(copy,key,current);copy.hidden=false;copy.opacity=copy.opacity||1;
      modalDirty=true;select(key);
    }finally{busy=false;if(e.target.isConnected)refreshSlots()}
  });
  if(hasSample)$('threeHeads').onclick=()=>{
    const sample=isBeast(S)?['fox/foxFace','fox/foxProfile','fox/foxBack']:['ember/hoodFront','ember/hood','ember/hoodBack'];
    Object.keys(VIEW_NAMES).forEach((key,i)=>setPartImage(copy,key,stockView(sample[i])));
    copy.hidden=false;copy.opacity=1;modalDirty=true;select('front');refreshSlots();
  };
  $('turnAngle').oninput=()=>{
    spin=false;toggleTool($('rotateView'),false);cam.yaw=+$('turnAngle').value;preview();
  };
  $('rotateView').onclick=()=>{
    spin=!spin;spinTime=performance.now();toggleTool($('rotateView'),spin);
  };
  activeModalTick=now=>{
    if(now-previous<1000/Math.max(spin?24:1,clip.fps))return;
    if(spin){cam.yaw=mod(cam.yaw+(now-spinTime)*.069+180,360)-180;spinTime=now}
    previous=now;frame=Math.floor(now*clip.fps/1000)%clip.frames;preview();
  };
  modalClean=collectImages;refreshSlots();
}
