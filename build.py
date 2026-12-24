from base64 import b64encode
from pathlib import Path

root = Path(__file__).parent
parts = 'data simulation stellar meteors walls game-modes ai lan-actions render map-overview pixel-art planet-art stellar-art meteor-art front interface controls shortcuts research lan audio session'.split()
javascript = '\n\n'.join((root / (part + '.js')).read_text(encoding='utf-8') for part in parts)
import json
version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
javascript = javascript.replace('__CLIENT_VERSION__', version)
html = (root / 'frame.html').read_text(encoding='utf-8')
assets = root / 'assets'
military = (assets / 'military.rgba').read_bytes()
assert len(military) == 9 * 104 * 104 * 4
javascript = javascript.replace('/*MILITARY_RGBA*/', b64encode(military).decode('ascii'))
industry = (assets / 'industry.rgba').read_bytes()
assert len(industry) == 4 * 104 * 104 * 4
javascript = javascript.replace('/*INDUSTRY_RGBA*/', b64encode(industry).decode('ascii'))
for name in ('institute', 'bio', 'market', 'spaceport'):
    frame = (assets / (name + '.rgba')).read_bytes()
    assert len(frame) == 104 * 104 * 4, name
    javascript = javascript.replace('/*' + name.upper() + '_RGBA*/', b64encode(frame).decode('ascii'))

def data_url(path, mime):
    encoded = b64encode(path.read_bytes()).decode('ascii')
    return f'data:{mime};base64,{encoded}'

def embed(path, mime):
    return f'url("{data_url(path, mime)}")'

def font_face(family, asset, license_name, weight=400):
    font = embed(assets / asset, 'font/woff2')
    license_text = (assets / license_name).read_text(encoding='utf-8')
    return f'/*\n{license_text}\n*/\n@font-face{{font-family:"{family}";src:{font} format("woff2");font-weight:{weight};font-display:swap}}'

fonts = font_face('Barlow Condensed', 'barlow-condensed-semibold.woff2', 'barlow-condensed-OFL.txt', 600)
background = embed(assets / 'home-background.jpg', 'image/jpeg')
styles = (root / 'style.css').read_text(encoding='utf-8').replace('/*MENU_FONT*/', fonts).replace('/*MENU_BACKGROUND*/', background)
styles = styles.replace('/*HOME_COVER*/', embed(assets / 'menu-cover.jpg', 'image/jpeg'))
html = html.replace('/*STYLES*/', styles)
javascript = javascript.replace('/*COSMOS*/', data_url(assets / 'cosmos.png', 'image/png'))
javascript = javascript.replace('/*RESULT_MUSIC*/', data_url(assets / 'result-music.mp3', 'audio/mpeg'))
javascript = javascript.replace('/*RED_ALERT*/', data_url(assets / 'red-alert.mp3', 'audio/mpeg'))
javascript = javascript.replace('/*YELLOW_ALERT*/', data_url(assets / 'yellow-alert.mp3', 'audio/mpeg'))
javascript = javascript.replace('/*ION_STORM*/', data_url(assets / 'ion-storm.mp3', 'audio/mpeg'))
javascript = javascript.replace('/*SURVEY_COMPLETE*/', data_url(assets / 'survey-complete.mp3', 'audio/mpeg'))
javascript = javascript.replace('/*BLUE_ALERT*/', data_url(assets / 'blue-alert.mp3', 'audio/mpeg'))
html = html.replace('/*SCRIPTS*/', javascript)
(root / 'combined.js').write_text(javascript,encoding='utf-8')
temporary = root / 'meridiano-estelar.html.tmp'
temporary.write_text(html,encoding='utf-8')
temporary.replace(root / 'meridiano-estelar.html')
