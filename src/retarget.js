const TARGET={hips:'Hông',chest:'Ngực',neck:'Cổ',head:'Đầu'};
for(const s of sides) for(const [id,name] of Object.entries({shoulder:'Vai',elbow:'Khuỷu',hand:'Cổ tay',hip:'Gốc đùi',knee:'Gối',ankle:'Mắt cá',toe:'Mũi chân'}))
  TARGET[id+s]=name+' '+labelSide(s);
const cleanBone=name=>name.toLowerCase().replace(/.*[:|]/,'').replace(/mixamorig\d*|bip0*\d*|def[-._]|armature|[^a-z0-9]/g,'');
function identify(h){
  const candidates=h.names.map(cleanBone);
  function match(choices) {
    for(const q of choices) {
      const i=candidates.indexOf(q);
      if(i>=0)return i;
    }
    for(const q of choices)if(q.length>=4) {
      const i=candidates.findIndex(n=>n.endsWith(q)&&!n.includes('twist')&&!n.includes('end'));
      if(i>=0)return i;
    }
    return -1;
  }
  const m={
    hips:match(['hips','pelvis','hip','roothips','waist','root']),
    chest:match(['upperchest','chest','spine2','spine02','spine003','spine3','spine1','spine','torso']),
    neck:match(['neck','neck1','neck01','neck001','neckbase','spine004']),head:match(['head','head01','head1','skull','spine006'])
  };
  for(const s of sides){
    const f=s==='R'?'right':'left',l=s.toLowerCase();
    function find(...names){return match(names.flatMap(n=>[f+n,l+n,n+l,n+f,n+'01'+l,n+'001'+l]))}
    m['shoulder'+s]=find('upperarm','arm','uparm','shoulder','clavicle');
    m['elbow'+s]=find('forearm','lowerarm','elbow','loarm');
    m['hand'+s]=find('hand','wrist','palm');
    m['hip'+s]=find('upleg','thigh','upperleg','hip','femur');
    m['knee'+s]=find('leg','lowerleg','calf','knee','shin','tibia');
    m['ankle'+s]=find('foot','ankle');
    m['toe'+s]=find('toebase','toes','toe','ball','toes01');
    for(const [distal,mid,proximal] of [['hand','elbow','shoulder'],['ankle','knee','hip']]){
      if(m[distal+s]>=0&&m[mid+s]<0)m[mid+s]=h.parents[m[distal+s]];
      if(m[mid+s]>=0&&m[proximal+s]<0)m[proximal+s]=h.parents[m[mid+s]];
    }
  }
  return m;
}
const REQUIRED=['hips','head',...sides.flatMap(s=>['shoulder','elbow','hand','hip','knee','ankle'].map(n=>n+s))];
const missingJoints=map=>REQUIRED.filter(k=>!Number.isInteger(map[k])||map[k]<0);
function motionAdapter(source,map,axis='auto'){
  const miss=missingJoints(map);
  checkOk(!miss.length,'Còn thiếu khớp '+miss.map(k=>TARGET[k]).join(', ')+'.');
  checkOk(new Set(REQUIRED.map(k=>map[k])).size===REQUIRED.length,'Có hai khớp chính đang dùng chung một xương nguồn.');
  const joint=(xs,k)=>xs[map[k]];
  const rest=source.rest;
  const dist=(a,b)=>len(sub(joint(rest,a),joint(rest,b)));
  const leg=s=>dist('hip'+s,'knee'+s)+dist('knee'+s,'ankle'+s);
  const baseLen=(leg('L')+leg('R'))*.5;
  checkOk(baseLen>1e-6,'Xương chân dài bằng 0. Hãy kiểm tra các khớp được ghép.');
  const up=axis==='z'?[0,0,1]:axis==='y'?[0,1,0]:unit(sub(joint(rest,'head'),joint(rest,'hips')));
  let across=unit(sub(joint(rest,'hipL'),joint(rest,'hipR')),[1,0,0]);
  if(Math.abs(dot(across,up))>.92)across=unit(sub(joint(rest,'shoulderL'),joint(rest,'shoulderR')),[1,0,0]);
  const fwd=unit(cross(across,up),[0,0,1]);
  const left=unit(cross(up,fwd),[1,0,0]);
  const scale=25/baseLen;
  const basis=v=>[dot(v,left),dot(v,up),dot(v,fwd)];
  const origin=joint(rest,'hips');
  const height=Math.max(...sides.map(s=>dot(sub(origin,joint(rest,'ankle'+s)),up)))*scale+3;
  function read(raw){
    const get=k=>joint(raw,k),vec=(a,b,dir)=>unit(basis(sub(get(b),get(a))),dir);
    const hips=add([0,height,0],mul(basis(sub(get('hips'),origin)),scale));
    const p={hips};
    const aim=map.neck>=0?'neck':map.chest>=0?'chest':'head';
    const spine=vec('hips',aim,[0,1,0]);
    p.neck=add(p.hips,mul(spine,17));
    p.chest=add(p.hips,mul(map.chest>=0?vec('hips','chest',spine):spine,12));
    const head=map.neck>=0?vec('neck','head',spine):spine;
    p.head=add(p.neck,mul(head,7.5));p.top=add(p.neck,mul(head,17));
    const armAcross=vec('shoulderR','shoulderL',[1,0,0]),legAcross=vec('hipR','hipL',[1,0,0]);
    for(const s of sides){
      const sign=s==='R'?-1:1;
      p['shoulder'+s]=add(add(p.neck,mul(spine,-3)),mul(armAcross,7*sign));
      p['hip'+s]=add(p.hips,mul(legAcross,3.9*sign));
      for(const [a,b,d] of [['shoulder','elbow',10],['elbow','hand',10],['hip','knee',13],['knee','ankle',12]]){
        p[b+s]=add(p[a+s],mul(vec(a+s,b+s,[0,-1,0]),d));
      }
      p['tip'+s]=add(p['hand'+s],mul(vec('elbow'+s,'hand'+s,[0,-1,0]),4));
      let dir=map['toe'+s]>=0?vec('ankle'+s,'toe'+s,[0,0,1]):unit(cross(legAcross,spine),[0,0,1]);
      p['toe'+s]=add(p['ankle'+s],mul(dir,6));
    }
    return p;
  }
  return read;
}
function importClip(source,animIndex,map,axis='auto',fps=12){
  const a=source.animations[animIndex],read=motionAdapter(source,map,axis);
  checkOk(a&&validNumber(a.duration,0,86400));
  const count=clamp(Math.ceil(a.duration*40)+1,3,800);
  const poses=[];
  for(let i=0;i<count;i++)poses.push(read(a.at(i/(count-1))));
  // Shift all frames together, never pin both feet during a jump.
  const floor=Math.min(...poses.map(p=>Math.min(p.ankleL[1],p.ankleR[1])));
  const origin=poses[0].hips;
  const samples=poses.map(p=>JOINTS.flatMap(k=>{
    const v=sub(p[k],[origin[0],floor-3,origin[2]]);
    return v.map(n=>Math.round(n*1000)/1000);
  }));
  return {id:uid(),kind:'import',name:a.name,frames:clamp(Math.round(a.duration*fps),2,240),fps,start:0,end:1,
    stationary:true,cyclic:false,samples,sourceName:source.label||'Tệp cục bộ'};
}
async function parseMotionFiles(files){
  const f=files.find(file=>/\.(glb|gltf|bvh)$/i.test(file.name));
  checkOk(f,'Hãy chọn tệp GLB, glTF hoặc BVH có hoạt ảnh xương.');
  checkOk(files.reduce((s,v)=>s+v.size,0)<180*1024*1024,'Bộ tệp quá lớn. Hãy xuất riêng bộ xương và chuyển động dưới 180 MB.');
  const source=/\.bvh$/i.test(f.name)?parseBVH(await f.text(),f.name.replace(/\.[^.]+$/,'')):await readGLTF(f,files);
  source.label=f.name;source.map=identify(source.h);
  return source;
}
