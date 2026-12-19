import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

const source=['motion','tracks','rig','quadruped','contacts','springs','art','skins','variants','render','import','project']
  .map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const api=new Function(source+'\nreturn {newProject,poseAt,capturePose,validateRig,validateProject,validateTracks,validateSprings,validateContacts,dropExtension,orderBones,descendants,rotateBetween,sub,len,unit,viewName,viewRecord,imagesOf,setPartImage,legChains,putContact,newContact,contactErrors,springDefaults,ART,pixelArt,trackViewOf,resizeTracks,reverseCorrections};')();
const {poseAt,len,sub,unit}=api;
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const same=(a,b,eps)=>close(len(sub(a,b)),0,eps);
const size=(p,a,b)=>len(sub(p[a],p[b]));
const tests=[
  ['front',0],['side',45],['side',-45],['side',134.99],['back',135],['back',180],
  ['back',-180],['back',-167],['back',540],['front',-359],['front',720]];
const part={asset:'front',views:{side:{asset:'side'},back:{asset:'back'}}};
for(const [key,yaw] of tests){
  for(const local of [0,-18,74]){
    assert.equal(api.viewName(part,{yaw:yaw-local},{yaw:local}),key);
    assert.equal(api.viewRecord(part,{yaw:yaw-local},{yaw:local}).asset,key);
  }
}
api.setPartImage(part,'side',{asset:null});
assert.equal(api.viewName(part,{yaw:89},{}),'front');
assert.equal(api.viewName(part,{yaw:-90},{}),'back');
api.setPartImage(part,'side',{asset:'two',ax:5,ay:1,bx:7,by:3});
api.setPartImage(part,'back',{asset:null});
assert.equal(api.viewName(part,{yaw:-180},{}),'side');
assert.equal(api.imagesOf(part).length,2);
assert.equal(part.asset,'front');
api.setPartImage(part,'front',{asset:null});
assert.equal(part.views,undefined);
assert.equal(api.viewName(part,{yaw:170},{}),'front');
same(api.rotateBetween([0,1,0],[0,1,0],[0,-1,0]),[0,-1,0]);

