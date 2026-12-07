from base64 import b64encode
from pathlib import Path

root = Path(__file__).parent
parts = 'data simulation meteors ai render pixel-art planet-art meteor-art front interface controls research session'.split()
javascript = '\n\n'.join((root / (part + '.js')).read_text() for part in parts)
html = (root / 'frame.html').read_text()
assets = root / 'assets'

def embed(path, mime):
    encoded = b64encode(path.read_bytes()).decode('ascii')
    return f'url("data:{mime};base64,{encoded}")'

def font_face(family, asset, license_name, weight=400):
    font = embed(assets / asset, 'font/woff2')
    license_text = (assets / license_name).read_text()
    return f'/*\n{license_text}\n*/\n@font-face{{font-family:"{family}";src:{font} format("woff2");font-weight:{weight};font-display:swap}}'

fonts = '\n'.join([
    font_face('Caveat Brush', 'caveat-brush.woff2', 'caveat-brush-OFL.txt'),
    font_face('Barlow Condensed', 'barlow-condensed-semibold.woff2', 'barlow-condensed-OFL.txt', 600),
])
background = embed(assets / 'home-background.jpg', 'image/jpeg')
styles = (root / 'style.css').read_text().replace('/*MENU_FONT*/', fonts).replace('/*MENU_BACKGROUND*/', background)
html = html.replace('/*STYLES*/', styles)
html = html.replace('/*SCRIPTS*/', javascript)
(root / 'combined.js').write_text(javascript)
temporary = root / 'meridiano-estelar.html.tmp'
temporary.write_text(html)
temporary.replace(root / 'meridiano-estelar.html')
