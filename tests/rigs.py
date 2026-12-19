"""Exercise custom bones, directional artwork and simulated motion in the offline app."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
import base64, json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')
BROWSER=os.environ.get('TEST_BROWSER','chrome')
OUT=ROOT/'checks'/('rigs-'+BROWSER)
OUT.mkdir(exist_ok=True,parents=True)

def exercise(p):
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('https:','http:')) else None)
    p.on('console',lambda msg:print(msg.text[:150],flush=True) if msg.type=='error' else None)
    p.set_default_timeout(15000)
    p.goto(APP.as_uri())
    click=p.click
    def go(name):p.locator('[data-do="'+name+'"]:visible').first.click()
    def field(sel,x):
        p.locator(sel).fill(str(x))
        p.locator(sel).blur()
    def shot(name):p.screenshot(path=OUT/(name+'.png'))
    def canvas(selector='#scene'):return p.locator(selector).evaluate('c=>c.toDataURL().split(",")[1]')
    def download(filename,button):
        with p.expect_download() as ev:go(button)
        f=OUT/filename
        ev.value.save_as(f)
        return f
    def load(f):
        p.reload()
        p.set_input_files('#projectInput',f)
        data=json.loads(f.read_text('utf-8'))['project']
        expect(p.locator('#projectName')).to_have_value(data['name'])
        expect(p.locator('#clips [data-clip]')).to_have_count(len(data['clips']))
        expect(p.locator('[data-part]')).to_have_count(len(data['parts']))
        go('first')
        assert not errors,errors
    def save(stem,sample=False):
        f=download(stem+'.khop','save')
        d=json.loads(f.read_text('utf-8'))
        assert d['version']==4 and d['format']=='Khop2D'
        if sample:
            assert d['assets']=={}
            raw=json.dumps(d,ensure_ascii=False,separators=(',',':'))
            if stem=='Ponytail':
                r=d['project']['rig']['bones']
                assert len(r)==1
                raw=raw.replace(r[0]['id'],'bone-hair').replace(d['project']['parts'][-1]['id'],'extra-hair')
            f.write_text(raw,encoding='utf-8')
            d=json.loads(raw)
        return f,d['project']
    def export(stem,kind='pack'):
        go('export');p.select_option('#type',kind)
        if p.locator('#autofit').is_visible():p.uncheck('#autofit')
        f=download(stem+{'pack':'.zip','gif':'.gif','parts':'.parts.zip'}[kind],'acceptModal')
        if kind!='pack':return f
        with ZipFile(f) as z:
            meta=json.loads(z.read(next(k for k in z.namelist() if k.endswith('.json'))))
            sheet=Image.open(BytesIO(z.read(meta['meta']['image']))).convert('RGBA')
            for i,row in enumerate(meta['frames']):
                click('[data-frame="'+str(i)+'"]')
                screen=Image.open(BytesIO(base64.b64decode(canvas()))).convert('RGBA')
                x,y,w,h=(row['frame'][k] for k in ['x','y','w','h'])
                assert screen.tobytes()==sheet.crop((x,y,x+w,y+h)).tobytes(),(stem,i)
                l,t,r,b=screen.getbbox()
                assert min(l,t,w-r,h-b)>0,(stem,i,l,t,r,b)
        go('first')
        assert not errors,errors
        return meta['khop']
    def drag(a,b):
        p.mouse.move(*a);p.mouse.down();p.mouse.move(*b,steps=9);p.mouse.up()
    def handle(which):
        cv=p.locator('#rigOverlay')
        point=cv.evaluate("""(c,which)=>{
            const w=c.width,h=c.height,img=c.getContext('2d').getImageData(0,0,w,h).data;
            const [r,g,b]=which==='B'?[131,243,208]:[255,202,131];
            let sx=0,sy=0,count=0;
            for(let k=0;k<img.length;k+=4){
                if(img[k]===r&&img[k+1]===g&&img[k+2]===b){
                    sx+=k/4%w;sy+=Math.floor(k/4/w);count++;
                }
            }
            return count?[sx/count/w,sy/count/h]:null;
        }""",which)
        assert point
        box=cv.bounding_box()
        return box['x']+point[0]*box['width'],box['y']+point[1]*box['height']
    def yaw(n):field('#yaw',n)
    def pick(leg,f):click('[data-track="'+leg+'"] [data-step="'+str(f-1)+'"]')
    def turn(direction):click('[data-turn='+direction+']')
    def pin(leg,lo,hi):
        click('[data-leg='+leg+']')
        field('#ikStart',lo);field('#ikEnd',hi)
        click('#ikApply')
    def fixed(joints,keys,lo,hi):
        for key in keys:
            values=joints[key][lo-1:hi]
            assert len(set(map(tuple,values)))==1 and len(values)==hi-lo+1,(key,values)

    # Upgrade the actual 1.3 hand-authored step without touching the source.
    older=OUT/'OriginalStep.khop'
    with ZipFile(ROOT/'downloads'/'Khop2D-1.3.zip') as z:older.write_bytes(z.read('samples/Step.khop'))
    load(older)
    before=json.loads(older.read_text('utf-8'))['project']['clips'][-1]
    go('first');original=canvas()
    p.keyboard.press('r')
    click('[data-add-bone=hair]');go('cancelModal')
    assert canvas()==original
    go('views');click('#threeHeads')
    for a,name in [(-135,'Sau'),(-90,'Nghiêng'),(-44,'Trước'),(45,'Nghiêng'),(134,'Nghiêng'),(135,'Sau')]:
        field('#turnAngle',a);expect(p.locator('#activeView')).to_contain_text(name)
    turn('side');shot('directions');go('acceptModal')
    expect(p.locator('#yaw')).to_have_value('90')
    go('rigEdit');click('[data-add-bone=hair]')
    x,y=handle('B');length=p.input_value('#boneLength')
    drag((x,y),(x-21,y+3))
    assert p.input_value('#boneLength')!=length
    x,y=handle('A');drag((x,y),(x-5,y-5))
    assert abs(handle('A')[0]-x)>3
    field('#boneName','Tóc buộc');field('#boneLength',21)
    shot('extension');go('acceptModal')
    expect(p.locator('[data-part]')).to_have_count(18)
    go('undo');expect(p.locator('[data-part]')).to_have_count(17)
    go('redo');expect(p.locator('[data-part]')).to_have_count(18)
    click('[data-part^=extra-]')
    go('springs')
    expect(p.locator('#springOn')).to_be_checked()
    field('#speed',36);field('#damping',38);field('#wind',33)
    p.select_option('#springBone','scarf');p.check('#springOn')
    field('#damping',56);field('#wind',31)
    p.select_option('#springClip','run')
    expect(p.locator('#springCount')).to_contain_text('2 xương')
    p.wait_for_function("document.querySelector('#springBase').toDataURL()!==document.querySelector('#springResult').toDataURL()")
    shot('springs');go('acceptModal')
    go('tracks');hair=p.locator('[data-track^=bone-]').get_attribute('data-track')
    pick(hair,6);field('#keyValue0',-16)
    pick(hair,18);field('#keyValue0',14)
    go('acceptModal')
    field('#projectName','Bước chân và tóc buộc')
    go('first');saved_frame=canvas()
    sample,pr=save('Ponytail',True)
    assert pr['clips'][-1]['ik']==before['ik']
    assert [k['v'][0] for k in pr['clips'][-1]['tracks']['bone-hair']]==[-16,14]
    assert pr['springs']['bone-hair']==dict(speed=36,damping=38,wind=33,loop=True)
    assert pr['springs']['scarf']['damping']==56
    load(sample);assert canvas()==saved_frame
    result=export('Ponytail')
    assert result['bones'][0]['parent']=='head'
    fixed(result['joints'],['ankleL','toeL'],1,24)
    assert len(set(map(tuple,result['joints']['bone-hair_end'])))>12
    export('Ponytail','gif')
    parts=export('Ponytail','parts')
    with ZipFile(parts) as z:
        d=json.loads(z.read('parts.json'))
        assert d['version']==2 and d['rig']==pr['rig'] and d['springs']==pr['springs']
        assert {'head.png','head--back.png','head--side.png','extra-hair.png'}.issubset(z.namelist())
    print('PASS 1.3 step, 24 matching export frames, independent hair keys, two springs and pinned foot. Saved project and kit.',flush=True)

    # Rebind a saved outfit to a v3 project. Only the motion belongs to the destination.
    load(older)
    p.set_input_files('#batchInput',parts)
    p.wait_for_selector('#outfitPreview');go('acceptModal')
    dst,m=save('Rebound')
    assert m['rig']==pr['rig'] and m['springs']==pr['springs']
    assert m['clips'][-1]['ik']==before['ik']
    assert len(json.loads(dst.read_text('utf-8'))['assets'])==20
    frame=canvas()
    load(dst);assert canvas()==frame
    go('rigEdit');click('[data-add-bone=empty]')
    expect(p.locator('#boneParent')).to_have_value('bone-hair')
    field('#boneName','Dây buộc');p.check('#boneFlex')
    child=p.locator('[data-bone-item].active').get_attribute('data-bone-item')
    click('[data-bone-item=bone-hair]')
    assert not p.locator('#boneParent option[value="'+child+'"]').count()
    expect(p.locator('#removeBone')).to_be_disabled()
    go('acceptModal')
    click('[data-frame="8"]');go('makeMotion');field('#actionName','Giữ dáng');go('acceptModal')
    pick(child,6);field('#keyValue0',24);go('acceptModal')
    nested,m=save('Nested')
    assert len(m['rig']['bones'])==2 and len(m['clips'][-1]['fixedExtras'])==2
    assert m['clips'][-1]['tracks'][child][0]['v'][0]==24
    load(nested)
    go('rigEdit');click('[data-bone-item="'+child+'"]');click('#removeBone');go('acceptModal')
    _,m=save('Detached')
    assert len(m['rig']['bones'])==1 and child not in m['clips'][-1]['fixedExtras']
    assert child not in m['springs'] and child not in m['clips'][-1]['tracks']
    assert m['parts'][-1]['bone']=='bone-hair'
    print('PASS .parts.zip with views, nested bone, forbidden cycle, captured pose and removal with artwork retained.',flush=True)

    # Real PNG import, then paint into the side image without changing the front.
    with ZipFile(parts) as z:(OUT/'profile.png').write_bytes(z.read('head--side.png'))
    p.reload();go('first');yaw(0);front=canvas()
    go('views')
    with p.expect_file_chooser() as event:click('#load-side')
    event.value.set_files(OUT/'profile.png')
    expect(p.locator('#activeView')).to_contain_text('Nghiêng')
    p.dispatch_event('#directionFile','cancel',dict(bubbles=True))
    field('#turnAngle',180);expect(p.locator('#activeView')).to_contain_text('Nghiêng')
    turn('side');go('acceptModal');go('first')
    go('paint')
    p.locator('#inkColor').evaluate("""el=>{el.value='#b400f7';el.dispatchEvent(new Event('input'))}""")
    pad=p.locator('#paintPad').bounding_box()
    x,y,w,h=(pad[k] for k in ['x','y','width','height'])
    drag((x+w*.25,y+h*.48),(x+w*.77,y+h*.48));go('acceptModal')
    after=canvas();yaw(0);assert canvas()==front
    yaw(90);assert canvas()==after
    painted,m=save('Profile')
    head=m['parts'][0]
    assert head['asset']=='ember/hood' and head['views']['side']['asset'].startswith('image-')
    assert len(json.loads(painted.read_text('utf-8'))['assets'])==1
    load(painted);assert canvas()==after
    yaw(0);assert canvas()==front
    print('PASS two-view PNG import, side-only paint, fallback at 180 degrees and unchanged original front.',flush=True)

    # Adopt a new quadruped skeleton, undo the template, and edit four independent contacts.
    p.reload();go('first')
    p.keyboard.press('r');click('#switchTemplate');go('acceptModal')
    expect(p.locator('[data-part]')).to_have_count(16)
    go('undo');expect(p.locator('[data-part]')).to_have_count(17)
    go('redo');expect(p.locator('[data-part]')).to_have_count(16)
    go('first')
    for angle,direction in [(0,'Trước'),(90,'Nghiêng'),(-90,'Nghiêng'),(180,'Sau')]:
        yaw(angle);click('[data-part=head]')
        expect(p.locator('[data-do=views]')).to_contain_text(direction)
        shot('fox'+str(angle))
    yaw(75);go('first')
    go('contacts')
    expect(p.locator('[data-leg]')).to_have_count(4)
    click('#ikFull');click('#ikBoth')
    expect(p.locator('.planted')).to_have_count(40)
    click('[data-leg=palmL]');click('#ikFull');click('#ikBoth')
    expect(p.locator('.planted')).to_have_count(80)
    field('#studioSeek',7)
    expect(p.locator('#ikSlip')).to_contain_text('Lệch 0 px')
    shot('four-feet');go('cancelModal')
    go('first');go('contacts')
    expect(p.locator('.planted')).to_have_count(0)
    for leg,lo,hi in [('palmL',1,4),('footR',1,4),('palmR',11,14),('footL',11,14)]:
        field('#studioSeek',lo-1)
        pin(leg,lo,hi)
    expect(p.locator('.planted')).to_have_count(16)
    shot('contacts');go('acceptModal');go('first')
    shot('fox')
    ref=canvas();fox,pr=save('Fox',True)
    assert pr['rig']['type']=='fox' and len(pr['clips'])==5
    load(fox);assert canvas()==ref
    result=export('Fox')
    assert result['skeleton']=='quadruped' and result['bones'][0]['id']=='bone-plume'
    fixed(result['joints'],['handL','tipL','ankleR','toeR'],1,4)
    fixed(result['joints'],['handR','tipR','ankleL','toeL'],11,14)
    export('Fox','gif')
    kit=export('Fox','parts')
    with ZipFile(kit) as z:
        names=z.namelist()
        assert 'head--back.png' in names and 'footR--side.png' in names
        assert len(names)==29
    go('outfits');click('[data-outfit=empty]')
    expect(p.locator('#partCount')).to_have_text('0/16')
    go('contacts');expect(p.locator('.planted')).to_have_count(16);go('cancelModal')
    p.set_input_files('#batchInput',kit)
    p.wait_for_selector('#outfitPreview');go('acceptModal');go('first')
    assert canvas()==ref
    assert not errors,errors
    print('PASS 20 exact fox frames with 4 paw contacts, undo/redo, view changes, tail and reimport. No network requests or page errors.',flush=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=BROWSER)
    page=b.new_page(offline=True,accept_downloads=True,viewport={'width':1366,'height':768})
    try:exercise(page)
    except Exception:
        page.screenshot(path=OUT/'failure.png')
        print(page.locator('#toast,#modalMessage').all_inner_texts(),flush=True)
        raise
    finally:b.close()
