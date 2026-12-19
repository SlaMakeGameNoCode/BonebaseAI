"""Record actual clicks in an isolated Chromium session, with a visible cursor for the recording."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys, base64, subprocess, tempfile
root=Path(__file__).resolve().parents[1]
app=(root/(sys.argv[1] if len(sys.argv)>1 else 'Khop2D.html')).resolve()
samples=app.parent/'samples'
if not samples.is_dir():samples=root/'samples'
outfit=samples/'Guardian.parts.zip'
if not outfit.exists():outfit=root/'checks'/'ui'/'parts.zip'
out=root/'checks'/'recording'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    size={'width':1366,'height':768}
    context=b.new_context(viewport=size)
    page=context.new_page()
    issues=[]
    page.on('pageerror',lambda err:issues.append(str(err)))
    page.set_default_timeout(12000)
    page.goto(app.as_uri())
    page.locator('#playButton').wait_for()
    page.evaluate("""()=>{
      const v=document.createElement('div');v.id='recordPointer';
      v.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:-60px;top:0;width:24px;height:28px;filter:drop-shadow(1px 2px 3px #0009)';
      v.innerHTML='<svg viewBox="0 0 24 28"><path d="M2 2 L3 22 L8 16 L13 26 L17 24 L12 14 L21 14Z" fill="#fff" stroke="#14191d" stroke-width="1.8"/></svg>';
      document.body.append(v);
      const position=e=>{
        const root=document.querySelector('dialog[open]')||document.body;
        if(v.parentNode!==root)root.append(v);
        v.style.left=(e.clientX-2)+'px';v.style.top=(e.clientY-2)+'px';
      };
      addEventListener('pointermove',position,true);
      addEventListener('pointerdown',e=>{
        position(e);
        const dot=document.createElement('span');
        dot.style.cssText='position:absolute;left:-13px;top:-13px;width:30px;height:30px;border-radius:50%;border:3px solid #77ffda';
        v.appendChild(dot);dot.animate([{opacity:1,transform:'scale(.4)'},{opacity:0,transform:'scale(1.5)'}],{duration:450}).onfinish=()=>dot.remove();
      },true);
    }""")
    # Record only this test tab. Preserve real frame timing, including pauses
    # while the user is deciding which button to click.
    capture=tempfile.TemporaryDirectory(dir=out)
    folder=Path(capture.name)
    dev=context.new_cdp_session(page)
    frames=[]
    def receive_frame(event):
        dev.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
        time=event['metadata']['timestamp']
        name=f'frame-{len(frames):05}.png'
        frames.append((time,name))
        (folder/name).write_bytes(base64.b64decode(event['data']))
    dev.on('Page.screencastFrame',receive_frame)
    dev.send('Page.startScreencast',dict(format='png',maxWidth=size['width'],maxHeight=size['height'],everyNthFrame=1))
    pause=page.wait_for_timeout
    def target(sel):
        el=page.locator(sel).first;el.scroll_into_view_if_needed()
        box=el.bounding_box()
        return box['x']+box['width']/2,box['y']+box['height']/2
    def click(sel):
        x,y=target(sel);page.mouse.move(x,y,steps=9);pause(200);page.mouse.click(x,y);pause(250)
    def go(name):click('[data-do="'+name+'"]')
    def clip(name):click('[data-clip="'+name+'"]')
    def part(name):click('[data-part="'+name+'"] .partName')
    ik_guide='--ik' in sys.argv
    rig_guide='--rigs' in sys.argv
    guide=ik_guide or rig_guide or '--studios' in sys.argv
    if rig_guide:
        from walkthrough import subtitles
        from rig_demo import rig_steps
        cues=rig_steps(page,samples,go,click,pause,target)
    elif ik_guide:
        from walkthrough import subtitles
        from foot_demo import contact_steps
        cues=contact_steps(page,samples,go,click,pause,target)
    elif guide:
        from walkthrough import studio_steps, subtitles
        cues=studio_steps(page,samples,go,click,pause,target)
    else:
        pause(1350)
        go('bones');pause(1150);go('bones')
        clip('slash');pause(900)
        part('weaponR');go('stock');pause(420);click('[data-stock="1"]');pause(1050)
        clip('run');pause(850)
        part('head');go('paint')
        page.locator('#paintPad').wait_for()
        pause(600)
        click('#swatches button[title="#f4623b"]')
        pad=page.locator('#paintPad').bounding_box()
        def ink(x,y):
            return (pad['x']+pad['width']*(x+.5)/22,pad['y']+pad['height']*(y+.5)/24)
        page.mouse.move(*ink(7,7),steps=10);page.mouse.down()
        for x,y in [(9,9),(12,6),(14,8)]:
            page.mouse.move(*ink(x,y),steps=6);pause(180)
        page.mouse.up();pause(1400)
        go('acceptModal');pause(900)
        clip('idle');pause(950)
        with page.expect_file_chooser() as fc:go('import')
        fc.value.set_files(samples/'Wave-Kick.glb')
        page.locator('#sourceClip').wait_for()
        pause(1300);click('#importAll');pause(500);go('acceptModal')
        pause(1500)
        click('#clips button:last-child');pause(1400)
        expect(page.locator('#clips [data-clip]')).to_have_count(7)
        go('outfits');pause(350);click('[data-outfit="empty"]');pause(1150)
        with page.expect_file_chooser() as fc:go('batch')
        fc.value.set_files(outfit)
        page.locator('#outfitPreview').wait_for()
        pause(1300);go('acceptModal')
        expect(page.locator('#partCount')).to_have_text('17/17')
        pause(1400);clip('slash');pause(1100)
        go('export');pause(1250);go('cancelModal');pause(450)
        page.mouse.move(740,105,steps=9)
        clip('run');pause(1500)
    assert not issues,issues
    dev.send('Page.stopScreencast')
    context.close();b.close()
    frames.sort()
    assert len(frames)>100,len(frames)
    src=folder/'session.ffconcat'
    with src.open('w',encoding='ascii') as index:
        index.write('ffconcat version 1.0\n')
        for i,(time,name) in enumerate(frames):
            index.write("file '"+name+"'\n")
            if i+1<len(frames):index.write(f'duration {frames[i+1][0]-time:.6f}\n')
    print('Captured',len(frames),'browser frames in',round(frames[-1][0]-frames[0][0],2),'seconds',flush=True)
    output=out/('Khop2D-rigs.mp4' if rig_guide else 'Khop2D-IK.mp4' if ik_guide else 'Khop2D-studios.mp4' if guide else 'Khop2D-demo.mp4')
    filters='fps=25'
    if guide:
        subtitles(folder,cues,frames[0][0],frames[-1][0])
        filters+=',pad=1366:838:0:0:color=0x131720,drawbox=x=0:y=768:w=iw:h=2:color=0x304656:t=fill,drawbox=x=274:y=788:w=2:h=32:color=0x405160:t=fill,subtitles=steps.ass'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','1','-i',str(src),'-vf',filters,'-an','-c:v','libx264','-preset','veryfast','-threads','3','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(output)],check=True,cwd=folder)
    capture.cleanup()
    subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,duration','-of','json',str(output)],check=True)
