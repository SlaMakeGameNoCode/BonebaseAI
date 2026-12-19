function springDialog(){
  const labels=boneLabels(S),targets=['scarf',...extensions(S).map(b=>b.id)];
  const optionsForBones=Object.fromEntries(targets.map(id=>[id,labels[id]]));
  const choices=Object.fromEntries(S.clips.map(c=>[c.id,c.name]));
  let id=targets.includes(selected().bone)?selected().bone:targets.find(k=>S.springs?.[k])||'scarf';
  const project={...S,springs:structuredClone(S.springs||{})};
  const defaults=Object.fromEntries(targets.map(k=>[k,project.springs[k]||springDefaults()]));
  const slider=(key,name)=>'<label class="springKnob"><span>'+name+'</span><input id="'+key+'" type="range" min="0" max="100" step="1"><b id="'+key+'Text"></b></label>';
  modal('Lò xo · Chuyển động theo đà',
    '<div class="springLayout"><section><div class="springPair">'+
    '<figure><canvas id="springBase"></canvas><figcaption>Không có lò xo</figcaption></figure>'+
    '<figure><canvas id="springResult"></canvas><figcaption>Đang chỉnh</figcaption></figure></div>'+
    transportBar()+selectField('springClip','Động tác',choices,S.active)+'</section>'+
    '<section class="springSettings">'+selectField('springBone','Xương',optionsForBones,id)+
    checkField('springOn','Bật lò xo cho xương này')+slider('speed','Độ cứng')+slider('damping','Hãm rung')+slider('wind','Gió')+
    checkField('springLoop','Chuyển động lặp')+'<div class="row">'+toolButton('springReset','Khôi phục thông số ban đầu','reset','Mặc định','secondary')+
    '<span class="flex"></span><small id="springCount"></small></div>'+
    '<small id="springTip"></small></section></div>',
    'Áp dụng',()=>{
      validateSprings(project);
      change(()=>{
        if(Object.keys(project.springs).length)S.springs=project.springs;else delete S.springs;
      });
      return Object.keys(project.springs).length+' xương đang dùng lò xo.';
    },965);
  $('modal').classList.add('springEditor');
  let c=current();
  const playerUI=player(c,V.frame,true,f=>{
    const bare=renderPlan({...project,springs:null},c,f),after=renderPlan(project,c,f);
    previewPixels($('springBase'),bare);previewPixels($('springResult'),after);
    $('springResult').classList.toggle('clipRisk',isClipped(after));
    const shown=S.parts.some(p=>p.bone===id&&p.asset&&!p.hidden);
    badge('springTip',!shown?'Xương này chưa có mảnh đang hiện. Gắn hình để nhìn thấy chuyển động.':
      isClipped(after)?'Hình vượt khung. Sau khi áp dụng, bấm Căn khung.':
      'Tăng Hãm rung để dừng sớm hơn. Tắt chuyển động lặp nếu cần khởi đầu ở tư thế nghỉ.');
  });
  const fields=['speed','damping','wind'];
  function update(mark=true){
    const cfg=defaults[id];
    for(const key of fields){
      $(key).value=cfg[key];rangeFill($(key));badge(key+'Text',cfg[key]+'%');
      $(key).disabled=!project.springs[id];
    }
    $('springOn').checked=!!project.springs[id];
    $('springLoop').disabled=!project.springs[id];$('springLoop').checked=cfg.loop;
    badge('springCount',Object.keys(project.springs).length+' xương');
    if(mark)modalDirty=true;
    playerUI.update();
  }
  $('springOn').onchange=()=>{
    if($('springOn').checked)project.springs[id]=defaults[id];else delete project.springs[id];
    update();
  };
  $('springBone').onchange=()=>{id=$('springBone').value;update(false)};
  $('springClip').onchange=()=>{c=S.clips.find(item=>item.id===$('springClip').value);playerUI.switchClip(c)};
  $('springLoop').onchange=()=>{defaults[id].loop=$('springLoop').checked;update()};
  $('springReset').onclick=()=>{project.springs[id]=defaults[id]=springDefaults();update()};
  for(const key of fields)$(key).oninput=()=>{defaults[id][key]=+$(key).value;update()};
  modalKeys=(e,key,ctrl)=>{
    if(!ctrl&&!['SELECT','INPUT'].includes(e.target.tagName))playbackKeys(e,key);
  };
  update(false);
}
