import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url));
const source=['motion','import','retarget'].map(f=>readFileSync(join(root,'src',f+'.js'),'utf8')).join('\n');
const loader=new Function('uid',source+'\nreturn {parseMotionFiles,motionAdapter,importClip,poseAt,clipDefaults,missingJoints,quatMix,projectPose,REQUIRED,JOINTS};');
const rig=loader(()=>crypto.randomUUID());
function diskItem(path){
  const p=resolve(root,path),buf=readFileSync(p);
  return {name:p.split(/[\\/]/).pop(),size:buf.byteLength,text:async()=>buf.toString(),arrayBuffer:async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)};
}
function inspect(p) {
  for(const joint of rig.JOINTS)assert.ok(p[joint]&&p[joint].length===3&&p[joint].every(Number.isFinite),joint);
  for(const side of ['L','R']){
    for(const [x,y,d] of [['hip','knee',13],['knee','ankle',12],['shoulder','elbow',10],['elbow','hand',10]]){
      const k=Math.hypot(...p[x+side].map((u,i)=>u-p[y+side][i]));
      assert.ok(Math.abs(k-d)<1e-6,'Limb length '+x+': '+k);
    }
  }
}
for(const c of rig.clipDefaults())for(let i=0;i<c.frames;i++)inspect(rig.poseAt(c,i,{}));
console.log('Verified all built-in poses.');
const cases=[['samples/Wave-Kick.glb'],['samples/Run.glb'],['samples/Kick.bvh'],['checks/motion.gltf','checks/motion.bin'],...process.argv.slice(2).map(f=>[f])];
for(const files of cases){
  const src=await rig.parseMotionFiles(files.map(diskItem));
  assert.deepEqual(rig.missingJoints(src.map),[]);
  const adapter=rig.motionAdapter(src,src.map);
  for(const [id,entry] of src.animations.entries()){
    for(let j=0;j<11;j++)inspect(adapter(entry.at(j/10)));
    const clip=rig.importClip(src,id,src.map);
    const poses=Array.from({length:clip.frames},(_,i)=>rig.poseAt(clip,i,{}));
    const reach=k=>Math.max(...poses.map(p=>Math.hypot(...p[k].map((v,i)=>v-poses[0][k][i]))));
    const travel=Math.max(...['handL','handR','ankleL','ankleR'].map(reach));
    console.log(files[0],entry.name,clip.frames,travel.toFixed(2));
    assert.ok(travel>1,'The skeleton stayed still');
    for(const p of poses)inspect(p);
  }
}
const missing=await rig.parseMotionFiles([diskItem('samples/Kick.bvh')]);
assert.throws(()=>rig.motionAdapter(missing,{...missing.map,handR:-1}));
await assert.rejects(()=>rig.parseMotionFiles([diskItem('checks/motion.gltf')]),/motion.bin/);
console.log('Import checks passed.');
