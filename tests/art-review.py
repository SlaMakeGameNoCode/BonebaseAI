from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'checks'
out.mkdir(exist_ok=True)
source = '\n'.join((root / 'src' / (name+'.js')).read_text('utf8') for name in ['motion','tracks','rig','quadruped','contacts','springs','art','skins','variants','render'])
with sync_playwright() as engine:
    browser = engine.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1660, 'height': 1230})
    page.set_content('<style>body{margin:0;background:#252a37;display:grid;grid-template-columns:repeat(6,1fr);gap:2px}canvas{display:block;background:#343948;image-rendering:pixelated;width:100%}</style>')
    page.add_script_tag(content=source)
    page.evaluate("createArt()")
    for theme in ['ember','tide']:
        print(theme, page.evaluate("""theme=>{
          document.body.innerText='';
          const project={size:96,parts:kit(theme),camera:{scale:1,x:0,y:0,yaw:55,tilt:0}};
          const clips=clipDefaults();
          const fit=fitAll(project,clips);
          project.camera=fit;
          let infos=[];
          for (const c of clips){
            let cropped=0;
            for (let i=0;i<c.frames;i++)cropped+=isClipped(renderPlan(project,c,i));
            infos.push([c.id,cropped]);
            for(let i=0;i<6;i++)document.body.append(frameCanvas(project,c,Math.floor(i*c.frames/6)));
          }
          if (infos.some(row=>row[1]!==0)) throw new Error('Auto-fit failed: '+JSON.stringify(infos));
          return [fit,infos]
        }""",theme))
        page.screenshot(path=str(out/(theme+'.png')),full_page=True)
    browser.close()
