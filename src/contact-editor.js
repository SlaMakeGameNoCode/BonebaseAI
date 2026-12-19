// IK and rotation tracks share the same draft, frame cursor and undo stack.
// The artist can pin a foot, move the pelvis and check both in one dialog.
function contactPanel(project,clip){
  const legs=Object.keys(legChains(project));
  const button=(id,text,glyph,css='',title='')=>toolButton(id,title||text,glyph,text,css);
  const number=(id,label,n,max=clip.frames,min=1)=>'<label>'+label+'<input id="'+id+'" min="'+min+'" max="'+max+'" type="number" step="1" value="'+n+'"></label>';
  return '<section class="ikPanel" hidden><div class="ikFeet">'+legs.map(id=>
    '<button type="button" data-leg="'+id+'"><i></i>'+escapeHTML(legTitle(id,project))+'</button>').join('')+'</div>'+
    '<div class="ikPeriod">'+number('ikStart','Từ',1)+number('ikEnd','đến',1)+
    button('ikApply','Ghim','pin','tint','Ghim vị trí bàn chân ở khung hiện tại cho khoảng đã chọn (K)')+'</div>'+
    '<div class="ikShortcuts">'+button('ikDetect','Tìm chạm đất','step','secondary','Gợi ý một khoảng gần mặt đất, chưa áp dụng')+
      button('ikFull','Cả bài','loop','secondary','Chọn từ khung đầu đến khung cuối')+
      button('ikBoth','Ghim đôi','pin','secondary',isBeast(project)?'Ghim cặp chân trước hoặc cặp chân sau trong đoạn đã chọn':'Ghim cả hai chân trong khoảng đã chọn')+'</div>'+
    '<div class="ikReadout"><strong id="ikState"></strong><span class="flex"></span><small id="ikSlip"></small></div>'+
    '<div id="ikPoseFields"><div class="ikXYZ">'+['X','Y','Z'].map((key,i)=>
      '<label title="'+['Ngang','Cao','Sâu'][i]+' trong hệ trục nhân vật">'+key+'<input type="number" step="0.25" id="ikPoint'+i+'" min="-1000000" max="1000000"></label>').join('')+'</div>'+
    '<div class="ikConnect">'+checkField('ikLink','Nối bước tới ghim sau',clip.kind==='pose')+number('ikLift','Nhấc',4,80,0)+'</div>'+
    '<div class="ikShortcuts">'+button('ikFlat','Chân phẳng','step','secondary','Đặt mũi chân ngang với cổ chân')+
      button('ikBend','Đảo gối','mirror','secondary','Đảo hướng gập đầu gối')+button('ikRemove','Bỏ ghim','trash','danger','Xóa đoạn ghim hiện tại (Delete)')+'</div></div>'+
    '<div class="ikRoute" id="ikRoute"></div><small class="ikPrompt" id="ikPrompt"></small></section>';
}
function legTitle(id,project){
  return (project?.rig?.type==='fox'?(id.startsWith('palm')?'Chân trước ':'Chân sau '):'Chân ')+labelSide(id.at(-1));
}
function mountContacts(ui){
  const {project,clip,clock,grid,cv,rowFor,refreshRow,choose,screenPoint,state,commit,commitNumber}=ui;
  const legs=legChains(project),names=Object.keys(legs),panel=document.querySelector('.ikPanel');
  const hint=$('studioHint').textContent,dialog=$('modal');
  const modes=document.createElement('div');modes.className='ikModes';
  modes.innerHTML=toolButton('keyRotateMode','Chỉnh mốc xoay xương (I)','keys','Mốc xương')+
    toolButton('keyPinMode','Ghim chân theo khoảng khung (I)','pin','Ghim chân · IK');
  dialog.querySelector('.modalHead .historyPair').after(modes);
  const summary=document.createElement('div');summary.id='ikLegend';
  summary.innerHTML='<span><i></i>Đặt chân</span><span><i></i>Bước chuyển</span><span id="ikSummary"></span>';
  dialog.querySelector('.trackStudio').append(summary);
  const isLeg=id=>Object.hasOwn(legs,id);
  const row=()=>clip.ik[ui.id]||[],here=()=>rangeAt(row(),clock.frame);
  // While scrubbing a transition, edit its outgoing pin. The arc shown
  // between two holds must respond immediately to the height control.
  const linkSource=()=>{
    const k=here();if(k)return k;
    const list=row(),i=list.findIndex(entry=>entry.start>clock.frame);
    return i>0?list[i-1]:null;
  };
  let active=false,drag,select,chosen,previousId,previousFrame,editing,lastTrack,routeKey;
  const buttonFields=['ikFlat','ikBend','ikRemove','ikPoint0','ikPoint1','ikPoint2'];
  function message(text){badge('studioHint',text)}
  function refreshAll(){
    for(const name of names)refreshRow(name);
  }
  function mode(on,redraw=true){
    if(drag||select)return;
    commitNumber();commitField();
    const earlier=ui.id;
    if(on&&!active)lastTrack=earlier;
    active=on;reset();
    dialog.classList.toggle('ikMode',on);
    $('poseTip').classList.remove('warning');
    dialog.querySelector('.trackInspector').hidden=on;panel.hidden=!on;
    toggleTool($('keyRotateMode'),!on);toggleTool($('keyPinMode'),on);
    message(on?'Kéo trên hàng chân để chọn đoạn rồi bấm Ghim. Kéo vòng tròn trên nhân vật để đặt bàn chân.':hint);
    refreshAll();grid.scrollTop=0;grid.focus({preventScroll:true});
    if(redraw){
      const side=earlier.endsWith('L')?'L':'R';
      const fallback=names.find(name=>clip.ik[name]?.length)||'foot'+side;
      choose(on?isLeg(earlier)?earlier:fallback:lastTrack||earlier);
      ui.resize();
    }
  }
  function mark(el,name,i){
    const k=rangeAt(clip.ik[name],i);
    if(active)el.title=legTitle(name,project)+' · Khung '+(i+1)+(k?' · Ghim '+(k.start+1)+'–'+(k.end+1):' · Kéo để chọn đoạn');
    el.classList.toggle('planted',!!k);
    el.classList.toggle('plantStart',k?.start===i);
    el.classList.toggle('plantEnd',k?.end===i);
    el.classList.toggle('swing',!!(!k&&contactAt(clip.ik[name],i)));
  }
  function reset(){
    chosen=null;previousId=previousFrame=undefined;editing=null;routeKey=null;
  }
  function selectRange(start,end,entry=null){
    const a=clamp(Math.min(start,end),0,clip.frames-1),b=clamp(Math.max(start,end),a,clip.frames-1);
    chosen={id:ui.id,start:a,end:b,entry};
    $('ikStart').value=a+1;$('ikEnd').value=b+1;
    for(const name of names){
      const cells=rowFor(name).children;
      for(let i=1;i<cells.length;i++)cells[i].classList.toggle('pinSelection',name===ui.id&&i-1>=a&&i-1<=b);
    }
  }
  function intervals(){
    const start=+$('ikStart').value-1,end=+$('ikEnd').value-1;
    checkOk(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>=start&&end<clip.frames,'Chọn khung bắt đầu và kết thúc theo đúng thứ tự.');
    return {start,end};
  }
  function assignLink(k){
    k.link=$('ikLink').checked;
    k.lift=clamp(Math.round(+$('ikLift').value||0),0,80);
    return k;
  }
  function stamp(name,start,end,pose){
    const old=rangeAt(clip.ik[name],clock.frame);
    const entry=old?structuredClone(old):newContact(pose,name,start,end,project);
    entry.start=start;entry.end=end;
    if(name===ui.id)assignLink(entry);
    // Resize the selected lock in place. Painting a different span on the
    // timeline cuts only the portions that overlap.
    if(old&&name===ui.id&&chosen?.entry===old)clip.ik[name]=clip.ik[name].filter(k=>k!==old);
    putContact(clip.ik,name,entry);
    return entry;
  }
  function mutate(action,seek){
    clock.setPlay(false);commitField();
    const before=state();action();
    reset();refreshAll();
    if(seek!==undefined)clock.seek(seek);else clock.update();
    commit(before);
  }
  function apply(both){
    const {start,end}=intervals(),pose=ui.plan.raw,first=ui.id;
    const affected=both?names.filter(name=>name.slice(0,-1)===first.slice(0,-1)):[first];
    mutate(()=>{for(const name of affected)stamp(name,start,end,pose)},clamp(clock.frame,start,end));
    message('Đã ghim '+(both?'hai chân':legTitle(first,project).toLowerCase())+' từ khung '+(start+1)+' đến '+(end+1)+'. Kéo vòng tròn để đổi vị trí.');
  }
  function commitField(){
    if(!editing)return;
    const before=editing;editing=null;refreshAll();clock.update();commit(before);
  }
  function sync(frame,plan){
    const errors=contactErrors(plan.raw,clip,frame,project);
    const slip=Math.max(0,...Object.values(errors))*plan.scale;
    const collision=slip>.025;
    if(!active){
      $('poseTip').classList.toggle('warning',collision);
      if(collision){badge('poseTip','Ghim quá tầm với · lệch '+fmt(slip)+' px');$('poseTip').hidden=false}
      return;
    }
    const id=ui.id,k=here(),current=contactAt(row(),frame),q=plan.raw[legs[id][2]];
    if(!select&&!drag&&!editing&&(previousId!==id||previousFrame!==frame||!chosen)){
      selectRange(k?.start??frame,k?.end??frame,k||null);
      const source=linkSource();
      $('ikLink').checked=source?.link??(clip.kind==='pose');
      $('ikLift').value=source?.lift??4;
    }
    previousId=id;previousFrame=frame;
    for(const btn of $$('[data-leg]',panel))toggleTool(btn,btn.dataset.leg===id);
    badge('ikState',k?'Ghim '+(k.start+1)+' – '+(k.end+1):current?'Đang bước':'Chưa ghim');
    badge('ikSlip',collision?'Quá tầm · lệch '+fmt(slip)+' px':k?'Lệch '+fmt(slip)+' px':'Khung '+(frame+1));
    $('ikSlip').classList.toggle('warning',collision);
    buttonFields.forEach(name=>$(name).disabled=!k);
    $('ikLift').disabled=!$('ikLink').checked;
    for(let i=0;i<3;i++){
      const el=$('ikPoint'+i);
      if(document.activeElement!==el||!editing)el.value=fmt((current?.point||q)[i]);
    }
    badge('poseTip',collision?'Quá tầm với · kéo hai chân gần nhau hơn':'Kéo vòng tròn để đặt '+legTitle(id,project).toLowerCase());
    $('poseTip').hidden=clock.playing&&!collision;
    $('poseTip').classList.toggle('warning',collision);
    const count=Object.values(clip.ik).flat().length;
    badge('ikSummary',count+' đoạn ghim · '+clip.frames+' khung');
    badge('keyCount',row().length+' ghim');
    $('keyPrev').disabled=$('keyNext').disabled=!row().length;
    badge('ikPrompt',collision?'Có chân không chạm đích. Giảm khoảng cách giữa các ghim hoặc nâng bàn chân.':
      current?.swing?'Kéo để đặt thêm ghim. Đổi Nhấc để chỉnh độ cao của bước đang xem.':
      k?'Đổi Y để nâng hoặc hạ bàn chân.':'Chọn đoạn và bấm Ghim hoặc kéo trực tiếp vòng tròn ở bàn chân.');
    const route=id+':'+row().map(k=>k.start+'-'+k.end).join(',');
    if(route!==routeKey){
      routeKey=route;
      $('ikRoute').innerHTML=row().map(k=>'<button data-contact="'+k.start+'">'+(k.start+1)+(k.end===k.start?'':' – '+(k.end+1))+'</button>').join('');
      $('ikRoute').hidden=!row().length;
    }
    for(const button of $$('[data-contact]',$('ikRoute')))toggleTool(button,+button.dataset.contact===k?.start);
  }

  function drawFixed(ct,z,plan){
    for(const id of names){
      const k=rangeAt(clip.ik[id],clock.frame);if(!k)continue;
      const [x,y]=plan.joints[legs[id][2]];
      ct.beginPath();ct.arc(x*z,y*z,11,0,TAU);ct.strokeStyle='#6ce4c3';ct.lineWidth=4;ct.stroke();
    }
  }
  function targetXY(point,plan){
    const p=projectPose({q:point},project.camera.yaw+(clip.yaw||0),project.camera.tilt).q;
    return [plan.size*.5+(p[0]*plan.dir+project.camera.x)*plan.scale,
      plan.size*.83333333+(p[1]+project.camera.y)*plan.scale];
  }
  function draw(ct,z,plan){
    ct.save();ct.lineCap='round';ct.lineJoin='round';
    const id=ui.id;
    const colors=name=>name.endsWith('R')?'#ffb371':'#77c9f8';
    const screen=i=>targetXY(i,plan).map(n=>n*z);
    const list=row();
    if(!clock.playing){
      for(let i=0;i<list.length;i++){
        const k=list[i],next=list[i+1];
        if(next&&k.link){
          ct.beginPath();ct.moveTo(...screen(k.point));
          for(let f=k.end+1;f<=next.start;f++)ct.lineTo(...screen(contactAt(list,f).point));
          ct.lineWidth=3;ct.strokeStyle='#b4adf8';ct.setLineDash([6,7]);ct.stroke();ct.setLineDash([]);
        }
        const [x,y]=screen(k.point);
        ct.fillStyle='#0f1a23';ct.strokeStyle=colors(id);ct.lineWidth=2;
        ct.beginPath();ct.rect(x-5,y-5,10,10);ct.fill();ct.stroke();
      }
    }
    for(const name of [...names.filter(k=>k!==id),id]){
      const [a,b,c,d]=legs[name],p=plan.joints,entry=rangeAt(clip.ik[name],clock.frame);
      const coords=k=>p[k].slice(0,2).map(v=>v*z);
      const [x,y]=coords(c),selected=name===id,color=entry?'#70f1cb':colors(name);
      if(selected&&!clock.playing){
        for(const [width,stroke] of [[10,'#101822'],[5,color]]){
          ct.beginPath();ct.moveTo(...coords(a));for(const k of [b,c,d])ct.lineTo(...coords(k));
          ct.lineWidth=width;ct.strokeStyle=stroke;ct.stroke();
        }
        ct.beginPath();ct.arc(...coords(b),8,0,TAU);ct.fillStyle='#ffda95';ct.fill();
      }
      const r=clock.playing?9:selected?20:15;
      ct.beginPath();ct.arc(x,y,r,0,TAU);ct.fillStyle='#0a191bcb';ct.fill();
      ct.lineWidth=selected?5:3;ct.strokeStyle=color;ct.stroke();
      if(!clock.playing){
        ct.fillStyle=color;ct.textAlign='center';ct.textBaseline='middle';ct.font='bold '+(selected?21:17)+'px Segoe UI';
        ct.fillText(name.endsWith('R')?'P':'T',x,y);
      }
      if(entry){
        ct.beginPath();ct.moveTo(x-22,y+r+7);ct.lineTo(x+22,y+r+7);ct.lineWidth=4;ct.strokeStyle=color;ct.stroke();
        const [tx,ty]=screen(entry.point);
        if(Math.hypot(x-tx,y-ty)>3){
          ct.strokeStyle='#ff777c';ct.setLineDash([5,4]);ct.beginPath();ct.moveTo(x,y);ct.lineTo(tx,ty);ct.stroke();
          ct.setLineDash([]);ct.beginPath();ct.arc(tx,ty,9,0,TAU);ct.stroke();
        }
      }
    }
    ct.restore();
  }
  function down(e){
    if(drag||select||e.button!==0)return;
    e.preventDefault();cv.focus({preventScroll:true});clock.setPlay(false);
    const [x,y]=screenPoint(e),plan=ui.plan;
    const hits=names.map(id=>{
      const p=plan.joints[legs[id][2]],d=Math.hypot(p[0]-x,p[1]-y)*cv.clientWidth/plan.size;
      return {id,d:d-(id===ui.id&&d<11?5:0)};
    }).sort((a,b)=>a.d-b.d);
    if(hits[0].d>20){message('Kéo vòng tròn P hoặc T ở cổ chân để đặt vị trí.');clock.update();return}
    const id=hits[0].id;
    if(id!==ui.id)choose(id,clock.frame);
    const k=here();
    const entry=structuredClone(k||assignLink(newContact(ui.plan.raw,id,chosen.start,chosen.end,project)));
    drag={x,y,id,entry,pointer:e.pointerId,before:state(),scale:plan.scale,origin:entry.point.slice()};
    cv.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!drag||e.pointerId!==drag.pointer)return;
    const [x,y]=screenPoint(e),d=drag;
    if(!d.moved&&Math.hypot(x-d.x,y-d.y)*cv.clientWidth/project.size<1.5)return;
    if(!d.moved){d.moved=true;putContact(clip.ik,d.id,d.entry);refreshRow(d.id)}
    const delta=cameraDelta(x-d.x,y-d.y,project.camera,clip,d.scale);
    d.entry.point=add(d.origin,delta).map(v=>clamp(v,-1e6,1e6));
    clock.update();
  }
  function up(e){
    if(!drag||drag.pointer!==e.pointerId)return;
    const d=drag;drag=null;
    if(e.type==='pointercancel'){clip.ik=d.before.ik;refreshRow(d.id);reset();clock.update();return}
    if(d.moved){commit(d.before);refreshRow(d.id);reset();clock.update()}
  }
  function selectSpan(e,cell,id,frame){
    select={pointer:e.pointerId,id,frame,to:frame};
    cell.setPointerCapture(e.pointerId);
  }
  function extendSpan(e,frame){
    if(select.pointer!==e.pointerId||frame===select.to)return;
    select.to=frame;select.moved=true;
    if(e.clientX>=grid.getBoundingClientRect().right-18)grid.scrollLeft+=25;
    if(e.clientX<=grid.getBoundingClientRect().left+grid.querySelector('.trackCaption').offsetWidth+6)grid.scrollLeft-=25;
    selectRange(select.frame,frame);message('Đã chọn khung '+(chosen.start+1)+' – '+(chosen.end+1)+'. Bấm Ghim hoặc nhấn K.');
  }
  function finishSpan(e){
    if(e.pointerId!==select.pointer)return;
    const s=select;select=null;
    if(e.type==='pointercancel'){reset();clock.update();return}
    if(s.moved)selectRange(s.frame,s.to);
  }
  function seekPin(next){
    const slots=row();if(!slots.length)return;
    const k=next?slots.find(k=>k.start>clock.frame)||slots[0]:slots.findLast(k=>k.start<clock.frame)||slots.at(-1);
    clock.seek(k.start);
  }
  function keys(e,key,ctrl){
    const actions={k:'ikApply',delete:'ikRemove',backspace:'ikRemove','[':'keyPrev',']':'keyNext',x:'keyShowBones',o:'keyShowGhost'};
    if(ctrl)return true;
    if(actions[key]){e.preventDefault();$(actions[key]).click()}
    if(key==='arrowup'||key==='arrowdown'){
      e.preventDefault();choose(names[mod(names.indexOf(ui.id)+(key==='arrowup'?-1:1),names.length)]);
    }
    if(key==='home'||key==='end'){e.preventDefault();clock.seek(key==='home'?0:clip.frames-1)}
    return true;
  }
  for(const el of $$('[data-leg]',panel))el.onclick=()=>choose(el.dataset.leg);
  $('ikRoute').onclick=e=>{
    const btn=e.target.closest('[data-contact]');if(btn)clock.seek(+btn.dataset.contact);
  };
  for(const el of [$('ikStart'),$('ikEnd')])el.oninput=()=>{
    clock.setPlay(false);
    if(!el.value||!el.checkValidity())return;
    const start=+$('ikStart').value-1,end=+$('ikEnd').value-1;
    if(start>=0&&end>=start&&end<clip.frames)selectRange(start,end,chosen?.entry);
  };
  $('ikFull').onclick=()=>{clock.setPlay(false);selectRange(0,clip.frames-1);message('Cả bài đã được chọn. Bấm Ghim để giữ chân tại vị trí đang xem.')};
  $('ikApply').onclick=guarded(()=>apply(false));
  $('ikBoth').onclick=guarded(()=>apply(true));
  $('ikRemove').onclick=()=>{
    const k=here();if(!k)return;
    mutate(()=>{
      const list=row().filter(other=>other!==k);
      if(list.length)clip.ik[ui.id]=list;else delete clip.ik[ui.id];
    });
    message('Đã bỏ đoạn ghim. Ctrl + Z để khôi phục.');
  };
  $('ikFlat').onclick=()=>mutate(()=>{
    const k=here(),[x,,z]=k.foot;
    k.foot=mul(unit([x,0,z],[0,0,1]),len(k.foot));
  });
  $('ikBend').onclick=()=>mutate(()=>{const k=here();k.pole=mul(k.pole,-1)});
  $('ikDetect').onclick=()=>{
    const picks=detectStance(project,clip,ui.id);
    if(!picks.length){message('Không tìm được đoạn đặt chân rõ ràng. Kéo trên hàng chân để chọn thủ công.');return}
    const distance=k=>Math.max(k.start-clock.frame,clock.frame-k.end,0);
    const k=picks.sort((a,b)=>distance(a)-distance(b))[0];
    clock.seek(Math.floor((k.start+k.end)/2));selectRange(k.start,k.end);
    message('Gợi ý khung '+(k.start+1)+' – '+(k.end+1)+'. Xem vị trí chân rồi bấm Ghim để dùng.');
  };
  $('ikLink').onchange=()=>{
    $('ikLift').disabled=!$('ikLink').checked;
    if(linkSource())mutate(()=>assignLink(linkSource()));
  };
  for(const [i,el] of [$('ikPoint0'),$('ikPoint1'),$('ikPoint2'),$('ikLift')].entries()){
    el.oninput=()=>{
      clock.setPlay(false);
      const k=i===3?linkSource():here();if(!k||el.value===''||!Number.isFinite(+el.value))return;
      if(!editing)editing=state();
      if(i<3)k.point[i]=clamp(+el.value,-1e6,1e6);else k.lift=clamp(Math.round(+el.value),0,80);
      clock.update();
    };
    el.onblur=el.onchange=()=>{commitField();if(here())clock.update()};
  }
  for(const el of $$('input[type=number]',panel))el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}};
  for(const [id,next] of [['keyNext',true],['keyPrev',false]]){
    const fn=$(id).onclick;
    $(id).onclick=()=>active?seekPin(next):fn();
  }
  $('keyRotateMode').onclick=()=>mode(false);$('keyPinMode').onclick=()=>mode(true);
  toggleTool($('keyRotateMode'),true);
  return {mode,keys,reset,sync,mark,draw,drawFixed,isLeg,down,move,up,selectSpan,extendSpan,finishSpan,
    get active(){return active},get dragging(){return !!drag},get selecting(){return !!select}};
}
