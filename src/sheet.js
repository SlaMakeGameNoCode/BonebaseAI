// One PNG with fixed, non-overlapping paint areas. Captions, guides and the
// checkerboard are HTML overlays and never become part of the artwork.
function paintLayout(parts){
  const stock=kit('ember'),cells=[],rows=[];
  const defaults=parts.length>=5&&parts.slice(0,5).every((p,i)=>p.id===stock[i].id);
  let y=0,width=0;
  for(let i=0;i<parts.length;){
    const first=i===0&&defaults,count=first?5:6;
    const row=parts.slice(i,i+count).map((p,j)=>{
      const art=ART.get(p.asset),reference=art||ART.get(stock.find(v=>v.bone===p.bone)?.asset);
      return {i:i+j,p,art,w0:reference?.w||24,h0:reference?.h||24};
    });
    // Both starter outfits share the same layout. Align the weapons at
    // their grips, so a short axe and a long sword can share one slot.
    const h=Math.max(first?31:21,...row.map(c=>c.h0));
    let x=0;
    for(const c of row){
      // Widen only the affected item in mixed-resolution sets.
      const cw=Math.max(first?29:24,c.w0);
      const top=c.p.id==='weaponR'?h-c.h0:Math.floor((h-c.h0)/2);
      Object.assign(c,{x:x+1,y:y+5,w:cw,h,left:Math.floor((cw-c.w0)/2),top});
      cells.push(c);x+=cw+2;
    }
    rows.push({row,width:x});width=Math.max(width,x);
    y+=h+7;i+=row.length;
  }
  for(const row of rows)for(const c of row.row)c.x+=Math.floor((width-row.width)/2);
  return {width,height:y,cells};
}
function sheetDialog(){
  const faces=S.parts.map(p=>viewName(p,S.camera,current()));
  const visible=S.parts.map(p=>resolvedPart(p));
  const {width,height,cells}=paintLayout(visible);
  checkOk(width*height<=16000000&&Math.max(width,height)<=8192,'Bảng vượt 16 triệu điểm ảnh hoặc 8192 px một cạnh. Hãy dùng Vẽ cho từng mảnh lớn.');
  const tools=[['draw','Vẽ','edit','B'],['erase','Tẩy','erase','E'],['fill','Tô vùng','fill','G'],['sample','Hút màu','pipette','I']];
  const picker=tools.map(([id,text,glyph,key])=>'<button data-sheet-tool="'+id+'" title="'+text+' ('+key+')" aria-label="'+text+'">'+icon(glyph,16)+'<span>'+text+'</span></button>').join('');
  const html='<div class="sheetStudio"><section class="sheetEditor"><div class="sheetTools row">'+picker+
    '<span class="vline"></span><select id="sheetSize" aria-label="Cỡ bút">'+options({1:'1 px',2:'2 px',3:'3 px',5:'5 px',8:'8 px'},1)+'</select>'+
    '<span class="flex"></span>'+toolButton('sheetPins','Hiện mốc gắn A và B','bones','Mốc')+
    toolButton('sheetGrid','Hiện lưới điểm ảnh','grid')+'</div>'+
    '<div id="atlasWindow"><div id="atlasBoard"><div id="sheetBacking"></div><canvas id="sheetPad"></canvas><div id="sheetOverlay"></div><i id="brushMark" hidden></i></div></div>'+
    '<div class="sheetInfo row"><b id="sheetName"></b><span class="number" id="sheetPixel"></span><span class="flex"></span>'+
    toolButton('atlasOut','Thu nhỏ','minus')+'<button id="atlasFit" title="Vừa cửa sổ">Vừa</button>'+toolButton('atlasIn','Phóng to','plus')+
    '<span class="vline"></span>'+toolButton('sheetRead','Nạp lại bảng PNG cùng kích thước','open','Nạp PNG')+
    toolButton('sheetSave','Tải bảng gốc dạng PNG','download','Tải PNG')+'<input type="file" id="sheetFile" accept=".png" hidden></div></section>'+
    '<section class="sheetMonitor"><div class="row"><h3>Xem trực tiếp</h3><span class="flex"></span>'+
    '<select aria-label="Chọn động tác" id="sheetClip">'+options(Object.fromEntries(S.clips.map(c=>[c.id,c.name])),S.active)+'</select></div>'+
    '<div class="sheetStage"><canvas id="sheetPreview"></canvas><canvas id="sheetSource" width="176" height="174"></canvas></div>'+
    transportBar()+'<div class="sheetColorRow row"><label for="sheetColor">Màu bút</label><input type="color" value="#ff7150" id="sheetColor">'+
    '<span class="number" id="sheetHex">#FF7150</span><span class="flex"></span><small id="sheetChanges"></small></div>'+
    '<div id="sheetSwatches"></div></section></div>';
  studioDialog('atlasStudio','Bảng vẽ · '+cells.length+' bộ phận'+(S.parts.some(p=>p.views)?' · Góc '+Math.round(facingAngle(S.camera,current()))+'°':''),html,'Dùng bộ hình',apply,
    'Chuột phải để tẩy · Alt để lấy màu · Lăn chuột để phóng · Giữ chuột giữa để di chuyển');
  const draft={...S,parts:visible.map(p=>({...p}))},pad=$('sheetPad'),overlay=$('sheetOverlay'),board=$('atlasBoard'),area=$('atlasWindow');
  const ctx=pad.getContext('2d',{willReadFrequently:true});
  pad.width=width;pad.height=height;
  let clip=current(),active=cells.find(c=>c.p.id===V.selected)||cells[0],mode='draw',stroke=null,pan=null,grid=false,pins=false;
  let zoom=1,pixel=1,busy=false;
  const touched=new Set(),colors=new Set();
  for(const cell of cells){
    const {p,w,h,x,y,left,top,art}=cell;
    cell.id='draft-'+uid();
    cell.data=new Uint32Array(w*h);
    if(art){
      for(let r=0;r<art.h;r++)cell.data.set(art.pixels.subarray(r*art.w,(r+1)*art.w),(r+top)*w+left);
      for(const color of art.pixels){
        if((color>>>24)&&colors.size<25)colors.add(pixelHex(color));
        if(colors.size>=25)break;
      }
    }
    cell.original=cell.data.slice();
    const label=p.name.replace(/ phải$/,' P').replace(/ trái$/,' T');
    const node=document.createElement('div');node.className='sheetCell';node.dataset.sheetPart=p.id;
    node.title=p.name;node.innerHTML='<span>'+escapeHTML(label)+'</span><i class="pixelNet"></i><div class="sheetGuides"></div>';
    overlay.appendChild(node);cell.node=node;
    cell.background=document.createElement('i');$('sheetBacking').appendChild(cell.background);
    for(const pt of ['a','b']){
      const mark=document.createElement('b');mark.className='pin'+(pt==='b'?' end':'');mark.textContent=pt.toUpperCase();
      mark.style.left=100*(p[pt+'x']+left)/w+'%';mark.style.top=100*(p[pt+'y']+top)/h+'%';
      node.lastChild.appendChild(mark);
    }
    writeCell(cell);
  }
  const preview=player(clip,V.frame,true,frame=>{
    const plan=renderPlan(draft,clip,frame);
    previewPixels($('sheetPreview'),plan);
    drawWire($('sheetSource'),plan.raw,S.camera.yaw*.55+12);
  });
  const record=studioHistory(state=>{
    for(const [index,pixels] of state){cells[index].data=pixels.slice();publish(cells[index],false)}
    focusCell(cells[state[0][0]]);preview.update();
  });
  function focusCell(cell){
    if(!cell)return;
    active.node?.classList.remove('focus');active=cell;cell.node.classList.add('focus');
    badge('sheetName',cell.p.name+(cell.p.hidden?' · đang ẩn':''));
    badge('sheetPixel',cell.w+' × '+cell.h+' px');
  }
  function writeCell(c){
    ctx.putImageData(new ImageData(new Uint8ClampedArray(c.data.buffer),c.w,c.h),c.x,c.y);
  }
  function publish(c,draw=true){
    writeCell(c);
    const changed=c.data.some((v,i)=>v!==c.original[i]);
    c.node.classList.toggle('changed',changed);
    if(changed){
      touched.add(c);
      const next={...c.p,asset:c.id,ax:c.p.ax+c.left,bx:c.p.bx+c.left,ay:c.p.ay+c.top,by:c.p.by+c.top};
      ART.set(c.id,{id:c.id,w:c.w,h:c.h,pixels:c.data,box:[0,0,c.w,c.h]});
      draft.parts[c.i]=next;
    }else{
      touched.delete(c);draft.parts[c.i]={...c.p};
    }
    badge('sheetChanges',touched.size?'Đã sửa '+touched.size+' mảnh':'');
    if(draw)preview.update();
  }
  function commit(before){
    const changed=before.filter(([i,data])=>cells[i].data.some((v,n)=>v!==data[n]));
    if(!changed.length)return;
    const after=changed.map(([i])=>[i,cells[i].data.slice()]);
    record(changed,after,changed.reduce((n,item)=>n+item[1].length*2,0));
  }
  function apply(){
    if(busy)return false;
    finish();
    if(!touched.size)return;
    const next=structuredClone(S.parts);
    let total=0;
    for(const c of cells){
      if(!touched.has(c)){if(c.art)total+=c.art.w*c.art.h;continue}
      const p={...c.p};
      if(!c.data.some(v=>v>>>24)){
        checkOk(faces[c.i]!=='front'||!next[c.i].views,'Hãy bỏ các ảnh phụ trong Ảnh theo hướng trước khi xóa ảnh trước.');
        setPartImage(next[c.i],faces[c.i],{asset:null,ax:p.ax,ay:p.ay,bx:p.bx,by:p.by});continue;
      }
      // Retain the original size when a repaint stays within the original
      // rectangle. Expand and shift both pins together for new silhouettes.
      const growth=c.data.some((v,i)=>v>>>24&&(i%c.w<c.left||i%c.w>=c.left+c.w0||Math.floor(i/c.w)<c.top||Math.floor(i/c.w)>=c.top+c.h0));
      const w=growth?c.w:c.w0,h=growth?c.h:c.h0;
      checkOk(w<=4096&&h<=4096&&w*h<=4194304,'Mảnh sau khi vẽ vượt giới hạn kích thước.');
      const canvas=newCanvas(w,h);
      canvas.getContext('2d',{willReadFrequently:true}).drawImage(pad,c.x+(growth?0:c.left),c.y+(growth?0:c.top),w,h,0,0,w,h);
      total+=w*h;
      if(growth){p.ax+=c.left;p.bx+=c.left;p.ay+=c.top;p.by+=c.top}
      p.asset=makeArt('image-'+uid(),canvas).id;setPartImage(next[c.i],faces[c.i],p);
    }
    checkOk(total<=24000000,'Tổng số điểm ảnh vượt giới hạn của dự án.');
    checkImageLimits(next);
    change(()=>{
      S.parts=next;V.selected=active.p.id;V.tab='part';V.editPose=false;
      if(!cells.some(c=>c.art)){V.bones=false;S.camera=fitAll(S,S.clips)}
    });
    return 'Đã cập nhật '+touched.size+' mảnh trên '+S.clips.length+' động tác.';
  }
  function layout(){
    const fit=Math.min((area.clientWidth-24)/width,(area.clientHeight-22)/height);
    pixel=clamp(fit*zoom,.05,72);
    board.style.width=width*pixel+'px';board.style.height=height*pixel+'px';
    board.style.setProperty('--pitch',pixel+'px');
    board.style.setProperty('--tileLabel',clamp(pixel*3,9,12)+'px');
    board.classList.toggle('withGrid',grid&&pixel>=4);
    board.classList.toggle('withPins',pins);
    board.classList.toggle('tinyTiles',pixel<2.6);
    for(const c of cells){
      Object.assign(c.node.style,{left:c.x*pixel+'px',top:c.y*pixel+'px',width:c.w*pixel+'px',height:c.h*pixel+'px'});
      c.background.style.cssText=c.node.style.cssText;
    }
    badge('atlasFit',Math.round(zoom*100)+'%');
  }
  function zoomAt(factor,clientX,clientY){
    const old=board.getBoundingClientRect();
    const center=area.getBoundingClientRect();
    const x=clientX??(center.left+center.width/2),y=clientY??(center.top+center.height/2);
    const u=(x-old.left)/old.width,v=(y-old.top)/old.height;
    zoom=clamp(zoom*factor,.6,96);layout();
    const after=board.getBoundingClientRect();
    area.scrollLeft+=after.left+u*after.width-x;area.scrollTop+=after.top+v*after.height-y;
  }
  function setMode(value){
    mode=value;
    for(const el of $$('[data-sheet-tool]'))toggleTool(el,el.dataset.sheetTool===mode);
  }
  function setColor(hex){
    $('sheetColor').value=hex;badge('sheetHex',hex.toUpperCase());
    for(const el of $$('#sheetSwatches button'))el.classList.toggle('chosen',el.title===hex);
    if(mode==='sample'||mode==='erase')setMode('draw');
  }
  function point(e){
    const b=pad.getBoundingClientRect();
    return [Math.floor((e.clientX-b.left)*width/b.width),Math.floor((e.clientY-b.top)*height/b.height)];
  }
  function cellAt(x,y){return cells.find(c=>x>=c.x&&x<c.x+c.w&&y>=c.y&&y<c.y+c.h)}
  function marker(c,x,y){
    const el=$('brushMark'),n=+$('sheetSize').value;
    el.hidden=!c;if(!c)return;
    const x1=Math.max(c.x,x-Math.floor(n/2)),y1=Math.max(c.y,y-Math.floor(n/2));
    const x2=Math.min(c.x+c.w,x+Math.ceil(n/2)),y2=Math.min(c.y+c.h,y+Math.ceil(n/2));
    Object.assign(el.style,{left:x1*pixel+'px',top:y1*pixel+'px',width:(x2-x1)*pixel+'px',height:(y2-y1)*pixel+'px'});
  }
  function fill(c,x,y,color){
    const data=c.data,w=c.w,i=y*w+x,previous=data[i];
    if(previous===color)return;
    const stack=[i];data[i]=color;
    function add(i){if(data[i]===previous){data[i]=color;stack.push(i)}}
    while(stack.length){
      const n=stack.pop();
      if(n%w)add(n-1);if(n%w<w-1)add(n+1);
      if(n>=w)add(n-w);if(n+w<data.length)add(n+w);
    }
  }
  function draw(x,y){
    const {c,n,color}=stroke;
    if(cellAt(x,y)!==c){stroke.prev=null;return}
    const [u,v]=stroke.prev||[x,y],steps=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let j=0;j<=steps;j++){
      const a=Math.round(mix(u,x,j/steps))-c.x-Math.floor(n/2);
      const b=Math.round(mix(v,y,j/steps))-c.y-Math.floor(n/2);
      for(let k=Math.max(0,b);k<Math.min(c.h,b+n);k++){
        c.data.fill(color,k*c.w+Math.max(0,a),k*c.w+Math.min(c.w,a+n));
      }
    }
    stroke.prev=[x,y];publish(c);
  }
  function finish(){
    if(stroke)commit([[stroke.c.i,stroke.before]]);
    stroke=null;pan=null;
  }
  pad.oncontextmenu=e=>e.preventDefault();
  pad.onpointerdown=e=>{
    e.preventDefault();if(busy||stroke||pan)return;
    if(e.button===1||e.shiftKey){
      pan=[area.scrollLeft,area.scrollTop,e.clientX,e.clientY];pad.setPointerCapture(e.pointerId);return;
    }
    const [x,y]=point(e),c=cellAt(x,y);if(!c)return;
    focusCell(c);
    const i=(y-c.y)*c.w+x-c.x;
    if((mode==='sample'||e.altKey)&&e.button!==2){if(c.data[i]>>>24)setColor(pixelHex(c.data[i]));return}
    const before=c.data.slice(),color=mode==='erase'||e.button===2?0:hexPixel($('sheetColor').value);
    if(mode==='fill'&&e.button!==2){
      fill(c,x-c.x,y-c.y,color);publish(c);commit([[c.i,before]]);return;
    }
    pad.setPointerCapture(e.pointerId);
    stroke={c,n:+$('sheetSize').value,color,before};draw(x,y);
  };
  pad.onpointermove=e=>{
    if(pan){area.scrollLeft=pan[0]+pan[2]-e.clientX;area.scrollTop=pan[1]+pan[3]-e.clientY;return}
    const [x,y]=point(e),c=cellAt(x,y);marker(c,x,y);
    if(stroke)draw(x,y);
  };
  pad.onpointerleave=()=>$('brushMark').hidden=true;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=finish;
  area.addEventListener('wheel',e=>{
    e.preventDefault();if(!stroke&&!pan)zoomAt(e.deltaY<0?1.28:1/1.28,e.clientX,e.clientY);
  },{passive:false});
  $('atlasIn').onclick=()=>zoomAt(1.4);$('atlasOut').onclick=()=>zoomAt(1/1.4);
  $('atlasFit').onclick=()=>{zoom=1;layout();area.scrollLeft=area.scrollTop=0};
  $('sheetGrid').onclick=()=>{grid=!grid;toggleTool($('sheetGrid'),grid);layout()};
  $('sheetPins').onclick=()=>{pins=!pins;toggleTool($('sheetPins'),pins);layout()};
  $('sheetClip').onchange=()=>{clip=S.clips.find(c=>c.id===$('sheetClip').value);preview.switchClip(clip)};
  $('sheetColor').oninput=()=>setColor($('sheetColor').value);
  for(const el of $$('[data-sheet-tool]'))el.onclick=()=>setMode(el.dataset.sheetTool);
  for(const hex of ['#f7f5ed','#1b142a','#ff7150','#ffc961','#7bf0c6','#75b9ff','#b288fa','#f57bb9'])colors.add(hex);
  for(const hex of colors){
    const btn=document.createElement('button');btn.title=hex;btn.style.backgroundColor=hex;btn.setAttribute('aria-label','Màu '+hex);
    btn.onclick=()=>setColor(hex);$('sheetSwatches').append(btn);
  }
  $('sheetSave').onclick=guarded(async()=>download(await canvasBlob(pad),slug(S.name)+'_parts_'+width+'x'+height+'.png'));
  $('sheetRead').onclick=()=>$('sheetFile').click();
  $('sheetFile').onchange=guarded(async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    checkOk(file.size<=64000000,'Ảnh bảng cần nhỏ hơn 64 MB.');
    let bmp;busy=true;
    try{
      bmp=await createImageBitmap(file);
      if(!pad.isConnected)return;
      checkOk(bmp.width===width&&bmp.height===height,'Bảng hiện tại cần ảnh '+width+' × '+height+' px. Bấm Tải PNG để lấy đúng mẫu.');
      const tmp=newCanvas(width,height).getContext('2d',{willReadFrequently:true});tmp.drawImage(bmp,0,0);
      const before=[];
      for(const c of cells){
        const data=new Uint32Array(tmp.getImageData(c.x,c.y,c.w,c.h).data.buffer);
        if(!data.some((p,i)=>p!==c.data[i]))continue;
        before.push([c.i,c.data]);c.data=data;publish(c,false);
      }
      if(before.length){commit(before);focusCell(cells[before[0][0]]);preview.update()}
      else toast('Bảng vừa nạp trùng với các mảnh đang vẽ.');
    }finally{bmp?.close();busy=false}
  });
  modalKeys=(e,key,ctrl)=>{
    if(stroke||pan){if(ctrl)e.preventDefault();return}
    if(studioShortcut(e,key,ctrl)||playbackKeys(e,key))return;
    const tool=tools.find(row=>row[3].toLowerCase()===key);
    if(tool&&!ctrl&&!e.altKey){e.preventDefault();setMode(tool[0])}
  };
  const observer=new ResizeObserver(layout);observer.observe(area);
  modalClean=()=>{observer.disconnect();for(const c of cells)ART.delete(c.id);collectImages()};
  setMode('draw');setColor('#ff7150');focusCell(active);layout();preview.update();
}
