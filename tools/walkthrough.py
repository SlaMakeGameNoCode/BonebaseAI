"""Vietnamese captions timed at the actual control changes in the isolated tab."""
from playwright.sync_api import expect
import re

def studio_steps(page,samples,go,click,pause,target):
    cues=[]
    def cue(n,title,caption):
        cues.append((page.evaluate('Date.now()/1000'),n,title,caption))
    def open_with(action,path):
        with page.expect_file_chooser() as chooser:action()
        chooser.value.set_files(path)
    def cell(bone,frame):
        return f'[data-track="{bone}"] [data-step="{frame-1}"]'
    def drag(a,b):
        page.mouse.move(*a,steps=9);pause(300);page.mouse.down()
        page.mouse.move(*b,steps=19);pause(220);page.mouse.up();pause(260)
    def tile(name,x,y):
        r=page.locator('[data-sheet-part="'+name+'"]').bounding_box()
        return (r['x']+r['width']*(x+.5)/29,r['y']+r['height']*(y+.5)/31)
    cue(1,'Mở mẫu','Bấm Mở rồi chọn Salute.khop trong thư mục samples.')
    pause(850)
    open_with(lambda:go('open'),samples/'Salute.khop')
    page.wait_for_selector('[data-clip=salute]')
    pause(1800)
    cue(2,'Bảng vẽ','Tất cả 17 mảnh nằm trên một bảng. Bên phải là hình đang chuyển động.')
    go('sheet');pause(1400)
    click('#sheetSwatches button[title="#ff7150"]')
    cue(2,'Vẽ trực tiếp','Thêm một dấu lên mũ. Nét vẽ đi theo đầu ở mọi tư thế.')
    page.mouse.move(*tile('head',10,10),steps=9);pause(200)
    page.mouse.down()
    for x,y in [(12,12),(14,10),(16,12),(18,10)]:
        page.mouse.move(*tile('head',x,y),steps=5);pause(85)
    page.mouse.up()
    pause(1350)
    cue(2,'Tô màu','Chọn Tô vùng và đổi một phần khăn. Bấm Dùng bộ hình để giữ cả hai thay đổi.')
    click('#sheetSwatches button[title="#7bf0c6"]')
    click('[data-sheet-tool=fill]')
    x,y=tile('scarf',15,14)
    page.mouse.move(x,y,steps=12);pause(200);page.mouse.click(x,y);pause(1200)
    expect(page.locator('.sheetCell.changed')).to_have_count(2)
    go('acceptModal');pause(980)
    cue(3,'Mốc xương','Mỗi hàng là một xương. Mỗi cột là một khung. Hình thoi đánh dấu tư thế đã đặt.')
    go('tracks');page.wait_for_selector('#keyTable');pause(900)
    click(cell('upperR',9));pause(1100)
    cue(3,'Đổi thời điểm','Kéo mốc bắp tay phải từ khung 9 sang khung 11 để đổi nhịp nâng kiếm.')
    drag(target(cell('upperR',9)),target(cell('upperR',11)))
    expect(page.locator(cell('upperR',11))).to_have_class(re.compile(r'\bkeyed\b'))
    pause(1200)
    cue(3,'Đổi tư thế','Chọn đầu ở khung 11 rồi kéo chấm xanh. Các khung ở giữa tự cập nhật.')
    click(cell('head',11))
    c=page.locator('#keyOverlay')
    x,y=c.evaluate("""cv=>{
      const w=cv.width,h=cv.height,px=cv.getContext('2d').getImageData(0,0,w,h).data;
      let best=0,x0=0,y0=0;
      for(let y=0;y<h;y++){
        let run=0;
        for(let x=0;x<w;x++){
          const i=(y*w+x)*4;
          run=px[i]===109&&px[i+1]===251&&px[i+2]===213?run+1:0;
          if(run>best){best=run;x0=x-run/2;y0=y}
        }
      }
      return [x0/w,y0/h]
    }""")
    r=c.bounding_box();x=r['x']+r['width']*x;y=r['y']+r['height']*y
    drag((x,y),(x+14,y+4))
    expect(page.locator('.trackCell.keyed')).to_have_count(34)
    pause(900);click('#studioPlay');pause(1950);go('acceptModal');pause(700)
    cue(4,'Đổi nhân vật','Ở Bảng vẽ, bấm Nạp PNG rồi chọn Guardian-sheet.png.')
    go('sheet');pause(650)
    open_with(lambda:click('#sheetRead'),samples/'Guardian-sheet.png')
    expect(page.locator('.sheetCell.changed')).to_have_count(17)
    pause(1900);go('acceptModal');go('play')
    cue(4,'Giữ động tác','Vệ Binh dùng lại các mốc vừa sửa, kể cả nhịp nâng kiếm và góc nghiêng đầu.')
    pause(2400)
    cue(5,'Nhập GLB','Bấm Nhập động tác và chọn Run.glb. Kéo ngang trên hình để thử góc nhìn.')
    open_with(lambda:go('import'),samples/'Run.glb')
    page.wait_for_selector('#sourceCycle');pause(900)
    x,y=target('#importPreview');drag((x-56,y),(x-9,y))
    cue(5,'Chạy ngang','Bấm số độ để chọn góc 90°. Đặt 10 khung rồi bấm Thêm động tác.')
    click('#sourceSide');click('#sourceFrames')
    page.keyboard.press('Control+a');page.keyboard.type('10',delay=110)
    pause(900);go('acceptModal');pause(1500)
    expect(page.locator('#strip button')).to_have_count(10)
    cue(6,'Lưu dự án','Bấm Lưu để tải tệp .khop gồm cả mảnh ảnh, động tác và mốc xương.')
    with page.expect_download() as saved:go('save')
    assert saved.value.path().stat().st_size>2000
    pause(1900)
    return cues

def subtitles(folder,cues,start,end):
    def ts(t):
        centiseconds=max(0,round((t-start)*100))
        return f'{centiseconds//360000}:{centiseconds//6000%60:02d}:{centiseconds//100%60:02d}.{centiseconds%100:02d}'
    head="""[Script Info]
Title: Khớp 2D 1.2
ScriptType: v4.00+
PlayResX: 1366
PlayResY: 838
ScaledBorderAndShadow: yes
WrapStyle: 2
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Step,Segoe UI,28,&H00C4E56D,&H002A2A2A,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,4,0,0,0,1
Style: Caption,Segoe UI,28,&H00F8F5EE,&H002A2A2A,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,4,0,0,0,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""
    text=[head]
    for i,(time,n,title,caption) in enumerate(cues):
        a=ts(time if i else start)
        b=ts(cues[i+1][0] if i+1<len(cues) else end+1)
        text.append(f'Dialogue: 0,{a},{b},Step,,0,0,0,,{{\\pos(24,805)}}{n:02d}   {title}\n')
        text.append(f'Dialogue: 0,{a},{b},Caption,,0,0,0,,{{\\pos(298,805)}}{caption}\n')
    (folder/'steps.ass').write_text(''.join(text),encoding='utf-8')
