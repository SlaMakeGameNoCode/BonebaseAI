import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const text=['motion','tracks','import','retarget'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const api=new Function('uid',text+'\nreturn {poseAt,clipDefaults,projectPose,readTrack,putTrackKey,resizeTracks,eraseTrackKey,TRACK_IDS,TRACKS,LINK,validateTracks,parseMotionFiles,importClip,sub,len,reverseCorrections};')(()=>crypto.randomUUID());
const {poseAt,projectPose,readTrack,putTrackKey,eraseTrackKey,resizeTracks,validateTracks,len,sub}=api;
const entry=(frame,v,curve='linear')=>({frame,v,curve});
const key=(frame,a,curve)=>entry(frame,[a,0,0],curve);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.000001,String(a)+' vs '+b);
const linear=[key(0,0),key(8,80)];
close(readTrack(linear,3,12).v[0],30);
close(readTrack(linear,11,12).v[0],0);
close(readTrack(linear,10,12,true).v[0],40);
close(readTrack([key(0,0,'smooth'),key(8,80)],2,12).v[0],12.5);
close(readTrack([key(0,10,'hold'),key(8,80)],7,12).v[0],10);
close(readTrack([key(4,40)],2,12).v[0],20);
close(readTrack([key(4,40)],11,12,true).v[0],40);
for(const wrapTracks of [true,false])for(const curve of ['smooth','linear','hold','jump']){
  const before=[key(2,30,curve),key(6,-40,'linear'),key(9,8,curve)];
  const c={tracks:{head:before},edits:{2:{handL:[0,1,2]}},frames:12,wrapTracks};
  api.reverseCorrections(c);
  assert.deepEqual(c.edits[9].handL,[0,1,2]);
  for(let i=0;i<c.frames;i++)close(readTrack(before,i,c.frames,wrapTracks).v[0],readTrack(c.tracks.head,11-i,c.frames,wrapTracks).v[0]);
}
const rows={};putTrackKey(rows,'head',key(11,30));putTrackKey(rows,'head',key(0,0));
putTrackKey(rows,'head',key(5,35));putTrackKey(rows,'head',key(5,45));
assert.deepEqual(rows.head.map(k=>k.v[0]),[0,45,30]);
assert.deepEqual(resizeTracks(rows,12,23).head.map(k=>k.frame),[0,10,22]);
assert.deepEqual(resizeTracks(rows,12,2).head.map(k=>k.frame),[0,1]);
eraseTrackKey(rows,'head',5);assert.equal(rows.head.length,2);
const glb=readFileSync(new URL('../samples/Wave-Kick.glb',import.meta.url));
const motion=await api.parseMotionFiles([{name:'Motion.glb',size:glb.byteLength,arrayBuffer:async()=>glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength)}]);
const clips=[...api.clipDefaults(),...motion.animations.map((_,i)=>api.importClip(motion,i,motion.map,'auto',12))];
const shape={arms:1.07,torso:.86,legs:.75,shoulders:.95};
let poses=0;
for(const src of clips){
  for(const [yaw,tilt,flip] of [[55,0,false],[-38,22,true],[90,-50,false]]){
    const tracks=Object.fromEntries(api.TRACK_IDS.map((id,i)=>[id,[entry(0,[i-9,3,4]),entry(src.frames-1,[i+8,-7,5],'smooth')]]));
    const tracked={...src,tracks,trackView:{yaw,tilt,flip}};
    validateTracks(tracked);
    for(let f=0;f<src.frames;f++){
      const orig=poseAt(src,f,{shape}),after=poseAt(tracked,f,{shape});
      for(const [a,b] of [...api.LINK,['neck','tail'],['handR','bladeR'],['handL','bladeL']]){
        close(len(sub(orig[a],orig[b])),len(sub(after[a],after[b])));
      }
      const only={...tracked,tracks:{upperR:[key(0,90),key(src.frames-1,90)]}};
      const moved=poseAt(only,f,{shape});
      assert.deepEqual(orig.shoulderR,moved.shoulderR);
      assert.deepEqual(orig.handL,moved.handL);
      assert.deepEqual(orig.toeR,moved.toeR);
      const a=projectPose(orig,yaw,tilt),b=projectPose(moved,yaw,tilt);
      for(const k of ['elbowR','handR','tipR','bladeR']){
        const p=sub(a[k],a.shoulderR),q=sub(b[k],b.shoulderR),dir=flip?-1:1;
        close(p[0]*dir,q[1]);close(p[1],-q[0]*dir);close(p[2],q[2]);
      }
      poses++;
    }
  }
}
const block={tracks:{head:[key(3,22)]},trackView:{yaw:0,tilt:0,flip:false},frames:10};
for(const invalid of [{hack:[key(0,90)]},{head:[key(10,0)]},{head:[key(1,0),key(1,0)]},{head:[key(0,NaN)]},{head:[key(0,1,'invalid')]}])
  assert.throws(()=>validateTracks({...block,tracks:invalid}));
console.log('PASS',api.TRACK_IDS.length,'tracks,',poses,'poses, fixed joint lengths, inherited weapon transforms, curves, looping, retiming, validation.');
