// Both workspaces edit a draft. The main project gets one undo step on Apply.
function toolButton(id,label,glyph,caption='',cls=''){
  return '<button id="'+id+'" type="button" class="'+(caption?'toolLabel':'icon')+' '+cls+'" title="'+escapeHTML(label)+'" aria-label="'+escapeHTML(label)+'">'+icon(glyph,16)+caption+'</button>';
}
function toggleTool(el,on){
  el.classList.toggle('active',!!on);
  el.setAttribute('aria-pressed',!!on);
}
function studioDialog(kind,title,html,applyLabel,apply,hint){
  modal(title,html,applyLabel,apply,1470);
  const box=$('modal');box.className='studio '+kind;
  const footer=box.querySelector('.modalFoot');
  footer.insertAdjacentHTML('afterbegin','<small id="studioHint">'+hint+'</small><span class="flex"></span>');
  const bar=box.querySelector('.modalHead');
  bar.insertAdjacentHTML('beforeend','<span class="historyPair">'+
    toolButton('studioUndo','Hoàn tác (Ctrl + Z)','undo')+toolButton('studioRedo','Làm lại (Ctrl + Y)','redo')+'</span>');
  bar.insertBefore(bar.lastElementChild,bar.querySelector('.flex'));
  $('studioUndo').disabled=$('studioRedo').disabled=true;
  $('acceptModal').disabled=true;
}
function studioHistory(restore){
  const past=[],future=[];
  let budget=0;
  function sync(){
    $('studioUndo').disabled=!past.length;$('studioRedo').disabled=!future.length;
    modalDirty=past.length>0||truncated;
    $('acceptModal').disabled=!modalDirty;
    $('modalMessage').hidden=true;
  }
  function record(before,after,weight=1){
    past.push({before,after,weight});budget+=weight;future.length=0;
    while(past.length>1&&(past.length>80||budget>24000000)){
      budget-=past.shift().weight;truncated=true;
    }
    sync();
  }
  let truncated=false;
  function travel(from,to,forward){
    if(!from.length)return;
    const item=from.pop();to.push(item);
    budget+=(forward?1:-1)*item.weight;restore(forward?item.after:item.before);sync();
  }
  $('studioUndo').onclick=()=>travel(past,future,false);
  $('studioRedo').onclick=()=>travel(future,past,true);
  return record;
}
function studioShortcut(e,key,ctrl){
  const editing=['TEXTAREA','SELECT','INPUT'].includes(e.target.tagName)&&e.target.type!=='range';
  if(ctrl&&key==='s'){
    e.preventDefault();
    if(e.target.tagName==='INPUT')e.target.blur();
    if(!$('acceptModal').disabled)acceptModal().then(applied=>{if(applied)saveProject()});
    else if(!modalDirty)saveProject();
    return true;
  }
  if(editing)return true;
  if(ctrl&&(key==='z'||key==='y')){
    e.preventDefault();$(key==='y'||e.shiftKey?'studioRedo':'studioUndo').click();return true;
  }
  return false;
}
function transportBar(){
  return '<div class="transport">'+toolButton('studioPrev','Khung trước (←)','prev')+
    toolButton('studioPlay','Phát hoặc dừng (Space)','play','','play')+
    toolButton('studioNext','Khung sau (→)','next')+'<span id="studioFrame" class="number"></span>'+
    '<input id="studioSeek" type="range" min="0" step="1" aria-label="Chọn khung"></div>';
}
function player(startClip,initial,autoplay,render){
  let clip=startClip,frame=clamp(initial,0,clip.frames-1),playing=autoplay,last=0,carry=0;
  const slider=$('studioSeek');
  function update(){
    slider.max=clip.frames-1;slider.value=frame;rangeFill(slider);
    badge('studioFrame',(frame+1)+' / '+clip.frames);
    render(frame);
  }
  function setPlay(on){
    playing=on;last=performance.now();carry=0;
    $('studioPlay').innerHTML=icon(on?'pause':'play',15);
    $('studioPlay').setAttribute('aria-label',on?'Tạm dừng':'Phát');
    $('studioPlay').title=(on?'Tạm dừng':'Phát')+' (Space)';
  }
  function seek(to,pause=true){
    if(pause)setPlay(false);
    frame=clamp(to|0,0,clip.frames-1);update();
  }
  function switchClip(next,at=0){clip=next;seek(at,false);last=performance.now();carry=0}
  slider.oninput=()=>seek(+slider.value);
  slider.onpointerdown=()=>setPlay(false);
  $('studioPrev').onclick=()=>seek(mod(frame-1,clip.frames));
  $('studioNext').onclick=()=>seek(mod(frame+1,clip.frames));
  $('studioPlay').onclick=()=>{setPlay(!playing);update()};
  activeModalTick=time=>{
    if(!playing||document.hidden)return;
    carry+=clamp(time-last,0,240)*clip.fps/1000;last=time;
    if(carry>=1){
      const steps=Math.floor(carry);carry-=steps;
      frame=(frame+steps)%clip.frames;update();
    }
  };
  setPlay(playing);
  return {get frame(){return frame},get playing(){return playing},setPlay,seek,switchClip,update};
}
function playbackKeys(e,key){
  const id=({' ':'studioPlay',arrowleft:'studioPrev',arrowright:'studioNext'})[key];
  if(!id)return false;
  e.preventDefault();$(id).click();return true;
}
function previewPixels(canvas,plan){
  if(canvas.width!==plan.size)canvas.width=canvas.height=plan.size;
  canvas.getContext('2d').putImageData(renderImage(plan),0,0);
}
function pixelHex(c){
  return '#'+[c&255,(c>>8)&255,(c>>16)&255].map(n=>n.toString(16).padStart(2,'0')).join('');
}
function hexPixel(col){
  return (parseInt(col.slice(1,3),16)|parseInt(col.slice(3,5),16)<<8|parseInt(col.slice(5),16)<<16|0xff000000)>>>0;
}
