// Read only the hierarchy and animation tracks. No models, URLs or textures are loaded.
const validNumber=(n,a=-1e8,b=1e8)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
function checkOk(test,why='Dữ liệu chuyển động bị thiếu hoặc không hợp lệ.'){
  if(!test)throw new Error(why);
}
function plainLabel(value,fallback='Chưa đặt tên'){
  return String(value||fallback).replace(/[\u0000-\u001f<>]+/g,'').trim().slice(0,96)||fallback;
}
const ident4=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function m4(a,b){
  const o=Array(16);
  for(let i=0;i<16;i+=4)for(let j=0;j<4;j++)
    o[i+j]=a[j]*b[i]+a[4+j]*b[i+1]+a[8+j]*b[i+2]+a[12+j]*b[i+3];
  return o;
}
function trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){
  const [x,y,z,w]=unit(q,[0,0,0,1]);
  const [a,b,c]=s;
  return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,
    2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,
    2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,...t,1];
}
function quatMix(a,b,t){
  let d=dot(a,b);
  if(d<0){d=-d;b=mul(b,-1)}
  if(d>.9995)return unit(lerp3(a,b,t),a);
  const ang=Math.acos(clamp(d,-1,1)),s=Math.sin(ang);
  return a.map((v,i)=>(Math.sin((1-t)*ang)*v+Math.sin(t*ang)*b[i])/s);
}
function hierarchy(nodes) {
  checkOk(nodes?.length>0&&nodes.length<=16000,'Không tìm thấy khung xương phù hợp.');
  const parents=nodes.map(()=>-1);
  nodes.forEach((node,i)=>(node.children||[]).forEach(j=>{
    checkOk(Number.isInteger(j)&&parents[j]===-1,'Cấu trúc xương có liên kết lỗi.');parents[j]=i;
  }));
  const order=nodes.map((v,i)=>i).filter(i=>parents[i]===-1);
  for(let i=0;i<order.length;i++)order.push(...(nodes[order[i]].children||[]));
  checkOk(order.length===nodes.length,'Cấu trúc xương chứa vòng lặp.');
  return {nodes,parents,order,names:nodes.map((n,i)=>plainLabel(n.name,'Node '+i))};
}
function world(h,local){
  const mats=[],coords=[];
  for(const i of h.order){
    const m=local(i),parent=h.parents[i];mats[i]=parent<0?m:m4(mats[parent],m);
    coords[i]=mats[i].slice(12,15);
    checkOk(coords[i].every(n=>validNumber(n)),'Tọa độ khớp nằm ngoài phạm vi xử lý.');
  }
  return coords;
}
const bytesToText=bytes=>new TextDecoder().decode(bytes).replace(/\0+$/,'').trim();
function decode64(uri){
  const raw=atob(uri.slice(uri.indexOf(',')+1));
  const out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
function parseGLB(buf){
  const dv=new DataView(buf);
  checkOk(dv.byteLength>=20&&dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2,'Cần GLB phiên bản 2.');
  checkOk(dv.getUint32(8,true)<=dv.byteLength,'Tệp GLB bị cắt ngắn.');
  let json,bin;
  for(let off=12;off+8<=dv.byteLength;){
    const n=dv.getUint32(off,true),typ=dv.getUint32(off+4,true);off+=8;
    checkOk(off+n<=dv.byteLength);
    const chunk=new Uint8Array(buf,off,n);
    if(typ===0x4e4f534a)json=JSON.parse(bytesToText(chunk));
    if(typ===0x004e4942)bin=chunk;
    off+=n;
  }
  return {json,bin};
}
async function readGLTF(file,files){
  const buf=await file.arrayBuffer(),{json:g,bin}=file.name.toLowerCase().endsWith('.glb')?parseGLB(buf):{json:JSON.parse(bytesToText(buf))};
  checkOk(g?.asset?.version?.startsWith('2.'),'Cần tệp glTF 2.0.');
  checkOk(g.animations?.length,'Tệp có hình hoặc xương nhưng không có động tác. Chọn GLB có Animation.');
  const data=[];
  for(const [i,b] of (g.buffers||[]).entries()){
    if(!b.uri&&i===0)data.push(bin);
    else if(/^data:.*;base64,/.test(b.uri))data.push(decode64(b.uri));
    else{
      const name=decodeURIComponent(String(b.uri).split('/').pop());
      const f=files.find(v=>v.name===name);
      checkOk(f,'Chọn đồng thời tệp .gltf và tệp dữ liệu '+plainLabel(name)+'.');
      data.push(new Uint8Array(await f.arrayBuffer()));
    }
    checkOk(data.at(-1)&&data.at(-1).length>=b.byteLength);
  }
  return gltfTracks(g,data);
}
function gltfTracks(g,data){
  const h=hierarchy(g.nodes),cache=new Map();
  const types={5120:['getInt8',1,127],5121:['getUint8',1,255],5122:['getInt16',2,32767],5123:['getUint16',2,65535],5125:['getUint32',4,4294967295],5126:['getFloat32',4,1]};
  let total=0;
  function unpack(index,offset,count,n,component,normalized){
    const v=g.bufferViews[index],buff=data[v.buffer],[read,sz,max]=types[component],stride=v.byteStride||n*sz;
    checkOk(buff&&stride>=sz*n&&offset>=0&&offset+(count-1)*stride+n*sz<=v.byteLength);
    const dv=new DataView(buff.buffer,buff.byteOffset+(v.byteOffset||0),v.byteLength);
    const a=new Float64Array(n*count);
    for(let i=0;i<count;i++)for(let j=0;j<n;j++){
      const x=dv[read](offset+i*stride+j*sz,true);
      checkOk(Number.isFinite(x));
      a[i*n+j]=normalized?Math.max(-1,x/max):x;
    }
    return a;
  }
  function accessor(i) {
    if(cache.has(i))return cache.get(i);
    const a=g.accessors[i],n=({SCALAR:1,VEC3:3,VEC4:4})[a.type];
    checkOk(n&&types[a.componentType]&&Number.isInteger(a.count)&&a.count>0);
    total+=a.count*n;checkOk(total<26000000,'Quá nhiều khóa chuyển động trong tệp.');
    let arr=a.bufferView==null?new Float64Array(a.count*n):unpack(a.bufferView,a.byteOffset||0,a.count,n,a.componentType,a.normalized);
    if(a.sparse){
      const {indices:q,values:v,count}=a.sparse;checkOk(count<=a.count);
      const ix=unpack(q.bufferView,q.byteOffset||0,count,1,q.componentType,false);
      const values=unpack(v.bufferView,v.byteOffset||0,count,n,a.componentType,a.normalized);
      ix.forEach((idx,j)=>arr.set(values.subarray(j*n,j*n+n),idx*n));
    }
    cache.set(i,arr);return arr;
  }
  const base=(node)=>node.matrix||trs(node.translation,node.rotation,node.scale);
  const rest=world(h,i=>base(h.nodes[i]));
  const animations=[];
  for(const a of g.animations){
    const curves=new Map();let start=Infinity,end=-Infinity;
    for(const ch of a.channels) {
      const {node,path}=ch.target;
      if(node==null||!['translation','rotation','scale'].includes(path))continue;
      checkOk(h.nodes[node]);
      const s=a.samplers[ch.sampler],times=accessor(s.input),values=accessor(s.output),size=path==='rotation'?4:3;
      const type=s.interpolation||'LINEAR',cubic=type==='CUBICSPLINE',width=size*(cubic?3:1);
      checkOk(values.length===times.length*width&&['LINEAR','STEP','CUBICSPLINE'].includes(type));
      start=Math.min(start,times[0]);end=Math.max(end,times.at(-1));
      const track=curves.get(node)||{};
      track[path]=time=>{
        let lo=0,hi=times.length;
        while(lo+1<hi){const m=(lo+hi)>>1;if(times[m]<=time)lo=m;else hi=m}
        const next=Math.min(lo+1,times.length-1),dt=times[next]-times[lo],t=dt>0?clamp((time-times[lo])/dt,0,1):0;
        const from=lo*width+(cubic?size:0),to=next*width+(cubic?size:0);
        const v=Array.from(values.subarray(from,from+size));
        if(type==='STEP'||t===0)return v;
        if(cubic){
          const t2=t*t,t3=t2*t;
          const out=v.map((x,j)=>(2*t3-3*t2+1)*x+(t3-2*t2+t)*dt*values[from+size+j]+
            (3*t2-2*t3)*values[to+j]+(t3-t2)*dt*values[to-size+j]);
          return path==='rotation'?unit(out,v):out;
        }
        const v2=Array.from(values.subarray(to,to+size));
        return path==='rotation'?quatMix(v,v2,t):lerp3(v,v2,t);
      };
      curves.set(node,track);
    }
    if(!curves.size)continue;
    animations.push({name:plainLabel(a.name,'Động tác '+(animations.length+1)),duration:Math.max(end-start,.01),
      at:u=>world(h,i=>{
        const node=h.nodes[i],track=curves.get(i);
        if(!track)return base(node);
        const t=mix(start,end,u);
        return trs(track.translation?.(t)||node.translation,track.rotation?.(t)||node.rotation,track.scale?.(t)||node.scale);
      })});
  }
  checkOk(animations.length,'Tệp không chứa chuyển động xương.');
  return {h,rest,animations};
}
function parseBVH(text,name='BVH'){
  const split=text.split(/^\s*MOTION\s*$/im);
  checkOk(split.length===2,'BVH cần đủ phần HIERARCHY và MOTION.');
  const tokens=split[0].trim().match(/[^\s{}]+|[{}]/g)||[];
  let pos=0,channels=0;const nodes=[];
  function take(expected){
    const v=tokens[pos++];checkOk(v!==undefined&&(!expected||v.toLowerCase()===expected.toLowerCase()),'Thiếu '+(expected||'dữ liệu')+' trong BVH.');
    return v;
  }
  function parseJoint(tag,depth){
    checkOk(depth<160&&nodes.length<4096,'Cấu trúc xương BVH quá lớn.');
    let joint=take();while(tokens[pos]!== '{')joint+=' '+take();
    const node={name:tag==='end'?'End '+nodes.length:joint,children:[],offset:[0,0,0],channels:[]};
    const index=nodes.push(node)-1;
    take('{');
    while(true){
      const key=take().toLowerCase();
      if(key==='}')break;
      if(key==='offset')node.offset=[+take(),+take(),+take()];
      else if(key==='channels'){
        const n=+take();checkOk(n>=0&&n<=9);
        for(let j=0;j<n;j++){
          const chan=take().toLowerCase(),axis='xyz'.indexOf(chan[0]);
          checkOk(axis!==-1&&/^[xyz](rotation|position)$/.test(chan));
          node.channels.push({axis,move:chan.endsWith('position'),index:channels++});
        }
      } else if(key==='joint'||key==='end')node.children.push(parseJoint(key,depth+1));
      else throw new Error('Không đọc được khớp '+plainLabel(joint)+'.');
    }
    return index;
  }
  take('HIERARCHY');take('ROOT');parseJoint('root',0);
  const header=split[1].match(/^\s*Frames\s*:\s*(\d+)\s+Frame\s+Time\s*:\s*([\d.e+-]+)\s+/i);
  checkOk(header,'Không tìm thấy số khung của BVH.');
  const n=Number(header[1]),dt=Number(header[2]);checkOk(n>=1&&validNumber(dt,1e-6,100)&&channels*n<=12000000);
  const values=Float64Array.from(split[1].slice(header[0].length).trim().split(/\s+/),Number);
  checkOk(values.length===channels*n&&values.every(Number.isFinite),'Số kênh trong tệp BVH không khớp.');
  const h=hierarchy(nodes),rest=world(h,i=>trs(nodes[i].offset));
  const at=u=>{
    const x=clamp(u,0,1)*(n-1),i=Math.floor(x),j=Math.min(n-1,i+1),a=x-i;
    return world(h,k=>{
      const node=nodes[k],v=[...node.offset];let m=ident4();
      for(const ch of node.channels){
        const lo=values[i*channels+ch.index],hi=values[j*channels+ch.index];
        if(ch.move)v[ch.axis]+=mix(lo,hi,a);
        else{
          const angle=(lo+a*(mod(hi-lo+180,360)-180))*DEG/2,q=[0,0,0,Math.cos(angle)];
          q[ch.axis]=Math.sin(angle);m=m4(m,trs([0,0,0],q));
        }
      }
      m[12]=v[0];m[13]=v[1];m[14]=v[2];return m;
    });
  };
  return {h,rest,animations:[{name:plainLabel(name),duration:dt*n,at}]};
}
