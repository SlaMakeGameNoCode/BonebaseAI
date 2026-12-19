import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const script=['motion','tracks','rig','quadruped','contacts','springs','import','retarget'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const api=new Function('uid',script+'\nreturn {poseAt,clipDefaults,basePoseAt,readTrack,putTrackKey,reverseCorrections,newContact,validateContacts,contactErrors,putContact,contactAt,remapContacts,detectStance,parseMotionFiles,importClip,sub,len};')(()=>crypto.randomUUID());
const {poseAt,basePoseAt,newContact,putContact,contactAt,contactErrors,reverseCorrections,remapContacts,validateContacts,len,sub}=api;
const close=(v,w,tol=1e-6)=>assert.ok(Math.abs(v-w)<tol,v+' vs '+w);
const equal3=(v,w,tol)=>close(len(sub(v,w)),0,tol);
const p={shape:{legs:1,arms:1,shoulders:1,torso:1}};
const sample=readFileSync(new URL('../samples/Run.glb',import.meta.url));
const src=await api.parseMotionFiles([{name:'Run.glb',size:sample.length,arrayBuffer:async()=>sample.buffer.slice(sample.byteOffset,sample.byteOffset+sample.length)}]);
const imported=api.importClip(src,0,src.map,'auto',12);
imported.frames=10;imported.stationary=true;imported.cyclic=true;
const clips=api.clipDefaults();
const stand=basePoseAt(clips[0],0,p);
const fixed={kind:'pose',frames:24,fps:12,start:0,end:1,fixedPose:stand,fixedShape:p.shape,
  trackView:{yaw:55,tilt:0,flip:false},tracks:{root:[{frame:11,v:[2,6,0],curve:'smooth'}]}};
const distance=(r,a,b)=>len(sub(r[a],r[b]));
let count=0,worst=0;
for(const clip of [...clips,imported,fixed]){
  const saved=JSON.stringify(clip),first=poseAt(clip,0,p);
  const edit={...clip,ik:{}};
  for(const leg of ['footR','footL'])putContact(edit.ik,leg,newContact(first,leg,0,edit.frames-1,p));
  validateContacts(edit,p);
  for(let f=0;f<edit.frames;f++){
    const actual=poseAt(edit,f,p),raw=poseAt(clip,f,p);
    const residual=Math.max(...Object.values(contactErrors(actual,edit,f,p)));
    worst=Math.max(worst,residual);
    for(const s of ['R','L']){
      for(const [a,b] of [['hip','knee'],['knee','ankle'],['ankle','toe']])
        close(distance(raw,a+s,b+s),distance(actual,a+s,b+s));
      for(const id of ['ankle','toe'])equal3(actual[id+s],first[id+s],.002);
    }
    count++;
  }
  assert.equal(JSON.stringify(clip),saved);
}
const inPlace=api.detectStance(p,imported,'footR');
assert.ok(inPlace.length);
console.log('PASS fixed feet in',count,'poses. Worst residual',worst.toFixed(8),'reference pixels. Detected runs',inPlace.map(k=>[k.start,k.end]));
const step=structuredClone(fixed);step.ik={};
const first=newContact(stand,'footR',0,3,p),second=newContact(stand,'footR',11,15,p);
first.link=true;first.lift=5;second.point[2]+=9;
putContact(step.ik,'footR',first);putContact(step.ik,'footR',second);
const at=f=>contactAt(step.ik.footR,f);
close(at(7).point[1],first.point[1]+5);
close(at(7).point[2],first.point[2]+4.5);
assert.equal(at(16),undefined);
for(const f of [0,3,7,11,15])equal3(poseAt(step,f,p).ankleR,at(f).point);
for(const f of [16,19,23])assert.deepEqual(poseAt(step,f,p),basePoseAt(step,f,p));
const rev=structuredClone(step);reverseCorrections(rev);
for(let f=0;f<24;f++){
  const old=at(f),next=contactAt(rev.ik.footR,23-f);
  if(old)equal3(next.point,old.point);else assert.equal(next,undefined);
}
for(const n of [2,5,12,37,240]){
  const ik=remapContacts(step.ik,24,n);
  validateContacts({ik,frames:n},p);
}
const overlaps={footR:[first,second]};
putContact(overlaps,'footR',{...first,start:2,end:12});
assert.deepEqual(overlaps.footR.map(k=>[k.start,k.end]),[[0,1],[2,12],[13,15]]);
for(const bad of [{foo:[first]},{footR:[second,first]},{footL:[{...first,point:[1,2,NaN]}]},
                   {footR:[{...second,end:35}]},{footR:[first,first]}]){
  assert.throws(()=>validateContacts({ik:bad,frames:24},p));
}
const split=structuredClone(fixed);split.ik={};
for(const s of ['R','L']){
  const target=newContact(stand,'foot'+s,0,23,p);
  target.point[0]=s==='R'?-70:70;
  putContact(split.ik,'foot'+s,target);
}
const impossible=poseAt(split,0,p);
assert.ok(Math.max(...Object.values(contactErrors(impossible,split,0,p)))>20);
for(const s of ['R','L']){
  close(distance(impossible,'hip'+s,'knee'+s),13);
  close(distance(impossible,'knee'+s,'ankle'+s),12);
}
console.log('PASS linked steps, arcs, retime, reversal, overlap splitting, validation, unchanged input, unreachable targets.');
