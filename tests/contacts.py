"""Edit foot contacts through the offline controls. Compare rendered frames to exported pixels and joint data."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
import base64, json, os, sys, math
from PIL import Image
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')
channel=os.environ.get('TEST_BROWSER','chrome')
OUT=ROOT/'checks'/('contacts-'+channel)
OUT.mkdir(exist_ok=True,parents=True)

def exercise(p):
    issues=[]
    p.on('pageerror',lambda err:issues.append(str(err)))
    p.on('request',lambda req:issues.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p.set_default_timeout(23000)
    p.goto(APP.as_uri())
    def go(n):p.locator('[data-do="'+n+'"]:visible').first.click()
    def check():assert not issues,issues
    def shot(n):p.screenshot(path=OUT/(n+'.png'))
    def field(sel,v):
        el=p.locator(sel)
        el.fill(str(v));el.blur()
    def at(f):p.locator('#studioSeek').fill(str(f-1))
    def cell(leg,f):return p.locator(f'[data-track="{leg}"] [data-step="{f-1}"]')
    def mid(el):
        box=el.bounding_box()
        return box['x']+box['width']/2,box['y']+box['height']/2
    def move(a,b):
        p.mouse.move(*a);p.mouse.down()
        p.mouse.move(*b,steps=8);p.mouse.up()
    def select(leg,start,end):
        move(mid(cell(leg,start)),mid(cell(leg,end)))
        assert [int(p.input_value('#ik'+id)) for id in ['Start','End']]==[start,end]
    def download(f,action):
        with p.expect_download() as data:action()
        path=OUT/f
        data.value.save_as(path);return path
    def export(stem,kind='pack'):
        go('export');p.select_option('#type',kind)
        if p.locator('#autofit').is_visible():p.uncheck('#autofit')
        dest=download(stem+('.zip' if kind=='pack' else '.gif'),lambda:go('acceptModal'))
        if kind=='gif':return
        with ZipFile(dest) as z:
            meta=json.loads(z.read(next(k for k in z.namelist() if k.endswith('.json'))))
            atlas=Image.open(BytesIO(z.read(next(k for k in z.namelist() if k.endswith('.png'))))).convert('RGBA')
            assert all(0<=v<=512 for k in meta['khop']['joints'].values() for pair in k for v in pair)
            for i,item in enumerate(meta['frames']):
                p.click('[data-frame="'+str(i)+'"]')
                png=p.locator('#scene').evaluate('c=>c.toDataURL().split(",")[1]')
                shown=Image.open(BytesIO(base64.b64decode(png))).convert('RGBA')
                x,y,w,h=(item['frame'][k] for k in ['x','y','w','h'])
                assert shown.tobytes()==atlas.crop((x,y,x+w,y+h)).tobytes(),(stem,i)
        return meta['khop']['joints']
    def open_file(path,n):
        p.reload();p.set_input_files('#projectInput',path)
        expect(p.locator('#clips [data-clip]')).to_have_count(n)
        go('first')
    def save(stem):
        path=download(stem+'.khop',lambda:go('save'))
        d=json.loads(path.read_text('utf-8'))
        assert d['version']>=3
        assert not d['assets']
        # Stable ID for the publicly distributed example, restored in a fresh tab below.
        pr=d['project']
        pr['active']=pr['clips'][-1]['id']='demo-'+stem.lower()
        path.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        return path,pr['clips'][-1]
    def new(name):
        p.reload()
        p.click('[data-clip=idle]');go('first')
        field('#projectName',name)
        go('makeMotion');field('#actionName',name);field('#actionLength',24);field('#actionRate',12);go('acceptModal')
        p.wait_for_selector('#keyTable')
    def locked(joints,side,lo,hi):
        for k in ['ankle','toe']:
            vals=joints[k+side][lo-1:hi]
            assert len(vals)==hi-lo+1 and len(set(map(tuple,vals)))==1, (k,side,vals)
    def key(name,f,index,v):
        cell(name,f).click()
        if v==0:p.click('#keyAdd')
        else:field('#keyValue'+str(index),v)
    new('Trụ hai chân')
    for f,v in [(1,0),(12,6),(24,0)]:key('root',f,1,v)
    for f,v in [(1,0),(12,11),(24,0)]:key('chest',f,0,v)
    at(1);p.click('#keyPinMode')
    p.click('#ikFull');p.click('#ikBoth')
    expect(p.locator('.planted')).to_have_count(48)
    at(12)
    expect(p.locator('#ikSlip')).to_have_text('Lệch 0 px')
    shot('pair')
    for w,h in [(1024,640),(1280,720),(1440,900)]:
        p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(110)
        assert p.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        assert p.evaluate("""()=>[...document.querySelectorAll('.ikPanel button')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)""")==[]
        assert p.locator('#ikApply').is_visible()
        if w==1024:shot('small')
    p.click('#ikRemove');expect(p.locator('.planted')).to_have_count(24)
    p.click('#studioUndo');expect(p.locator('.planted')).to_have_count(48)
    p.click('#studioRedo');expect(p.locator('.planted')).to_have_count(24)
    p.click('#studioUndo');expect(p.locator('.planted')).to_have_count(48)
    field('#ikPoint0',-110)
    expect(p.locator('#ikSlip')).to_contain_text('Quá tầm')
    shot('unreachable')
    p.click('#studioUndo')
    expect(p.locator('#ikSlip')).to_have_text('Lệch 0 px')
    p.click('#keyRotateMode')
    expect(p.locator('.trackCell.keyed')).to_have_count(6)
    at(12);shot('hip')
    go('acceptModal')
    saved,c=save('Plant')
    assert c['kind']=='pose' and len(c['ik'])==2
    open_file(saved,6)
    joints=export('Plant')
    for s in 'RL':locked(joints,s,1,24)
    assert max(q[1] for q in joints['hips'])-min(q[1] for q in joints['hips'])>4
    export('Plant','gif')
    check()
    print('PASS 24/24 exported frames match the app. Two planted ankles and toes unchanged while the hips descend. Undo/redo and unreachable warning.',flush=True)

    # Construct a whole step without a motion file. The right foot returns
    # to its original position while the other foot is planted throughout.
    new('Bước tới')
    p.click('#keyPinMode')
    p.click('[data-leg=footL]');p.click('#ikFull');p.click('#ikApply')
    p.click('[data-leg=footR]');select('footR',1,4);p.click('#ikApply')
    expect(p.locator('#ikLink')).to_be_checked()
    field('#ikLift',6)
    select('footR',11,14);p.click('#ikApply')
    # The active ring is mint. Get its centre from the drawn overlay,
    # excluding the other (smaller) ring close to the centre.
    cv=p.locator('#keyOverlay')
    got=cv.evaluate("""c=>{
        const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data;
        const pts=[];
        for(let y=Math.floor(h*.6);y<h;y++)for(let x=0;x<w*.43;x++){
          const k=(y*w+x)*4;
          if(d[k]===112&&d[k+1]===241&&d[k+2]===203)pts.push([x,y]);
        }
        if(!pts.length)return null;
        const ys=pts.map(q=>q[1]),base=Math.max(...ys)-28;
        const xs=pts.filter(q=>Math.abs(q[1]-base)<5).map(q=>q[0]);
        return [(Math.min(...xs)+Math.max(...xs))/2/w,base/h];
    }""")
    assert got and 0<got[0]<.5
    b=cv.bounding_box();x=b['x']+b['width']*got[0];y=b['y']+b['height']*got[1]
    before=float(p.input_value('#ikPoint2'))
    move((x,y),(x+b['width']*.07,y))
    assert float(p.input_value('#ikPoint2'))>before+2
    field('#ikPoint0',-6.2);field('#ikPoint2',5.5)
    select('footR',21,24);p.click('#ikApply')
    at(7);expect(p.locator('#ikLift')).to_have_value('6')
    y0=float(p.input_value('#ikPoint1'))
    field('#ikLift',8)
    assert float(p.input_value('#ikPoint1'))>y0+1
    p.click('#studioUndo')
    expect(p.locator('#ikLift')).to_have_value('6')
    shot('step')
    assert p.locator('.swing').count()==12
    go('acceptModal')
    path,c=save('Step')
    assert len(c['ik']['footR'])==3 and c['kind']=='pose'
    open_file(path,6)
    joints=export('Step')
    locked(joints,'L',1,24)
    for a,b in [(1,4),(11,14),(21,24)]:locked(joints,'R',a,b)
    assert joints['ankleR'][6][1]<joints['ankleR'][0][1]-3
    assert joints['ankleR'][10][0]>joints['ankleR'][0][0]+4
    export('Step','gif')
    p.keyboard.press('i');expect(p.locator('.ikPanel')).to_be_visible()
    p.click('#ikRemove');go('cancelModal');go('contacts')
    expect(p.locator('.planted')).to_have_count(36)
    go('cancelModal')
    check()
    print('PASS step created from a still, two linked lifts, real drag, planted support foot, save, reopen, cancel and 24/24 matching exported frames.',flush=True)
    p.reload()
    p.set_input_files('#motionInput',ROOT/'samples'/'Run.glb')
    p.click('#sourceSide');field('#sourceFrames',10)
    go('acceptModal');expect(p.locator('#strip button')).to_have_count(10)
    go('first')
    field('#projectName','Chạy · Ghim chân')
    before=export('Run-source')
    go('first');go('contacts')
    for leg in ['footR','footL']:
        p.click('[data-leg='+leg+']')
        p.click('#ikDetect')
        a,b=[int(p.input_value(k)) for k in ['#ikStart','#ikEnd']]
        assert b>a,(leg,a,b)
        p.click('#ikApply')
        p.click('#ikFlat')
    shot('run')
    go('acceptModal')
    saved,c=save('Run-IK')
    assert c['kind']=='import'
    open_file(saved,6)
    after=export('Run-IK')
    for leg,pins in c['ik'].items():
        k=leg[-1];a,b=pins[0]['start'],pins[0]['end']
        locked(after,k,a+1,b+1)
        drift=math.dist(before['ankle'+k][a],before['ankle'+k][b])
        assert drift>1
        print('PASS GLB',leg,'frames',a+1,b+1,'ankle movement in px',round(drift,2),'-> 0',flush=True)
    # Retime, reverse and reload without changing the underlying motion samples.
    go('clipSettings');field('#clipFrames',19);p.check('#reverse');go('acceptModal')
    path=download('retimed.khop',lambda:go('save'))
    data=json.loads(path.read_text(encoding='utf-8'))
    assert data['project']['clips'][-1]['samples']==c['samples']
    open_file(path,6)
    expect(p.locator('#strip button')).to_have_count(19)
    go('contacts')
    for name in ['footR','footL']:
        k=c['ik'][name][0]
        assert 'planted' in cell(name,19-2*k['start']).get_attribute('class')
    check()
    print('PASS retiming and reversing GLB contacts, no network requests or page exceptions.',flush=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=channel)
    p=b.new_page(offline=True,accept_downloads=True,viewport={'width':1366,'height':768})
    try:exercise(p)
    except Exception:
        p.screenshot(path=OUT/'failure.png')
        print(p.locator('#modalMessage,#toast').all_inner_texts(),flush=True)
        raise
    finally:b.close()
