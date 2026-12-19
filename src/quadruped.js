// A separate, authored four-legged skeleton. The shoulder and wrist chain is
// used for the front legs, with the elbows bending back and stifles forward.
const FOX_BONES={...BONES,
  chest:['Thân','hips','neck',27],head:['Đầu','neck','top',14],belt:['Hông','hips','chest',11],
  scarf:['Đuôi','hips','tail',14]};
for(const s of sides)for(const [id,name,length] of [
  ['thigh','Đùi sau',10.5],['leg','Cẳng sau',10],['foot','Bàn chân sau',5],
  ['upper','Bắp trước',10],['lower','Cẳng trước',10],['palm','Bàn chân trước',5],['weapon','Móng trước',6]
])FOX_BONES[id+s]=[name+' '+labelSide(s),...BONES[id+s].slice(1,3),length];
function foxPose(kind,t,shape){
  const p={},w=t*TAU,run=kind==='run',step=run||kind==='walk',leap=kind==='jump',bite=kind==='slash';
  const h=shape.legs,f=shape.arms,length=shape.torso*13;
  const down=bite?keys(t,[[0,0],[.32,-6],[.53,1],[.74,-3],[1,0]])[0]:0;
  const air=leap?keys(t,[[0,0],[.18,-6],[.4,12],[.55,16],[.77,3],[.87,-4],[1,0]])[0]:0;
  const stride=step?(run?1.35:.65):.33;
  const rising=step?Math.sin(2*w):Math.sin(w);
  const hipH=3+h*(16+stride*rising)+air+.35*down;
  const neckH=3+f*(17.5-stride*rising)+air+down;
  const push=bite?keys(t,[[0,0],[.28,-4],[.53,7],[.75,2],[1,0]])[0]:0;
  p.hips=[0,hipH,-length+push*.5];
  p.neck=[0,neckH,length+push];
  p.chest=lerp3(p.hips,p.neck,.83);
  p.head=add(p.neck,[0,6.6,4.2+down*.2]);
  p.top=add(p.neck,[0,13.7,2.2+Math.sin(w)*1.1-down*.56]);
  const tailPitch=.48+.14*Math.cos(w*2)+(run?-.3:0)-down*.045;
  p.tail=add(p.hips,mul(unit([.18*Math.sin(w),Math.sin(tailPitch),-Math.cos(tailPitch)]),14));
  for(const side of sides)for(const front of [false,true]){
    const s=side==='R'?-1:1,j=front?'shoulder':'hip',b=front?'elbow':'knee',end=front?'hand':'ankle',tip=front?'tip':'toe';
    const a=front?f:h,x=s*4.35*shape.shoulders,z=front?length-2:-length;
    const root=p[j+side]=[x,front?neckH-1.25*f:hipH,front?z+push:z+push*.5];
    const phase=mod(t+(s===1?.5:0)+(front?(run?.57:.5):0),1);
    let reach=front?1.6:-1.1,up=0,pitch=0;
    if(step){
      const support=run?.32:.58,stretch=run?7.7:6.2;
      if(phase<support)reach+=stretch*(1-2*phase/support);
      else{
        const u=(phase-support)/(1-support);
        reach+=stretch*(2*smooth(u)-1);
        up=(run?7.2:4.4)*Math.sin(u*Math.PI);
        pitch=(run?.8:.44)*Math.sin(u*Math.PI);
      }
    }else if(leap){
      reach+=Math.sin(t*TAU)*4*(front?1:-1);up=Math.max(0,air)*(front?.28:.16);
    }else if(bite&&front){reach+=Math.max(0,push)*1.36;up=Math.max(0,push)*.45}
    else reach+=s*(front?2:-2);
    const goal=[x,3+a*up+Math.max(0,air),z+a*reach];
    const [mid,last]=hinge(root,goal,(front?10:10.5)*a,10*a,[s*.12,0,front?-1:1]);
    p[b+side]=mid;p[end+side]=last;
    p[tip+side]=add(last,[0,-Math.sin(pitch)*5,Math.cos(pitch)*5]);
    if(front)p['blade'+side]=add(last,[s*.3,-1,6]);
  }
  return p;
}
function foxWithEdits(clip,t,frame,project){
  const p=foxPose(clip.kind,t,project.shape||DEFAULT_SHAPE);
  if(clip.tracks)applyTracks(p,clip,frame,project);
  for(const [key,v] of Object.entries(clip.edits?.[frame]||{}))if(p[key])p[key]=add(p[key],v);
  return p;
}
function foxProject(){
  const rig={type:'fox',bones:[{id:'bone-plume',name:'Chóp đuôi',parent:'scarf',at:1,offset:[0,0,0],vector:[0,6,-8],reference:unit([0,4,-13])}]};
  const project={name:'Cáo đồng',size:96,theme:'fox',rig,shape:{...DEFAULT_SHAPE},parts:foxKit(),
    springs:{'bone-plume':{speed:39,damping:57,wind:8,loop:true}},
    clips:clipDefaults().map((c,i)=>({...c,name:['Đứng','Đi bước','Chạy','Vồ','Nhảy'][i],frames:[24,20,16,18,20][i]})),
    active:'walk',camera:{yaw:75,tilt:0,scale:1,x:0,y:0,flip:false}};
  project.camera=fitAll(project,project.clips);return project;
}
function foxKit(){
  const parts=[];
  function part(bone,id,opts={},name=''){
    const p=makePart(bone,bone,'fox/'+id,name||FOX_BONES[bone]?.[0]||'Chóp đuôi',pixelArt[id],opts);
    parts.push(p);return p;
  }
  const head=part('head','foxFace',{mode:'rigid',z:18});
  head.views={side:stockView('fox/foxProfile'),back:stockView('fox/foxBack')};
  const chest=part('chest','foxBib',{mode:'span'});
  chest.views={side:stockView('fox/foxBody'),back:stockView('fox/foxHaunch')};
  part('scarf','foxTail',{mode:'span'});
  part('bone-plume','plume',{mode:'rigid'});
  for(const s of sides)for(const [slot,name] of [['upper','foreleg'],['lower','shin'],['palm','paw'],['thigh','haunch'],['leg','shin'],['foot','paw']]){
    const paw=slot==='palm'||slot==='foot',p=part(slot+s,name,{mode:paw?'rigid':'span'});
    if(paw){
      p.scale=.95;
      p.views={side:imageRecord(p),back:stockView('fox/pawBack')};
      Object.assign(p,stockView('fox/pawFace'));
    }
  }
  return parts;
}
