// Modal pixel editor. A private working copy provides live motion feedback; Cancel discards it.
function paintDialog(){
  const owner=selected(),face=viewName(owner,S.camera,current()),part=resolvedPart(owner),source=ART.get(part.asset);
  const w0=source?.w||Math.max(24,Math.ceil(part.ax+4),Math.ceil(part.bx+4)),h0=source?.h||Math.max(24,Math.ceil(part.ay+4),Math.ceil(part.by+4));
  checkOk(w0*h0<=1024*1024,'Mảnh này lớn hơn 1 triệu điểm ảnh. Hãy giảm kích thước rồi chọn Thay ảnh.');
  const tools=[['draw','Vẽ'],['erase','Tẩy'],['fill','Tô vùng'],['sample','Hút màu']];
  const controls=tools.map(([k,v])=>'<button data-brush="'+k+'">'+v+'</button>').join('');
  const markup='<div class="paintLayout"><section><div class="row inkTools">'+controls+'<span class="flex"></span>'+
    '<button id="inkUndo" title="Hoàn tác nét vẽ (Ctrl + Z)" class="icon">'+icon('undo')+'</button>'+
    '<button id="inkRedo" title="Làm lại nét vẽ (Ctrl + Y)" class="icon">'+icon('redo')+'</button></div>'+
    '<div id="inkScroll"><div id="inkSheet"><canvas id="paintPad"></canvas><div id="inkGrid"></div></div></div>'+
    '<div class="row inkTools"><small id="inkSize"></small><span class="flex"></span><button id="inkMargin">+ Viền trống</button><button class="icon" id="inkMinus" title="Thu nhỏ">'+icon('minus')+'</button><button class="icon" id="inkPlus" title="Phóng to">'+icon('plus')+'</button></div></section>'+
    '<section><div class="row"><h3>Xem trực tiếp</h3><span class="flex"></span><button id="inkPlay" class="icon" title="Phát hoặc dừng">'+icon('pause')+'</button></div>'+
    '<canvas id="inkPreview" width="96" height="96"></canvas><select id="inkClip" aria-label="Động tác xem trước" class="full">'+options(Object.fromEntries(S.clips.map(c=>[c.id,c.name])),S.active)+'</select>'+
    '<div class="row"><label for="inkColor">Màu</label><input type="color" value="#ff7150" id="inkColor"><span class="flex"></span><span id="colorLabel" class="number">#FF7150</span></div>'+
    '<div id="swatches"></div><small>Chuột phải để tẩy. Giữ Alt để lấy màu. Sửa một mảnh sẽ cập nhật mọi động tác.</small></section></div>';
  const key='image-'+uid(),copy={...part,asset:key,hidden:false,opacity:1};
  let draft,ctx,w=w0,h=h0,dots,zoom=1,mode='draw',lastPoint,play=true,frame=V.frame,clip=current(),last=0;
  const past=[],future=[];
  const project={...S,parts:S.parts.map(p=>p.id===part.id?copy:p),size:96};
  modal('Vẽ điểm ảnh · '+part.name+(owner.views?' · '+VIEW_NAMES[face]:''),markup,'Dùng hình này',()=>{
    checkOk(dots.some(v=>(v>>>24)>0),'Mảnh đang trống. Vẽ thêm nét hoặc chọn Hủy.');
    const can=newCanvas(w,h);can.getContext('2d',{willReadFrequently:true}).drawImage(draft,0,0);
    const asset=makeArt('image-'+uid(),can);
    const edited=structuredClone(owner);
    setPartImage(edited,face,{...copy,asset:asset.id});
    checkImageLimits(S.parts.map(p=>p===owner?edited:p));
    change(()=>{Object.assign(owner,edited,{hidden:false,opacity:owner.opacity||1})});
    return 'Đã cập nhật '+part.name.toLowerCase()+' cho '+S.clips.length+' động tác.';
  },800);
  const pad=$('paintPad'),swatches=$('swatches');
  const rgbaToHex=c=>'#'+[c&255,(c>>8)&255,(c>>16)&255].map(n=>n.toString(16).padStart(2,'0')).join('');
  const getColor=()=>{
    const col=$('inkColor').value;
    return (parseInt(col.slice(1,3),16)|parseInt(col.slice(3,5),16)<<8|parseInt(col.slice(5),16)<<16|0xff000000)>>>0;
  };
  function chooseColor(hex){
    $('inkColor').value=hex;badge('colorLabel',hex.toUpperCase());
    if(['sample','erase'].includes(mode))brush('draw');
    $$('button',swatches).forEach(el=>el.classList.toggle('active',el.title===hex));
  }
  function brush(next){
    mode=next;$$('[data-brush]').forEach(el=>el.classList.toggle('active',el.dataset.brush===next));
  }
  function layout(){
    const available=Math.max(150,$('inkScroll').clientWidth-12),ah=Math.max(150,$('inkScroll').clientHeight-12);
    const pixel=Math.max(.1,Math.min(80,Math.min(available/w,ah/h)*zoom));
    $('inkSheet').style.width=pixel*w+'px';$('inkSheet').style.height=pixel*h+'px';
    $('inkGrid').style.backgroundSize=pixel+'px '+pixel+'px';$('inkGrid').hidden=pixel<8;
    badge('inkSize',w+' × '+h+' px');
  }
  function drawPreview(){
    const canvas=$('inkPreview');
    const plan=renderPlan(project,clip,frame);
    if(plan.layers.length)canvas.getContext('2d').putImageData(renderImage(plan),0,0);
  }
  function publish(){
    ctx.putImageData(new ImageData(new Uint8ClampedArray(dots.buffer),w,h),0,0);
    ART.set(key,{w,h,pixels:dots,canvas:draft,box:[0,0,w,h]});
    $('inkUndo').disabled=!past.length;$('inkRedo').disabled=!future.length;drawPreview();
  }
  function reset(width,height,pixels){
    w=width;h=height;draft=pad;draft.width=w;draft.height=h;ctx=draft.getContext('2d');
    dots=new Uint32Array(pixels||w*h);
    publish();layout();
  }
  function saveState(){return {width:w,height:h,data:dots.slice(),pins:[copy.ax,copy.ay,copy.bx,copy.by]}}
  function remember(){
    past.push(saveState());if(past.length>Math.min(45,Math.max(3,Math.floor(12000000/(w*h)))))past.shift();future.length=0;
  }
  function recover(a,b){
    if(!a.length)return;
    b.push(saveState());const v=a.pop();
    [copy.ax,copy.ay,copy.bx,copy.by]=v.pins;reset(v.width,v.height,v.data);
  }
  function flood(x,y,col){
    const old=dots[y*w+x];if(old===col)return;
    const q=[y*w+x];dots[y*w+x]=col;
    function put(i){if(dots[i]===old){dots[i]=col;q.push(i)}}
    while(q.length){
      const i=q.pop();
      if(i%w>0)put(i-1);if(i%w<w-1)put(i+1);
      if(i>=w)put(i-w);if(i<w*(h-1))put(i+w);
    }
  }
  function at(e){
    const rect=pad.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX-rect.left)*w/rect.width),0,w-1),clamp(Math.floor((e.clientY-rect.top)*h/rect.height),0,h-1)];
  }
  function stroke(e){
    const [x,y]=at(e),[x0,y0]=lastPoint||[x,y],col=mode==='erase'||e.buttons===2?0:getColor();
    const steps=Math.max(1,Math.abs(x0-x),Math.abs(y0-y));
    for(let j=0;j<=steps;j++)dots[Math.round(mix(y0,y,j/steps))*w+Math.round(mix(x0,x,j/steps))]=col;
    lastPoint=[x,y];publish();
  }
  pad.oncontextmenu=e=>e.preventDefault();
  pad.onpointerdown=e=>{
    e.preventDefault();const [x,y]=at(e);
    if(mode==='sample'||e.altKey){if(dots[y*w+x]>>>24)chooseColor(rgbaToHex(dots[y*w+x]));return}
    remember();
    if(mode==='fill'&&e.button!==2){flood(x,y,getColor());publish();return}
    pad.setPointerCapture(e.pointerId);lastPoint=null;stroke(e);
  };
  pad.onpointermove=e=>{if(lastPoint&&e.buttons)stroke(e)};
  pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=()=>lastPoint=null;
  $('inkUndo').onclick=()=>recover(past,future);$('inkRedo').onclick=()=>recover(future,past);
  $('inkMargin').onclick=()=>{
    if((w+8)*(h+8)>1048576)return toast('Đã đạt giới hạn kích thước chỉnh sửa.',true);
    remember();const d=new Uint32Array((w+8)*(h+8));
    for(let y=0;y<h;y++)d.set(dots.subarray(y*w,(y+1)*w),(y+4)*(w+8)+4);
    for(const k of ['ax','bx','ay','by'])copy[k]+=4;
    reset(w+8,h+8,d);
  };
  $('inkMinus').onclick=()=>{zoom=Math.max(.3,zoom*.75);layout()};
  $('inkPlus').onclick=()=>{zoom=Math.min(96,zoom*1.4);layout()};
  $('inkClip').onchange=()=>{clip=S.clips.find(c=>c.id===$('inkClip').value);frame=0;drawPreview()};
  $('inkPlay').onclick=()=>{play=!play;$('inkPlay').innerHTML=icon(play?'pause':'play')};
  $('inkColor').oninput=()=>chooseColor($('inkColor').value);
  $$('[data-brush]').forEach(el=>el.onclick=()=>brush(el.dataset.brush));brush('draw');
  reset(w,h,source?.pixels);
  const palette=new Set();
  for(const col of dots){if(col>>>24)palette.add(rgbaToHex(col));if(palette.size>=20)break}
  for(const c of ['#f7f5ed','#1b142a','#f4623b','#ffc961','#7bf0c6','#75b9ff','#b288fa','#f57bb9'])palette.add(c);
  for(const color of palette){
    const item=document.createElement('button');item.title=color;item.style.backgroundColor=color;item.setAttribute('aria-label','Màu '+color);
    item.onclick=()=>chooseColor(color);swatches.append(item);
  }
  const observer=new ResizeObserver(layout);observer.observe($('inkScroll'));modalClean=()=>{ART.delete(key);observer.disconnect()};
  activeModalTick=time=>{
    if(play&&time-last>1000/clip.fps){last=time;frame=(frame+1)%clip.frames;drawPreview()}
  };
  requestAnimationFrame(layout);
}
