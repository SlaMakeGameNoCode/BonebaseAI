"""Validate the composited preview against GIF, atlas data and the real Aseprite CLI."""
from pathlib import Path
import os, shutil, subprocess, json, zipfile, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'checks'/'formats'
OUT.mkdir(exist_ok=True,parents=True)
SRC=ROOT/'src'
source='\n'.join((SRC/(n+'.js')).read_text('utf8') for n in 'motion tracks rig quadruped contacts springs art skins variants render import retarget formats project'.split())
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome')
    page=chrome.new_page()
    page.add_script_tag(content=source)
    page.evaluate('createArt(); S=newProject()')
    for ext,expr in {'zip':"await sheetExport(S,frameList(S.clips),12,'test',true)",
                     'aseprite':'aseExport(S,frameList(S.clips))',
                     'gif':'gifExport(S,frameList(S.clips),1)'}.items():
        with page.expect_download() as event:
            page.evaluate("async()=>download("+expr+",'test."+ext+"')")
        event.value.save_as(OUT/('test.'+ext))
    chrome.close()
with zipfile.ZipFile(OUT/'test.zip') as z:
    assert z.testzip() is None
    meta=json.loads(z.read('test.json'))
    atlas=Image.open(io.BytesIO(z.read('test.png'))).convert('RGBA')
g=Image.open(OUT/'test.gif')
assert g.n_frames==86==len(meta['frames'])
assert len(meta['meta']['frameTags'])==5
assert all(len(series)==86 for series in meta['khop']['joints'].values())
def compare(a,b):
    return ImageChops.difference(a,b).getbbox(alpha_only=False) is None
def reference(i):
    r=meta['frames'][i]['frame']
    x,y=r['x'],r['y']
    return atlas.crop((x,y,x+r['w'],y+r['h']))
for i in range(g.n_frames):
    g.seek(i)
    assert compare(g.convert('RGBA'),reference(i)), 'GIF mismatch at '+str(i)
print('Verified 86 GIF frames and atlas JSON.')
exe=os.environ.get('ASEPRITE_EXE') or shutil.which('aseprite') or str(Path(os.environ.get('ProgramFiles',''))/'Aseprite'/'Aseprite.exe')
if Path(exe).is_file():
    result=subprocess.run([exe,'--batch','--list-layers','--list-tags','test.aseprite','--save-as','ase-{frame}.png'],cwd=OUT,capture_output=True,timeout=120,check=True)
    print(result.stdout.decode('utf8',errors='replace')[:460])
    images=sorted(OUT.glob('ase-*.png'),key=lambda p:int(p.stem.split('-')[-1]))
    assert len(images)==86, len(images)
    mismatches=[]
    for i,file in enumerate(images):
        with Image.open(file) as im:
            if not compare(im.convert('RGBA'),reference(i)):
                mismatches.append(i)
    assert not mismatches, mismatches
    print('Verified all 86 Aseprite frames against the PNG atlas.')
else:
    print('Aseprite unavailable. Set ASEPRITE_EXE to verify layered output.')
