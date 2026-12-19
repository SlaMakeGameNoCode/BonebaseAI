"""Live edits must follow every clip and survive native project reload."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys, json
root=Path(__file__).resolve().parents[1]
out=root/'checks'/'paint'
out.mkdir(exist_ok=True,parents=True)
app=(root/(sys.argv[1] if len(sys.argv)>1 else 'build/Khop2D.html')).resolve()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':1366,'height':768})
    page.set_default_timeout(7000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def go(k):page.locator('[data-do="'+k+'"]').first.click()
    def color_pixels():
        return page.locator('#scene').evaluate("""canvas=>{
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        let count=0;for(let j=0;j<data.length;j+=4)if(data[j]===180&&data[j+1]===0&&data[j+2]===247)count++;
        return count;
        }""")
    def digest(node):return page.locator('#'+node).evaluate('c=>c.toDataURL()')
    try:
        page.goto(app.as_uri())
        go('first');before=digest('scene')
        go('paint');page.wait_for_timeout(230)
        go('cancelModal');assert digest('scene')==before
        go('paint')
        pad=page.locator('#paintPad')
        page.locator('#inkColor').evaluate("""el=>{el.value='#b400f7';el.dispatchEvent(new Event('input'))}""")
        target=pad.bounding_box();x,y=target['x'],target['y'];w,h=target['width'],target['height']
        original=digest('paintPad')
        page.mouse.move(x+w*.28,y+h*.37);page.mouse.down()
        page.mouse.move(x+w*.81,y+h*.37,steps=10);page.mouse.up()
        marked=digest('paintPad')
        assert marked!=original
        page.keyboard.press('Control+z');assert digest('paintPad')==original
        page.keyboard.press('Control+y');assert digest('paintPad')==marked
        page.click('#inkMargin')
        assert page.inner_text('#inkSize')=='30 × 32 px'
        page.click('#inkUndo')
        page.wait_for_timeout(200);page.screenshot(path=out/'editor.png')
        go('acceptModal')
        expect(page.locator('#modal')).not_to_be_visible()
        for id in ['idle','walk','run','slash','jump']:
            page.locator('[data-clip="'+id+'"]').click()
            assert color_pixels()>=4,id
        page.locator('[data-clip=run]').click()
        after=digest('scene')
        assert after!=before
        with page.expect_download() as download:go('save')
        download.value.save_as(out/'marked.khop')
        go('undo')
        assert digest('scene')==before
        page.set_input_files('#projectInput',out/'marked.khop')
        expect(page.locator('#toast')).to_contain_text('Đã mở')
        go('first')
        assert digest('scene')==after
        assert not errors,errors
        print('PASS live paint, pen, margin, undo, redo, 5 clip updates, save/reload')
    except Exception:
        print(errors);page.screenshot(path=out/'error.png');raise
    finally:
        browser.close()
