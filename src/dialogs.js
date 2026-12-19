let modalAccept=null,modalClean=null,modalBusy=false,modalKeys=null,modalDirty=false;
function closeModal(){
  $('modal').close();$('modal').replaceChildren();modalAccept=null;activeModalTick=null;
  modalClean?.();modalClean=null;modalBusy=false;modalKeys=null;modalDirty=false;
  $('modal').className='';
}
function modal(title,body,acceptText='',accept=null,width=470){
  if($('modal').open)closeModal();
  const d=$('modal');d.style.width=width+'px';modalAccept=accept;
  d.innerHTML='<div class="modalHead"><h2 id="modalTitle">'+escapeHTML(title)+'</h2><span class="flex"></span>'+smallIcon('cancelModal','close','Đóng')+'</div>'+
    '<div class="modalBody">'+body+'<div id="modalMessage" class="message" role="alert" hidden></div></div>'+
    '<div class="modalFoot">'+btn('cancelModal',acceptText?'Hủy':'Đóng','',acceptText?'':'secondary')+(acceptText?'<button id="acceptModal" data-do="acceptModal" class="primary">'+escapeHTML(acceptText)+'</button>':'')+'</div>';
  d.showModal();d.querySelector('input:not([type=checkbox]),select,button.card,#acceptModal')?.focus({preventScroll:true});
}
async function acceptModal(){
  if(!modalAccept||modalBusy)return;modalBusy=true;
  const accept=modalAccept,button=$('acceptModal');
  if(button)button.disabled=true;
  try{
    const result=await accept();
    if(result!==false&&accept===modalAccept)closeModal();
    if(typeof result==='string')toast(result);
    return result!==false;
  }catch(err){reportError(err)}
  finally{modalBusy=false;if(button)button.disabled=false}
}
function textField(id,label,value){
  return '<label class="field"><span>'+label+'</span><input type="text" id="'+id+'" value="'+escapeHTML(value)+'" maxlength="55"></label>';
}
function numberField(id,label,value,min,max){
  return '<label class="field"><span>'+label+'</span><input type="number" id="'+id+'" value="'+value+'" min="'+min+'" max="'+max+'"></label>';
}
function numeric(id){
  const v=$(id);checkOk(v.value!==''&&v.checkValidity()&&Number.isFinite(+v.value),'Hãy nhập một số từ '+v.min+' đến '+v.max+'.');
  return +v.value;
}
function outfitDialog(){
  modal('Chọn bộ hình','<p>Đổi bộ hình cùng loại để giữ động tác. Chọn mẫu khác loại để bắt đầu với bộ xương mới. Ctrl + Z để quay lại.</p><div class="cards outfitCards">'+Object.entries(OUTFITS).map(([id,label])=>
    '<button class="card'+(S.theme===id?' selected':'')+'" data-outfit="'+id+'"><canvas width="96" height="96"></canvas>'+label+(id==='fox'?' · Bốn chân':'')+'</button>').join('')+'</div>'+
    '<p class="message">Chọn <b>Xương trống</b> để bỏ hình, giữ bộ xương hiện tại và lắp ảnh riêng. Từ nút <b>Gắn ảnh 2D</b>, bạn có thể chọn nhiều ảnh cùng lúc.</p>','',null,580);
  for(const el of $$('[data-outfit]')){
    const theme=el.dataset.outfit,can=el.firstElementChild,p=newProject(theme);
    if(theme==='empty')drawWire(can,poseAt(current(),V.frame,S),isBeast(S)?75:43,S);
    else can.getContext('2d').drawImage(frameCanvas(p,p.clips[2],7),0,0);
    el.onclick=()=>{
      if(theme!=='empty'&&((theme==='fox')!==isBeast(S)||theme==='fox'&&!extensions(S).some(b=>b.id==='bone-plume'))){
        rigDialog(p);return;
      }
      change(()=>{
        if(theme==='empty'&&isBeast(S)){
          for(const p of S.parts){p.asset=null;p.hidden=false;delete p.views}
          S.theme=theme;V.selected=S.parts[0].id;V.tab='part';V.bones=true;V.editPose=false;
          $('partSearch').value='';return;
        }
        const next=kit(theme),free=new Set(next.map(p=>p.id));
        const kept=S.parts.filter(part=>extended(part.bone)&&!free.has(part.id));
        checkOk(next.length+kept.length<=100,'Bộ hình mới và các mảnh bổ sung vượt 100 vị trí.');
        if(theme==='empty')for(const p of kept){p.asset=null;delete p.views}
        S.parts=[...next,...kept];S.theme=theme;V.selected='head';V.tab='part';V.bones=theme==='empty';V.editPose=false;
        $('partSearch').value='';if(theme!=='empty')S.camera=fitAll(S,S.clips);
      });
      closeModal();toast('Đã đổi bộ hình. Giữ nguyên '+S.clips.length+' động tác.');
    };
  }
}
function stockDialog(){
  const p=selected(),type=p.bone.replace(/[RL]$/,'');
  const pref=type==='head'?['ember/hood','tide/helm']:type==='weapon'?['ember/sword','tide/axe','tide/sword','ember/axe']:['ember/'+type,'tide/'+type];
  if(extended(type)||isBeast(S))pref.unshift('ember/ponytail','fox/foxTail','fox/plume','ember/scarf');
  const choices=Array.from(new Set([...pref,...S.parts.flatMap(imagesOf).map(p=>p.asset).filter(k=>k?.startsWith('image-'))])).filter(id=>ART.has(id));
  modal('Chọn ảnh cho '+p.name.toLowerCase(),'<p>Ảnh mới sẽ theo bộ phận này trên mọi động tác.</p><div class="cards">'+
    choices.map((v,i)=>'<button class="card" data-stock="'+i+'"><canvas width="94" height="94"></canvas>'+
      escapeHTML(v.startsWith('image-')?'Ảnh '+(i+1):OUTFITS[v.split('/')[0]]+(v.endsWith('/axe')?' · Rìu':v.endsWith('/sword')?' · Kiếm':''))+'</button>').join('')+'</div>','',null,530);
  for(const el of $$('[data-stock]')){
    const id=choices[el.dataset.stock];thumb(ART.get(id),el.firstElementChild);
    el.onclick=()=>{
      change(()=>{
        const view=viewName(p,S.camera,current());
        const original=pixelArt[id.split('/')[1]];
        if(view!=='front'){
          setPartImage(p,view,original?stockView(id):imageRecord(refit(p,id)));p.hidden=false;return;
        }
        if(original){
          const [ax,ay,bx,by]=original;Object.assign(p,{asset:id,ax,ay,bx,by,hidden:false,opacity:1,dx:0,dy:0,rotate:0,scale:1,mirror:false});
        }else Object.assign(p,refit(p,id));
      });
      closeModal();toast('Đã gắn ảnh trên mọi động tác.');
    };
  }
}
function newPartDialog(duplicate=false){
  if(S.parts.length>=100){toast('Mỗi dự án có tối đa 100 bộ phận.',true);return}
  const base=selected();
  modal(duplicate?'Nhân đôi bộ phận':'Thêm phụ kiện',textField('newName','Tên',duplicate?base.name+' 2':'Phụ kiện')+
    selectField('newBone','Gắn vào',boneLabels(S),base.bone)+
    '<p class="message">Bạn có thể gắn nhiều mảnh vào cùng một khớp, chẳng hạn tóc và mũ trên đầu.</p>',duplicate?'Nhân đôi':'Thêm mảnh',()=>{
      const id='extra-'+uid(),bone=$('newBone').value,name=plainLabel($('newName').value,'Phụ kiện');
      change(()=>{
        const part=duplicate?{...structuredClone(base),id,bone,name}:makePart(id,bone,null,name,[0,0,0,10],{mode:'rigid'});
        S.parts.push(part);V.selected=id;V.tab='part';$('partSearch').value='';
      });choosePart(id,true);
      if(!duplicate)return 'Đã tạo vị trí gắn. Dùng Thay ảnh hoặc kéo PNG vào ô trống.';
    });
  $('newName').select();
}
async function batchDialog(files){
  checkOk(files.length>0&&files.length<=80,'Chọn từ 1 đến 80 ảnh cho mỗi lượt.');
  const images=[];let total=0;
  for(const file of files){
    const image=await decodeImage(file);total+=image.w*image.h;
    checkOk(total<=24000000,'Tổng ảnh vượt 24 triệu điểm ảnh. Hãy nhập ít mảnh hơn.');
    images.push({image,name:file.name,slot:guessPart(file)});
  }
  const choices={'':'Bỏ qua',...Object.fromEntries(S.parts.map(p=>[p.id,p.name]))};
  const prefix=images.length===1?'Chọn bộ phận cho ảnh này.':'Kiểm tra các cặp đã ghép theo tên tệp. Mỗi mảnh chỉ nhận một ảnh.';
  if(images.length===1&&!images[0].slot)images[0].slot=selected().id;
  modal('Ghép ảnh theo bộ phận','<p>'+prefix+'</p><div id="mappings">'+images.map(({name,slot},i)=>
    '<div class="mapping"><canvas width="42" height="42"></canvas><span>'+escapeHTML(name)+'</span><select aria-label="Ghép '+escapeHTML(name)+'" data-index="'+i+'">'+options(choices,slot)+'</select></div>').join('')+
    '</div><div class="message" id="mapSummary"></div>'+checkField('keepPins','Dùng mốc A và B của ảnh cùng cỡ. Ảnh mới thay mọi hướng của mảnh.',true)+
    checkField('clearRest','Gỡ hình ở những vị trí không được ghép',false),'Gắn vào mọi động tác',()=>{
      const list=$$('#mappings select').filter(s=>s.value);
      checkOk(list.length,'Hãy chọn ít nhất một bộ phận trong danh sách.');
      checkOk(new Set(list.map(s=>s.value)).size===list.length,'Có hai ảnh cùng gắn vào một bộ phận. Chọn lại một ảnh hoặc bỏ qua.');
      const attached=new Set(list.map(s=>s.value));
      change(()=>{
        if($('clearRest').checked)for(const part of S.parts)if(!attached.has(part.id)){part.asset=null;delete part.views}
        for(const sel of list){
          const p=S.parts.find(p=>p.id===sel.value),img=images[sel.dataset.index].image;
          attachImage(p,img,$('keepPins').checked);delete p.views;
        }
        V.selected=list[0].value;V.tab='part';V.editPose=false;V.bones=false;S.camera=fitAll(S,S.clips);$('partSearch').value='';
      });
      return 'Đã ghép '+list.length+' mảnh vào '+S.clips.length+' động tác.';
    },570);
  const info=()=>{
    const n=$$('#mappings select').filter(s=>s.value).length;
    badge('mapSummary','Đã ghép '+n+'/'+images.length+' ảnh. Có thể đặt tên như head.png, thighR.png hoặc ban_tay_trai.png.');
  };
  $$('#mappings canvas').forEach((el,i)=>thumb(images[i].image,el));
  $('mappings').onchange=info;info();modalClean=collectImages;
}
function clipDialog(){
  const c=current(),external=c.kind==='import';
  modal('Chỉnh động tác',textField('clipName','Tên',c.name)+numberField('clipFrames','Số khung',c.frames,2,240)+numberField('clipRate','Khung / giây',c.fps,1,60)+
    (c.kind==='pose'?'':numberField('trimStart','Bắt đầu (%)',Math.round(c.start*100),0,99)+numberField('trimEnd','Kết thúc (%)',Math.round(c.end*100),1,100))+
    numberField('clipAngle','Góc cộng thêm',c.yaw||0,-180,180)+checkField('reverse','Phát ngược',c.reverse)+
    (external?checkField('stationary','Chạy tại chỗ',c.stationary)+checkField('cyclic','Bỏ khung cuối bị lặp',c.cyclic):'')+
    '<div class="row" style="margin-top:16px">'+btn('cloneClip','Nhân đôi','copy')+(S.clips.length>1?btn('removeClip','Gỡ động tác','trash','danger'):'')+'</div>'+
    '<p class="message">Khi đổi số khung, những khung bạn đã sửa được chuyển theo tỷ lệ thời gian. Giảm số khung có thể làm hai tư thế trùng nhau.</p>','Áp dụng',()=>{
      const frames=numeric('clipFrames'),fps=numeric('clipRate'),start=c.kind==='pose'?0:numeric('trimStart')/100,end=c.kind==='pose'?1:numeric('trimEnd')/100,yaw=numeric('clipAngle');
      checkOk(start<end,'Thời điểm kết thúc phải sau thời điểm bắt đầu.');
      change(()=>{
        if(!!c.reverse!==$('reverse').checked)reverseCorrections(c);
        c.name=plainLabel($('clipName').value,c.name);c.start=start;c.end=end;c.fps=fps;c.reverse=$('reverse').checked;c.yaw=yaw;
        if(external){c.stationary=$('stationary').checked;c.cyclic=$('cyclic').checked}
        setFrames(c,frames);
      });
    });
}
