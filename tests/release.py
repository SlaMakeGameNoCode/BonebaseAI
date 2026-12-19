"""Smoke-test the exact ZIP to be downloaded, offline in a fresh user profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect
import base64, json, sys

ROOT=Path(__file__).resolve().parents[1]
release=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'build/Khop2D-1.4.zip')
with TemporaryDirectory(prefix='Khớp 2D ') as d, sync_playwright() as pw:
    folder=Path(d)
    with ZipFile(release) as z:
        assert z.testzip() is None
        for name in z.namelist():
            path=(folder/name).resolve()
            assert path.is_relative_to(folder)
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(z.read(name))
    assert (folder/'Khop2D.html').read_bytes()==(ROOT/'Khop2D.html').read_bytes()
    samples=folder/'samples'
    example=json.loads((samples/'Salute.khop').read_text('utf-8'))
    assert example['project']['active']=='salute' and example['version']==2
    assert not example['assets'] and len(example['project']['clips'][-1]['tracks'])==6
    assert len(list((samples/'Parts').glob('*.png')))==17
    with ZipFile(samples/'Guardian.parts.zip') as kit:
        for p in (samples/'Parts').glob('*.png'):
            assert kit.read(p.name)==p.read_bytes()
    for browser_name in ('chrome','msedge'):
        browser=pw.chromium.launch(channel=browser_name)
        page=browser.new_page(offline=True,viewport={'width':1366,'height':768})
        page.set_default_timeout(16000)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('request',lambda request:errors.append(request.url) if request.url.startswith(('http:','https:')) else None)
        page.goto((folder/'Khop2D.html').as_uri())
        expect(page.locator('#partCount')).to_have_text('17/17')
        page.set_input_files('#motionInput',samples/'Wave-Kick.glb')
        page.check('#importAll')
        page.click('#acceptModal')
        expect(page.locator('#clips [data-clip]')).to_have_count(7)
        page.click('[data-do="outfits"]')
        page.click('[data-outfit="empty"]')
        expect(page.locator('#partCount')).to_have_text('0/17')
        page.locator('#board').evaluate("""(el,data)=>{
            const dt=new DataTransfer();
            const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
            dt.items.add(new File([raw],"Guardian.parts.zip",{type:"application/zip"}));
            for(const type of ["dragover","drop"])el.dispatchEvent(new DragEvent(type,
                {bubbles:true,cancelable:true,clientX:600,clientY:300,dataTransfer:dt}));
        }""",base64.b64encode((samples/'Guardian.parts.zip').read_bytes()).decode())
        page.locator('#outfitPreview').wait_for()
        page.click('#acceptModal')
        expect(page.locator('#partCount')).to_have_text('17/17')
        page.click('[data-clip="run"]')
        page.click('[data-do="first"]')
        first=page.locator('#scene').evaluate('c=>c.toDataURL()')
        with page.expect_download() as event:
            page.click('[data-do="save"]')
        saved=folder/(browser_name+'.khop')
        event.value.save_as(saved)
        data=json.loads(saved.read_text(encoding='utf-8'))
        assert len(data['project']['clips'])==7 and len(data['assets'])==17
        page.reload()
        page.set_input_files('#projectInput',saved)
        expect(page.locator('#clips [data-clip]')).to_have_count(7)
        page.click('[data-do="first"]')
        assert page.locator('#scene').evaluate('c=>c.toDataURL()')==first
        page.set_input_files('#projectInput',samples/'Salute.khop')
        page.wait_for_selector('[data-clip=salute]')
        page.click('[data-do=first]')
        page.click('[data-do=tracks]')
        expect(page.locator('.trackCell.keyed')).to_have_count(33)
        page.click('[data-track=upperR] [data-step="8"]')
        assert page.input_value('#keyValue0')=='-52'
        page.click('[data-do=cancelModal]')
        page.click('[data-do=sheet]')
        page.set_input_files('#sheetFile',samples/'Guardian-sheet.png')
        expect(page.locator('.sheetCell.changed')).to_have_count(17)
        page.click('#acceptModal')
        page.click('[data-do=tracks]')
        expect(page.locator('.trackCell.keyed')).to_have_count(33)
        page.click('[data-do=cancelModal]')
        page.set_input_files('#motionInput',samples/'Run.glb')
        page.click('#sourceSide')
        page.fill('#sourceFrames','10')
        page.click('#acceptModal')
        expect(page.locator('#strip button')).to_have_count(10)
        assert page.input_value('#yaw')=='90'
        for example_id,pinned in [('Plant',48),('Step',36),('Run-IK',6)]:
            page.set_input_files('#projectInput',samples/(example_id+'.khop'))
            expect(page.locator('[data-clip="demo-'+example_id.lower()+'"]')).to_be_visible()
            page.click('[data-do=first]')
            page.keyboard.press('i')
            expect(page.locator('.ikPanel')).to_be_visible()
            expect(page.locator('.planted')).to_have_count(pinned)
            page.click('[data-do=cancelModal]')
        for name,slot,count,pins in [('Ponytail','extra-hair',2,36),('Fox','bone-plume',4,16)]:
            f=samples/(name+'.khop')
            data=json.loads(f.read_text('utf-8'))
            assert data['version']==4 and not data['assets']
            assert (samples/(name+'.gif')).read_bytes().startswith(b'GIF89a')
            page.set_input_files('#projectInput',f)
            page.wait_for_selector('[data-part="'+slot+'"]')
            page.click('[data-do=first]')
            page.keyboard.press('i')
            expect(page.locator('[data-leg]')).to_have_count(count)
            expect(page.locator('.planted')).to_have_count(pins)
            page.click('[data-do=cancelModal]')
            page.click('[data-part="'+slot+'"]')
            page.click('[data-do=springs]')
            expect(page.locator('#springOn')).to_be_checked()
            page.click('[data-do=cancelModal]')
            page.click('[data-part=head]');page.click('[data-do=views]')
            page.click('[data-turn=back]')
            expect(page.locator('#activeView')).to_contain_text('Sau')
            page.click('[data-do=cancelModal]')
            if name=='Ponytail':
                page.click('[data-do=export]');page.select_option('#type','parts')
                with page.expect_download() as outfit:page.click('#acceptModal')
                outfit.value.save_as(folder/'hair.parts.zip')
            else:
                page.click('[data-do=outfits]');page.click('[data-outfit=empty]')
                expect(page.locator('#partCount')).to_have_text('0/16')
                page.click('[data-do=contacts]')
                expect(page.locator('.planted')).to_have_count(16)
                page.click('[data-do=cancelModal]')
        # The artist can transfer a full kit onto mocap without losing the source or the planted intervals.
        page.set_input_files('#projectInput',samples/'Run-IK.khop')
        page.wait_for_selector('[data-clip=demo-run-ik]')
        page.set_input_files('#batchInput',folder/'hair.parts.zip')
        page.wait_for_selector('#outfitPreview');page.click('#acceptModal')
        expect(page.locator('[data-part=extra-hair]')).to_be_visible()
        page.click('[data-do=contacts]')
        expect(page.locator('.planted')).to_have_count(6)
        page.click('[data-do=cancelModal]')
        with page.expect_download() as combined:page.click('[data-do=save]')
        actual=json.loads(combined.value.path().read_text('utf-8'))['project']
        source=json.loads((samples/'Run-IK.khop').read_text('utf-8'))['project']
        assert source['clips']==actual['clips']
        assert set(actual['springs'])=={'scarf','bone-hair'}
        assert set(actual['parts'][0]['views'])=={'side','back'}
        assert not errors,errors
        browser.close()
        print('PASS',browser_name,'offline from ZIP, 17 images + 7 clips, 33 sample keys preserved across sheet import, GLB run at 90 degrees and 5 IK projects including hair, four legs, directional images and a full kit transferred onto mocap.',flush=True)
