from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from colorsys import rgb_to_hls, hls_to_rgb
import re
import shutil

base = Path('work')
stage = base/'desktop-stage'
stage.mkdir(exist_ok=True)
desktop = stage/'runtime'
with ZipFile(base/'electron-win.zip') as source:
    source.extractall(desktop)

app = desktop/'resources'/'app'
site = app/'site'
shutil.copytree(base/'fel-ledger/dist', site, dirs_exist_ok=True)
for name in ['main.cjs','package.json','preload.cjs','portrait.cjs','companion-sync.cjs']:
    shutil.copy2(base/'desktop'/name, app/name)
for name in ['fel-icon.png','fel-icon.ico']:
    shutil.copy2(base/'desktop'/name, site/name)
shutil.copy2(base/'armory-service.mjs',app/'armory-service.mjs')

index = site/'index.html'
html = index.read_text(encoding='utf-8')
html = re.sub(r'<script>window.whTooltips=.*?</script>\s*<script defer src="https://wow.zamimg.com/js/tooltips.js"></script>', '', html)
assert 'tooltips.js' not in html
html = html.replace('<head>', """<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://wow.zamimg.com https://forever.warcraftdb.com https://render.worldofwarcraft.com https://render-us.worldofwarcraft.com https://render-eu.worldofwarcraft.com; connect-src https://nether.wowhead.com; object-src 'none'; base-uri 'none'">""")
html = re.sub(r'<span class="sigil" aria-hidden="true">.*?</span>',
              '<img class="sigil" src="fel-icon.png" alt="">', html)
html = html.replace('background-color:#211627', 'background-color:#12223b')
index.write_text(html, encoding='utf-8')

def blue_palette(match):
    value = match[1]
    hue, lightness, saturation = rgb_to_hls(*(int(value[i:i+2],16)/255 for i in (0,2,4)))
    if not .69 <= hue <= .84 or saturation < .08:
        return match[0]
    blue = hls_to_rgb(.60, lightness, min(.9, saturation * 1.28))
    return '#' + ''.join(f'{round(channel*255):02x}' for channel in blue) + value[6:]

css = site/'style.css'
stylesheet = re.sub(r'#([0-9a-f]{8}|[0-9a-f]{6})(?![0-9a-f\w-])', blue_palette,
                    css.read_text(encoding='utf-8'), flags=re.I)
css.write_text(stylesheet + '\n.brand .sigil{object-fit:contain;border:0;background:none;border-radius:50%;}\n',
               encoding='utf-8')

with ZipFile(base/'fel-desktop-runtime.zip','w',compression=ZIP_DEFLATED,compresslevel=3) as target:
    for file in desktop.rglob('*'):
        if file.is_file():
            target.write(file, file.relative_to(desktop))
print('Packaged the Chromium runtime, local app, and upstream licenses.')

