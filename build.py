from pathlib import Path
import base64
import argparse
root=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description='Build the standalone simulation and optional Pages artifact.')
parser.add_argument('--pages', action='store_true', help='Also create the isolated _site deployment directory')
args=parser.parse_args()
html=(root/'index.template.html').read_text(encoding='utf-8')
css=(root/'style.css').read_text(encoding='utf-8').replace('__FONT__',base64.b64encode((root/'assets/Rajdhani-Medium.otf').read_bytes()).decode())
for marker,content in [('STYLES',css),('PHYSICS',(root/'physics.js').read_text(encoding='utf-8')+'\n'+(root/'integrator.js').read_text(encoding='utf-8')+'\n'+(root/'planet-system.js').read_text(encoding='utf-8')+'\n'+(root/'simulation.js').read_text(encoding='utf-8')),('WORKER',(root/'observations.js').read_text(encoding='utf-8')+'\n'+(root/'narrative-events.js').read_text(encoding='utf-8')+'\n'+(root/'narrative-engine.js').read_text(encoding='utf-8')+'\n'+(root/'story-state.js').read_text(encoding='utf-8')+'\n'+(root/'late-engineering.js').read_text(encoding='utf-8')+'\n'+(root/'era-observer.js').read_text(encoding='utf-8')+'\n'+(root/'climate.js').read_text(encoding='utf-8')+'\n'+(root/'civilization.js').read_text(encoding='utf-8')+'\n'+(root/'worker.js').read_text(encoding='utf-8')),('APP',(root/'app.js').read_text(encoding='utf-8'))]:
    if marker=='APP':
        license_text=(root/'vendor/LICENSE').read_text(encoding='utf-8')
        content='/* Three.js 0.186.1\n'+license_text+'\n*/\n'+'\n'.join((root/f).read_text(encoding='utf-8') for f in ['vendor/body-renderer.min.js','body-scale.js','camera-rig.js','readout-format.js','chronicle-store.js','world-library.js','runtime.js','surfaces.js','worlds.js','observations.js','topography.js','landscape.js'])+'\n'+content
        content+='\n'+'\n'.join((root/f).read_text(encoding='utf-8') for f in ['view-tools.js','seed-preview.js','console.js','survey.js'])
    html=html.replace('/*'+marker+'*/',content)
notices='Three Body Observatory\n\n'+(root/'LICENSE').read_text(encoding='utf-8')+'\n\nThree.js\n\n'+(root/'vendor/LICENSE').read_text(encoding='utf-8')+'\n\nRajdhani\n\n'+(root/'assets/OFL.txt').read_text(encoding='utf-8')
html=html.replace('/*AGES*/',(root/'assets/seed15.json').read_text(encoding='utf-8'))
html=html.replace('/*WINTER*/',(root/'assets/seed8.json').read_text(encoding='utf-8'))
html=html.replace('/*SAMPLE*/',(root/'assets/seed2.json').read_text(encoding='utf-8'))
html=html.replace('</head>','<!-- Third-party notices\n'+notices+'\n-->\n</head>',1)
(root/'index.html').write_text(html,encoding='utf-8',newline='\n')
print('Built index.html:',(root/'index.html').stat().st_size,'bytes')
if args.pages:
    site=root/'_site'
    allowed={'index.html','.nojekyll','THIRD_PARTY_NOTICES.txt'}
    if site.exists() and any(p.name not in allowed or not p.is_file() or p.is_symlink() for p in site.iterdir()):
        raise SystemExit('_site contains unexpected files. Move them out before building Pages.')
    site.mkdir(exist_ok=True)
    (site/'index.html').write_bytes((root/'index.html').read_bytes())
    (site/'.nojekyll').write_text('',encoding='utf-8')
    (site/'THIRD_PARTY_NOTICES.txt').write_text(notices,encoding='utf-8',newline='\n')
    print('Pages artifact: _site/ (webpage and third-party notices only)')
