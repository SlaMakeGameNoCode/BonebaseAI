async function importDialog(files){
  checkOk(!isBeast(S),'Dữ liệu nhập hiện dùng khớp người. Với thú bốn chân, dùng dấu + để tạo động tác từ tư thế đang xem.');
  toast('Đang đọc chuyển động trên máy…');
  const source=await parseMotionFiles(files);$('toast').hidden=true;
  const choices=Object.fromEntries(source.animations.map((v,i)=>[i,v.name+' · '+fmt(v.duration)+' s']));
  const jointChoices=Object.entries(TARGET).map(([key,name])=>'<label class="field"><span>'+name+(REQUIRED.includes(key)?' *':'')+'</span><select data-joint="'+key+'"></select></label>').join('');
  modal('Gắn chuyển động vào hình 2D','<div class="dialogGrid"><div><h3>'+escapeHTML(source.label)+'</h3>'+
    selectField('sourceClip','Động tác',choices,0)+
    selectField('sourceAxis','Trục đứng',{'auto':'Tự nhận','y':'Y','z':'Z'},'auto')+
    '<canvas id="importPreview" title="Kéo ngang để xoay góc nhìn" class="previewBox" width="570" height="350"></canvas><p id="matchInfo" class="muted"></p>'+
    '<div class="importAngle"><label for="sourceYaw">Góc nhìn chung</label><input type="range" id="sourceYaw" min="-180" max="180" value="'+S.camera.yaw+'"><button id="sourceSide" title="Về góc ngang 90°"></button></div>'+
    numberField('sourceFps','Khung / giây',12,1,60)+numberField('sourceFrames','Số khung',clamp(Math.round(source.animations[0].duration*12),2,240),2,240)+
    checkField('sourceFixed','Giữ nhân vật tại chỗ',true)+checkField('sourceCycle','Bỏ khung cuối bị lặp',false)+
    (source.animations.length>1?checkField('importAll','Nhập cả '+source.animations.length+' động tác',false):'')+
    '</div><div><h3>Ghép khớp</h3><p class="muted">Dấu * là khớp cần có. Bạn có thể sửa từng cặp mà máy đoán chưa đúng.</p>'+
    '<div class="mapBox">'+jointChoices+'</div><p class="muted">Phải và trái tính theo cơ thể nhân vật.</p></div></div>','Thêm động tác',()=>{
      const index=+$('sourceClip').value,fps=numeric('sourceFps'),n=numeric('sourceFrames');
      const all=$('importAll')?.checked,ids=all?source.animations.map((_,i)=>i):[index];
      checkOk(S.clips.length+ids.length<=70,'Mỗi dự án có thể lưu tới 70 động tác. Hãy chọn một động tác.');
      const items=ids.map(id=>{
        const c=importClip(source,id,source.map,$('sourceAxis').value,fps);
        if(id===index)c.frames=n;
        c.stationary=$('sourceFixed').checked;c.cyclic=loopChoices.get(id)??repeats(c);return c;
      });
      change(()=>{
        S.camera.yaw=+$('sourceYaw').value;
        S.clips.push(...items);S.active=items[ids.indexOf(index)].id;V.frame=0;V.editPose=false;V.tab='rig';setPlay(true);
        if($('sourceFixed').checked)S.camera=fitAll(S,S.clips);
      });
      return 'Đã thêm '+items.length+' động tác. Bộ hình hiện tại được giữ nguyên.';
    },780);
  const opts='<option value="-1">Chưa chọn</option>'+source.h.names.map((name,i)=>'<option value="'+i+'">'+escapeHTML(name)+'</option>').join('');
  for(const el of $$('[data-joint]')){
    el.innerHTML=opts;el.value=source.map[el.dataset.joint];
    el.onchange=()=>{source.map[el.dataset.joint]=Number(el.value);update()};
  }
  const loopChoices=new Map(),angle=$('sourceYaw'),surface=$('importPreview');
  let preview=null,previewCam=null,previewTime=-1,rotate=null;
  function repeats(c){
    const a=c.samples[0],b=c.samples.at(-1);
    return a.every((v,i)=>Math.abs(b[i]-v-(c.stationary&&i%3!==1?b[i%3]-a[i%3]:0))<.025);
  }
  function viewAngle(){
    badge('sourceSide',angle.value+'°');rangeFill(angle);
    if(previewCam)previewCam.yaw=+angle.value;
  }
  angle.oninput=viewAngle;
  $('sourceSide').onclick=()=>{angle.value=90;viewAngle()};
  surface.onpointerdown=e=>{
    if(e.button!==0)return;
    rotate=[e.clientX,+angle.value];surface.setPointerCapture(e.pointerId);
  };
  surface.onpointermove=e=>{
    if(!rotate)return;
    angle.value=Math.round(mod(rotate[1]+(e.clientX-rotate[0])*1.25+180,360)-180);
    viewAngle();
  };
  surface.onpointerup=surface.onlostpointercapture=surface.onpointercancel=()=>rotate=null;
  function update(){
    const index=+$('sourceClip').value;
    for(const e of $$('[data-joint]'))e.parentNode.classList.toggle('missing',REQUIRED.includes(e.dataset.joint)&&+e.value<0);
    const missing=missingJoints(source.map);
    badge('matchInfo','Khớp chính '+(REQUIRED.length-missing.length)+'/'+REQUIRED.length+' · Bộ xương và ảnh 2D');
    try{
      preview=importClip(source,index,source.map,$('sourceAxis').value,12);
      preview.stationary=$('sourceFixed').checked;
      $('sourceCycle').checked=loopChoices.get(index)??repeats(preview);
      previewCam={...S.camera,x:0,y:0,scale:.86};
      viewAngle();
      $('modalMessage').hidden=true;$('acceptModal').disabled=false;
    }catch(e){
      preview=null;$('acceptModal').disabled=true;
      $('importPreview').getContext('2d').clearRect(0,0,570,350);toast(e.message,true);
    }
  }
  function syncCount(){
    const a=source.animations[+$('sourceClip').value];
    $('sourceFrames').value=clamp(Math.round(a.duration*(+$('sourceFps').value||12)),2,240);
  }
  $('sourceClip').onchange=()=>{syncCount();update()};$('sourceAxis').onchange=update;$('sourceFps').onchange=syncCount;
  $('sourceCycle').onchange=()=>loopChoices.set(+$('sourceClip').value,$('sourceCycle').checked);
  $('sourceFixed').onchange=update;
  update();
  const left=newCanvas(260,320);
  activeModalTick=time=>{
    if(!preview||time-previewTime<56)return;previewTime=time;
    try{
      const n=clamp(+$('sourceFrames').value||2,2,240),fps=clamp(+$('sourceFps').value||12,1,60);
      preview.frames=Math.round(n);preview.cyclic=$('sourceCycle').checked;
      const f=Math.floor(time/1000*fps)%preview.frames,pose=poseAt(preview,f,{});
      const cv=$('importPreview'),ctx=cv.getContext('2d');ctx.clearRect(0,0,570,350);ctx.imageSmoothingEnabled=false;
      drawWire(left,pose,previewCam.yaw);ctx.drawImage(left,0,15);
      const subProject={...S,camera:previewCam,size:96};
      const mapped=frameCanvas(subProject,preview,f);
      ctx.drawImage(mapped,270,25,300,300);
      ctx.strokeStyle='#515b6a';ctx.beginPath();ctx.moveTo(265,20);ctx.lineTo(265,330);ctx.stroke();
    }catch(err){preview=null;toast(err.message,true);$('acceptModal').disabled=true}
  };
}
function exportDialog(){
  const types={'pack':'PNG + JSON cho game (.zip)','sheet':'PNG ghép nhiều khung','ase':'Aseprite theo lớp (.aseprite)','gif':'GIF động','frame':'PNG khung hiện tại','parts':'Bộ ảnh gốc (.zip)'};
  const columns=clamp(Math.ceil(Math.sqrt(current().frames)),1,16);
  modal('Xuất ảnh',selectField('type','Định dạng',types,'pack')+selectField('scope','Phạm vi',{one:current().name,all:'Tất cả '+S.clips.length+' động tác'},'one')+
    numberField('cols','Số cột',columns,1,128)+selectField('gifZoom','Phóng GIF',{'1':'1×','2':'2×','3':'3×','4':'4×','6':'6×'},'3')+
    checkField('autofit','Tự căn ảnh nếu vượt khung',true)+
    '<div class="message" id="exportInfo"></div><p id="exportLimit" class="muted"></p>','Tải xuống',async()=>{
      const {type,single,meta,columns,cropped}=config();
      const p={...S};
      checkOk(type==='parts'?S.parts.some(p=>p.asset):S.parts.some(p=>p.asset&&!p.hidden&&p.opacity>0),'Chưa có hình nào để xuất. Hãy gắn ảnh hoặc bật lại lớp đang ẩn.');
      if(cropped&&$('autofit').checked)p.camera=fitAll(S,single?[current()]:S.clips);
      if(type!=='parts'&&type!=='frame')checkOk(meta.frames.length*p.size*p.size<=80000000,'Bộ ảnh quá lớn. Hãy xuất riêng từng động tác hoặc giảm cỡ ảnh.');
      const name=slug(p.name)+'_'+(single?slug(current().name):'all');
      let blob,ext;
      if(type==='frame'){blob=await canvasBlob(frameCanvas(p,current(),V.frame));ext=String(V.frame+1)+'.png'}
      else if(type==='ase'){blob=aseExport(p,meta);ext='aseprite'}
      else if(type==='gif'){blob=gifExport(p,meta,+$('gifZoom').value);ext='gif'}
      else if(type==='parts'){blob=await partsExport(p);ext='parts.zip'}
      else {blob=await sheetExport(p,meta,columns,name,type==='pack');ext=type==='pack'?'zip':'png'}
      checkOk(blob.size>0);download(blob,name+'.'+ext);
      return 'Đã tạo '+name+'.'+ext+' · '+Math.max(1,Math.round(blob.size/1024))+' KB';
    },490);
  const full=S.clips.reduce((n,c)=>n+c.frames,0);
  const clipped=new Map();
  function config(){
    const type=$('type').value,frame=type==='frame',parts=type==='parts',single=$('scope').value==='one'||frame||parts;
    const clips=single?[current()]:S.clips,meta=frameList(clips),key=frame?'frame':single?'clip':'all';
    if(!parts&&!clipped.has(key)){
      const cut=frame?isClipped(lastPlan):meta.frames.some(f=>isClipped(renderPlan(S,f.clip,f.frame)));
      clipped.set(key,cut);
    }
    const columns=type==='sheet'||type==='pack'?numeric('cols'):1;
    return {type,single,meta,columns,cropped:!parts&&clipped.get(key)};
  }
  function update(){
    const type=$('type').value,frame=type==='frame',parts=type==='parts',sheet=type==='pack'||type==='sheet';
    $('cols').parentElement.hidden=!sheet;$('gifZoom').parentElement.hidden=type!=='gif';
    $('scope').parentElement.hidden=frame||parts;
    try{
      const {meta,columns,cropped}=config(),count=frame?1:meta.frames.length;
      const cols=Math.min(columns,count),n=S.size*(type==='gif'?+$('gifZoom').value:1);
      const info=parts?'Tải ảnh gốc và vị trí gắn từng mảnh. Thả lại bộ .parts.zip vào cửa sổ để dùng trên xương khác.':count+' khung · '+(sheet?cols*n+' × '+Math.ceil(count/cols)*n:n+' × '+n)+' px · Nền trong suốt';
      badge('exportInfo',info+(cropped?($('autofit').checked?' · Bản xuất sẽ được thu vừa.':' · Có phần vượt khung!'):''));
      $('autofit').parentElement.hidden=!cropped;
      badge('exportLimit',({ase:'Mỗi mảnh là một lớp có thể sửa trong Aseprite. Mỗi động tác có một nhãn riêng.',pack:'Tệp ZIP chứa ảnh PNG và danh sách khung, thời lượng, vị trí hai tay, chân và đầu theo từng khung.',sheet:'Đọc lần lượt từ trái qua phải, từ trên xuống dưới.',gif:'GIF có tối đa 255 màu và 1 mức trong suốt. Với ảnh nhiều màu, ưu tiên PNG.',frame:'Xuất đúng tư thế đang xem. Lưới và xương không nằm trong ảnh.',parts:'Giữ tên ảnh khi vẽ lại để ghép tự động theo tên ở lần sau.'})[type]);
      $('acceptModal').disabled=false;$('modalMessage').hidden=true;
    }catch(err){$('acceptModal').disabled=true;toast(err.message,true)}
  }
  $('scope').onchange=()=>{$('cols').value=Math.ceil(Math.sqrt($('scope').value==='one'?current().frames:full));update()};
  for(const field of ['type','cols','gifZoom','autofit'])$(field).oninput=update;
  update();
}
function helpDialog(){
  modal('Lắp nhân vật trong Khớp 2D',
    '<ol><li><b>Chọn bộ hình.</b> Bấm vào tên nhân vật bên trái để đổi mẫu hoặc chọn Xương trống. Nút Xương bật các khớp.</li>'+
    '<li><b>Gắn mảnh ảnh.</b> Kéo ảnh PNG vào bộ phận, hoặc chọn Gắn ảnh 2D để ghép nhiều tệp theo tên. Có thể dùng các tên head, chest, upperR, lowerR, thighL, legL, footL, weaponR. Nút Vẽ cho phép sửa ngay trên từng mảnh.</li>'+
    '<li><b>Căn cho đúng.</b> Trong ô ảnh bên phải, kéo A đến điểm gắn và B theo hướng xương. Ví dụ, A ở cán kiếm, B ở mũi kiếm. Chọn Giữ độ dài cho kiếm và Co theo xương cho tay chân.</li>'+
    '<li><b>Dùng lại bộ đã căn.</b> Bấm Xuất ảnh → Bộ ảnh gốc. Thả tệp .parts.zip vào dự án khác để gắn bộ hình và giữ chuyển động. Sau khi vẽ lại, có thể chọn parts.json cùng các PNG đã sửa và các PNG còn lại.</li>'+
    '<li><b>Bảng vẽ (B).</b> Vẽ, tẩy, tô và hút màu ngay trên các ô. Mỗi nét chỉ nằm trong ô bắt đầu. Thử Chạy và Chém ở bên phải rồi bấm Dùng bộ hình. Tải PNG lưu bảng không có lưới. Nạp PNG dùng bảng cùng kích thước và thứ tự ô.</li>'+
    '<li><b>Thử động tác.</b> Nhập GLB, glTF kèm BIN hoặc BVH của người hai chân. Kéo ngang trong hình xem trước để xoay góc nhìn chung. Trong Bộ xương, bạn có thể chỉnh tỷ lệ hoặc kéo khớp riêng một khung.</li>'+
    '<li><b>Mốc xương (K).</b> Chọn một hàng và một khung. Kéo chấm xanh hoặc nhập góc để đặt mốc. Các khung giữa hai mốc tự thay đổi. Kéo hình thoi để đổi thời điểm. Dùng Ctrl + C và Ctrl + V để chép mốc, Delete để bỏ mốc.</li>'+
    '<li><b>Tạo động tác.</b> Dừng ở tư thế muốn dùng rồi bấm dấu + cạnh Nhập động tác. Đặt các mốc và bấm Tạo động tác. Khi đầu hoặc cuối không có mốc, xương trở về tư thế gốc. Bật Nối cuối với đầu để chuyển liền qua vòng tiếp theo.</li>'+
    '<li><b>Ghim chân (I).</b> Chọn bàn chân, kéo trên hàng thời gian để chọn khoảng, sau đó bấm Ghim. Vòng P là chân phải, T là chân trái. Kéo vòng để đặt bàn chân, đầu gối tự gập. Tìm chạm đất chỉ gợi ý một khoảng. Dùng Cả bài và Ghim đôi để thử hạ hông trong Mốc xương.</li>'+
    '<li><b>Tự tạo bước đi.</b> Bấm dấu + cạnh Nhập động tác. Trong Ghim chân, ghim một đoạn đầu, bật Nối bước tới ghim sau rồi kéo bàn chân ở khung sau. Chỉnh Nhấc để thay đổi độ cao. Khi thấy Quá tầm, đưa hai ghim về gần nhau hơn.</li>'+
    '<li><b>Lưu và xuất.</b> Lưu tạo tệp .khop gồm ảnh và động tác. Xuất ảnh tạo PNG, GIF hoặc bộ ảnh cho game.</li></ol>'+
    '<p class="message">Tạo xương (R) để thêm xương con, tóc hoặc đuôi và thử mẫu bốn chân. Chọn Lò xo để tóc hoặc khăn chuyển động theo. Ảnh theo hướng đổi mảnh trước, nghiêng và sau khi xoay góc nhìn. Dữ liệu chỉ xử lý trên máy.</p>'+
    '<h3>Phím tắt</h3><div class="helpKeys"><span><kbd>Space</kbd> Phát / dừng</span><span><kbd>←</kbd> <kbd>→</kbd> Qua từng khung</span>'+
    '<span><kbd>X</kbd> Xương</span><span><kbd>O</kbd> Bóng khung lân cận</span><span><kbd>F</kbd> Mở rộng vùng xem</span><span><kbd>G</kbd> Lưới</span>'+
    '<span><kbd>Ctrl Z</kbd> Hoàn tác</span><span><kbd>Ctrl Y</kbd> Làm lại</span><span><kbd>Ctrl S</kbd> Lưu dự án</span><span><kbd>Ctrl E</kbd> Xuất ảnh</span></div>'+
    '<p style="margin-top:15px">Lăn chuột để phóng, giữ chuột giữa để di chuyển vùng xem. Nháy đúp lên nhân vật để chọn một ảnh thay thế.</p>',
    '',null,580);
}
