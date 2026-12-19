// A single image retains the classic behaviour. Each optional view has its
// own grip coordinates so very different silhouettes can still meet at A.
const VIEW_NAMES={front:'Trước',side:'Nghiêng',back:'Sau'};
const VIEW_ANGLES={front:0,side:90,back:180};
function facingAngle(cam,clip){
  return Math.abs(mod(cam.yaw+(clip.yaw||0)+180,360)-180);
}
function viewName(p,cam,clip){
  if(!p.views)return 'front';
  const a=facingAngle(cam,clip);
  if(p.views.side)return a>=135&&p.views.back?'back':a>=45?'side':'front';
  return a>=90&&p.views.back?'back':'front';
}
function stockView(asset){
  const [ax,ay,bx,by]=pixelArt[asset.split('/')[1]];
  return {asset,ax,ay,bx,by};
}
function imageRecord({asset,ax,ay,bx,by}){
  return {asset,ax,ay,bx,by};
}
function imagesOf(part){
  return [part,...Object.values(part.views||{})];
}
function viewRecord(p,cam=S.camera,clip=current()){
  const id=viewName(p,cam,clip);
  return id==='front'?p:p.views[id];
}
function resolvedPart(p,cam=S.camera,clip=current()){
  const record=viewRecord(p,cam,clip);
  const item=record===p?{...p}:{...p,...record};
  item.previewView=viewName(p,cam,clip);delete item.views;
  return item;
}
function setPartImage(p,view,image){
  if(view==='front'){
    Object.assign(p,imageRecord(image));
    if(!p.asset)delete p.views;
  }else{
    if(image.asset)(p.views??={})[view]=imageRecord(image);
    else if(p.views){
      delete p.views[view];
      if(!Object.keys(p.views).length)delete p.views;
    }
  }
}
function replaceShown(p,img){
  const id=viewName(p,S.camera,current());
  if(id==='front')attachImage(p,img);
  else{
    const item=resolvedPart(p);attachImage(item,img);setPartImage(p,id,item);p.hidden=false;
  }
}
function hasStudioData(pr){
  return isBeast(pr)||extensions(pr).length||Object.keys(pr.springs||{}).length||
    pr.clips.some(c=>c.fixedExtras)||pr.parts.some(p=>p.views);
}
function checkImageLimits(parts){
  const ids=new Set(parts.flatMap(p=>imagesOf(p).map(i=>i.asset)).filter(Boolean));
  let total=0;
  for(const id of ids){
    const img=ART.get(id);checkOk(img,'Không tìm thấy một ảnh đã gắn.');
    total+=img.w*img.h;
  }
  checkOk(total<=24000000,'Tổng ảnh của dự án vượt 24 triệu điểm ảnh.');
}
