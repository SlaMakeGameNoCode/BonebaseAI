"""Open a real 1.1 save and compare the rendered pixels, including hand edits."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright,expect
from PIL import Image
import os,sys,json
ROOT=Path(__file__).resolve().parents[1]
app=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')
with TemporaryDirectory(prefix='Khop-compat-') as temp, sync_playwright() as pw:
    folder=Path(temp)
    browser=pw.chromium.launch(channel=os.environ.get('TEST_BROWSER','chrome'))
    page=browser.new_page(offline=True,viewport={'width':1440,'height':900},accept_downloads=True)
    page.set_default_timeout(16000)
    problems=[]
    page.on('pageerror',lambda e:problems.append(str(e)))
    def go(name):page.locator('[data-do="'+name+'"]:visible').first.click()
    def wait_loaded():expect(page.locator('#clips [data-clip]')).to_have_count(7)
    def export(name):
        go('export')
        page.select_option('#type','sheet')
        page.select_option('#scope','all')
        with page.expect_download() as d:go('acceptModal')
        d.value.save_as(folder/name)
        image=Image.open(folder/name).convert('RGBA')
        return (image.size,image.tobytes())
    def save(name):
        with page.expect_download() as d:go('save')
        d.value.save_as(folder/name)
        return json.loads((folder/name).read_text('utf-8'))
    def open_save(name):
        page.goto(app.as_uri())
        page.set_input_files('#projectInput',folder/name)
        wait_loaded();go('first')
    with ZipFile(ROOT/'downloads'/'Khop2D-1.1.zip') as z:
        (folder/'old.html').write_bytes(z.read('Khop2D.html'))
        (folder/'head.png').write_bytes(z.read('samples/Parts/head.png'))
    page.goto((folder/'old.html').as_uri())
    go('first')
    page.set_input_files('#batchInput',folder/'head.png')
    go('acceptModal')
    page.set_input_files('#motionInput',ROOT/'samples'/'Wave-Kick.glb')
    page.check('#importAll')
    go('acceptModal');wait_loaded()
    page.locator('[data-clip=walk]').click();go('first')
    page.locator('[data-frame="4"]').click()
    go('rigTab');go('editPose')
    cv=page.locator('#guide')
    x,y=cv.evaluate("""c=>{
       const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       for(let i=0;i<p.length;i+=4)
         if(p[i]===131&&p[i+1]===255&&p[i+2]===224)return [(i/4%c.width)/c.width,Math.floor(i/4/c.width)/c.height]
    }""")
    box=cv.bounding_box();x=box['x']+x*box['width'];y=box['y']+y*box['height']
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-12,y+4,steps=4);page.mouse.up()
    go('editPose')
    old=save('legacy.khop')
    assert old['version']==1 and len(old['assets'])==1 and old['project']['clips'][1]['edits']['4']
    before=export('before.png')
    open_save('legacy.khop')
    after=export('after.png')
    assert before==after,'A legacy frame changed when loaded'
    go('tracks')
    page.click('[data-track="head"] [data-step="4"]')
    expect(page.locator('#clearExact')).to_be_visible()
    page.click('#clearExact')
    page.click('#studioUndo')
    expect(page.locator('#clearExact')).to_be_visible()
    page.click('[data-track="upperR"] [data-step="7"]')
    page.fill('#keyValue0','25');page.locator('#keyValue0').blur()
    with page.expect_download() as d:page.keyboard.press('Control+s')
    d.value.save_as(folder/'upgraded.khop')
    upgraded=json.loads((folder/'upgraded.khop').read_text('utf-8'))
    clip=upgraded['project']['clips'][1]
    assert upgraded['version']==2 and clip['tracks']['upperR'][0]['v'][0]==25
    assert clip['edits']==old['project']['clips'][1]['edits']
    with_keys=export('with_keys.png')
    assert with_keys!=before
    page.reload()
    open_save('upgraded.khop')
    assert export('reloaded.png')==with_keys
    assert not problems,problems
    count=sum(c['frames'] for c in old['project']['clips'])
    print('PASS 1.1 -> 1.2,',count,'frames unchanged, legacy pose retained after adding tracks, Ctrl+S save and reload.')
    browser.close()
