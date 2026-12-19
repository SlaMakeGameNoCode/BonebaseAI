"""Record the foot pin and step controls in an isolated offline tab."""
from playwright.sync_api import expect

def contact_steps(page,samples,go,click,pause,target):
    cues=[]
    def cue(n,title,text):
        cues.append((page.evaluate('Date.now()/1000'),n,title,text))
    def load(name):
        with page.expect_file_chooser() as fc:go('open')
        fc.value.set_files(samples/(name+'.khop'))
        page.wait_for_selector('[data-clip="demo-'+name.lower()+'"]')
        pause(800)
    def frame(f):click('#keyRuler [data-step="'+str(f-1)+'"]')
    def drag(a,b):
        page.mouse.move(*a,steps=8);pause(180);page.mouse.down()
        page.mouse.move(*b,steps=13);pause(120);page.mouse.up()
    cue(1,'Chân trụ','Mở Plant.khop. Hai bàn chân đứng yên khi nhân vật hạ hông.')
    pause(600);load('Plant');pause(1800)
    cue(1,'Ghim hai chân','Bấm Ghim chân hoặc nhấn I. Hai dải màu là hai khoảng giữ chân.')
    go('contacts');frame(12);pause(1200)
    cue(2,'Hạ hông','Sang Mốc xương. Thử kéo chấm ở hông xuống rồi xem hai gối tự gập.')
    click('#keyRotateMode')
    click('[data-track=root] [data-step="11"]')
    cv=page.locator('#keyOverlay')
    def marker(foot):
        x,y=cv.evaluate("""(c,foot)=>{
          const {width:w,height:h}=c,px=c.getContext('2d').getImageData(0,0,w,h).data;
          const pts=[],t=foot?[112,241,203]:[109,251,213];
          for(let y=0;y<h;y++)for(let x=0;x<(foot?w*.47:w);x++){
            const i=(y*w+x)*4;
            if(px[i]===t[0]&&px[i+1]===t[1]&&px[i+2]===t[2])pts.push([x,y]);
          }
          const yy=pts.map(a=>a[1]);
          const cy=foot?Math.max(...yy)-28:(Math.min(...yy)+Math.max(...yy))/2;
          const xx=pts.filter(a=>Math.abs(a[1]-cy)<5).map(a=>a[0]);
          return [(Math.min(...xx)+Math.max(...xx))/2/w,cy/h]
        }""",foot)
        box=cv.bounding_box()
        return (box['x']+x*box['width'],box['y']+y*box['height'])
    x,y=marker(False);drag((x,y),(x+6,y+15));pause(450)
    assert float(page.input_value('#keyValue1'))>6
    click('#keyPinMode')
    expect(page.locator('#ikSlip')).to_have_text('Lệch 0 px')
    click('#studioPlay');pause(2200);go('acceptModal');pause(500)
    cue(3,'Tạo bước','Mở Step.khop. Động tác này chỉ dùng một tư thế đứng và các ghim chân.')
    load('Step');pause(1600);go('contacts');frame(11);pause(600)
    cue(3,'Đặt bàn chân','Kéo vòng P để đổi vị trí chân phải. Chân trái vẫn bám một chỗ.')
    x,y=marker(True)
    old=float(page.input_value('#ikPoint2'))
    drag((x,y),(x-14,y-2))
    assert abs(float(page.input_value('#ikPoint2'))-old)>.5
    pause(550)
    cue(3,'Nối bước','Chọn đoạn đầu. Bật Nối bước tới ghim sau và chỉnh độ nhấc chân.')
    frame(2);click('#ikLift');page.keyboard.press('Control+a');page.keyboard.type('8');page.keyboard.press('Tab')
    pause(600);frame(7);pause(950);click('#studioPlay');pause(2100);go('acceptModal')
    cue(4,'Sửa tệp 3D','Nhập Run.glb rồi chọn góc ngang 90° và 10 khung.')
    with page.expect_file_chooser() as fc:go('import')
    fc.value.set_files(samples/'Run.glb')
    page.wait_for_selector('#sourceSide')
    click('#sourceSide');click('#sourceFrames');page.keyboard.press('Control+a');page.keyboard.type('10',delay=90)
    pause(650);go('acceptModal');pause(950);go('first')
    cue(4,'Tìm chạm đất','Bấm Tìm chạm đất để xem gợi ý. Bạn có thể tự kéo chọn đoạn trên hàng chân.')
    go('contacts');click('#ikDetect');pause(1250)
    cue(4,'Giữ chân','Bấm Ghim rồi Chân phẳng. Từ khung 3 đến 5, chân phải giữ nguyên vị trí.')
    click('#ikApply');click('#ikFlat')
    for f in (3,4,5):frame(f);pause(550)
    cue(5,'Lưu dự án','Bấm Áp dụng rồi Lưu. Tệp .khop giữ cả động tác gốc và các ghim.')
    go('acceptModal')
    with page.expect_download() as event:go('save')
    assert event.value.path().stat().st_size>1500
    pause(1200)
    return cues
