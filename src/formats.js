// Offline exporters. Export pixels are always sourced from the same integer raster as the preview.
const utf=str=>new TextEncoder().encode(str);
const b8=(...bytes)=>new Uint8Array(bytes);
const u16=n=>b8(n,n>>8),u32=n=>b8(n,n>>8,n>>16,n>>24);
const zeros=n=>new Uint8Array(n);
const byteCount=arr=>arr.reduce((s,b)=>s+b.byteLength,0);
function joinBytes(...arr){
  const result=zeros(byteCount(arr));let offset=0;
  for(const a of arr){result.set(a,offset);offset+=a.length}return result;
}
const checkSumTable=Array.from({length:256},(_,k)=>{
  for(let i=0;i<8;i++)k=k&1?(k>>>1)^0xedb88320:k>>>1;
  return k;
});
function crc(bytes){
  let value=0xffffffff;for(const b of bytes)value=checkSumTable[(value^b)&255]^(value>>>8);
  return (value^0xffffffff)>>>0;
}
function archive(files){
  let offset=0;
  const dir=[],local=[],dt=new Date();
  const time=(dt.getHours()<<11)|(dt.getMinutes()<<5)|(dt.getSeconds()>>1);
  const date=((dt.getFullYear()-1980)<<9)|((dt.getMonth()+1)<<5)|dt.getDate();
  for(const [name,bytes] of files){
    const path=utf(name),common=[u16(20),u16(2048),u16(0),u16(time),u16(date),u32(crc(bytes)),u32(bytes.length),u32(bytes.length),u16(path.length),u16(0)];
    const head=joinBytes(u32(0x04034b50),...common,path);
    dir.push(joinBytes(u32(0x02014b50),u16(20),...common,u16(0),u16(0),u16(0),u32(0),u32(offset),path));
    local.push(head,bytes);offset+=head.length+bytes.length;
  }
  return new Blob([...local,...dir,u32(0x06054b50),u32(0),u16(files.length),u16(files.length),u32(byteCount(dir)),u32(offset),u16(0)],{type:'application/zip'});
}
function frameList(clips){
  let k=0;const frames=[],tags=[],used=new Set();
  for(const c of clips){
    let name=slug(c.name),i=2;while(used.has(name))name=slug(c.name)+'_'+(i++);used.add(name);
    tags.push({name,from:k,to:k+c.frames-1,direction:'forward'});
    for(let f=0;f<c.frames;f++){
      const duration=Math.round((f+1)*1000/c.fps)-Math.round(f*1000/c.fps);
      frames.push({clip:c,frame:f,duration,name:name+'_'+String(f+1).padStart(3,'0'),index:k++});
    }
  }
  return {frames,tags};
}
const aseString=v=>{const bytes=utf(v);return joinBytes(u16(bytes.length),bytes)};
const chunk=(id,...arr)=>joinBytes(u32(6+byteCount(arr)),u16(id),...arr);
function aseExport(project,{frames,tags}){
  const size=project.size,parts=project.parts.filter(p=>p.asset&&!p.hidden&&p.opacity>0);
  const order=new Map(parts.map((p,i)=>[p.id,i]));
  const header=joinBytes(u16(0xa5e0),u16(frames.length),u16(size),u16(size),u16(32),u32(1),
    u16(frames[0].duration),zeros(12),u16(256),b8(1,1),zeros(4),u16(16),u16(16),zeros(84));
  const groups=parts.map(p=>chunk(0x2004,u16(3),zeros(10),b8(255),zeros(3),aseString(p.name)));
  const tagData=tags.map(t=>joinBytes(u16(t.from),u16(t.to),b8(0),u16(0),zeros(6),b8(93,214,183,0),aseString(t.name)));
  groups.push(chunk(0x2018,u16(tags.length),zeros(8),...tagData));
  const blocks=[];
  let total=128;
  for(const f of frames){
    const layers=renderPlan(project,f.clip,f.frame).layers;
    const chunks=f.index===0?[...groups]:[];
    for(let i=0;i<layers.length;i++){
      const layer=layers[i],idx=order.get(layer.p.id),box=layer.box;
      const x=Math.max(0,box[0]),y=Math.max(0,box[1]),w=Math.min(size,box[2])-x,h=Math.min(size,box[3])-y;
      if(w<=0||h<=0)continue;
      const rgba=new Uint32Array(w*h);
      rasterLayer(layer,size,rgba,x,y,w);
      if(!rgba.some(n=>n>>>24))continue;
      chunks.push(chunk(0x2005,u16(idx),u16(x),u16(y),b8(255),u16(0),u16(i-idx),zeros(5),u16(w),u16(h),new Uint8Array(rgba.buffer)));
    }
    const n=16+byteCount(chunks);
    total+=n;checkOk(total<=300000000,'Tệp Aseprite vượt 300 MB. Hãy giảm kích cỡ hoặc xuất riêng động tác.');
    blocks.push(joinBytes(u32(n),u16(0xf1fa),u16(chunks.length),u16(f.duration),u16(0),u32(chunks.length),...chunks));
  }
  return new Blob([u32(total),header,...blocks],{type:'application/octet-stream'});
}
// GIF89a. Keep exact sprite colors when there are <=255 opaque colors.
// Clear the LZW dictionary at 4096 codes and propagate bit-width changes on decoder boundaries.
function gifCodes(data){
  let bit=0,bits=0,width=9,next=258,symbol=data[0],dict=new Map();
  const bytes=[];
  function put(code){
    bits|=code<<bit;bit+=width;
    while(bit>=8){bytes.push(bits&255);bits>>>=8;bit-=8}
  }
  put(256);
  for(let i=1;i<data.length;i++){
    const v=data[i],key=(symbol<<8)|v;
    if(dict.has(key)){symbol=dict.get(key);continue}
    put(symbol);
    if(next<4096){
      dict.set(key,next++);
      if(next>(1<<width)&&width<12)width++;
    }else{
      put(256);dict.clear();width=9;next=258;
    }
    symbol=v;
  }
  put(symbol);if(next===(1<<width)&&width<12)width++;
  put(257);if(bit)bytes.push(bits&255);
  const chunks=[];
  for(let i=0;i<bytes.length;i+=255)chunks.push(b8(Math.min(255,bytes.length-i),...bytes.slice(i,i+255)));
  chunks.push(b8(0));return joinBytes(...chunks);
}
function gifExport(project,{frames},zoom){
  const s=project.size,n=s*zoom;
  checkOk(n*n*frames.length<=60000000,'GIF quá lớn. Giảm độ phóng hoặc số khung.');
  const palette=zeros(768),numbers=new Map();
  const images=frames.map(f=>renderImage(renderPlan(project,f.clip,f.frame)));
  let reduced=false;
  outer:for(const im of images){
    const pix=new Uint32Array(im.data.buffer);
    for(const v of pix)if((v>>>24)>=128){
      const key=v&0xffffff;if(numbers.has(key))continue;
      if(numbers.size===255){reduced=true;break outer}
      const index=numbers.size+1;numbers.set(key,index);
      palette.set([v&255,(v>>8)&255,(v>>16)&255],index*3);
    }
  }
  if(reduced){
    for(let r=0;r<6;r++)for(let g=0;g<7;g++)for(let b=0;b<6;b++)
      palette.set([r*51,Math.round(g*42.5),b*51],(1+r*42+g*6+b)*3);
  }
  const out=[utf('GIF89a'),u16(n),u16(n),b8(247,0,0),palette,b8(33,255,11),utf('NETSCAPE2.0'),b8(3,1,0,0,0)];
  let ms=0;
  images.forEach((image,i)=>{
    const data=new Uint8Array(n*n),pix=new Uint32Array(image.data.buffer);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const val=pix[y*s+x];if((val>>>24)<128)continue;
      const index=reduced?1+Math.round((val&255)/51)*42+Math.round(((val>>8)&255)/42.5)*6+Math.round(((val>>16)&255)/51):numbers.get(val&0xffffff);
      for(let j=0;j<zoom;j++){
        const off=(y*zoom+j)*n+x*zoom;data.fill(index,off,off+zoom);
      }
    }
    const cs=Math.max(2,Math.round((ms+frames[i].duration)/10)-Math.round(ms/10));
    ms+=frames[i].duration;
    out.push(b8(33,249,4,9),u16(cs),b8(0,0,44),zeros(4),u16(n),u16(n),b8(0,8),gifCodes(data));
  });
  return new Blob([...out,b8(59)],{type:'image/gif'});
}
async function sheetExport(project,{frames,tags},columns,name,zip){
  const cell=project.size,cols=Math.min(columns||Math.ceil(Math.sqrt(frames.length)),frames.length),rows=Math.ceil(frames.length/cols);
  checkOk(cols*rows*cell*cell<=50000000&&Math.max(cols,rows)*cell<=16384,'Tấm ảnh quá lớn. Đổi số cột, giảm độ phân giải hoặc số khung.');
  const sheet=newCanvas(cols*cell,rows*cell),ctx=sheet.getContext('2d');
  const json={frames:[],meta:{app:'Khop 2D',image:name+'.png',format:'RGBA8888',size:{w:sheet.width,h:sheet.height},scale:'1',frameTags:tags},
    khop:{unit:'px',origin:'top-left of frame',joints:{handR:[],handL:[],head:[],hips:[],ankleR:[],ankleL:[]}}};
  if(extensions(project).length){
    json.khop.bones=extensions(project).map(({id,parent,name})=>({id,name,parent,from:boneStart(id),to:boneEnd(id)}));
    for(const b of json.khop.bones){
      json.khop.joints[b.from]=[];json.khop.joints[b.to]=[];
    }
  }
  if(isBeast(project))json.khop.skeleton='quadruped';
  if(frames.some(f=>f.clip.ik)){
    for(const side of sides)for(const key of (isBeast(project)?['hip','knee','toe','shoulder','elbow','tip']:['hip','knee','toe']))json.khop.joints[key+side]=[];
  }
  for(const f of frames){
    const plan=renderPlan(project,f.clip,f.frame);
    const x=(f.index%cols)*cell,y=Math.floor(f.index/cols)*cell;
    ctx.putImageData(renderImage(plan),x,y);
    json.frames.push({filename:f.name+'.png',frame:{x,y,w:cell,h:cell},rotated:false,trimmed:false,
      spriteSourceSize:{x:0,y:0,w:cell,h:cell},sourceSize:{w:cell,h:cell},duration:f.duration});
    for(const key of Object.keys(json.khop.joints)){
      const pt=plan.joints[key];json.khop.joints[key].push([fmt(pt[0]),fmt(pt[1])]);
    }
  }
  const png=await canvasBlob(sheet);
  if(!zip)return png;
  return archive([[name+'.png',new Uint8Array(await png.arrayBuffer())],[name+'.json',utf(JSON.stringify(json,null,2))]]);
}
async function partsExport(project){
  const list=[],manifest=structuredClone(project.parts),used=new Set();
  const include=async(record,name)=>{
    if(!record.asset)return;
    checkOk(!used.has(name),'Hai ảnh có cùng tên khi đóng gói.');
    used.add(name);const blob=await canvasBlob(ART.get(record.asset).canvas);
    list.push([name,new Uint8Array(await blob.arrayBuffer())]);record.asset=name;
  };
  for(const p of manifest){
    await include(p,p.id+'.png');
    for(const [face,image] of Object.entries(p.views||{}))await include(image,p.id+'--'+face+'.png');
  }
  const body=hasStudioData(project)?{format:'KhopParts',version:2,parts:manifest,rig:project.rig,springs:project.springs}:manifest;
  list.push(['parts.json',utf(JSON.stringify(body,null,2))]);return archive(list);
}
