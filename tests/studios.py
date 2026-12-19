"""Test a packaged editor as an offline user. No source modules or debug hooks."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from PIL import Image
from io import BytesIO
import base64, json, sys, os, zipfile
ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')
BROWSER=os.environ.get('TEST_BROWSER','chrome')
OUT=ROOT/'checks'/('studios-'+BROWSER)
OUT.mkdir(exist_ok=True,parents=True)
def run(page):
    problems=[]
    page.on('pageerror',lambda e:problems.append(str(e)))
    page.on('request',lambda r:problems.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.on('console',lambda msg:print(msg.text[:160],flush=True) if msg.type in ('error','warning') else None)
    page.set_default_timeout(11500)
    def enter():
        page.goto(APP.as_uri())
        go('first')
    def go(key):
        page.locator('[data-do="'+key+'"]:visible').first.click()
    def shot(name):
        page.screenshot(path=OUT/(name+'.png'))
    def accept():
        page.click('#acceptModal')
        expect(page.locator('#modal')).not_to_be_visible()
    def output(name,trigger):
        with page.expect_download() as event: trigger()
        path=OUT/name
        event.value.save_as(path)
        return path
    def save(name):
        file=output(name+'.khop',lambda:go('save'))
        return json.loads(file.read_text('utf-8'))['project']
    def canvas(name):
        url=page.locator('#'+name).evaluate('c=>c.toDataURL()')
        return Image.open(BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')
    def digest(name='scene'):
        return canvas(name).tobytes()
    def choose_file(el,path):
        page.set_input_files('#'+el,path)
    def field(el,value):
        page.fill('#'+el,str(value))
        page.locator('#'+el).blur()
    def drag(a,b):
        page.mouse.move(*a);page.mouse.down()
        page.mouse.move(*b,steps=7)
        page.mouse.up()
    def hotkey(key):page.keyboard.press(key)
    def select_clip(name):
        page.click('[data-clip="'+name+'"]')
        go('first')
    def sample_atlas():
        go('export')
        page.select_option('#type','pack')
        path=output('key-animation.zip',accept)
        with zipfile.ZipFile(path) as z:
            img=Image.open(BytesIO(z.read(next(n for n in z.namelist() if n.endswith('.png'))))).convert('RGBA')
            info=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json'))))
        return img,info
    enter()
    assert not problems,problems

    def tile(name,x=.5,y=.5):
        r=page.locator('[data-sheet-part="'+name+'"]').bounding_box()
        return (r['x']+r['width']*x,r['y']+r['height']*y)
    def ink(col):
        page.locator('#sheetColor').evaluate(" (el,color)=>{el.value=color;el.dispatchEvent(new Event('input',{bubbles:true}))}",col)
    def brush(tool):page.click('[data-sheet-tool="'+tool+'"]')
    original=digest()
    hotkey('b')
    page.wait_for_selector('#sheetPad')
    assert page.locator('.sheetCell').count()==17
    expect(page.locator('#acceptModal')).to_be_disabled()
    board=digest('sheetPad')
    page.click('#studioPlay')
    page.click('#studioPrev')
    page.locator('#studioSeek').fill('0')
    assert digest('sheetPreview')==original
    # Export a clean reference sheet before the edits.
    atlas=output('Fox-parts.png',lambda:page.click('#sheetSave'))
    assert Image.open(atlas).convert('RGBA').tobytes()==board
    page.click('#sheetPins');page.click('#sheetGrid')
    assert digest('sheetPad')==board
    page.click('#sheetPins');page.click('#sheetGrid')
    ink('#bf00ff')
    page.select_option('#sheetSize','3')
    drag(tile('head',.37,.44),tile('head',.63,.44))
    one=digest('sheetPad')
    assert one!=board
    assert page.locator('.sheetCell.changed').count()==1
    needle=(191,0,255,255)
    assert list(canvas('sheetPreview').getdata()).count(needle)>0
    ink('#00e7be')
    drag(tile('chest',.42,.45),tile('chest',.6,.5))
    two=digest('sheetPad')
    assert two!=one
    assert page.locator('.sheetCell.changed').count()==2
    hotkey('Control+z');assert digest('sheetPad')==one
    hotkey('Control+y');assert digest('sheetPad')==two
    # A stroke crossing a boundary must not paint on the next part.
    drag(tile('head',.8,.3),tile('scarf',.7,.43))
    assert page.locator('.sheetCell.changed').count()==2
    page.click('#studioUndo');assert digest('sheetPad')==two
    brush('sample');page.mouse.click(*tile('head',.48,.44))
    assert page.input_value('#sheetColor')=='#bf00ff'
    brush('fill');page.mouse.click(*tile('scarf',.5,.5))
    assert page.locator('.sheetCell.changed').count()==3
    page.click('#studioUndo');assert digest('sheetPad')==two
    page.mouse.click(*tile('head',.48,.44),button='right')
    assert digest('sheetPad')!=two
    page.click('#studioUndo');assert digest('sheetPad')==two
    page.click('#atlasIn');page.click('#atlasFit')
    file2=output('Fox-custom.png',lambda:page.click('#sheetSave'))
    assert Image.open(file2).convert('RGBA').tobytes()==two
    shot('paint-sheet')
    for name in ['idle','walk','run','jump','slash']:
        page.select_option('#sheetClip',name)
        assert needle in canvas('sheetPreview').getdata(),name
    go('cancelModal')
    assert digest()==original
    go('sheet')
    choose_file('sheetFile',file2)
    expect(page.locator('.sheetCell.changed')).to_have_count(2)
    page.click('#studioUndo');assert digest('sheetPad')==board
    page.click('#studioRedo');assert digest('sheetPad')==two
    accept()
    go('first')
    changed=digest()
    assert changed!=original
    go('undo');go('first');assert digest()==original
    go('redo');go('first');assert digest()==changed
    save('repainted')
    page.reload();choose_file('projectInput',OUT/'repainted.khop')
    expect(page.locator('#outfitName')).to_have_text('Tùy chỉnh')
    go('first');assert digest()==changed
    go('sheet');assert digest('sheetPad')==two
    choose_file('sheetFile',atlas)
    expect(page.locator('.sheetCell.changed')).to_have_count(2)
    accept();go('first');assert digest()==original
    # Use a bare rig as a drawing template, then reload an entire PNG outfit.
    go('outfits');page.click('[data-outfit=empty]')
    go('sheet')
    choose_file('sheetFile',atlas)
    expect(page.locator('.sheetCell.changed')).to_have_count(17)
    accept()
    expect(page.locator('#partCount')).to_have_text('17/17')
    go('first');assert digest()==original
    assert not problems,problems
    print('PASS sheet: 17 parts from one PNG, 2 edits, 5 motions, markers, fill, eraser, eyedropper, stroke containment, cancel, undo, redo, PNG and project round trips.',flush=True)

    go('outfits');page.click('[data-outfit=tide]')
    go('first')
    guardian=digest()
    go('sheet')
    blue=output('Guardian-parts.png',lambda:page.click('#sheetSave'))
    go('cancelModal')
    assert Image.open(blue).size==Image.open(atlas).size
    go('outfits');page.click('[data-outfit=ember]')
    go('outfits');page.click('[data-outfit=empty]')
    go('sheet')
    choose_file('sheetFile',blue)
    expect(page.locator('.sheetCell.changed')).to_have_count(17)
    accept()
    go('first')
    assert digest()==guardian,'Axe, helmet or other piece misaligned on the blank template'
    print('PASS both native sheets use the same blank rig.',flush=True)
    go('outfits');page.click('[data-outfit=ember]')

    def cell(name,frame):
        return page.locator(f'[data-track="{name}"] [data-step="{frame}"]')
    def at(name,frame):
        cell(name,frame).click()
        assert page.inner_text('#studioFrame').startswith(str(frame+1)+' /')
    def midpoint(el):
        box=el.bounding_box()
        return (box['x']+box['width']/2,box['y']+box['height']/2)
    def assert_angle(expected):
        actual=float(page.input_value('#keyValue0'))
        assert abs(actual-expected)<.025,(actual,expected)
    def key(name,frame,val,curve='linear'):
        at(name,frame)
        field('keyValue0',val)
        page.select_option('#keyCurve',curve)
        assert_angle(val)
        assert 'keyed' in cell(name,frame).get_attribute('class')
    def capture_frames(count):
        arr=[]
        for index in range(count):
            page.locator('[data-frame="'+str(index)+'"]').click()
            arr.append(digest())
        return arr
    def overlayHandle():
        # Locate the exact circular handle by its cyan pixels as painted on screen.
        canvasEl=page.locator('#keyOverlay')
        x,y=canvasEl.evaluate("""el=>{
          const {width:w,height:h}=el;
          const image=el.getContext('2d').getImageData(0,0,w,h).data;
          let best=0,bx=0,by=0;
          for(let y=0;y<h;y++){
            let run=0;
            for(let x=0;x<w;x++){
              const i=(y*w+x)*4;
              run=image[i]===109&&image[i+1]===251&&image[i+2]===213?run+1:0;
              if(run>best){best=run;bx=x-run/2;by=y}
            }
          }
          return [bx/w,by/h]
        }""")
        assert x>0 and y>0,(x,y)
        r=canvasEl.bounding_box()
        return r['x']+x*r['width'],r['y']+y*r['height']
    select_clip('run')
    ref=capture_frames(12)
    go('first')
    hotkey('k')
    page.wait_for_selector('#keyOverlay')
    assert page.locator('.trackLine').count()==19
    assert page.locator('.trackCell').count()==19*12
    assert page.locator('#acceptModal').is_disabled()
    assert digest('keyPixels')==ref[0]
    at('upperR',4)
    assert digest('keyPixels')==ref[4]
    cell('upperR',4).dblclick()
    assert page.locator('.trackCell.keyed').count()==1,'Double click did not create exactly one key'
    hotkey('Delete')
    assert page.locator('.trackCell.keyed').count()==0,'Delete a key'
    key('upperR',0,0)
    key('upperR',8,60)
    at('upperR',4);assert_angle(30)
    assert digest('keyPixels')!=ref[4]
    at('upperR',0);page.select_option('#keyCurve','hold')
    at('upperR',4);assert_angle(0)
    assert digest('keyPixels')==ref[4]
    at('upperR',0);page.select_option('#keyCurve','smooth')
    at('upperR',2);assert_angle(9.375)
    at('upperR',0);page.select_option('#keyCurve','linear')
    at('upperR',2);assert_angle(15)
    page.check('#keyWrap')
    at('upperR',10);assert_angle(30)
    page.uncheck('#keyWrap')
    at('upperR',8)
    page.click('#keyCopy')
    at('upperR',10)
    hotkey('Control+v');assert_angle(60)
    assert page.locator('.trackCell.keyed').count()==3
    hotkey('Control+z')
    assert page.locator('.trackCell.keyed').count()==2
    hotkey('Control+y')
    assert page.locator('.trackCell.keyed').count()==3
    cell('upperR',10).click(button='right')
    assert page.locator('.trackCell.keyed').count()==2
    drag(midpoint(cell('upperR',8)),midpoint(cell('upperR',6)))
    assert 'keyed' not in cell('upperR',8).get_attribute('class')
    assert 'keyed' in cell('upperR',6).get_attribute('class')
    at('upperR',3);assert_angle(30)
    page.click('#keyNext');assert_angle(60)
    page.click('#keyPrev');assert_angle(0)
    # Drag onto an occupied key. Both source and destination must survive.
    drag(midpoint(cell('upperR',6)),midpoint(cell('upperR',0)))
    assert page.locator('.trackCell.keyed').count()==2
    at('upperR',6);assert_angle(60)
    at('head',4);a,b=overlayHandle()
    drag((a,b),(a+20,b+8))
    assert 'keyed' in cell('head',4).get_attribute('class')
    head_turn=float(page.input_value('#keyValue0'))
    assert abs(head_turn)>4,head_turn
    at('root',5);a,b=overlayHandle()
    drag((a,b),(a+11,b-8))
    assert 'keyed' in cell('root',5).get_attribute('class')
    assert float(page.input_value('#keyValue0'))>0 and float(page.input_value('#keyValue1'))<0
    page.click('#resetRow')
    assert 'keyed' not in cell('root',5).get_attribute('class')
    hotkey('Control+z')
    assert 'keyed' in cell('root',5).get_attribute('class')
    at('upperR',4)
    shot('key-timeline')
    go('cancelModal')
    assert capture_frames(12)==ref
    go('first');go('tracks')
    key('upperR',0,0);key('upperR',5,33);key('upperR',11,0)
    key('head',5,12,'smooth')
    page.click('#poseFit')
    at('head',5)
    chosen=digest('keyPixels')
    shot('tracks')
    accept()
    assert digest()==chosen
    assert page.locator('#strip .edited').count()==3
    sequence=capture_frames(12)
    assert sequence!=ref
    go('undo');assert capture_frames(12)==ref
    go('redo');assert capture_frames(12)==sequence
    project=save('keyed')
    clip=next(clip for clip in project['clips'] if clip['id']=='run')
    assert [k['frame'] for k in clip['tracks']['upperR']]==[0,5,11]
    page.reload()
    choose_file('projectInput',OUT/'keyed.khop')
    expect(page.locator('#strip .edited')).to_have_count(3)
    assert capture_frames(12)==sequence
    image,info=sample_atlas()
    assert len(info['frames'])==12
    for i,frame in enumerate(info['frames']):
        rect=frame['frame']
        x,y,w,h=[rect[k] for k in ('x','y','w','h')]
        assert image.crop((x,y,x+w,y+h)).tobytes()==sequence[i],i
    field('frameCount',23)
    project=save('retimed')
    clip=next(clip for clip in project['clips'] if clip['id']=='run')
    assert [k['frame'] for k in clip['tracks']['upperR']]==[0,10,22]
    go('undo')
    assert capture_frames(12)==sequence
    print('PASS 19 rows, curves, loop, copy/paste, moving, collisions, dragging joint and root, cancel, undo/redo, retime, all 12 frames vs exported PNG.',flush=True)
    # Create an independent motion from a still, then switch the entire outfit.
    select_clip('idle')
    still=digest()
    go('makeMotion')
    field('actionName','Gật đầu')
    field('actionLength',10)
    go('acceptModal')
    page.wait_for_selector('#keyTable')
    at('head',0);assert digest('keyPixels')==still
    at('head',9);assert digest('keyPixels')==still
    key('head',0,-10);key('head',5,25,'smooth');key('head',9,-10)
    at('head',5)
    page.click('#studioPlay')
    page.wait_for_timeout(380)
    page.click('#studioPlay')
    assert page.inner_text('#studioFrame')!='6 / 10'
    accept()
    assert page.locator('#clips [data-clip]').count()==6
    nod=capture_frames(10)
    assert nod[0]==nod[-1] and len(set(nod))>=7
    save('new-action')
    page.reload();choose_file('projectInput',OUT/'new-action.khop')
    expect(page.locator('#clips [data-clip]')).to_have_count(6)
    assert capture_frames(10)==nod
    go('outfits');page.click('[data-outfit=tide]')
    other=capture_frames(10)
    assert other!=nod and other[0]==other[-1] and len(set(other))>=7
    print('PASS original action from a single pose, ten frames, saved and restored on two outfits.',flush=True)
    # Key a real imported skeleton, not only a built-in motion.
    choose_file('motionInput',ROOT/'samples'/'Wave-Kick.glb')
    page.select_option('#sourceClip','1')
    page.fill('#sourceFrames','10')
    accept()
    go('first')
    original_glb=capture_frames(10)
    go('tracks')
    key('lowerR',0,0);key('lowerR',4,-28);key('lowerR',9,0)
    at('lowerR',4)
    expected=digest('keyPixels')
    assert expected!=original_glb[4]
    accept();assert digest()==expected
    save('imported-keys')
    page.reload();choose_file('projectInput',OUT/'imported-keys.khop')
    expect(page.locator('#clips [data-clip]')).to_have_count(7)
    page.locator('[data-frame="4"]').click()
    assert digest()==expected
    assert not problems,problems
    print('PASS imported GLB, bone tracks, reopen, zero network requests and page errors.',flush=True)

    # Recreate the constraints of the second recording using a self-authored running cycle.
    go('rigTab')
    page.select_option('#size','64')
    e=page.locator('input[type=number][data-prop=legs]')
    e.fill('70');e.blur()
    choose_file('motionInput',ROOT/'samples'/'Run.glb')
    expect(page.locator('#matchInfo')).to_contain_text('14/14')
    expect(page.locator('#sourceCycle')).to_be_checked()
    box=page.locator('#importPreview').bounding_box()
    drag((box['x']+40,box['y']+90),(box['x']+75,box['y']+90))
    assert page.input_value('#sourceYaw')!='55'
    page.click('#sourceSide')
    page.fill('#sourceFrames','10')
    assert page.input_value('#sourceYaw')=='90'
    shot('run-import')
    accept()
    go('first')
    run=capture_frames(10)
    assert len(set(run))==10 and canvas('scene').size==(64,64)
    assert page.input_value('#yaw')=='90'
    assert page.input_value('input[type=number][data-prop=legs]')=='70'
    shot('short-run')
    go('tracks')
    key('upperR',5,15)
    key('chest',5,8)
    key('root',5,-1)
    at('upperR',5)
    accept()
    still=digest()
    go('makeMotion');field('actionLength',10)
    go('acceptModal')
    page.wait_for_selector('#keyTable')
    at('upperR',8)
    assert digest('keyPixels')==still
    go('cancelModal')
    assert digest()==still
    assert not problems,problems
    print('PASS 64x64, 90 degrees, legs 70%, 14 joints, 10 different running frames, posed retargeting on new action.',flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=BROWSER)
    page=browser.new_page(offline=True,accept_downloads=True,viewport={'width':1366,'height':768})
    try:
        run(page)
    except Exception:
        page.screenshot(path=OUT/'studio-error.png')
        print('Error text',page.locator('#modalMessage, #toast').all_inner_texts(),flush=True)
        raise
    finally:
        browser.close()