// Register the dimensions only. Pixel coverage and export are tested by rigs.py.
for(const [id,[,,,,rows]] of Object.entries(api.pixelArt)){
  const w=Math.max(...rows.map(row=>row.length)),h=rows.length;
  for(const theme of ['ember','tide','fox'])api.ART.set(theme+'/'+id,{w,h,box:[0,0,w,h]});
}
const human=api.newProject(),run=human.clips.find(c=>c.kind==='run');
const raw=poseAt(run,0,human);
const hair={id:'bone-hair',name:'Hair',parent:'head',at:.9,reference:unit(sub(raw.top,raw.neck)),vector:[0,-9,-7],offset:[0,0,-3]};
const tip={id:'bone-tip',name:'End',parent:hair.id,at:1,reference:unit(hair.vector),vector:[0,-3,-4],offset:[0,0,0]};
human.rig={type:'human',bones:api.orderBones([tip,hair])};
api.validateRig(human.rig);
assert.deepEqual([...api.descendants(human.rig.bones,hair.id)],[hair.id,tip.id]);
assert.throws(()=>api.validateRig({type:'human',bones:[tip,hair]}));
assert.throws(()=>api.orderBones([{...hair,parent:tip.id},tip]));
assert.throws(()=>api.dropExtension(human,hair.id));
const base=poseAt(run,4,human);
run.trackView=api.trackViewOf(human,run);
run.tracks={[hair.id]:[{frame:4,v:[61,12,-8],curve:'smooth'}]};
api.validateTracks(run,human);
const rotated=poseAt(run,4,human);
assert.ok(len(sub(rotated['bone-hair_end'],base['bone-hair_end']))>3);
same(rotated['bone-hair_end'],rotated['bone-tip_base']);
same(rotated['bone-hair_base'],base['bone-hair_base']);
const frozen={...api.capturePose(human,run,4),kind:'pose',frames:18,fps:12,start:0,end:1,fixedShape:human.shape};
api.validateTracks(frozen,human);
const still=poseAt(frozen,0,human);
for(const key of Object.keys(rotated))same(rotated[key],still[key]);
const rev=structuredClone(run);
api.reverseCorrections(rev);
for(let f=0;f<run.frames;f++)same(poseAt(run,f,human)['bone-tip_end'],poseAt({...rev,reverse:true},run.frames-1-f,human)['bone-tip_end']);
const resized=api.resizeTracks(run.tracks,run.frames,23);
assert.equal(resized[hair.id][0].frame,8);
const cfg=api.springDefaults();
human.springs={scarf:{...cfg},[hair.id]:{...cfg},[tip.id]:{...cfg}};
api.validateSprings(human);
assert.throws(()=>api.validateSprings({...human,springs:{head:cfg}}));
assert.throws(()=>api.validateSprings({...human,springs:{scarf:{...cfg,wind:-1}}}));
let largest=0;
for(let f=0;f<run.frames;f++){
  const p=poseAt(run,f,human),q=poseAt(run,f,{...human,springs:null});
  same(p['bone-hair_end'],p['bone-tip_base']);
  close(size(p,'bone-hair_end','bone-hair_base'),len(hair.vector));
  close(size(p,'bone-tip_end','bone-tip_base'),5);
  close(size(p,'neck','tail'),size(q,'neck','tail'));
  for(const k of ['ankleL','ankleR','toeL','toeR'])same(p[k],q[k]);
  largest=Math.max(largest,len(sub(p['bone-tip_end'],q['bone-tip_end'])));
}
assert.ok(largest>1);
const results=Array.from({length:run.frames},(_,f)=>poseAt(run,f,human));
const copy=structuredClone(human);
for(let f=run.frames-1;f>=0;f--)assert.deepEqual(poseAt(copy.clips.find(c=>c.kind==='run'),f,copy),results[f]);
human.springs[hair.id].damping=5;
assert.notDeepEqual(poseAt(run,5,human)['bone-tip_end'],results[5]['bone-tip_end']);
human.springs[hair.id].loop=false;
same(poseAt(run,0,human)['bone-hair_end'],poseAt(run,0,{...human,springs:null})['bone-hair_end']);
for(const fps of [1,12,60])for(const speed of [0,100]){
  const zero={...human,springs:{[hair.id]:{speed,wind:0,damping:0,loop:true}}};
  same(poseAt({...frozen,fps},6,zero)['bone-hair_end'],still['bone-hair_end']);
}
api.dropExtension(human,tip.id);
api.dropExtension(human,hair.id);
assert.deepEqual(run.tracks,{});
assert.deepEqual(Object.keys(human.springs),['scarf']);

const fox=api.newProject('fox');
api.validateProject({format:'Khop2D',version:4,project:fox,assets:{}});
const legs=Object.entries(api.legChains(fox));
assert.equal(legs.length,4);
let frames=0,residual=0;
for(const c of fox.clips){
  const first=poseAt(c,0,fox),locked={...c,ik:{}};
  for(const [id] of legs)api.putContact(locked.ik,id,api.newContact(first,id,0,c.frames-1,fox));
  api.validateContacts(locked,fox);
  for(let f=0;f<c.frames;f++){
    const p=poseAt(c,f,fox),q=poseAt(locked,f,fox);
    const errors=Object.values(api.contactErrors(q,locked,f,fox));
    assert.equal(errors.length,4);
    residual=Math.max(residual,...errors);
    for(const [id,[a,b,d,e]] of legs){
      close(size(p,a,b),id.startsWith('palm')?10:10.5);
      close(size(p,b,d),10);
      close(size(q,a,b),size(p,a,b));close(size(q,b,d),size(p,b,d));
      same(q[d],first[d],.002);same(q[e],first[e],.002);
    }
    same(q.tail,q['bone-plume_base']);close(size(q,'bone-plume_base','bone-plume_end'),10);
    frames++;
  }
}
console.log('PASS direction thresholds, nested bones, captured poses, track edits, deterministic springs and constrained lengths.');
console.log('PASS',frames,'poses with all four paws pinned. Maximum error',residual.toFixed(8),'px. Secondary motion range',largest.toFixed(2),'px.');
