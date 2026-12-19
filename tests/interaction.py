"""End-to-end acceptance tests. Only the packaged file and visible UI are exercised."""
from pathlib import Path
import io, json, os, sys, time, zipfile, hashlib, traceback
from playwright.sync_api import sync_playwright, expect
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
APP=(ROOT/(sys.argv[1] if len(sys.argv)>1 else 'build/Khop2D.html')).resolve()
OUT=ROOT/'checks'/'ui'
OUT.mkdir(exist_ok=True,parents=True)
SAMPLES=ROOT/'samples'
browser_name=os.environ.get('TEST_BROWSER','chrome')

def suite(page):
    issues=[]
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('console',lambda msg:print('Console:',msg.text[:190]) if msg.type in ['warning','error'] else None)
    page.on('request',lambda r:issues.append('external request: '+r.url[:100]) if r.url.startswith(('http:','https:')) else None)
    page.set_default_timeout(6500)
    page.goto(APP.as_uri())
    page.locator('.partRow').first.wait_for()
    def go(key):
        page.locator('[data-do="'+key+'"]').first.click()
    def shot(key):
        page.wait_for_timeout(120)
        page.screenshot(path=OUT/(key+'.png'))
    def modal_click():
        page.locator('#acceptModal').click()
        page.locator('#modal').wait_for(state='hidden')
    def img_digest():
        data=page.locator('#scene').evaluate("c=>c.toDataURL()")
        return hashlib.sha256(data.encode()).hexdigest()[:16]
    def save(name):
        with page.expect_download() as ev:go('save')
        ev.value.save_as(OUT/name)
        return json.loads((OUT/name).read_text('utf-8'))
    def export(key,filename,all_clips=False):
        go('export')
        page.select_option('#type',key)
        if all_clips:page.select_option('#scope','all')
        with page.expect_download() as ev: modal_click()
        ev.value.save_as(OUT/filename)
        assert (OUT/filename).stat().st_size>50
    def clip(c):
        page.locator('[data-clip="'+c+'"]').click()
    def part(p):
        page.locator('[data-part="'+p+'"] .partName').click()
    def drag(q,x,y,dx,dy):
        r=page.locator(q).bounding_box()
        a,b=r['x']+x*r['width'],r['y']+y*r['height']
        page.mouse.move(a,b);page.mouse.down()
        page.mouse.move(a+dx,b+dy,steps=8);page.mouse.up();page.wait_for_timeout(120)
    def file_drop(selector,path):
        import base64
        args=[path.name,base64.b64encode(path.read_bytes()).decode()]
        page.locator(selector).evaluate("""(node,[name,b64])=>{
          const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))],name,{type:'image/png'}));
          for(const k of ['dragover','drop'])node.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer:dt}));
        }""",args)
    assert page.locator('.partRow').count()==17
    first=img_digest()
    changed=False
    for i in range(4):
        page.wait_for_timeout(110)
        if first!=img_digest():changed=True;break
    assert changed,'animation did not start'
    go('first');shot('home')
    assert page.inner_text('#partCount')=='17/17'
    poses=[]
    for c in ['run','walk','jump','idle','slash']:
        clip(c);go('next');poses.append(img_digest())
    assert len(set(poses))==5
    clip('run');go('first')
    original=img_digest()
    go('bones');shot('bones')
    assert original==img_digest(),'editing aids leaked into export canvas'
    go('bones');go('outfits');page.click('[data-outfit=tide]')
    assert img_digest()!=original
    export('parts','parts.zip')
    with zipfile.ZipFile(OUT/'parts.zip') as z:
        assert len([n for n in z.namelist() if n.endswith('.png')])==17
        for key in ['head','weaponR','footL']:
            (OUT/(key+'.png')).write_bytes(z.read(key+'.png'))
    go('undo');assert img_digest()==original
    file_drop('[data-part=head]',OUT/'head.png')
    expect(page.locator('#toast')).to_contain_text('Đã thay')
    after_drop=img_digest();assert after_drop!=original
    go('undo');assert img_digest()==original
    go('redo');assert img_digest()==after_drop
    part('head');drag('#anchor',.5,.83,-12,-8)
    assert img_digest()!=after_drop
    go('undo');assert img_digest()==after_drop
    go('outfits');page.click('[data-outfit=empty]')
    assert page.inner_text('#partCount')=='0/17'
    page.set_input_files('#batchInput',[OUT/(n+'.png') for n in ['head','weaponR','footL']])
    page.locator('#mappings').wait_for()
    assert '3/3' in page.inner_text('#mapSummary')
    shot('mapping');modal_click()
    assert page.inner_text('#partCount')=='3/17'
    go('undo');assert page.inner_text('#partCount')=='0/17'
    go('undo');go('first');assert img_digest()==after_drop
    part('weaponR');go('stock');page.click('[data-stock="1"]')
    clip('slash');page.click('[data-frame="8"]')
    before=img_digest();shot('axe')
    project=save('hero.khop')
    assert project['project']['parts'][4]['asset']=='tide/axe'
    assert project['assets']
    go('outfits');page.click('[data-outfit=empty]')
    page.set_input_files('#projectInput',OUT/'hero.khop')
    expect(page.locator('#partCount')).to_have_text('17/17')
    page.click('[data-frame="8"]');assert img_digest()==before
    print('PASS playback, five clips, 17 parts, drag/drop, pins, undo/redo, outfits, auto-map, save/reopen.',flush=True)
    go('add');page.fill('#newName','Mũ viền bạc');page.select_option('#newBone','head');modal_click()
    assert page.inner_text('#partCount')=='17/18'
    with page.expect_file_chooser() as fc:
        page.locator('#inspectorBody [data-do=replace]').click()
    fc.value.set_files(OUT/'head.png')
    expect(page.locator('#partCount')).to_have_text('18/18')
    go('clearPart');assert page.inner_text('#partCount')=='17/17'
    go('rigTab');go('editPose')
    page.evaluate("document.getElementById('guide').scrollIntoView({block:'nearest'})")
    # Pick a real handle from its overlay color by measuring the UI.
    xy=page.locator('#guide').evaluate("""c=>{
      const g=c.getContext('2d'),im=g.getImageData(0,0,c.width,c.height).data;let maxX=0,at=0;
      for(let i=0;i<im.length;i+=4) if(im[i]==131&&im[i+1]==255&&im[i+2]==224){
        const x=i/4%c.width;if(x>maxX){maxX=x;at=Math.floor(i/4/c.width)}
      }
      return [maxX/c.width,at/c.height]
    }""")
    assert xy[0]>.2,xy
    drag('#guide',xy[0],xy[1],-25,25)
    assert page.locator('#strip button.edited').count()==1
    shot('pose');go('resetPose');assert page.locator('#strip button.edited').count()==0
    go('editPose');go('bones')
    print('PASS added a custom accessory and edited an individual pose.',flush=True)
    for name,files in [('GLB',[SAMPLES/'Wave-Kick.glb']),('BVH',[SAMPLES/'Kick.bvh']),('glTF',[ROOT/'checks/motion.gltf',ROOT/'checks/motion.bin'])]:
        count=page.locator('#clips button').count()
        page.set_input_files('#motionInput',files)
        page.locator('#sourceClip').wait_for()
        assert '14/14' in page.inner_text('#matchInfo')
        if name=='GLB':
            page.check('#importAll')
            shot('import')
        modal_click()
        assert page.locator('#clips button').count()==count+(2 if name=='GLB' else 1)
        go('first')
        one=img_digest();page.click('[data-frame="5"]');assert img_digest()!=one
        shot('imported-'+name)
        print('PASS imported '+name,flush=True)
    clip('walk');go('clipSettings');page.fill('#clipFrames','10');page.fill('#clipRate','14');page.check('#reverse');modal_click()
    assert page.locator('#strip button').count()==10
    modified=save('modified.khop')
    assert modified['project']['clips'][1]['reverse']
    for key,filename in [('frame','pose.png'),('pack','game.zip'),('gif','clip.gif'),('ase','walk.aseprite'),('sheet','sheet.png')]:
        export(key,filename)
    assert Image.open(OUT/'pose.png').size==(96,96)
    assert Image.open(OUT/'clip.gif').n_frames==10
    with zipfile.ZipFile(OUT/'game.zip') as z:
        doc=json.loads(z.read(next(x for x in z.namelist() if x.endswith('json'))))
        assert len(doc['frames'])==10
    page.set_input_files('#projectInput',OUT/'modified.khop')
    expect(page.locator('#toast')).to_contain_text('Đã mở')
    go('first')
    assert page.locator('#clips button').count()==9
    for w,h in [(1700,970),(1440,900),(1366,768),(1280,720),(1024,700)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(180)
        dims=page.evaluate("""()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,
            ...Array.from(document.querySelectorAll('.stageHead,.stageFoot,.playHead,.tabHead,.top')).map(x=>x.scrollWidth-x.clientWidth)]""")
        assert dims[0]<=w and dims[1]<=h and max(dims[2:])<5,(w,h,dims)
        shot('size-'+str(w))
    assert not issues,issues
    print('PASS all exports, reloaded imported clips, checked 5 desktop sizes, no page errors or network requests.',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=browser_name,headless=True)
        page=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
        try:
            suite(page)
        except Exception:
            page.screenshot(path=OUT/'error.png')
            print(page.locator('#toast').inner_text(),page.locator('#modal').inner_text()[:400] if page.locator('#modal').is_visible() else '',flush=True)
            traceback.print_exc()
            sys.exit(1)
        finally:
            browser.close()
