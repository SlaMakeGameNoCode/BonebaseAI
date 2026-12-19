"""Author the bundled example through the same offline controls as the user."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from PIL import Image
import json, sys, os
ROOT=Path(__file__).resolve().parents[1]
app=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')
out=ROOT/'checks'/'example'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('TEST_BROWSER','chrome'))
    page=b.new_page(offline=True,accept_downloads=True,viewport={'width':1440,'height':900})
    issues=[]
    page.on('pageerror',lambda err:issues.append(str(err)))
    page.set_default_timeout(17000)
    page.goto(app.as_uri())
    def go(name):page.locator('[data-do="'+name+'"]:visible').first.click()
    def download(name,action):
        with page.expect_download() as data:action()
        data.value.save_as(out/name)
    def field(name,value):
        page.locator('#'+name).fill(str(value))
        page.locator('#'+name).blur()
    def cell(bone,frame):return page.locator(f'[data-track="{bone}"] [data-step="{frame-1}"]')
    def goTo(bone,frame):cell(bone,frame).click()
    def key(bone,frame,value):
        goTo(bone,frame);field('keyValue0',value)
        assert 'keyed' in cell(bone,frame).get_attribute('class')
    def current_frame(n):page.locator(f'[data-frame="{n-1}"]').click()
    def setTheme(name):go('outfits');page.click('[data-outfit="'+name+'"]')
    go('first')
    for theme,name in [('tide','Guardian'),('ember','Fox')]:
        setTheme(theme)
        go('sheet')
        download(name+'-sheet.png',lambda:page.click('#sheetSave'))
        if theme=='ember':
            page.click('#studioPlay')
            page.locator('#studioSeek').fill('0')
            page.screenshot(path=out/'sheet.png')
        go('cancelModal')
    assert Image.open(out/'Guardian-sheet.png').size==Image.open(out/'Fox-sheet.png').size
    page.locator('[data-clip=idle]').click()
    go('first')
    field('projectName','Chào kiếm')
    go('makeMotion')
    field('actionName','Chào kiếm')
    field('actionLength',24);field('actionRate',12)
    go('acceptModal')
    page.locator('#keyTable').wait_for()
    motions={
        'upperR':[(1,0),(5,-23),(9,-52),(15,-47),(21,-12),(24,0)],
        'lowerR':[(1,0),(6,-8),(10,-18),(14,-23),(19,-11),(24,0)],
        'weaponR':[(1,0),(7,7),(10,17),(16,13),(20,-7),(24,0)],
        'head':[(1,0),(7,-7),(13,12),(18,5),(24,0)],
        'chest':[(1,0),(7,-4),(13,6),(19,2),(24,0)],
        'scarf':[(1,0),(6,10),(14,-12),(20,8),(24,0)]
    }
    for bone,keys in motions.items():
        for f,v in keys:
            if v==0:
                goTo(bone,f);page.click('#keyAdd')
            else:key(bone,f,v)
    page.click('#poseFit')
    goTo('upperR',10)
    page.locator('#keyScroll').evaluate('e=>e.scrollTop=0')
    page.mouse.move(800,44)
    page.screenshot(path=out/'keys.png')
    go('acceptModal')
    expect(page.locator('#modal')).to_be_hidden()
    download('Salute.khop',lambda:go('save'))
    # Stable example ID for rebuilding the same offline project.
    path=out/'Salute.khop'
    data=json.loads(path.read_text('utf-8'))
    project=data['project']
    assert not data['assets'] and project['clips'][-1]['kind']=='pose'
    project['active']=project['clips'][-1]['id']='salute'
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    page.reload()
    page.set_input_files('#projectInput',path)
    expect(page.locator('[data-clip=salute]')).to_be_visible()
    go('first')
    current_frame(10)
    page.screenshot(path=out/'home.png')
    go('export');page.select_option('#type','gif')
    download('Salute.gif',lambda:go('acceptModal'))
    gif=Image.open(out/'Salute.gif')
    assert gif.n_frames==24
    assert not issues,issues
    b.close()
    print('Created two editable sheets and a 24-frame salute with',sum(map(len,motions.values())),'keys on',len(motions),'bones.',flush=True)
