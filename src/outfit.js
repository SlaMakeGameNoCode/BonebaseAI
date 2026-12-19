// Read only the selected part images in memory. No entry is written to disk.
async function outfitFiles(file){
  const error='Chọn tệp .parts.zip đã tạo bằng Xuất ảnh → Bộ ảnh gốc.';
  checkOk(file.size>=22&&file.size<=100000000,'Tệp ZIP cần nhỏ hơn 100 MB và có parts.json.');
  const raw=new Uint8Array(await file.arrayBuffer()),view=new DataView(raw.buffer);
  const word=at=>view.getUint16(at,true),dword=at=>view.getUint32(at,true);
  let end=raw.length-22;
  while(end>=Math.max(0,raw.length-65557)&&dword(end)!==0x06054b50)end--;
  checkOk(end>=0&&dword(end)===0x06054b50&&end+22+word(end+20)===raw.length,error);
  const count=word(end+10),offset=dword(end+16),decoder=new TextDecoder();
  checkOk(dword(end+4)===0&&word(end+8)===count&&count<=330&&offset+dword(end+12)===end,error);
  const entries=new Map();
  let pos=offset,total=0;
  for(let i=0;i<count;i++){
    checkOk(pos+46<=end&&dword(pos)===0x02014b50,error);
    const flags=word(pos+8),method=word(pos+10),checksum=dword(pos+16);
    const compressed=dword(pos+20),length=dword(pos+24),n=word(pos+28),local=dword(pos+42);
    const next=pos+46+n+word(pos+30)+word(pos+32);
    checkOk(next<=end,error);
    const path=decoder.decode(raw.subarray(pos+46,pos+46+n)),name=path.split('/').pop();
    pos=next;
    if(name!=='parts.json'&&!/^[a-zA-Z0-9_-]{1,126}\.png$/.test(name))continue;
    checkOk(!entries.has(name)&&!(flags&1)&&(method===0||method===8),'Mỗi mảnh cần tên khác nhau. Dùng ZIP thông thường, không đặt mật khẩu.');
    checkOk(local+30<=offset&&dword(local)===0x04034b50&&word(local+8)===method,error);
    const start=local+30+word(local+26)+word(local+28);
    total+=length;
    checkOk(start+compressed<=offset&&length<=(name==='parts.json'?1000000:16000000)&&total<=100000000,'Bộ hình quá lớn hoặc ZIP không đầy đủ.');
    entries.set(name,async()=>{
      const bytes=raw.subarray(start,start+compressed);
      let result=bytes;
      if(method===8){
        checkOk(typeof DecompressionStream!=='undefined','Hãy giải nén rồi chọn các tệp PNG và parts.json.');
        const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        result=new Uint8Array(length);
        let at=0;
        try{
          while(true){
            const chunk=await reader.read();if(chunk.done)break;
            checkOk(at+chunk.value.length<=length,error);
            result.set(chunk.value,at);at+=chunk.value.length;
          }
          checkOk(at===length,error);
        }finally{await reader.cancel().catch(()=>{})}
      }
      checkOk(result.length===length&&crc(result)===checksum,'Tệp '+name+' trong bộ hình bị hỏng.');
      return new Blob([result],{type:name==='parts.json'?'application/json':'image/png'});
    });
  }
  checkOk(entries.has('parts.json'),error);
  return entries;
}
async function outfitDialogFromFiles(files){
  let entries;
  if(files.some(f=>/\.zip$/i.test(f.name))){
    checkOk(files.length===1,'Mỗi lần hãy chọn một bộ .parts.zip.');
    entries=await outfitFiles(files[0]);
  }else{
    entries=new Map(files.map(file=>[file.name,async()=>file]));
    checkOk(entries.size===files.length&&entries.get('parts.json'),'Hãy chọn parts.json cùng các mảnh PNG của bộ hình.');
  }
  const manifest=await entries.get('parts.json')();
  checkOk(manifest.size<=1000000,'Tệp parts.json vượt 1 MB.');
  const data=JSON.parse(await manifest.text()),legacy=Array.isArray(data);
  checkOk(legacy||data?.format==='KhopParts'&&data.version===2,'Định dạng bộ ảnh không được hỗ trợ.');
  const parts=legacy?data:data.parts;
  const source=legacy?{}:{rig:data.rig,springs:data.springs};
  validateRig(source.rig);validateSprings(source);
  checkOk(isBeast(S)===isBeast(source),isBeast(S)?'Bộ ảnh này dùng khung người. Mở mẫu người trước khi gắn.':'Bộ ảnh này dùng khung bốn chân. Mở mẫu Cáo đồng trước khi gắn.');
  validateParts(parts,(name,p,key)=>name===p.id+(key?'--'+key:'')+'.png'&&entries.has(name),source);
  const candidate={...S,parts};
  const extra=extensions(source).filter(b=>!extensions(S).some(t=>t.id===b.id));
  if(extra.length){
    candidate.rig={type:isBeast(S)?'fox':'human',bones:orderBones([...structuredClone(extensions(S)),...extra])};
    validateRig(candidate.rig);
  }
  if(source.springs)candidate.springs={...source.springs,...S.springs};
  validateSprings(candidate);
  const filled=parts.filter(p=>p.asset);
  checkOk(filled.length,'Bộ hình chưa có mảnh ảnh.');
  let pixels=0;
  const loaded=[];
  try{
    for(const p of filled.flatMap(imagesOf)){
      const file=await entries.get(p.asset)();
      const img=await decodeImage(file);
      loaded.push(img.id);pixels+=img.w*img.h;
      checkOk(pixels<=24000000,'Bộ hình vượt 24 triệu điểm ảnh.');
      p.asset=img.id;
    }
    checkImageLimits(parts);
    candidate.camera=fitAll(candidate,candidate.clips);
    modal('Gắn bộ ảnh đã căn','<p>'+filled.length+' mảnh · Giữ các mốc nối, góc xoay, kích thước và thứ tự lớp.</p>'+
      '<canvas class="previewBox" id="outfitPreview" width="480" height="250"></canvas>'+
      '<p class="message">Bộ ảnh này thay toàn bộ hình hiện tại. '+(extra.length?'Thêm '+extra.length+' xương con. ':'')+'Giữ '+S.clips.length+' động tác. Bạn có thể hoàn tác bằng Ctrl + Z.</p>',
      'Gắn bộ ảnh',()=>{
        change(()=>{
          S.parts=parts;S.rig=candidate.rig;S.springs=candidate.springs;S.camera=candidate.camera;S.theme=isBeast(S)?'fox':'empty';
          V.selected=filled[0].id;V.tab='part';V.editPose=false;V.bones=false;$('partSearch').value='';
        });
        return 'Đã gắn '+filled.length+' mảnh vào '+S.clips.length+' động tác.';
      },505);
    modalClean=collectImages;
    const ctx=$('outfitPreview').getContext('2d');ctx.imageSmoothingEnabled=false;
    let last=-1;
    activeModalTick=time=>{
      const c=current(),frame=Math.floor(time*c.fps/1000)%c.frames;
      if(frame===last)return;
      last=frame;ctx.clearRect(0,0,480,250);
      ctx.drawImage(frameCanvas(candidate,c,frame),115,0,250,250);
    };
    activeModalTick(0);
  }catch(err){
    for(const id of loaded)ART.delete(id);
    throw err;
  }
}
function importOutfit(files){
  if(files.some(f=>/\.zip$/i.test(f.name)||f.name==='parts.json'))return outfitDialogFromFiles(files);
  return batchDialog(files);
}
