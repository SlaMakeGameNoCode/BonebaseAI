// The timeline works on the selected clip only. Imported samples and the
// underlying procedural motion remain immutable when adding or moving keys.
function newMotionDialog(){
  checkOk(S.clips.length<70,'Mỗi dự án có thể lưu tối đa 70 động tác.');
  const src=current(),frame=V.frame,capture=capturePose(S,src,frame);
  modal('Tạo động tác từ tư thế này',
    '<div class="newMotion"><canvas id="motionStill"></canvas><div>'+textField('actionName','Tên','Động tác mới')+
    numberField('actionLength','Số khung',16,2,240)+numberField('actionRate','Khung / giây',12,1,60)+'</div></div>'+
    '<p class="message">Dùng khung '+(frame+1)+' của '+escapeHTML(src.name)+' làm tư thế ban đầu. Đặt mốc cho các xương rồi bấm Tạo động tác để thêm vào dự án.</p>',
    'Đặt mốc xương',()=>{
      const clip={kind:'pose',id:uid(),name:plainLabel($('actionName').value,'Động tác mới'),
        ...capture,fixedShape:{...S.shape},frames:numeric('actionLength'),fps:numeric('actionRate'),start:0,end:1,yaw:src.yaw||0};
      tracksDialog(clip);
    },565);
  previewPixels($('motionStill'),renderPlan(S,src,frame));$('actionName').select();
}
function tracksDialog(created=null,startIK=false){
  const clip={...(created||current())},start=created?0:V.frame;
  clip.tracks=structuredClone(clip.tracks||{});
  clip.trackView=clip.trackView||trackViewOf(S,clip);
  clip.wrapTracks=!!clip.wrapTracks;
  clip.edits=structuredClone(clip.edits||{});
  clip.ik=structuredClone(clip.ik||{});
  let id=selected().bone;
  const tracks=trackMap(S),trackIds=Object.keys(tracks);
  const project={...S,camera:{...S.camera},clips:created?[...S.clips,clip]:S.clips.map(c=>c.id===clip.id?clip:c)};
  const base={...clip,tracks:null,edits:null,ik:null};
  const param=i=>'<div class="axis"><label for="keyValue'+i+'"></label><input type="range" id="keySlide'+i+'">'+
    '<input type="number" id="keyValue'+i+'"></div>';
  const markup='<div class="trackStudio"><div class="trackTop">'+
    '<section class="motionSource"><div class="row"><h3>Tư thế gốc</h3><span class="flex"></span><small class="badge">'+clip.fps+' fps</small></div>'+
    '<canvas id="keySource" width="332" height="296"></canvas>'+
    '<div class="row">'+toolButton('keyShowBones','Hiện hoặc ẩn bộ xương (X)','bones','Xương')+
    toolButton('keyShowGhost','So với hình gốc (O)','onion','Bóng gốc')+'</div>'+
    '<small id="viewLabel"></small></section>'+
    '<section class="poseArea"><div class="poseBoard"><canvas id="keyPixels"></canvas><canvas tabindex="0" id="keyOverlay" aria-label="Chọn và kéo xương để đặt mốc"></canvas></div>'+
    '<span id="poseBadge"></span>'+toolButton('poseFit','Căn lại khung của dự án cho mọi động tác','fit','Căn khung')+
    '<div id="poseTip"></div></section>'+
    '<section class="trackInspector"><div class="row"><h3 id="trackTitle"></h3><span class="flex"></span><span id="trackBadge"></span></div>'+
    '<div class="axes">'+[0,1,2].map(param).join('')+'</div>'+
    '<label class="curveControl"><span>Đến mốc sau</span><select id="keyCurve">'+options(CURVES,'smooth')+'</select></label>'+
    '<div class="keyActions">'+toolButton('keyAdd','Ghi mốc tại khung này (K)','diamond','Đặt mốc','tint')+
    toolButton('keyZero','Đưa xương về tư thế gốc tại khung này','reset','Về gốc','secondary')+
    toolButton('keyDelete','Xóa mốc đang chọn (Delete)','trash','','danger')+'</div>'+
    '<div class="keyActions">'+toolButton('keyCopy','Sao chép mốc của xương đang chọn (Ctrl + C)','copy','Chép mốc')+
    toolButton('keyPaste','Dán mốc đã chép (Ctrl + V)','paste','Dán mốc')+
    toolButton('resetRow','Xóa tất cả mốc của xương này, có thể hoàn tác','reset')+'</div>'+
    '<button id="clearExact" hidden title="Bỏ các hiệu chỉnh riêng của khung này">Bỏ sửa riêng ở khung này</button>'+
    '</section>'+contactPanel(project,clip)+'</div>'+
    '<div class="trackToolbox">'+transportBar()+
    '<div class="keyNav">'+toolButton('keyPrev','Về mốc trước ([)','prev')+'<span id="keyCount"></span>'+toolButton('keyNext','Tới mốc sau (])','next')+'</div>'+
    checkField('keyWrap','Nối cuối với đầu',clip.wrapTracks)+'<span class="flex"></span>'+
    '<div class="scaleKeys">'+toolButton('keysSmaller','Thu hẹp cột','minus')+toolButton('keysFit','Hiện cả động tác','fit')+toolButton('keysWider','Mở rộng cột','plus')+'</div></div>'+
    '<div id="keyScroll" tabindex="0"><div id="keyTable"><div class="trackRuler" id="keyRuler"><div class="trackCaption">Xương <small>· '+clip.frames+' khung</small></div></div>'+
    '<div id="keyRows"></div><div id="keyCursor"></div><div id="keyDragTo" hidden></div></div></div></div>';
  studioDialog('keyStudio','Mốc xương · '+clip.name,markup,created?'Tạo động tác':'Áp dụng',apply,
    'Chọn ô và kéo xương để đặt mốc · Nháy đúp để thêm · Kéo hình thoi để dời mốc · Chuột phải để xóa mốc');
  const grid=$('keyScroll'),table=$('keyTable'),cv=$('keyOverlay'),ruler=$('keyRuler'),rows=$('keyRows');
  const slider=i=>$('keySlide'+i),field=i=>$('keyValue'+i);
  const isRoot=()=>id==='root';
  const keys=()=>clip.tracks[id]||[];
  const keyAt=(name,f)=>clip.tracks[name]?.find(k=>k.frame===f);
  const valueAt=(f=clock.frame)=>readTrack(keys(),f,clip.frames,clip.wrapTracks);
  const rowFor=name=>rows.querySelector('[data-track="'+name+'"]');
  let copied=null,showBones=true,ghost=false,drag=null,scrub=null,inputStart=null,plan,step=0,lastFrame=-1,selectedRow,lastId,manualZoom=false;
  let supports;
  const record=studioHistory(restore);
  const clock=player(clip,start,false,render);
  function state(){
    return {id,frame:clock.frame,tracks:structuredClone(clip.tracks),wrap:clip.wrapTracks,
      edits:structuredClone(clip.edits),ik:structuredClone(clip.ik),camera:{...project.camera}};
  }
  function restore(s){
    clip.tracks=structuredClone(s.tracks);clip.wrapTracks=s.wrap;clip.edits=structuredClone(s.edits);clip.ik=structuredClone(s.ik);supports.reset();
    project.camera={...s.camera};id=s.id;
    if(supports.active&&!supports.isLeg(id))supports.mode(false,false);
    buildRows();clock.seek(s.frame);revealRow();
  }
  function commit(before){
    if(!before)return;
    const after=state();if(JSON.stringify(before)!==JSON.stringify(after))record(before,after);
  }
  function apply(){
    commitNumber();
    const result={...clip};
    if(!Object.keys(result.tracks).length){
      delete result.tracks;delete result.trackView;delete result.wrapTracks;
    }
    if(!Object.keys(result.edits).length)delete result.edits;
    if(!Object.keys(result.ik).length)delete result.ik;
    change(()=>{
      if(created)S.clips.push(result);else S.clips[S.clips.findIndex(c=>c.id===result.id)]=result;
      S.camera={...project.camera};S.active=result.id;V.frame=clock.frame;V.editPose=false;setPlay(false);
    });
    const n=Object.values(clip.tracks).reduce((a,b)=>a+b.length,0);
    const pins=Object.values(clip.ik).flat().length;
    return 'Đã lưu '+n+' mốc'+(pins?' và '+pins+' đoạn ghim chân':'')+' cho '+result.name+'.';
  }
  function refreshRow(name){
    const row=rowFor(name),list=clip.tracks[name]||[];
    row.querySelector('small').textContent=(supports?.active&&supports.isLeg(name)?clip.ik[name]?.length:list.length)||'';
    const cells=row.children;
    row.classList.toggle('support',!!supports?.isLeg(name));
    for(let i=0;i<clip.frames;i++){
      const el=cells[i+1],key=keyAt(name,i);
      el.classList.toggle('keyed',!!key);
      el.classList.toggle('hold',key?.curve==='hold');
      el.classList.toggle('linked',!key&&!!list.length&&(clip.wrapTracks||(i>list[0].frame&&i<list.at(-1).frame)));
      el.title=tracks[name][0]+' · Khung '+(i+1)+(key?' · '+CURVES[key.curve]+' · Kéo để dời':' · Nháy đúp để đặt mốc');
      if(supports?.isLeg(name))supports.mark(el,name,i);
    }
  }
  function buildRows(){
    rows.innerHTML=trackIds.map(name=>{
      const info=tracks[name],side=name.endsWith('R')?'right':name.endsWith('L')?'left':'center';
      return '<div class="trackLine '+side+'" data-track="'+name+'"><button class="trackCaption" data-pick="'+name+'">'+
        '<i></i>'+escapeHTML(info[0])+'<small></small></button>'+
        Array.from({length:clip.frames},(_,f)=>'<button tabindex="-1" class="trackCell" data-step="'+f+'" aria-label="'+escapeHTML(info[0])+', khung '+(f+1)+'"></button>').join('')+'</div>';
    }).join('');
    for(const name of trackIds)refreshRow(name);
    selectedRow=null;lastId=null;lastFrame=-1;
    $('keyWrap').checked=clip.wrapTracks;
    updateRuler();
  }
  function updateRuler(){
    for(let f=0;f<clip.frames;f++){
      const item=ruler.children[f+1];
      item.classList.toggle('exact',!!clip.edits[f]);
      item.title='Khung '+(f+1)+(clip.edits[f]?' · Có sửa khớp riêng':'');
    }
  }
  function revealRow(){
    const row=rowFor(id);
    const y=row.offsetTop,top=grid.scrollTop+ruler.offsetHeight;
    if(y<top)grid.scrollTop=y-ruler.offsetHeight;
    if(y+row.offsetHeight>grid.scrollTop+grid.clientHeight)grid.scrollTop=y+row.offsetHeight-grid.clientHeight;
  }
  function resizeColumns(size){
    const label=ruler.firstElementChild.offsetWidth;
    step=clamp(Math.round(size||Math.floor((grid.clientWidth-label-2)/clip.frames)),18,200);
    table.style.setProperty('--cellW',step+'px');
    table.style.setProperty('--n',clip.frames);
    table.classList.toggle('tight',step<28);
    lastFrame=-1;highlight(clock.frame);
  }
  function highlight(frame){
    if(id!==lastId||!selectedRow){
      selectedRow?.classList.remove('picked');selectedRow=rowFor(id);selectedRow.classList.add('picked');
      lastId=id;
    }
    if(frame!==lastFrame){
      ruler.querySelector('.current')?.classList.remove('current');
      const target=ruler.children[frame+1];target.classList.add('current');
      $('keyCursor').style.left=target.offsetLeft+'px';
      const left=target.offsetLeft-ruler.firstElementChild.offsetWidth;
      if(!scrub){
        if(left<grid.scrollLeft)grid.scrollLeft=left;
        if(target.offsetLeft+step>grid.scrollLeft+grid.clientWidth)grid.scrollLeft=target.offsetLeft+step-grid.clientWidth;
      }
      lastFrame=frame;
    }
    table.querySelector('.trackCell.current')?.classList.remove('current');
    selectedRow.children[frame+1].classList.add('current');
  }
  function syncFields(frame){
    const now=valueAt(frame),at=keyAt(id,frame);
    badge('trackTitle',tracks[id][0]);badge('trackBadge',at?'◆ Mốc '+(frame+1):'Khung '+(frame+1));
    $('trackBadge').classList.toggle('marked',!!at);
    const labels=isRoot()?['Ngang','Dọc','Độ sâu']:['Xoay °','Gật °','Quay °'];
    for(let i=0;i<3;i++){
      const input=field(i),slide=slider(i),val=fmt(now.v[i]),max=isRoot()?120:180;
      input.previousElementSibling.previousElementSibling.textContent=labels[i];
      for(const el of [input,slide]){
        el.min=el===slide?-max:-360;el.max=el===slide?max:360;el.step=el===slide?(isRoot()?.25:1):.01;
        el.setAttribute('aria-label',labels[i]+(el===slide?' · thanh trượt':' · giá trị'));
        if(!inputStart||el!==document.activeElement)el.value=val;
      }
      rangeFill(slide);
    }
    $('keyCurve').value=now.curve;
    $('keyAdd').disabled=!!at;$('keyDelete').disabled=!at;
    $('keyPaste').disabled=!copied||(copied.root!==isRoot());
    $('resetRow').disabled=$('keyNext').disabled=$('keyPrev').disabled=!keys().length;
    $('clearExact').hidden=!clip.edits[frame];
    badge('keyCount',keys().length+' mốc');
    badge('poseBadge',clip.name+'  ·  '+(frame+1)+' / '+clip.frames);
    badge('poseTip',isRoot()?'Kéo hông để di chuyển nhân vật':'Kéo chấm xanh để xoay '+tracks[id][0].toLowerCase());
    $('poseTip').hidden=clock.playing;
  }
  function render(frame){
    plan=renderPlan(project,clip,frame);
    const image=renderImage(plan);
    const pixels=$('keyPixels');
    if(pixels.width!==project.size)pixels.width=pixels.height=project.size;
    if(ghost){
      const baseImage=renderImage(renderPlan(project,base,frame));
      const result=new Uint32Array(image.data.buffer);
      for(let i=0;i<result.length;i++)if(!result[i]&&baseImage.data[4*i+3])result[i]=0x668cd4fe;
    }
    pixels.getContext('2d').putImageData(image,0,0);
    drawWire($('keySource'),poseAt(base,frame,project),S.camera.yaw+(clip.yaw||0));
    $('poseFit').classList.toggle('cut',isClipped(plan));
    drawOverlay();highlight(frame);syncFields(frame);supports?.sync(frame,plan);
  }
  // Canvas helpers work in output-image coordinates, independent of display scale.
  function endpoints(name){
    const [,a,b]=tracks[name],start=plan.joints[a],end=plan.joints[b];
    if(name==='root')return [start,start];
    const min=22*plan.size/Math.max(1,cv.clientWidth),d=Math.hypot(end[0]-start[0],end[1]-start[1]);
    if(d>=min)return [start,end];
    return [start,d<.001?[start[0]+min,start[1]]:[start[0]+(end[0]-start[0])*min/d,start[1]+(end[1]-start[1])*min/d]];
  }
  function drawOverlay(){
    const w=Math.max(cv.clientWidth,1),res=Math.round(w*2);
    if(cv.width!==res)cv.width=cv.height=res;
    const ct=cv.getContext('2d',{willReadFrequently:true}),z=res/plan.size;
    ct.clearRect(0,0,res,res);
    if(showBones||!plan.layers.length){
      ct.globalAlpha=clock.playing?.46:.66;
      drawSkeleton(ct,plan.joints,z,0,0,3,true);ct.globalAlpha=1;
    }
    if(supports?.active){supports.draw(ct,z,plan);return}
    if(clip.ik&&!clock.playing&&showBones)supports?.drawFixed(ct,z,plan);
    if(clock.playing||(!showBones&&plan.layers.length))return;
    const [p,q]=endpoints(id);
    const line=(width,color)=>{
      ct.strokeStyle=color;ct.lineWidth=width;ct.beginPath();ct.moveTo(p[0]*z,p[1]*z);ct.lineTo(q[0]*z,q[1]*z);ct.stroke();
    };
    line(11,'#0b181b');line(5,'#6dfbd5');
    for(const [pt,r,color] of [[p,9,'#ffe7b7'],[q,13,'#6dfbd5']]){
      ct.beginPath();ct.arc(pt[0]*z,pt[1]*z,r,0,TAU);ct.fillStyle=color;ct.fill();ct.lineWidth=3;ct.strokeStyle='#0b191f';ct.stroke();
    }
  }
  function screenPoint(e){
    const b=cv.getBoundingClientRect();return [(e.clientX-b.left)*plan.size/b.width,(e.clientY-b.top)*plan.size/b.height];
  }
  function pickBone(x,y){
    const dist=q=>Math.hypot(x-q[0],y-q[1])*cv.clientWidth/plan.size;
    if(dist(endpoints(id)[1])<13)return id;
    if(dist(plan.joints.hips)<7)return 'root';
    let best=9,name;
    for(const k of trackIds.slice(1)){
      const [,a,b]=tracks[k],p=plan.joints[a],q=plan.joints[b],u=q[0]-p[0],v=q[1]-p[1];
      const t=clamp(((x-p[0])*u+(y-p[1])*v)/(u*u+v*v+.001),.2,1);
      const d=dist([p[0]+t*u,p[1]+t*v]);
      if(d<best){best=d;name=k}
    }
    return name||partAt(plan,x,y)?.bone;
  }
  function setKey(key,update=true){
    putTrackKey(clip.tracks,id,key);
    if(update)refreshRow(id);
    clock.update();
  }
  function edit(action){
    commitNumber();clock.setPlay(false);
    const before=state();action();refreshRow(id);clock.update();commit(before);
  }
  function choose(name,frame=clock.frame,reveal=true){
    commitNumber();id=name;clock.seek(frame);if(reveal)revealRow();
  }
  function beginNumber(){
    if(inputStart)return;
    clock.setPlay(false);inputStart=state();
  }
  function commitNumber(){
    if(!inputStart)return;
    const before=inputStart;inputStart=null;commit(before);syncFields(clock.frame);
  }
  for(let i=0;i<3;i++){
    for(const input of [slider(i),field(i)]){
      input.oninput=()=>{
        beginNumber();
        if(input.value===''||!Number.isFinite(+input.value))return;
        const next=valueAt();next.v[i]=fmt(clamp(+input.value,-360,360));setKey(next);
      };
      input.onchange=input.onblur=commitNumber;
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}};
    }
  }
  $('keyCurve').onchange=()=>edit(()=>putTrackKey(clip.tracks,id,{...valueAt(),curve:$('keyCurve').value}));
  $('keyWrap').onchange=()=>edit(()=>{
    clip.wrapTracks=$('keyWrap').checked;
    for(const k of trackIds)refreshRow(k);
  });
  $('keyAdd').onclick=()=>edit(()=>putTrackKey(clip.tracks,id,valueAt()));
  $('keyZero').onclick=()=>edit(()=>putTrackKey(clip.tracks,id,neutralKey(clock.frame,valueAt().curve)));
  $('keyDelete').onclick=()=>edit(()=>eraseTrackKey(clip.tracks,id,clock.frame));
  $('resetRow').onclick=()=>edit(()=>delete clip.tracks[id]);
  $('clearExact').onclick=()=>edit(()=>{delete clip.edits[clock.frame];updateRuler()});
  $('keyCopy').onclick=()=>{
    copied={key:valueAt(),root:isRoot()};
    $('keyPaste').title='Dán '+tracks[id][0].toLowerCase()+' từ khung '+(clock.frame+1)+' (Ctrl + V)';
    $('keyPaste').disabled=false;
    badge('studioHint','Đã chép mốc ở khung '+(clock.frame+1)+'. Chọn ô đích rồi nhấn Ctrl + V.');
  };
  $('keyPaste').onclick=()=>{
    if(!copied||copied.root!==isRoot())return;
    edit(()=>putTrackKey(clip.tracks,id,{...structuredClone(copied.key),frame:clock.frame}));
    badge('studioHint','Đã dán vào '+tracks[id][0].toLowerCase()+' ở khung '+(clock.frame+1)+'.');
  };
  $('keyPrev').onclick=()=>clock.seek((keys().findLast(k=>k.frame<clock.frame)||keys().at(-1)).frame);
  $('keyNext').onclick=()=>clock.seek((keys().find(k=>k.frame>clock.frame)||keys()[0]).frame);
  $('keyShowGhost').onclick=()=>{ghost=!ghost;toggleTool($('keyShowGhost'),ghost);clock.update()};
  $('keyShowBones').onclick=()=>{showBones=!showBones;toggleTool($('keyShowBones'),showBones);clock.update()};
  $('poseFit').onclick=()=>edit(()=>{project.camera=fitAll(project,project.clips)});
  cv.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    if(supports.active){supports.down(e);return}
    e.preventDefault();cv.focus({preventScroll:true});clock.setPlay(false);
    const [x,y]=screenPoint(e),target=pickBone(x,y);
    if(!target){clock.update();return}
    choose(target);if(!showBones){showBones=true;toggleTool($('keyShowBones'),true);drawOverlay()}
    const [pivot]=endpoints(id);
    drag={pointer:e.pointerId,x,y,pivot,before:state(),key:valueAt(),angle:Math.atan2(y-pivot[1],x-pivot[0]),delta:0};
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove=e=>{
    if(supports.dragging){supports.move(e);return}
    if(!drag||e.pointerId!==drag.pointer)return;
    const [x,y]=screenPoint(e),d=drag;
    if(!d.moved&&Math.hypot(x-d.x,y-d.y)*cv.clientWidth/plan.size<2)return;
    d.moved=true;
    const key=structuredClone(d.key);
    if(isRoot()){
      const delta=yaw3([(x-d.x)*plan.dir/plan.scale,-(y-d.y)*Math.cos(project.camera.tilt*DEG)/plan.scale,
        (y-d.y)*Math.sin(project.camera.tilt*DEG)/plan.scale],-(project.camera.yaw+(clip.yaw||0))*DEG);
      const adj=projectPose({p:delta},clip.trackView.yaw,clip.trackView.tilt).p;
      if(clip.trackView.flip)adj[0]*=-1;
      key.v=add(key.v,adj).map(v=>fmt(clamp(v,-360,360)));
    }else{
      const angle=Math.atan2(y-d.pivot[1],x-d.pivot[0]);
      d.delta+=mod(angle-d.angle+Math.PI,TAU)-Math.PI;d.angle=angle;
      const direction=Math.cos((project.camera.yaw+(clip.yaw||0)-clip.trackView.yaw)*DEG)*(project.camera.flip===clip.trackView.flip?1:-1);
      key.v[0]=fmt(clamp(key.v[0]+d.delta/DEG*(direction<0?-1:1),-360,360));
    }
    setKey(key,false);
  };
  function endPoseDrag(e){
    if(supports.dragging){supports.up(e);return}
    if(!drag)return;
    const d=drag;drag=null;
    if(d.moved){commit(d.before);refreshRow(id);clock.update()}
  }
  cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=endPoseDrag;
  function frameUnder(e){
    const origin=table.getBoundingClientRect().left+ruler.firstElementChild.offsetWidth;
    return clamp(Math.floor((e.clientX-origin)/step),0,clip.frames-1);
  }
  grid.onpointerdown=e=>{
    if(e.button!==0||scrub)return;
    const cell=e.target.closest('[data-step]'),name=e.target.closest('[data-track]')?.dataset.track;
    if(!cell){if(name)choose(name);return}
    e.preventDefault();grid.focus({preventScroll:true});
    const f=+cell.dataset.step;
    choose(name||id,f,false);
    if(supports.active&&name){supports.selectSpan(e,cell,name,f);return}
    scrub={pointer:e.pointerId,f,to:f,key:name&&keyAt(name,f),copy:e.ctrlKey||e.altKey};
    cell.setPointerCapture(e.pointerId);
  };
  grid.onpointermove=e=>{
    if(supports.selecting){supports.extendSpan(e,frameUnder(e));return}
    if(!scrub||scrub.pointer!==e.pointerId)return;
    const view=grid.getBoundingClientRect();
    if(e.clientX>=view.right-22)grid.scrollLeft+=step;
    if(e.clientX<=view.left+ruler.firstElementChild.offsetWidth+5)grid.scrollLeft-=step;
    const f=frameUnder(e);if(f===scrub.to)return;
    scrub.to=f;
    if(scrub.key){
      const marker=$('keyDragTo');marker.hidden=false;
      marker.style.left=ruler.children[f+1].offsetLeft+'px';
      marker.classList.toggle('conflict',f!==scrub.f&&!!keyAt(id,f));
    }
    clock.seek(f);
  };
  function endScrub(e){
    if(supports.selecting){supports.finishSpan(e);return}
    if(!scrub||scrub.pointer!==e.pointerId)return;
    const {f,to,key,copy}=scrub;scrub=null;$('keyDragTo').hidden=true;
    if(!key||f===to)return;
    if(e.type!=='pointerup'){clock.seek(f);return}
    if(keyAt(id,to)){
      clock.seek(f);badge('studioHint','Khung '+(to+1)+' đã có mốc. Hãy kéo sang một ô trống.');return;
    }
    const before=state();before.frame=f;
    if(!copy)eraseTrackKey(clip.tracks,id,f);
    putTrackKey(clip.tracks,id,{...structuredClone(key),frame:to});
    commit(before);refreshRow(id);clock.seek(to);
  }
  grid.onpointerup=grid.onpointercancel=grid.onlostpointercapture=endScrub;
  grid.ondblclick=e=>{
    const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.trackCell');if(!cell)return;
    const name=cell.closest('[data-track]').dataset.track;choose(name,+cell.dataset.step,false);
    if(supports.active){$('ikApply').click();return}
    if(!keyAt(name,clock.frame))$('keyAdd').click();
  };
  grid.oncontextmenu=e=>{
    e.preventDefault();const cell=e.target.closest('.trackCell');if(!cell)return;
    choose(cell.closest('[data-track]').dataset.track,+cell.dataset.step,false);
    $(supports.active?'ikRemove':'keyDelete').click();
  };
  $('keysWider').onclick=()=>{manualZoom=true;resizeColumns(step+6)};
  $('keysSmaller').onclick=()=>{manualZoom=true;resizeColumns(step-6)};
  $('keysFit').onclick=()=>{manualZoom=false;resizeColumns()};
  modalKeys=(e,key,ctrl)=>{
    if(drag||scrub||supports.dragging||supports.selecting){if(ctrl)e.preventDefault();return}
    if(studioShortcut(e,key,ctrl))return;
    if(!ctrl&&playbackKeys(e,key))return;
    if(!ctrl&&key==='i'){e.preventDefault();supports.mode(!supports.active);return}
    if(supports.active&&supports.keys(e,key,ctrl))return;
    const action=ctrl?({c:'keyCopy',v:'keyPaste'})[key]:
      ({k:'keyAdd',delete:'keyDelete',backspace:'keyDelete','[':'keyPrev',']':'keyNext',x:'keyShowBones',o:'keyShowGhost'})[key];
    if(action){e.preventDefault();$(action).click();return}
    if(key==='arrowup'||key==='arrowdown'){
      e.preventDefault();choose(trackIds[clamp(trackIds.indexOf(id)+(key==='arrowdown'?1:-1),0,trackIds.length-1)]);
    }
    if(key==='home'||key==='end'){e.preventDefault();clock.seek(key==='home'?0:clip.frames-1)}
  };
  ruler.insertAdjacentHTML('beforeend',Array.from({length:clip.frames},(_,f)=>
    '<button class="columnHead" data-step="'+f+'" tabindex="-1">'+(f+1)+'</button>').join(''));
  const note=clip.trackView;
  badge('viewLabel','Trục đặt mốc · '+fmt(note.yaw)+'° / '+fmt(note.tilt)+'°'+(note.flip?' · Lật':''));
  toggleTool($('keyShowBones'),showBones);toggleTool($('keyShowGhost'),ghost);
  supports=mountContacts({project,clip,clock,grid,cv,rowFor,refreshRow,choose,screenPoint,state,commit,commitNumber,
    get id(){return id},get plan(){return plan},resize:()=>resizeColumns(manualZoom?step:0)});
  buildRows();resizeColumns();clock.update();revealRow();
  if(startIK)supports.mode(true);
  grid.focus({preventScroll:true});
  const observer=new ResizeObserver(()=>{
    if(!cv.isConnected)return;
    resizeColumns(manualZoom?step:0);drawOverlay();
  });
  observer.observe(cv);observer.observe(grid);
  modalClean=()=>observer.disconnect();
}
