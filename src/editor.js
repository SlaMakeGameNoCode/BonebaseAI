let toastTimer,stripTimer,lastPlan,anchorTransform,activeModalTick;
function toast(text,error=false){
  const message=$('modalMessage')||$('toast');
  message.hidden=false;message.textContent=text;
  message.classList.toggle('error',error);
  if(message===$('toast')){
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>message.hidden=true,error?6500:3300);
  }
}
function reportError(err){
  console.warn(err);
  const detail=err instanceof SyntaxError?'Tệp không đúng định dạng. Hãy kiểm tra lại.':
    err?.name==='InvalidStateError'?'Không đọc được hình. Chọn PNG hoặc WebP hợp lệ.':err?.message||'Không mở được tệp này.';
  toast(detail,true);
}
function badge(target,text){$(target).textContent=text}
function action(name){return document.querySelector('[data-do="'+name+'"]')}
function pressed(name,val){
  const el=action(name); if(!el)return;el.classList.toggle('active',val);el.setAttribute('aria-pressed',!!val);
}
function rangeFill(el){
  el.style.setProperty('--fill',((+el.value-el.min)/(el.max-el.min))*100+'%');
}
function range(label,key,value,min,max,step=1,scope='part',factor=1){
  const attr=' min="'+min+'" max="'+max+'" step="'+step+'" data-prop="'+key+'" data-scope="'+scope+'" data-factor="'+factor+'" value="'+fmt(value*factor)+'"';
  return '<label class="range"><span>'+label+'</span><input aria-label="'+label+'" type="range"'+attr+'><input aria-label="Nhập '+label.toLowerCase()+'" type="number"'+attr+'></label>';
}
function options(dict,value){
  return Object.entries(dict).map(([k,v])=>'<option value="'+escapeHTML(k)+'"'+(k===String(value)?' selected':'')+'>'+escapeHTML(v)+'</option>').join('');
}
function selectField(id,label,choices,value){
  return '<label class="field"><span>'+label+'</span><select id="'+id+'">'+options(choices,value)+'</select></label>';
}
function checkField(id,label,checked=false){
  return '<label class="check"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'><span>'+label+'</span></label>';
}
function smallIcon(intent,i,title,extra=''){
  return '<button class="icon" title="'+escapeHTML(title)+'" aria-label="'+escapeHTML(title)+'" data-do="'+intent+'" '+extra+'>'+icon(i,16)+'</button>';
}
function btn(intent,label,i='',cls='secondary'){
  return '<button data-do="'+intent+'" class="'+cls+'">'+(i?icon(i,16):'')+label+'</button>';
}
function thumb(art,canvas){
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;
  if(!art)return;
  const f=Math.min((canvas.width-5)/art.w,(canvas.height-5)/art.h);
  const w=Math.round(art.w*f),h=Math.round(art.h*f);
  ctx.drawImage(art.canvas,Math.floor((canvas.width-w)/2),Math.floor((canvas.height-h)/2),w,h);
}
function updateAvatar(){
  const canvas=$('avatar'),c=canvas.getContext('2d');
  c.clearRect(0,0,64,64);const main=S.parts.find(p=>p.id==='head');
  if(main?.asset)thumb(ART.get(viewRecord(main).asset),canvas);
  else drawWire(canvas,poseAt(current(),V.frame,S),35);
}
function listParts(){
  const list=$('parts'),oldScroll=list.scrollTop,query=slug($('partSearch').value);
  const groups=[['Nhân vật',S.parts.filter(p=>['head','scarf','chest','belt','weaponR'].includes(p.id))],
    ['Bên phải',S.parts.filter(p=>/R$/.test(p.id)&&p.id!=='weaponR'&&Object.hasOwn(BONES,p.id))],
    ['Bên trái',S.parts.filter(p=>/L$/.test(p.id)&&Object.hasOwn(BONES,p.id))],
    ['Phụ kiện',S.parts.filter(p=>!Object.hasOwn(BONES,p.id))]];
  let html='';
  for(const [group,parts] of groups){
    const shown=parts.filter(p=>!$('partSearch').value||slug(p.name+' '+p.bone).includes(query));
    if(!shown.length)continue;
    html+='<div class="partGroup">'+group+'</div>';
    for(const p of shown){
      const art=ART.get(viewRecord(p).asset),name=escapeHTML(p.name);
      html+='<div class="partRow'+(p.id===V.selected?' selected':'')+(p.hidden?' off':'')+'" data-part="'+p.id+'" role="button" tabindex="0" title="'+name+' · Nháy đúp để thay ảnh"><span class="partSlot">'+
        (art?'<canvas width="32" height="32"></canvas>':icon('plus',14))+'</span><span class="partName">'+name+'</span>'+
        smallIcon('replace','imagePlus','Đổi ảnh '+p.name)+smallIcon('visible',p.hidden?'eyeOff':'eye',(p.hidden?'Hiện ':'Ẩn ')+p.name)+'</div>';
    }
  }
  list.innerHTML=html||'<p class="muted" style="padding:12px">Không tìm thấy bộ phận.</p>';
  for(const element of $$('.partRow',list)){
    const canvas=element.querySelector('canvas');if(canvas)thumb(ART.get(viewRecord(S.parts.find(p=>p.id===element.dataset.part)).asset),canvas);
  }
  list.scrollTop=oldScroll;
  badge('partCount',S.parts.filter(p=>p.asset).length+'/'+S.parts.length);
  const original=kit(S.theme);
  const custom=S.parts.length!==original.length||S.parts.some((part,i)=>part.asset!==original[i]?.asset);
  badge('outfitName',!S.parts.some(p=>p.asset)?OUTFITS.empty:custom?'Tùy chỉnh':OUTFITS[S.theme]);updateAvatar();
}
function choosePart(id,scroll=false){
  if(!S.parts.some(p=>p.id===id))return;
  V.selected=id;V.tab='part';V.editPose=false;
  if(scroll&&$('partSearch').value){$('partSearch').value='';listParts()}
  for(const el of $$('.partRow'))el.classList.toggle('selected',el.dataset.part===id);
  if(scroll)document.querySelector('.partRow.selected')?.scrollIntoView({block:'nearest'});
  inspector(true);drawStage();
}
function inspector(reset=false){
  const box=$('inspectorBody'),sy=box.scrollTop;
  pressed('partTab',V.tab==='part');pressed('rigTab',V.tab==='rig');
  anchorTransform=null;
  if(V.tab==='part'){
    const p=selected(),art=ART.get(viewRecord(p).asset),normal=Object.hasOwn(BONES,p.id)||S.parts.length===1;
    const face=viewName(p,S.camera,current()),direction=p.views?'Hướng · '+VIEW_NAMES[face]:'Ảnh theo hướng';
    const dynamic=p.bone==='scarf'||extended(p.bone);
    const tools='<div class="row"><h2>'+escapeHTML(p.name)+'</h2><span class="flex"></span>'+smallIcon('renamePart','edit','Đổi tên')+smallIcon('visible',p.hidden?'eyeOff':'eye','Ẩn hoặc hiện bộ phận')+'</div>';
    const selectBone=selectField('bindBone','Gắn vào',boneLabels(S),p.bone);
    box.innerHTML='<div class="group">'+tools+'<div class="anchorArea" id="partDrop"><canvas id="anchor"></canvas></div>'+
      (art?'<div class="legend"><span><b class="pin">A</b> Điểm gắn</span><span><b class="pin end">B</b> Hướng</span><span class="flex"></span>'+art.w+'×'+art.h+'</div>':'')+
      '<div class="row artActions">'+btn('replace',art?'Thay ảnh':'Chọn ảnh','imagePlus','tint')+btn('paint','Vẽ','edit')+btn('stock','Mẫu','layers')+'</div>'+
      '<div class="row viewActions">'+btn('views',direction,'orbit',p.views?'tint':'secondary')+
      (dynamic?btn('springs','Lò xo','spring',S.springs?.[p.bone]?'tint':'secondary'):'')+'</div>'+
      (p.hidden?'<p class="warning">Đang ẩn bộ phận này.</p>':'')+'</div>'+
      '<div class="group">'+selectBone+
      selectField('bindMode','Theo khớp',{'span':'Co theo xương','rigid':'Giữ độ dài','upright':'Luôn thẳng'},p.mode)+
      (art?'<p>Kéo A về khớp nối và B về đầu còn lại của mảnh ảnh.</p>':'<p>Thả ảnh lên ô trống hoặc lấy một mảnh có sẵn.</p>')+'</div>'+
      '<div class="group"><div class="row"><h3>Căn chỉnh</h3><span class="flex"></span>'+smallIcon('flipPart','mirror','Lật qua trục A–B')+smallIcon('resetPart','reset','Đặt lại mốc và căn chỉnh')+'</div>'+
      range('Cỡ %','scale',p.scale,5,400,1,'part',100)+range('Xoay °','rotate',p.rotate,-180,180)+range('Dịch X','dx',p.dx,-60,60,.25)+range('Dịch Y','dy',p.dy,-60,60,.25)+
      range('Lớp ±','z',p.z,-100,100)+range('Hiện %','opacity',p.opacity,0,100,1,'part',100)+
      '<div class="row">'+btn('backPart','Ra sau','arrowDown')+btn('frontPart','Ra trước','arrowUp')+'</div></div>'+
      '<div class="group"><div class="row">'+btn('duplicatePart','Nhân đôi','copy')+btn('clearPart',face!=='front'?'Gỡ hướng':normal?(p.views?'Gỡ mọi hướng':'Gỡ ảnh'):'Gỡ mảnh','trash','danger')+'</div></div>';
    requestAnimationFrame(drawAnchor);
  }else{
    const c=S.camera,sh=S.shape;
    box.innerHTML='<div class="group"><div class="groupHeading"><h2>Khung xương</h2><span class="flex"></span><small class="badge">3D → 2D</small></div>'+
      '<div class="row rigActions">'+btn('rigEdit','Tạo xương','bones','tint')+btn('springs','Lò xo','spring')+'</div>'+
      '<div class="row rigActions">'+(isBeast(S)?btn('makeMotion','Động tác mới','plus'):btn('import','Nhập động tác','import'))+btn('contacts','Ghim chân','pin')+'</div>'+
      '<p>'+(isBeast(S)?'Mẫu bốn chân · Chỉnh chân trước và chân sau trong Ghim chân.':'Thêm xương con cho tóc, cánh, đuôi. Nhập động tác người từ GLB, glTF và BVH.')+'</p></div>'+
      '<div class="group"><div class="row"><h3>Tỷ lệ cơ thể</h3><span class="flex"></span>'+smallIcon('shapeReset','reset','Đặt lại cơ thể')+'</div>'+
      range('Vai %','shoulders',sh.shoulders,45,175,1,'shape',100)+range('Thân %','torso',sh.torso,50,160,1,'shape',100)+
      range(isBeast(S)?'Trước %':'Tay %','arms',sh.arms,45,170,1,'shape',100)+range(isBeast(S)?'Sau %':'Chân %','legs',sh.legs,45,170,1,'shape',100)+'</div>'+
      '<div class="group"><div class="groupHeading"><h3>Khung hình</h3></div>'+
      selectField('size','Cỡ ảnh',Object.fromEntries([32,48,64,80,96,128,192,256,384,512].map(n=>[n,n+' × '+n+' px'])),S.size)+
      range('Độ cao °','tilt',c.tilt,-60,60,1,'camera')+range('Cỡ %','scale',c.scale,8,400,1,'camera',100)+
      range('Dịch X','x',c.x,-90,90,.25,'camera')+range('Dịch Y','y',c.y,-90,90,.25,'camera')+
      '<div class="row">'+btn('fit','Căn mọi động tác','fit')+'</div></div>'+
      '<div class="group"><div class="groupHeading"><h3>Sửa tư thế từng khung</h3></div><div class="row">'+btn('editPose',V.editPose?'Xong':'Kéo khớp','edit',V.editPose?'primary':'tint')+btn('resetPose','Đặt lại','reset')+'</div>'+
      '<p>Kéo cổ tay hoặc cổ chân để gập cả tay, chân. Thay đổi chỉ áp dụng cho khung đang chọn.</p></div>';
  }
  $$('input[type=range]',box).forEach(rangeFill);box.scrollTop=reset?0:sy;
}
function drawAnchor(){
  const canvas=$('anchor');if(!canvas)return;
  const part=viewRecord(selected()),art=ART.get(part.asset),w=canvas.clientWidth,h=canvas.clientHeight;if(w<1||h<1)return;
  canvas.width=w*2;canvas.height=h*2;
  const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.imageSmoothingEnabled=false;
  if(!art){
    ctx.fillStyle='#aec0d1';ctx.font='13px Segoe UI';ctx.textAlign='center';ctx.fillText('+  Chọn ảnh 2D',w/2,h/2+4);return;
  }
  const x0=Math.min(part.ax,part.bx,0),y0=Math.min(part.ay,part.by,0),x1=Math.max(part.ax,part.bx,art.w),y1=Math.max(part.ay,part.by,art.h);
  const zoom=Math.min((w-34)/(x1-x0),(h-28)/(y1-y0)),x=(w-(x1+x0)*zoom)/2,y=(h-(y1+y0)*zoom)/2;
  anchorTransform={x,y,zoom};
  ctx.drawImage(art.canvas,x,y,art.w*zoom,art.h*zoom);
  const a=[x+part.ax*zoom,y+part.ay*zoom],b=[x+part.bx*zoom,y+part.by*zoom];
  ctx.strokeStyle='#0a1520';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  ctx.lineWidth=1.4;ctx.strokeStyle='#f6f2c6';ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);
  for(const [q,letter,color] of [[a,'A','#79efd0'],[b,'B','#ffc581']]){
    ctx.fillStyle=color;ctx.strokeStyle='#111824';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(...q,7.6,0,TAU);ctx.fill();ctx.stroke();
    ctx.fillStyle='#111923';ctx.font='bold 10px Segoe UI';ctx.textAlign='center';ctx.fillText(letter,q[0],q[1]+3.5);
  }
}
function drawSkeleton(ctx,points,scale,ox,oy,width=2,overlay=false,project=S){
  ctx.lineCap='round';ctx.lineJoin='round';
  const pt=k=>[points[k][0]*scale+ox,points[k][1]*scale+oy];
  const ends=new Set(JOINTS);
  for(const [a,b] of rigLinks(project)){
    if(!points[a]||!points[b])continue;
    ends.add(a);ends.add(b);
    ctx.beginPath();ctx.moveTo(...pt(a));ctx.lineTo(...pt(b));
    ctx.lineWidth=width+2;ctx.strokeStyle='#10151dc9';ctx.stroke();
    ctx.lineWidth=width;ctx.strokeStyle=extended(b)?'#ac99ff':b.endsWith('R')?'#ffad68':b.endsWith('L')?'#78e4ff':'#e8effe';ctx.stroke();
  }
  for(const k of ends){
    ctx.beginPath();ctx.arc(...pt(k),width*(overlay?1.55:1.32),0,TAU);
    ctx.fillStyle=overlay&&V.editPose?'#83ffe0':'#f9f7ed';ctx.lineWidth=width*.72;ctx.strokeStyle='#10141e';ctx.fill();ctx.stroke();
  }
}
function drawWire(canvas,raw,yaw,project=S){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const pose=projectPose(raw,yaw,8),scale=Math.min(w,h)/85;
  ctx.lineWidth=1;ctx.strokeStyle='#455062aa';
  const ox=w/2,oy=h*.89;
  for(let i=-3;i<=3;i++){
    for(const axis of [0,1]){
      ctx.beginPath();const a=i*6,b=axis?-20:20;
      ctx.moveTo(ox+scale*(a-b),oy+scale*(a+b)*.24);ctx.lineTo(ox+scale*(a+b),oy+scale*(a-b)*.24);ctx.stroke();
    }
  }
  drawSkeleton(ctx,pose,scale,ox,oy,Math.max(1.25,w/76),false,project);
}
function syncFrameBar(){
  const c=current();
  V.frame=clamp(V.frame|0,0,c.frames-1);
  $('frameReadout').innerHTML='<b>'+String(V.frame+1).padStart(2,'0')+'</b> / '+c.frames;
  const nodes=$('strip').children,old=$('strip').querySelector('.active');if(old)old.classList.remove('active');
  const now=nodes[V.frame];if(now){
    now.classList.add('active');
    if(!V.scrubbing){const s=$('strip');if(now.offsetLeft<s.scrollLeft||now.offsetLeft+now.offsetWidth>s.scrollLeft+s.clientWidth)s.scrollLeft=now.offsetLeft-10}
  }
}
function refreshStrip(){
  clearTimeout(stripTimer);
  const strip=$('strip'),clip=current(),n=clip.frames;
  if(strip.childElementCount!==n){
    let html='';for(let i=0;i<n;i++)html+='<button data-frame="'+i+'" title="Khung '+(i+1)+'"><canvas width="90" height="90"></canvas><small>'+String(i+1).padStart(2,'0')+'</small></button>';
    strip.innerHTML=html;
  }
  const sub={...S,size:Math.min(S.size,96)};
  for(let i=0;i<n;i++){
    const button=strip.children[i],canvas=button.firstElementChild;
    canvas.width=canvas.height=sub.size;
    const ctx=canvas.getContext('2d');const plan=renderPlan(sub,clip,i);
    if(plan.layers.length)ctx.putImageData(renderImage(plan),0,0);
    else drawWire(canvas,plan.raw,S.camera.yaw);
    button.classList.toggle('edited',!!clip.edits?.[i]||Object.values(clip.ik||{}).some(row=>!!rangeAt(row,i))||Object.values(clip.tracks||{}).some(row=>row.some(key=>key.frame===i)));
  }
  syncFrameBar();
}
function timeline(){
  const wrap=$('clips'),clip=current();
  wrap.innerHTML=S.clips.map(c=>'<button class="'+(c===clip?'active':'')+'" data-clip="'+c.id+'" title="'+escapeHTML(c.name)+'">'+escapeHTML(c.name)+'</button>').join('');
  $('frameCount').value=clip.frames;$('fps').value=clip.fps;
  wrap.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
  refreshStrip();syncPlay();
}
function resetZoom(){V.zoom=1;V.panX=0;V.panY=0}
function resizeBoard(){
  const f=$('field'),w=f.clientWidth,h=f.clientHeight;
  const fit=Math.max(60,Math.min(w-34,h-34)),size=Math.round(fit*V.zoom);
  const board=$('board');
  board.style.width=board.style.height=size+'px';
  board.style.left=Math.round((w-size)/2+V.panX)+'px';board.style.top=Math.round((h-size)/2+V.panY)+'px';
  board.style.setProperty('--cell',Math.max(6,size/16)+'px');
  $('guide').width=$('guide').height=Math.min(3000,Math.round(size*devicePixelRatio));
  $('scene').width=$('scene').height=S.size;
  badge('zoomLabel',Math.round(size*100/S.size)+'%');drawAnchor();drawStage();
}
function syncPlay(){
  $('playButton').innerHTML=icon(V.play?'pause':'play',15);
  $('playButton').setAttribute('aria-label',V.play?'Tạm dừng':'Phát');
  pressed('loop',V.loop);
}
function setPlay(play){
  V.play=play;V.prev=performance.now();V.carry=0;
  if(V.play&&V.editPose){V.editPose=false;inspector()}
  syncPlay();
}
function paintGuides(plan){
  const cv=$('guide'),ctx=cv.getContext('2d'),size=cv.width,z=size/plan.size,px=size/Math.max(1,cv.clientWidth);
  ctx.clearRect(0,0,size,size);
  if(V.grid&&z/px>=3){
    ctx.beginPath();ctx.strokeStyle=$('board').classList.contains('light')?'#23253142':'#ffffff20';ctx.lineWidth=.7*px;
    for(let i=1;i<plan.size;i++){const v=i*z;ctx.moveTo(v,0);ctx.lineTo(v,size);ctx.moveTo(0,v);ctx.lineTo(size,v)}ctx.stroke();
  }
  if(V.bones||V.editPose||!plan.layers.length||V.dropped)drawSkeleton(ctx,plan.joints,z,0,0,Math.max(1.7,Math.min(3,z/px*.42))*px,true);
  const key=V.dropped||V.hover||(V.drag?.mode==='offset'?V.selected:null);
  if(key&&!V.editPose){
    const layer=plan.layers.find(l=>l.p.id===key),p=S.parts.find(p=>p.id===key);
    if(!p)return;
    if(layer){
      const {m,art}=layer;ctx.beginPath();
      for(const [x,y] of [[0,0],[art.w,0],[art.w,art.h],[0,art.h]]){const [a,b]=imageXY(m,x,y);ctx.lineTo(a*z,b*z)}
      ctx.closePath();ctx.strokeStyle='#86ffdb';ctx.setLineDash([5*px,3*px]);ctx.lineWidth=px*1.4;ctx.stroke();ctx.setLineDash([]);
    }
    const b=plan.bones[p.bone],a=plan.joints[b[1]],end=plan.joints[b[2]];
    ctx.beginPath();ctx.moveTo(a[0]*z,a[1]*z);ctx.lineTo(end[0]*z,end[1]*z);ctx.lineWidth=2*px;ctx.strokeStyle='#73fcce';ctx.stroke();
    for(const pt of [a,end]){
      ctx.beginPath();ctx.arc(pt[0]*z,pt[1]*z,4*px,0,TAU);ctx.fillStyle='#75f7d1';ctx.strokeStyle='#102124';ctx.fill();ctx.stroke();
    }
  }
}
function drawStage(){
  if(!S)return;
  const clip=current();V.frame=clamp(V.frame,0,clip.frames-1);
  const plan=lastPlan=renderPlan(S,clip,V.frame);
  const canvas=$('scene'),ctx=canvas.getContext('2d');
  const im=renderImage(plan);
  if(V.onion){
    const data=new Uint32Array(im.data.buffer);
    for(const i of [-1,1]){
      const ghost=renderImage(renderPlan(S,clip,mod(V.frame+i,clip.frames)));
      for(let j=0;j<data.length;j++)if(!data[j]&&ghost.data[j*4+3])data[j]=i<0?0x609586ff:0x60f8ee72;
    }
  }
  ctx.putImageData(im,0,0);paintGuides(plan);
  if(V.mini)drawWire($('previewRig'),plan.raw,S.camera.yaw*.55+12);
  $('clipWarning').hidden=!isClipped(plan);
  syncFrameBar();
}
function invalidate(){
  drawStage();clearTimeout(stripTimer);stripTimer=setTimeout(refreshStrip,85);
}
function syncVisibleImages(){
  const key=S.parts.map(p=>p.views?viewName(p,S.camera,current()):'').join(':');
  if(key===V.viewKey)return;
  V.viewKey=key;
  if(S.parts.some(p=>p.views)){listParts();if(V.tab==='part')inspector()}
}
function syncCamera(){
  syncVisibleImages();
  $('yaw').value=S.camera.yaw;rangeFill($('yaw'));badge('angle',Math.round(S.camera.yaw)+'°');
  badge('resolution',S.size+' × '+S.size+' px');
  pressed('bones',V.bones);pressed('grid',V.grid);pressed('onion',V.onion);pressed('mirror',S.camera.flip);
}
function refresh(){
  if(!S.parts.some(p=>p.id===V.selected))V.selected=S.parts[0].id;
  if(V.frame>=current().frames)V.frame=0;
  $('projectName').value=S.name;syncHistory();listParts();inspector();timeline();syncCamera();resizeBoard();collectImages();
}
function tick(time){
  const elapsed=clamp(time-(V.prev||time),0,250);V.prev=time;
  if(activeModalTick)activeModalTick(time);
  if(V.play&&!V.scrubbing&&!$('modal').open&&!V.drag&&!document.hidden){
    V.carry+=elapsed*current().fps/1000;
    if(V.carry>=1){
      const frames=Math.floor(V.carry);V.carry-=frames;V.frame+=frames;
      if(V.frame>=current().frames){
        if(V.loop)V.frame%=current().frames;else{V.frame=current().frames-1;setPlay(false)}
      }
      drawStage();
    }
  }
  requestAnimationFrame(tick);
}
