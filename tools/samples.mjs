// Original skeletal clips for offline import, comparison and tests. No mesh needed.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const path=fileURLToPath(new URL('../samples/',import.meta.url)),tmp=fileURLToPath(new URL('../checks/',import.meta.url));
for(const dir of [path,tmp])mkdirSync(dir,{recursive:true});
const joints=[];
const add=(name,parent,translation)=>{
  const j={name:'mixamorig:'+name,translation};
  const id=joints.push(j)-1;
  if(parent>=0)(joints[parent].children??=[]).push(id);
  return id;
};
const hip=add('Hips',-1,[0,28,0]);
const spine=add('Spine2',hip,[0,12,0]),neck=add('Neck',spine,[0,5,0]);
add('Head',neck,[0,8,0]);
for(const [side,sign] of [['Right',-1],['Left',1]]){
  const a=add(side+'Arm',spine,[7*sign,2,0]),b=add(side+'ForeArm',a,[0,-10,0]);
  add(side+'Hand',b,[0,-10,0]);
  const leg=add(side+'UpLeg',hip,[4*sign,0,0]),knee=add(side+'Leg',leg,[0,-13,0]);
  const ankle=add(side+'Foot',knee,[0,-12,0]);add(side+'ToeBase',ankle,[0,0,6]);
}
const keys={
  Wave:{
    RightArm: [2,[0,-36,-78,-90,-82,-87,-82,-86,-58,-15,0]],
    RightForeArm:[2,[0,-20,-54,-69,-31,-80,-27,-78,-56,-20,0]],
    LeftArm:[2,[8,12,15,22,18,24,20,18,15,10,8]],
    Spine2:[2,[0,0,-5,-7,-6,-5,-6,-5,-5,-2,0]],
    Neck:[2,[0,1,6,12,8,13,8,12,7,3,0]]
  },
  Kick:{
    RightUpLeg:[0,[0,-12,-50,-90,-104,-82,-49,-17,-5,0,0]],
    RightLeg:[0,[0,48,98,105,13,1,67,62,30,0,0]],
    RightFoot:[0,[0,25,47,35,28,15,22,20,17,0,0]],
    RightArm:[0,[-16,12,18,25,32,29,27,18,-5,-11,-16]],
    LeftArm:[0,[-8,-20,-35,-50,-65,-55,-40,-24,-18,-10,-8]],
    LeftForeArm:[0,[-20,-28,-54,-55,-28,-25,-35,-42,-28,-22,-20]],
    Spine2:[0,[0,5,0,-10,-19,-20,-10,0,5,0,0]]
  }
};
const pack={asset:{version:'2.0',generator:'Khop 2D sample builder'},scene:0,scenes:[{nodes:[0]}],nodes:joints,
  animations:[],accessors:[],bufferViews:[],buffers:[]};
const data=[];
function track(values,dim){
  const buffer=Buffer.from(new Float32Array(values).buffer);
  const view=pack.bufferViews.push({buffer:0,byteOffset:data.reduce((s,b)=>s+b.length,0),byteLength:buffer.length})-1;
  data.push(buffer);
  const acc={bufferView:view,componentType:5126,count:values.length/dim,type:dim===1?'SCALAR':'VEC'+dim};
  if(dim===1){acc.min=[values[0]];acc.max=[values.at(-1)]}
  return pack.accessors.push(acc)-1;
}
const input=track(Array.from({length:11},(_,i)=>i*.125),1);
for(const [name,channels] of Object.entries(keys)){
  const anim={name,channels:[],samplers:[]};
  for(const [bone,[axis,angles]] of Object.entries(channels)){
    const node=joints.findIndex(j=>j.name==='mixamorig:'+bone);
    const values=angles.flatMap(a=>{const rad=a*Math.PI/360,q=[0,0,0,Math.cos(rad)];q[axis]=Math.sin(rad);return q});
    const sampler=anim.samplers.push({input,output:track(values,4),interpolation:'LINEAR'})-1;
    anim.channels.push({sampler,target:{node,path:'rotation'}});
  }
  pack.animations.push(anim);
}
const bin=Buffer.concat(data);
pack.buffers.push({byteLength:bin.length});
const u32=n=>{const buf=Buffer.alloc(4);buf.writeUInt32LE(n);return buf};
function writeGlb(name,bytes){
  const raw=Buffer.from(JSON.stringify(pack));
  const json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);
  const glb=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+bytes.length+json.length),u32(json.length),Buffer.from('JSON'),json,u32(bytes.length),Buffer.from('BIN\0'),bytes]);
  writeFileSync(join(path,name),glb);
}
writeGlb('Wave-Kick.glb',bin);
pack.buffers[0].uri='motion.bin';
writeFileSync(join(tmp,'motion.gltf'),JSON.stringify(pack));
writeFileSync(join(tmp,'motion.bin'),bin);
const text=['HIERARCHY'],order=[];
function write(id,depth){
  const joint=joints[id],pad='  '.repeat(depth);
  const line=t=>text.push(pad+t);
  line((id?'JOINT ':'ROOT ')+joint.name);line('{');
  line('  OFFSET '+joint.translation.join(' '));line('  CHANNELS '+(id?'3 ':'6 Xposition Yposition Zposition ')+'Xrotation Yrotation Zrotation');
  order.push(joint.name.split(':')[1]);
  if(joint.children)for(const c of joint.children)write(c,depth+1);
  else {line('  End Site');line('  {');line('    OFFSET 0 2 0');line('  }')}
  line('}');
}
write(0,0);
text.push('MOTION','Frames: 11','Frame Time: 0.1');
for(let i=0;i<11;i++){
  const values=[0,0,0];
  for(const b of order){
    const q=[0,0,0],record=keys.Kick[b];if(record)q[record[0]]=record[1][i];values.push(...q);
  }
  text.push(values.join(' '));
}
writeFileSync(join(path,'Kick.bvh'),text.join('\n')+'\n');
// Record the original running cycle as local joint translations. Its final
// sample closes the cycle, so a looping import should skip that duplicate.
const motionSource=readFileSync(new URL('../src/motion.js',import.meta.url),'utf8');
const run=new Function(motionSource+'\nreturn t=>builtin("run",t);')();
const poses=Array.from({length:61},(_,i)=>run(i/60));
const runKeys=['hips','chest','neck','head',...['R','L'].flatMap(s=>['shoulder','elbow','hand','hip','knee','ankle','toe'].map(k=>k+s))];
const parents=joints.map((_,id)=>joints.findIndex(parent=>parent.children?.includes(id)));
const cycle={name:'Run',channels:[],samplers:[]};
data.length=0;pack.animations=[cycle];pack.accessors=[];pack.bufferViews=[];
const times=track(poses.map((_,i)=>i/80),1);
for(const [node,k] of runKeys.entries()){
  const parent=runKeys[parents[node]];
  const values=poses.flatMap(p=>p[k].map((v,axis)=>(v-(parent?p[parent][axis]:0))*.025));
  joints[node].translation=values.slice(0,3);
  const index=cycle.samplers.push({input:times,output:track(values,3),interpolation:'LINEAR'})-1;
  cycle.channels.push({sampler:index,target:{node,path:'translation'}});
}
const running=Buffer.concat(data);
pack.buffers=[{byteLength:running.length}];
writeGlb('Run.glb',running);
console.log('Wrote samples for '+joints.length+' skeletal joints.');
