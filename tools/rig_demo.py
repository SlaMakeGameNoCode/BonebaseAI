"""Record the actual rig, directional sprite, spring and contact controls."""
from playwright.sync_api import expect

def rig_steps(page,samples,go,click,pause,target):
    cues=[]
    def cue(number,title,text):
        cues.append((page.evaluate('Date.now()/1000'),number,title,text))
    def load(stem,selector):
        with page.expect_file_chooser() as ev:go('open')
        ev.value.set_files(samples/(stem+'.khop'))
        page.wait_for_selector(selector)
        pause(1300)
    def adjust(id,ratio):
        rect=page.locator('#'+id).bounding_box()
        y=rect['y']+rect['height']/2
        x=rect['x']+rect['width']*ratio
        page.mouse.move(x,y,steps=10);pause(260);page.mouse.click(x,y)
    cue(1,'Bước chân','Mở Step.khop. Chân trái đứng yên khi chân phải bước tới rồi về.')
    pause(600);load('Step','[data-clip=demo-step]');pause(1050)
    cue(1,'Chân trụ','Bấm Ghim chân hoặc nhấn I. Chân trái được giữ suốt 24 khung.')
    go('contacts');click('#studioPlay');pause(2000);go('cancelModal')
    cue(2,'Tạo xương','Nhấn R hoặc bấm Tạo xương. Chọn Tóc để gắn thêm tóc vào đầu.')
    go('rigEdit');pause(480);click('[data-add-bone=hair]');pause(800)
    cue(2,'Nối vào đầu','Dời điểm gắn A hoặc kéo đầu B. Thanh Độ dài chỉnh độ dài xương.')
    adjust('boneLength',.21);pause(1300);go('acceptModal');pause(600)
    cue(3,'Lò xo','Mở Lò xo. Bên phải là chuyển động có thêm độ trễ của tóc.')
    go('springs');pause(2200)
    cue(3,'Chỉnh tóc','Thử giảm độ cứng, tăng gió rồi xem hai bên trước khi áp dụng.')
    adjust('speed',.24);adjust('wind',.6);pause(2300);go('acceptModal');pause(650)
    cue(4,'Đổi hình','Chọn Đầu rồi mở Ảnh theo hướng. Mỗi hướng dùng một ảnh riêng.')
    click('[data-part=head] .partName');go('views');pause(600);click('#threeHeads');pause(550)
    cue(4,'Xem ba góc','Bấm từng ô hoặc Tự xoay để xem mặt trước, nghiêng và sau.')
    click('[data-turn=side]');pause(550);click('[data-turn=back]');pause(500)
    click('#rotateView');pause(3600);click('[data-turn=side]');go('acceptModal');pause(900)
    cue(5,'Bốn chân','Mở Fox.khop. Mẫu có năm động tác và đuôi chuyển động theo đà.')
    load('Fox','[data-part=bone-plume]')
    click('[data-clip=run]');pause(1420);click('[data-clip=slash]');pause(1550)
    cue(5,'Ghim từng chân','Cả bốn chân có hàng riêng. Kéo chọn đoạn rồi bấm Ghim.')
    click('[data-clip=walk]');go('contacts')
    expect(page.locator('.planted')).to_have_count(16)
    click('[data-track=palmR] [data-step="10"]')
    pause(850);click('#studioPlay');pause(2250);go('cancelModal')
    cue(5,'Lưu dự án','Ctrl + S giữ cả bộ xương, ảnh theo hướng, ghim chân và lò xo.')
    with page.expect_download() as download:go('save')
    assert download.value.path().stat().st_size>1500
    page.mouse.move(720,117,steps=10);pause(1800)
    return cues
