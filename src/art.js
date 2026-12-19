// Original, fixed-palette pixel sprites. A and B are local attachment pins.
const ART=new Map();
const colors={
  N:'382756', B:'694494', D:'9b65cb', G:'d397ec',
  '#':'160f25', n:'21223d', b:'383956', d:'535879',g:'8790ae',s:'b9c2d6',w:'f8f3db',
  t:'886154',u:'ce9768',j:'f2bd66',y:'ffe58e', f:'fff5bf',
  v:'5c233a',m:'ad3043',r:'ef4938',o:'ff814b',p:'ffb557',
  a:'176582',e:'36cac4',l:'8bfde3',i:'e8ffff'
};
const cool={...colors,n:'171f35',b:'22375a',d:'32507c',g:'528cba',s:'84d3ed',w:'cfeff7',
  v:'193766',m:'195e8d',r:'17a2ba',o:'48e3d6',p:'9affdf',a:'853651',e:'fd783b',l:'ffd668',i:'fffaab'};
const pixelArt={
  hood:[12,22,12,5,[
    '...##...............##',
    '...#w#.............#w#',
    '...#sw##.........##sw#',
    '..#wsww#..####..#wwsw#',
    '..#wtusw##wwww##wwuws#',
    '..#wvmuswwwwwwwwwmts#',
    '..#svrtswwwwwwwwwtsw#',
    '..#gsmtwwwwwwwsswwws#',
    '...#sswwwwwwssswwwws#',
    '..#gswwwwwssswwwywwws#',
    '..#swwwwsswwwwwjjwwww#',
    '.#gswwsswwwwwgsyjswww#',
    '.#ssssswwwgdbbbgsssww#',
    '.#gsswwgdbn#######bgw#',
    '#ggsssgbn###########b#',
    '#ggsgdbn#####e#####e##',
    '.#ggdbnn#####il###il##',
    '.#gbdnbnn####ia###ia##',
    '..#gbn#bnn###########',
    '...#bn#bbnn######bd#',
    '....##nbddbn#####gw#',
    '.....#nbbdddbnnnbs#',
    '......#gnnnbbbbnn#',
    '.......##########'
  ]],
  helm:[11,22,11,5,[
    '......##............',
    '.....#og#...#####...',
    '.....#oogo##ooom#...',
    '.....#mgormmmmm#....',
    '......#rmrm###......',
    '.......#mm#..###....',
    '.....###gg###sss#...',
    '....#dgggssssswws#..',
    '...#dggssswwwwwwws#.',
    '..#bdggsswwwggwwss#.',
    '..#bggsswwgggggggs#.',
    '##bggsgggdggggddggs#',
    '#j##ggdddbbbdddddgg#',
    '#hjyy###bn##########'.replace('h','j'),
    '.#ujyyyg##nnnnnnnn##',
    '..#tujygb#eeellllli#',
    '..#btugdb#mmmmeeell#',
    '..#bdgdgb#nnnnnnnn##',
    '...#bgdggdggdgbdb#..',
    '...#bdgggddggbdbd#..',
    '....#bdggdddgbgbg#..',
    '.....#bbddddgggg#...',
    '......###bddddd#....',
    '.........######.....'
  ]],
  chest:[9.5,18,9.5,1,[
    '...####....#####',
    '..#vmrm####rrro#',
    '.#vmrorrrrooorro#',
    '.#mrrrrroorrrmrm#',
    '..#vmrrrrrrmmmvv#',
    '..#dvmmmmmvvdbbn#',
    '..#dsbvvvvbdggdd#',
    '..#bdgbnnnbdssdb#',
    '..#nbggbbdbbddbju#',
    '..#bndddbdggdbju#',
    '...#bndbgssdbju#',
    '...#bndbdbbbju#',
    '...#nnbbbbbjun#',
    '...#nnnbbujtbn#',
    '...#nbbujutbbn#',
    '...#bujjtnnbbn#',
    '...#jutnbbbbn#',
    '....#bbbbbbnn#',
    '.....########'
  ]],
  belt:[9,6,9,-6,[
    '...#############',
    '..#vmmmmrrrmrrom#',
    '..#mmrrroooorrrm#',
    '..#vmmrrrrruyyjm#',
    '..#tvvmmmmtj#yut#',
    '..#ntttutttujjun#',
    '..#bdbnnnbbbnnbn#',
    '.#nddbnnbnnbbnbbn#',
    '.#bgbbnnnnnnbbdnb#',
    '#vdgdbbb#n#nbbddnb#',
    '#rmbbbb####nnnbddn#',
    '#vnnbn#....#nnnbbn#',
    '.#####......######'
  ]],
  upper:[5,4,5,14,[
    '...#####',
    '..#gsswg#',
    '.#dgsgggs#',
    '#bdgggggd#',
    '#bdddgddb#',
    '#nbbdgdbb#',
    '#uujuuutt#',
    '.#tujjut#',
    '.#nbttbn#',
    '..#dbbn#',
    '..#bdnb#',
    '..#nbbn#',
    '..#nbbn#',
    '..#bbnn#',
    '...####'
  ]],
  lower:[4,2,4,12,[
    '..####',
    '.#bdgb#',
    '#bggddb#',
    '#dbbbnn#',
    '#ujjjju#',
    '#ttjuut#',
    '#bdggdn#',
    '#ndgdbn#',
    '#ndgdbn#',
    '#nbddb#',
    '#mrrrm#',
    '.#rmmv#',
    '.#nnnb#',
    '..####'
  ]],
  palm:[3.5,1.5,3.5,5.5,[
    '..####',
    '.#bddb#',
    '#bgdgg#',
    '#ndddb#',
    '#nbdbn#',
    '.#nbbn#',
    '..####'
  ]],
  thigh:[5,3,5,16,[
    '..######',
    '.#nbddbb#',
    '#nbbdddbb#',
    '#nbbbdddb#',
    '#nnbbbddb#',
    '#nnbbbddb#',
    '#nbnbbbdb#',
    '.#nbbbdb#',
    '.#nnbddb#',
    '.#nnbbdb#',
    '.#nbbbdb#',
    '.#nbddbb#',
    '.#nbddbn#',
    '.#bdbbbn#',
    '.#ujjuut#',
    '..#ttuub#',
    '...#bbbn#',
    '....####'
  ]],
  leg:[4,3,4,15,[
    '..####',
    '.#bssg#',
    '#bdgggd#',
    '#bbdddb#',
    '#nbbbb#',
    '#gmrrrm#',
    '#vbmmmv#',
    '.#dggd#',
    '.#bdgd#',
    '.#bbdd#',
    '.#nbdd#',
    '.#nbbd#',
    '.#nbbb#',
    '.#uujj#',
    '.#nttu#',
    '.#nbnb#',
    '..####'
  ]],
  foot:[3.5,3,9.5,3,[
    '.#####',
    '#bdggb#',
    '#bbddbb##',
    '#nbbddbgg##',
    '#nnnbbdgggb#',
    '#nnnnnnnbbb#',
    '.##########'
  ]],
  scarf:[22,4,2,4,[
    '.................######',
    '..............###ooooor#',
    '..########..##oorrrrmmr#',
    '...#mmrrrooorrrmmmmmvv#',
    '....#vmmrrrmmmmmvv###',
    '.....#vmrrmvvv##rr#',
    '.....#rrmv####.##rm#',
    '....#mm##.......#vrm##',
    '...#vm#..........##rrrm#',
    '..#v##.............#vrv#',
    '.###................###'
  ]],
  sword:[4.5,27,4.5,5,[
    '.....#',
    '....#w#',
    '....#w#',
    '...#sw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#gsw#',
    '...#dsw#',
    '...#dsw#',
    '...#dgw#',
    '..##uyu##',
    '.#uyyyjju#',
    '.#########',
    '...#rr#',
    '...#mm#',
    '...#rm#',
    '...#rm#',
    '...#ju#',
    '...####'
  ]],
  axe:[6.5,24,6.5,2,[
    '....##....###',
    '...#sw####sw#',
    '..#sshgyyygw#'.replace('h','g'),
    '.#sgdgduuddbs#',
    '#sgdnbtjnbbdws#',
    '#sgblk#j##bbgs#'.replace('k','#'),
    '#wgnn#uj#nndgs#',
    '#sgdnbujbnbdws#',
    '.#wggbjjbggws#',
    '..#sw#yu##ws#',
    '...##tut#.##',
    '.....#jt#',
    '.....#ut#',
    '.....#tb#',
    '.....#ut#',
    '.....#tb#',
    '.....#ut#',
    '.....#tb#',
    '.....#ut#',
    '.....#jy#',
    '.....#rt#',
    '.....#mr#',
    '.....#rt#',
    '.....#mr#',
    '.....#rt#',
    '.....#mr#',
    '.....#yu#',
    '.....####'
  ]]
};
function newCanvas(w,h) {const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function makeArt(id,canvas){
  const w=canvas.width,h=canvas.height, ctx=canvas.getContext('2d',{willReadFrequently:true});
  const data=ctx.getImageData(0,0,w,h).data;
  let l=w,t=h,r=-1,b=-1;
  for(let i=3;i<data.length;i+=4) if(data[i]){
    const x=(i>>2)%w,y=Math.floor((i>>2)/w); l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  if(r<l)throw new Error('Ảnh trong suốt hoàn toàn. Hãy chọn một ảnh có hình.');
  ART.set(id,{id,w,h,canvas,data,pixels:new Uint32Array(data.buffer),box:[l,t,r+1,b+1]});
  return ART.get(id);
}
function createArt() {
  for(const [id,def] of Object.entries(pixelArt))for(const [theme,pal] of (Object.hasOwn(extrasArt,id)&&id!=='ponytail'&&!id.startsWith('hood')?[['fox',copper]]:[['ember',colors],['tide',cool]])) {
    const rows=def[4],w=Math.max(...rows.map(line=>line.length)),c=newCanvas(w,rows.length);
    const ctx=c.getContext('2d',{willReadFrequently:true});
    rows.forEach((row,y)=>[...row].forEach((symbol,x)=>{
      if(symbol==='.'||symbol===' ')return;
      if(!pal[symbol])throw new Error('Palette error: '+id+' '+symbol);
      ctx.fillStyle='#'+pal[symbol];ctx.fillRect(x,y,1,1);
    }));
    makeArt(theme+'/'+id,c);
  }
}
function makePart(id,bone,asset,name,attach,options={}){
  return {id,bone,asset,name,ax:attach[0],ay:attach[1],bx:attach[2],by:attach[3],
    mode:'span',dx:0,dy:0,rotate:0,scale:1,z:0,mirror:false,hidden:false,opacity:1,...options};
}
const OUTFITS={ember:'Cáo Lửa',tide:'Vệ Binh',empty:'Xương trống',fox:'Cáo đồng'};
function kit(theme){
  if(theme==='fox')return foxKit();
  const parts=[];
  const addPart=(bone,id,options={},label='')=>{
    parts.push(makePart(bone,bone,theme==='empty'?null:theme+'/'+id,label||BONES[bone][0],pixelArt[id],options));
  };
  addPart('head',theme==='tide'?'helm':'hood',{mode:'rigid'});
  addPart('scarf','scarf',{mode:'rigid'},'Khăn choàng');
  addPart('chest','chest');
  addPart('belt','belt',{mode:'rigid'},'Đai lưng');
  addPart('weaponR',theme==='tide'?'axe':'sword',{mode:'rigid'},'Vũ khí phải');
  for(const s of sides)for(const n of ['upper','lower','palm','thigh','leg','foot']){
    addPart(n+s,n,{mode:['foot','palm'].includes(n)?'rigid':'span'});
  }
  return parts;
}
function refit(part,asset){
  const {box:[x,y,r,b]}=ART.get(asset),w=r-x,h=b-y,cx=(r+x)/2,cy=(b+y)/2;
  const kind=part.bone.replace(/[RL]$/,''); let pins;
  if(kind==='head'||kind==='chest'||kind==='belt') pins=[cx,b-h*.08,cx,y+h*.13];
  else if(kind==='scarf')pins=[r-w*.09,cy,x+w*.09,cy];
  else if(kind==='foot')pins=[x+w*.26,cy,x+w*.83,cy];
  else if(kind==='weapon')pins=w>h?[x+w*.13,cy,r-w*.06,cy]:[cx,b-h*.13,cx,y+h*.06];
  else pins=w>h*1.25?[x+w*.12,cy,r-w*.12,cy]:[cx,y+h*.13,cx,b-h*.13];
  const [ax,ay,bx,by]=pins;
  return {...part,asset,ax,ay,bx,by,scale:1,rotate:0,dx:0,dy:0,mirror:false,hidden:false,opacity:1};
}
// A slot without artwork still has a known bind pose. Prefer the user's pins
// when repainting a part, then look for an exact template of the same size.
function attachImage(part,image,keepPins=true){
  const matches=art=>art&&art.w===image.w&&art.h===image.h;
  if(keepPins){
    if(matches(ART.get(part.asset))){
      Object.assign(part,{asset:image.id,hidden:false});
      return;
    }
    for(const theme of ['ember','tide']){
      const template=kit(theme).find(candidate=>candidate.bone===part.bone);
      if(template&&matches(ART.get(template.asset))){
        const {ax,ay,bx,by}=template;
        Object.assign(part,{asset:image.id,ax,ay,bx,by,hidden:false});
        return;
      }
    }
  }
  Object.assign(part,refit(part,image.id));
}
