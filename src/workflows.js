async function importDialog(files){
  toast('Đang đọc chuyển động trên máy…');
  const source=await parseMotionFiles(files);$('toast').hidden=true;
  const choices=Object.fromEntries(source.animations.map((v,i)=>[i,v.name+' · '+fmt(v.duration)+' s']));
  const jointChoices=Object.entries(TARGET).map(([key,name])=>'<label class="field"><span>'+name+(REQUIRED.includes(key)?' *':'')+'</span><select data-joint="'+key+'"></select></label>').join('');
  modal('Gắn chuyển động vào hình 2D','<div class="dialogGrid"><div><h3>'+escapeHTML(source.label)+'</h3>'+
    selectField('sourceClip','Động tác',choices,0)+
    selectField('sourceAxis','Trục đứng',{'auto':'Tự nhận','y':'Y','z':'Z'},'auto')+
    '<canvas id="importPreview" class="previewBox" width="570" height="350"></canvas><p id="matchInfo" class="muted"></p>'+
    numberField('sourceFps','Khung / giây',12,1,60)+numberField('sourceFrames','Số khung',clamp(Math.round(source.animations[0].duration*12),2,240),2,240)+
    checkField('sourceFixed','Giữ nhân vật tại chỗ',true)+
    (source.animations.length>1?checkField('importAll','Nhập cả '+source.animations.length+' động tác',false):'')+
    '</div><div><h3>Ghép khớp</h3><p class="muted">Dấu * là khớp cần có. Bạn có thể sửa từng cặp mà máy đoán chưa đúng.</p>'+
    '<div class="mapBox">'+jointChoices+'</div><p class="muted">Phải và trái tính theo cơ thể nhân vật.</p></div></div>','Thêm động tác',()=>{
      const index=+$('sourceClip').value,fps=numeric('sourceFps'),n=numeric('sourceFrames');
      const all=$('importAll')?.checked,ids=all?source.animations.map((_,i)=>i):[index];
      checkOk(S.clips.length+ids.length<=70,'Mỗi dự án có thể lưu tới 70 động tác. Hãy chọn một động tác.');
      const items=ids.map(id=>{
        const c=importClip(source,id,source.map,$('sourceAxis').value,fps);
        if(id===index)c.frames=n;c.stationary=$('sourceFixed').checked;return c;
      });
      change(()=>{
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
  let preview=null,previewCam=null,previewTime=-1;
  function update(){
    const index=+$('sourceClip').value;
    for(const e of $$('[data-joint]'))e.parentNode.classList.toggle('missing',REQUIRED.includes(e.dataset.joint)&&+e.value<0);
    const missing=missingJoints(source.map);
    badge('matchInfo','Khớp chính '+(REQUIRED.length-missing.length)+'/'+REQUIRED.length+' · Bộ xương và ảnh 2D');
    try{
      const anim=source.animations[index],read=motionAdapter(source,source.map,$('sourceAxis').value);
      const heights=[];
      for(let i=0;i<15;i++) {const pose=read(anim.at(i/14));heights.push(pose.ankleL[1],pose.ankleR[1])}
      const floor=Math.min(...heights);
      preview=t=>{
        const p=read(anim.at(t)),offset=[p.hips[0],floor-3,p.hips[2]];
        for(const k in p)p[k]=sub(p[k],offset);
        return extras(p,t,'import');
      };
      previewCam={...S.camera,x:0,y:0,scale:.86};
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
  update();
  const left=newCanvas(260,320);
  activeModalTick=time=>{
    if(!preview||time-previewTime<56)return;previewTime=time;
    try{
      const n=clamp(+$('sourceFrames').value||2,2,240),fps=clamp(+$('sourceFps').value||12,1,60);
      const f=Math.floor(time/1000*fps)%n,t=f/(n-1),pose=preview(t);
      const cv=$('importPreview'),ctx=cv.getContext('2d');ctx.clearRect(0,0,570,350);ctx.imageSmoothingEnabled=false;
      drawWire(left,pose,S.camera.yaw);ctx.drawImage(left,0,15);
      const raw=JOINTS.flatMap(k=>pose[k]);
      const subProject={...S,camera:previewCam,size:96};
      const mapped=frameCanvas(subProject,{kind:'import',frames:2,start:0,end:1,samples:[raw,raw]},0);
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
    '<li><b>Thử động tác.</b> Chọn Chạy, Chém hoặc Nhập động tác từ GLB, glTF kèm BIN hay BVH của người hai chân. Trong Bộ xương, có thể chỉnh tỷ lệ hoặc kéo khớp một khung.</li>'+
    '<li><b>Lưu và xuất.</b> Lưu tạo tệp .khop gồm ảnh và động tác. Xuất ảnh tạo tệp cho game hoặc để vẽ tiếp trong Aseprite.</li></ol>'+
    '<p class="message">Hình 2D phẳng dùng chung ở mọi góc. Khi cần mặt sau khác mặt trước, hãy đổi mảnh và lưu thành một dự án riêng. Dữ liệu chỉ xử lý trên máy.</p>'+
    '<h3>Phím tắt</h3><div class="helpKeys"><span><kbd>Space</kbd> Phát / dừng</span><span><kbd>←</kbd> <kbd>→</kbd> Qua từng khung</span>'+
    '<span><kbd>X</kbd> Xương</span><span><kbd>O</kbd> Bóng khung lân cận</span><span><kbd>F</kbd> Mở rộng vùng xem</span><span><kbd>G</kbd> Lưới</span>'+
    '<span><kbd>Ctrl Z</kbd> Hoàn tác</span><span><kbd>Ctrl Y</kbd> Làm lại</span><span><kbd>Ctrl S</kbd> Lưu dự án</span><span><kbd>Ctrl E</kbd> Xuất ảnh</span></div>'+
    '<p style="margin-top:15px">Lăn chuột để phóng, giữ chuột giữa để di chuyển vùng xem. Nháy đúp lên nhân vật để chọn một ảnh thay thế.</p>',
    '',null,580);
}
