"""Exercise outfit changes through the released UI and compare all output pixels."""
from pathlib import Path
import os, io, sys, json, zipfile, re
from PIL import Image
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
app=(root/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')).resolve()
out=root/'checks'/'reassembly'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.environ.get('TEST_BROWSER','chrome'))
    page=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
    page.set_default_timeout(15000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto(app.as_uri())
    def go(name):
        page.locator('[data-do="'+name+'"]:visible').first.click()
    def accept():
        page.click('#acceptModal')
        expect(page.locator('#modal')).to_be_hidden()
    def export(kind,name):
        go('export')
        page.select_option('#type',kind)
        if kind=='pack':page.select_option('#scope','all')
        with page.expect_download() as d:accept()
        d.value.save_as(out/name)
        return out/name
    def outfit(theme):
        go('outfits')
        page.click('[data-outfit="'+theme+'"]')
    def sheet(name):
        f=export('pack',name+'.zip')
        with zipfile.ZipFile(f) as z:
            png,=filter(lambda s:s.endswith('.png'),z.namelist())
            data,=filter(lambda s:s.endswith('.json'),z.namelist())
            meta=json.loads(z.read(data))
            image=Image.open(io.BytesIO(z.read(png))).convert('RGBA')
        return len(meta['frames']),image.size,image.tobytes()
    def attach(path):
        page.set_input_files('#batchInput',path)
        page.locator('#outfitPreview').wait_for()
        page.wait_for_timeout(200)
        accept()
    def compare(original,name):
        new=sheet(name)
        assert original==new,f'{name}: output changed when attaching the outfit'
        print('PASS',name,original[0],'frames pixel-exact.',flush=True)
    try:
        go('first')
        for theme in ['ember','tide']:
            outfit(theme)
            ref=sheet(theme)
            assert ref[0]==86
            parts=export('parts',theme+'.parts.zip')
            folder=out/theme
            folder.mkdir(exist_ok=True)
            paths=[]
            with zipfile.ZipFile(parts) as z:
                for name in z.namelist():
                    assert name=='parts.json' or re.fullmatch(r'[A-Za-z]+\.png',name)
                    (folder/name).write_bytes(z.read(name))
                    if name.endswith('.png'):paths.append(folder/name)
            assert len(paths)==17
            outfit('empty')
            page.set_input_files('#batchInput',sorted(paths))
            expect(page.locator('#mapSummary')).to_contain_text('17/17')
            accept()
            assert page.inner_text('#partCount')=='17/17'
            compare(ref,theme+'-loose')
            outfit('empty')
            attach(parts)
            compare(ref,theme+'-kit')
            go('undo')
            assert page.inner_text('#partCount')=='0/17'
            go('redo')
            assert page.inner_text('#partCount')=='17/17'
        # Round-trip nonstandard pins, a custom layer and reflection with the motion set intact.
        page.click('[data-part=head] .partName')
        go('duplicatePart')
        page.fill('#newName','Mũ dự phòng')
        accept()
        go('flipPart')
        box=page.locator('#anchor').bounding_box()
        x=box['x']+box['width']*.5
        y=box['y']+box['height']*.8
        page.mouse.move(x,y);page.mouse.down()
        page.mouse.move(x+13,y-9,steps=5);page.mouse.up()
        page.set_input_files('#motionInput',root/'samples'/'Wave-Kick.glb')
        page.check('#importAll')
        accept()
        custom=export('parts','custom.parts.zip')
        ref=sheet('custom')
        assert ref[0]>86
        with zipfile.ZipFile(custom) as z:
            parts=json.loads(z.read('parts.json'))
            assert parts[-1]['name']=='Mũ dự phòng' and parts[-1]['mirror']
            assert (parts[-1]['ax'],parts[-1]['ay'])!=(parts[0]['ax'],parts[0]['ay'])
            packed=out/'repacked.zip'
            loose=[]
            with zipfile.ZipFile(packed,'w',zipfile.ZIP_DEFLATED) as f:
                for name in z.namelist():
                    f.writestr('folder/'+name,z.read(name))
                    loose.append({'name':name,'mimeType':'application/json' if name=='parts.json' else 'image/png','buffer':z.read(name)})
        outfit('empty')
        page.set_input_files('#batchInput',custom)
        page.locator('#outfitPreview').wait_for()
        page.wait_for_timeout(300)
        page.screenshot(path=out/'preview.png')
        go('cancelModal')
        assert page.inner_text('#partCount')=='0/17'
        for label,source in [('custom-original',custom),('custom-repacked',packed),('custom-files',loose)]:
            outfit('empty')
            attach(source)
            assert page.inner_text('#partCount')=='18/18'
            assert page.locator('#clips [data-clip]').count()==7
            compare(ref,label)
        replacement=next(file for file in loose if file['name']=='chest.png')
        replacement['buffer']=(out/'ember'/'chest.png').read_bytes()
        attach(loose)
        edited=sheet('after-repaint')
        assert edited[0]==ref[0] and edited[2]!=ref[2]
        go('undo')
        compare(ref,'undo-repaint')
        assert not errors,errors
        print('PASS cancel, undo, redo, custom accessories, 7 motions, ZIP / deflate / JSON + PNG.',flush=True)
    except Exception:
        page.screenshot(path=out/'error.png')
        print('Browser errors:',errors,flush=True)
        raise
    finally:
        browser.close()
